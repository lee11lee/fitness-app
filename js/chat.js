// Chat mit Claude über den Trainingsplan. Der API-Schlüssel bleibt nur auf diesem Gerät (localStorage)
// und wird direkt an api.anthropic.com geschickt.
import { anatomyText } from './anatomy-coach.js';
import { get, weekDays, weekStart, weekBefore, addDays, hasPlan, today, update, DAYS, allExercises, exById, uid, isFav, cleanExercise, cleanSets, cleanSport, recentChat, programWeek, previewWeek } from './store.js';
import { MUSCLES, PATTERNS, GROUPS } from './exercises.js';
import { analyze, planAsText, fmt } from './analysis.js';
import { profileText } from './profile.js';
import { LEVELS, allSports, findSport, sportById, sportText, newSport } from './sports.js';
import { FEEL } from './format.js';

const MODEL = 'claude-opus-5-5';
const MAX_ROUNDS = 12; // Werkzeug-Runden pro Nachricht (mehrere neue Übungen brauchen mehrere)
const CONTEXT = 40;    // so viele Nachrichten gehen als Verlauf mit, ältere kosten nur Kontingent
const TOO_MANY = 'Der Coach hat sehr viele Schritte gebraucht und wurde angehalten.';
let clientPromise = null;

async function client() {
  const key = get().settings.apiKey;
  if (!key) throw new Error('Kein API-Schlüssel hinterlegt. Trage ihn unter Einstellungen ein.');
  if (!clientPromise || clientPromise.key !== key) {
    // Liegt fest in der App statt auf einem fremden Server: Code von dort könnte sonst die Schlüssel lesen.
    const p = import('./vendor/anthropic-1.24.0.min.js').then(m => new m.default({ apiKey: key, dangerouslyAllowBrowser: true }));
    p.key = key;
    clientPromise = p;
  }
  return clientPromise;
}

const WEEKS = { diese: 0, naechste: 1, uebernaechste: 2, in_3_wochen: 3, in_4_wochen: 4, in_5_wochen: 5, in_6_wochen: 6, in_7_wochen: 7 };
const WEEK_PARAM = { type: 'string', enum: Object.keys(WEEKS), description: 'Für welche Woche. Jede Woche hat einen eigenen Plan.' };
const startOf = woche => weekStart(WEEKS[woche] ?? 0);
const range = start => `${start} bis ${addDays(start, 6)}`;

const PLAN_TOOL = {
  name: 'plan_vorschlagen',
  description: 'Schlägt den Plan für eine Woche vor. Der Nutzer sieht den Vorschlag und entscheidet selbst, ob er ihn übernimmt. Nur verwenden, wenn der Nutzer Änderungen möchte oder zustimmt. Immer den vollständigen Plan für alle 7 Tage schicken (Ruhetage mit leerer Liste).',
  input_schema: {
    type: 'object',
    properties: {
      woche: WEEK_PARAM,
      zusammenfassung: { type: 'string', description: 'Kurz, was sich ändert und warum.' },
      tage: {
        type: 'object',
        description: 'Schlüssel: mo, di, mi, do, fr, sa, so',
        properties: Object.fromEntries(DAYS.map(d => [d.key, {
          type: 'object',
          properties: {
            titel: { type: 'string' },
            ziel: { type: 'string', enum: ['hypertrophie', 'maximalkraft', 'kraftausdauer', 'schnellkraft'], description: 'Trainingsziel des Tages. Bei Yoga und Beweglichkeit weglassen.' },
            uebungen: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string', description: 'Übungs-ID aus der Liste im Systemprompt' },
                  saetze: { type: 'integer' },
                  wdh: { type: 'string', description: 'z. B. "8-10" oder "30 Sek"' },
                  gewicht: { type: 'number', description: 'kg, 0 = Körpergewicht' },
                  pause: { type: 'integer', description: 'Sekunden' },
                  notiz: { type: 'string' },
                  aufwaermsaetze: { type: 'integer', description: 'Leichtere Sätze davor, 0 bis 4. Erste schwere Grundübung 2 bis 3 (Kraftausdauer 1), danach je 1 bei der ersten Übung für Knie, Hüfte, Drücken und Ziehen, sonst 0.' },
                  supersatz: { type: 'boolean', description: 'true = im Wechsel mit der nächsten Übung in der Liste' },
                },
                required: ['id', 'saetze', 'wdh', 'gewicht', 'pause'],
              },
            },
          },
          required: ['titel', 'uebungen'],
        }])),
        required: DAYS.map(d => d.key),
      },
    },
    required: ['woche', 'zusammenfassung', 'tage'],
  },
};

const MUSCLE_KEYS = Object.keys(MUSCLES);
const NEW_EX_TOOL = {
  name: 'uebung_anlegen',
  description: 'Legt eine neue Übung in der Übungsbibliothek des Nutzers an, mit vollständiger, detaillierter Anleitung. Nur für Übungen, die es in der Liste noch nicht gibt. Gibt die neue Übungs-ID zurück, die danach in plan_vorschlagen verwendet werden kann.',
  input_schema: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Deutscher Name der Übung' },
      name_englisch: { type: 'string', description: 'Englischer Name, wird für die YouTube-Suche verwendet' },
      ausruestung: { type: 'string' },
      niveau: { type: 'string', enum: ['Einsteiger', 'Mittel', 'Fortgeschritten'] },
      muster: { type: 'string', enum: [...Object.keys(PATTERNS), 'keins'], description: 'Bewegungsmuster für den Balance-Check' },
      hauptmuskeln: { type: 'array', items: { type: 'string', enum: MUSCLE_KEYS } },
      hilfsmuskeln: { type: 'array', items: { type: 'string', enum: MUSCLE_KEYS } },
      warum: { type: 'string', description: '2-3 Sätze: warum die Bewegung so ist, wie sie ist. Erkläre sie aus Ursprung, Ansatz und Funktion der Hauptmuskeln (welches Gelenk sie überqueren, in welche Richtung sie ziehen). Nutze dafür nur den Abschnitt Anatomie.' },
      gruppe: { type: 'string', enum: Object.keys(GROUPS), description: 'Untergruppe in der Übungsliste: strength = Kraft, yoga, surf = Surf-Vorbereitung, mobility = Mobilität und Reha' },
      anspannen: { type: 'string', description: 'Pflicht, 1-2 Sätze: welche Muskeln man vor und während der Bewegung anspannt, um Rücken und Gelenke zu schützen (z. B. Bauch rundum, Gesäß, Schulterblätter)' },
      ruecken: { type: 'string', description: 'Pflicht, 1-2 Sätze: wie man Rücken und Nacken bei genau dieser Übung hält und woran man merkt, dass es falsch wird (z. B. Hohlkreuz, runder Rücken)' },
      ausgangsposition: { type: 'string', description: '2-3 Sätze: wie man sich hinstellt bzw. einrichtet' },
      schritte: { type: 'array', items: { type: 'string' }, description: '3-5 Schritte der Ausführung' },
      darauf_achten: { type: 'array', items: { type: 'string' }, description: '2-4 Technikhinweise' },
      haeufige_fehler: { type: 'array', items: { type: 'string' }, description: '2-3 typische Fehler' },
      audio: { type: 'string', description: 'Kurze gesprochene Anleitung (3-4 Sätze) für den ersten Satz: Hinstellen und worauf achten. Beginnt mit dem Namen.' },
      saetze: { type: 'integer' }, wdh: { type: 'string' }, gewicht: { type: 'number' }, pause: { type: 'integer' },
      favorit: { type: 'boolean', description: 'true, wenn der Nutzer die Übung in seinen Favoriten haben möchte. favorit_setzen ist dann nicht mehr nötig.' },
    },
    required: ['name', 'name_englisch', 'ausruestung', 'niveau', 'muster', 'hauptmuskeln', 'hilfsmuskeln', 'warum', 'gruppe', 'anspannen', 'ruecken', 'ausgangsposition', 'schritte', 'darauf_achten', 'haeufige_fehler', 'audio', 'saetze', 'wdh', 'gewicht', 'pause'],
  },
};
const FAV_TOOL = {
  name: 'favorit_setzen',
  description: 'Fügt eine Übung oder eine Sportart zu den Favoriten des Nutzers hinzu oder entfernt sie.',
  input_schema: {
    type: 'object',
    properties: { id: { type: 'string', description: 'Übungs-ID, bei Sport der Name aus den bekannten Sportarten' }, favorit: { type: 'boolean' } },
    required: ['id', 'favorit'],
  },
};
const SPORT_TOOL = {
  name: 'sport_eintragen',
  description: 'Trägt einen Sport neben dem Krafttraining (z. B. Bouldern, Schwimmen) an einem Tag in den Plan einer Woche ein, ändert ihn oder entfernt ihn (minuten 0). Nur nutzen, wenn der Nutzer sagt, dass er diesen Sport in der Woche macht oder das ändern will. Für mehrere Wochen einmal je Woche aufrufen. Kein Krafttraining, dafür ist plan_vorschlagen da.',
  input_schema: {
    type: 'object',
    properties: {
      woche: WEEK_PARAM,
      tag: { type: 'string', enum: DAYS.map(d => d.key) },
      sport: { type: 'string', description: 'Name der Sportart auf Deutsch' },
      minuten: { type: 'integer', description: 'Dauer, 0 = entfernen' },
      intensitaet: { type: 'string', enum: Object.values(LEVELS) },
      hauptmuskeln: { type: 'array', items: { type: 'string', enum: MUSCLE_KEYS }, description: 'Nur bei Sportarten, die nicht in der Liste stehen: die am stärksten belasteten Muskeln' },
    },
    required: ['woche', 'tag', 'sport', 'minuten', 'intensitaet'],
  },
};
const TOOLS = [PLAN_TOOL, NEW_EX_TOOL, FAV_TOOL, SPORT_TOOL];
const geminiTools = () => [{ functionDeclarations: TOOLS.map(t => ({ name: t.name, description: t.description, parameters: t.input_schema })) }];

// Unerwartete Argumente vom Modell dürfen den Chat nicht abbrechen: Fehler geht als Ergebnis zurück.
function runTool(name, a, onProposal) {
  try { return execTool(name, a, onProposal); }
  catch (e) { console.error(e); return { ok: false, text: `Fehler im Werkzeug: ${e?.message || e}` }; }
}

// Führt ein Werkzeug aus. Gibt { ok, text } für das Modell zurück.
function execTool(name, a, onProposal) {
  a = a || {};
  if (name === PLAN_TOOL.name) {
    if (!a.tage) return { ok: false, text: 'Ungültiger Plan, Feld tage fehlt.' };
    const days = toPlan(a);
    const unknown = DAYS.flatMap(d => (a.tage[d.key]?.uebungen || []).map(u => u.id)).filter(id => !exById(id));
    onProposal({ summary: String(a.zusammenfassung || ''), days, start: startOf(a.woche) });
    return { ok: true, text: 'Vorschlag wurde dem Nutzer mit einem Übernehmen-Button angezeigt. Er entscheidet selbst.' + (unknown.length ? ` Unbekannte IDs wurden weggelassen: ${unknown.join(', ')}` : '') };
  }
  if (name === NEW_EX_TOOL.name) {
    if (!a.name) return { ok: false, text: 'Name fehlt.' };
    const existing = allExercises().find(e => e.name.toLowerCase() === a.name.toLowerCase());
    if (existing) {
      if (a.favorit && !isFav(existing.id)) update(s => s.favs.push(existing.id));
      return { ok: true, text: `Gibt es schon, ID: ${existing.id}${a.favorit ? ', ist jetzt Favorit' : ''}` };
    }
    const arr = (x, f) => (Array.isArray(x) ? x : []).filter(f || Boolean);
    const ex = cleanExercise({
      id: 'c_' + uid(), custom: true, byCoach: true, name: a.name, en: a.name_englisch || '',
      equipment: a.ausruestung || '', level: a.niveau || '',
      pattern: PATTERNS[a.muster] ? a.muster : null,
      primary: arr(a.hauptmuskeln, m => MUSCLES[m]), secondary: arr(a.hilfsmuskeln, m => MUSCLES[m]),
      groups: GROUPS[a.gruppe] ? [a.gruppe] : [], tense: a.anspannen || '', back: a.ruecken || '',
      why: a.warum || '', setup: a.ausgangsposition || '', steps: arr(a.schritte), cues: arr(a.darauf_achten), mistakes: arr(a.haeufige_fehler),
      audio: a.audio || '', imageUrl: '', video: '' /* sucht die App, bevorzugt auf Lees Kanälen */,
      defaults: { sets: a.saetze, reps: a.wdh, weight: a.gewicht, rest: a.pause },
    });
    update(s => { s.custom.push(ex); if (a.favorit) s.favs.push(ex.id); });
    return { ok: true, text: `Angelegt mit ID: ${ex.id}${a.favorit ? ', ist jetzt Favorit' : ''}`, info: `Neue Übung angelegt: ${ex.name}` };
  }
  if (name === FAV_TOOL.name) {
    const ex = exById(a.id);
    const sport = ex ? null : findSport(a.id);
    if (!ex && !sport) return { ok: false, text: `Unbekannte ID ${a.id}` };
    const key = sport ? 'favSports' : 'favs', id = (sport || ex).id;
    update(s => { s[key] = s[key].filter(x => x !== id); if (a.favorit) s[key].push(id); });
    return { ok: true, text: 'Erledigt.' };
  }
  if (name === SPORT_TOOL.name) {
    const day = DAYS.find(d => d.key === a.tag), label = String(a.sport || '').trim().slice(0, 60), plan = weekDays(startOf(a.woche));
    if (!day || !label) return { ok: false, text: 'Tag oder Sport fehlt.' };
    let sport = findSport(label);
    const min = Number(a.minuten);
    if (!(min > 0)) {
      if (!sport || !plan[day.key].sport.some(x => x.id === sport.id)) return { ok: false, text: `${label} steht am ${day.name} nicht im Plan.` };
      update(() => { plan[day.key].sport = plan[day.key].sport.filter(x => x.id !== sport.id); });
      return { ok: true, text: 'Entfernt.' };
    }
    if (!sport) {
      const id = 's_' + uid();
      update(s => { s.sports.push({ id, name: label, muscles: (Array.isArray(a.hauptmuskeln) ? a.hauptmuskeln : []).filter(m => MUSCLE_KEYS.includes(m)) }); });
      sport = sportById(id);
    }
    const level = Number(Object.keys(LEVELS).find(k => LEVELS[k] === a.intensitaet)) || 2;
    update(() => {
      const list = plan[day.key].sport, entry = cleanSport(newSport(sport.id, min, level)), i = list.findIndex(x => x.id === sport.id);
      if (i >= 0) list[i] = { ...entry, uid: list[i].uid }; else list.push(entry);
    });
    return { ok: true, text: `Eingetragen: ${day.name}, ${sport.name}. Bezieh das ab jetzt in den Plan ein.` };
  }
  return { ok: false, text: 'Unbekanntes Werkzeug' };
}

// Text für die Anzeige eines Werkzeugaufrufs im Chat
function toolLabel(name, a) {
  a = a || {};
  if (name === PLAN_TOOL.name) return { plan: a.zusammenfassung || '' };
  if (name === NEW_EX_TOOL.name) return { info: `Neue Übung angelegt${a.favorit ? ' und favorisiert' : ''}: ${a.name || ''}`, exName: a.name };
  if (name === FAV_TOOL.name) return { info: `${a.favorit ? '⭐ Zu Favoriten hinzugefügt' : 'Aus Favoriten entfernt'}: ${exById(a.id)?.name || findSport(a.id)?.name || a.id}` };
  if (name === SPORT_TOOL.name) return { info: `${Number(a.minuten) > 0 ? 'Sport eingetragen' : 'Sport entfernt'}: ${a.sport || ''}, ${DAYS.find(d => d.key === a.tag)?.name || ''}` };
  return { info: name };
}

// Alle Wochen als Text: die letzte als Vorlage, dann diese und die kommenden
function weekTexts() {
  const lastWeek = weekBefore(weekStart(0)), out = [];
  if (lastWeek) out.push(`### Letzter Plan davor (${range(lastWeek.of)})\n${planAsText(lastWeek.days)}`);
  for (const [key, n] of Object.entries(WEEKS)) { const days = weekDays(weekStart(n)); out.push(`### woche: ${key} (${range(weekStart(n))})\n${hasPlan(days) ? planAsText(days) : previewWeek(weekStart(n)) ? 'noch nicht angelegt, entsteht montags von selbst aus der letzten geplanten Woche (Programm)' : 'noch leer'}`); }
  return out.join('\n\n');
}

function systemPrompt() {
  const s = get();
  const a = analyze(s.days);
  const exList = allExercises().map(e => `${e.id}: ${e.name} (${e.equipment || ''}; Muster: ${e.pattern || '-'}; primär: ${(e.primary || []).join(', ')})`).join('\n');
  const muscleLines = a.muscles.map(m => `${m.name}: ${fmt(m.sets)} Sätze/Woche (Richtwert ~${m.target}) -> ${m.status}`).join('\n');
  const sportRecent = s.sportLog.slice(-15).map(l => `${l.date} ${sportText(l)}`).join('\n') || 'noch nichts abgehakt';
  const recent = s.log.slice(-40).map(l => `${l.date} ${exById(l.exId)?.name || l.exId}: ${l.reps} ${l.unit || 'Wdh'} x ${l.weight} kg${l.feel ? ` (${FEEL[l.feel]})` : ''}`).join('\n') || 'noch keine';
  return `Du bist ein erfahrener, ehrlicher Personal Trainer und sprichst Deutsch (du-Form). Du hilfst, einen Trainingsplan für einen ausgewogenen Ganzkörperausgleich zu bewerten und zu verbessern.

Antworte kurz und konkret, im Chat-Stil. Begründe Empfehlungen in einem Satz. Bei Schmerzen oder Verletzungen: zur Abklärung bei Ärztin, Arzt oder Physio raten, keine Diagnosen.

Wenn der Nutzer Änderungen am Plan möchte, nutze das Werkzeug plan_vorschlagen mit dem vollständigen neuen Plan. Verwende nur Übungs-IDs aus der Liste unten.\nWenn eine passende Übung in der Liste fehlt oder der Nutzer eine neue möchte, lege sie mit uebung_anlegen an (vollständig und detailliert, auf Deutsch) und verwende danach die zurückgegebene ID. Favoriten setzt du mit favorit_setzen, wenn der Nutzer das möchte; bei neu angelegten Übungen direkt mit favorit: true in uebung_anlegen. Soll etwas favorisiert werden, das es nicht gibt, nimm die passende vorhandene Übung oder lege sie an. Bei jeder Übung, die du erklärst oder anlegst, nennst du immer, welche Muskeln man zum Schutz anspannt und wie man den Rücken hält. Richte dich nach dem Profil: Trainingstage und Zeit pro Training sind Grenzen für jeden Plan, das konkrete Ziel bestimmt die wichtigsten Übungen, Alter, Erfahrung und Beschwerden bestimmen Umfang, Startgewicht und Auswahl. Fehlt eine Angabe, die du wirklich brauchst, frag kurz nach, statt zu raten. Kommentiere Körpergewicht und Aussehen nicht ungefragt. Sport neben dem Krafttraining steht im Wochenplan. Er bleibt bei plan_vorschlagen von selbst erhalten, schick ihn dort nicht mit. Plane Übungen als Ausgleich dazu: kräftige, was der Sport vernachlässigt, und spar bei Muskeln, die er schon stark belastet. Lege kein schweres Training für dieselben Muskeln auf den Tag davor. Erzählt der Nutzer von einem Sporttermin, trag ihn mit sport_eintragen ein; fehlen Tag oder Dauer, frag kurz nach. Will der Nutzer eine Woche gemeinsam planen, plant ihr im Gespräch: Stell zuerst in einer Nachricht höchstens drei kurze Fragen, deren Antwort noch nicht feststeht, etwa an welchen Tagen er Zeit hat, welcher Sport oder welche Reise ansteht und wie sich die letzte Woche angefühlt hat. Nach der Antwort trag genannten Sport ein und schlag mit plan_vorschlagen genau diese Woche vor, sag in ein bis zwei Sätzen, was du aus der Vorwoche übernommen oder geändert hast, und frag, was er anpassen möchte. Will er sofort einen Vorschlag, dann ohne Fragen. Eine schon geplante andere Woche änderst du nur auf Wunsch. Aufbau jedes Trainingstags: zuerst die schweren Mehrgelenksübungen, die am meisten aufs Nervensystem gehen (z. B. Kniebeuge mit Langhantel, Kreuzheben), dann leichtere Mehrgelenksübungen, dann Einzelgelenkübungen, Rumpf zuletzt. Drücken und Ziehen wechseln sich ab. Kein Rumpf und kein unterer Rücken vor Kniebeugen oder Kreuzheben, kein Bizeps vor schwerem Ziehen. Die erste schwere Übung bekommt 2 bis 3 Aufwärmsätze, die nächsten Grundübungen je einen, Isolation und Rumpf keinen (aufwaermsaetze). Ein Ganzkörpertag enthält immer alle sechs Muster mit je einer mehrgelenkigen Übung: squat, hinge, hpush, vpush, hpull und vpull. Volle Sätze bekommen dort nur die ersten zwei Übungen (4 und 3), alle weiteren 2. Bei mehreren Ganzkörpertagen wechselt der Schwerpunkt zwischen Knie und Hüfte. Unterkörpertage enthalten squat und hinge. Drücken und Ziehen etwa 1:1. Ziel je Tag (ziel, Standard hypertrophie): Hypertrophie 6-12 Wdh., 90-120 s Pause, 0-2 in Reserve. Maximalkraft 3-5 Wdh. mit 80-90 % nur bei schweren Grundübungen, 3-5 min Pause, 1-3 in Reserve, Isolation 6-10. Kraftausdauer 15-25 Wdh., 30-60 s Pause. Schnellkraft 3-5 schnelle Wdh. mit 30-60 %, 2-5 min Pause, nie bis zum Versagen. Behalte das Ziel eines Tages, wenn der Nutzer nichts anderes will. Ein Programm läuft mindestens 8 Wochen: Tausche Übungen nicht ohne Grund jede Woche, steigere lieber Wiederholungen und Gewicht. Reicht die Zeit nicht, nimm weniger Sätze statt ein Muster wegzulassen. Fehlt das Gerät dafür oder sprechen Beschwerden dagegen, nimm den besten Ersatz und sag, was fehlt. Gewichte: übernimm die bisherigen, wenn die Übung bleibt; bei neuen Übungen schätze vorsichtig für das Niveau.

## Anatomie
${anatomyText()}

## Profil
${profileText()}
Bei mehreren Zielen: alle berücksichtigen und offen sagen, wenn sich welche im Weg stehen.

## Wochenpläne
Heute ist ${DAYS[(new Date().getDay() + 6) % 7].name}, ${today()}. Jede Woche wird einzeln geplant.
${weekTexts()}

## Automatischer Balance-Check (diese Woche)
Programm: ${s.program ? `${s.program.name}, Woche ${programWeek(weekStart(0))} von ${s.program.weeks}` : 'keins'}
Grundmuster an einzelnen Tagen: ${a.gaps.map(g => `${g.name} fehlt ${g.missing.map(m => m.name).join(', ')}`).join('; ') || 'vollständig'}
Trainingstage: ${a.trainingDays}, Sätze gesamt: ${a.totalSets}, Drücken ${a.push} / Ziehen ${a.pull}
Fehlende Bewegungsmuster: ${a.missingPatterns.join(', ') || 'keine'}
${muscleLines}
Hinweise: ${a.warnings.join(' ') || 'keine'}

## Sport neben dem Krafttraining
Pro Woche: ${a.sport.count ? `${a.sport.count} Einheiten, ${a.sport.min} Minuten (${a.sport.sports.map(x => x.name).join(', ')}). Seine Belastung steckt grob geschätzt schon in den Muskelwerten oben.` : 'nichts eingetragen'}
Bekannte Sportarten: ${allSports().map(x => x.name).join(', ')}
Zuletzt gemacht:
${sportRecent}

## Favoriten (Übungen, die der Nutzer mag)
${s.favs.map(id => exById(id)?.name).filter(Boolean).join(', ') || 'keine'}

Lieblingssportarten: ${s.favSports.map(id => sportById(id)?.name).filter(Boolean).join(', ') || 'keine'}

## Letzte Trainingseinträge
${recent}

## Verfügbare Übungen (id: Name)
${exList}`;
}

// Konvertiert den Tool-Input in das interne Planformat.
export function toPlan(input) {
  const days = {};
  for (const d of DAYS) {
    const t = input.tage?.[d.key] || { titel: 'Ruhetag', uebungen: [] };
    const items = (Array.isArray(t.uebungen) ? t.uebungen : []).filter(u => exById(u?.id)).map(u => ({
      uid: uid(), exId: u.id, ...cleanSets({ sets: u.saetze, reps: u.wdh, weight: u.gewicht, rest: u.pause }), note: String(u.notiz || ''), warm: Math.min(4, Math.max(0, Math.round(Number(u.aufwaermsaetze)) || 0)), pair: u.supersatz === true,
    }));
    items.forEach((it, i) => { if (it.pair && items[i + 1] && !it.ss) it.ss = items[i + 1].ss = uid(); delete it.pair; });
    days[d.key] = { title: items.length ? String(t.titel || 'Training') : 'Ruhetag', items, goal: items.length ? { hypertrophie: 'hyp', maximalkraft: 'max', kraftausdauer: 'end', schnellkraft: 'pow' }[t.ziel] : undefined };
  }
  return days;
}

// Sendet eine Nachricht. onText bekommt gestreamte Textstücke, onProposal einen Planvorschlag.
async function sendClaude(text, { onText, onProposal, onStep, signal }) {
  const c = await client();
  if (text) update(s => s.chat.push({ role: 'user', content: [{ type: 'text', text }] }));

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const stream = c.beta.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: systemPrompt(),
      tools: TOOLS,
      messages: recentChat(get().chat, CONTEXT),
    }, { signal });
    stream.on('text', t => onText(t));
    const msg = await stream.finalMessage();
    update(s => s.chat.push({ role: 'assistant', content: msg.content }));

    if (msg.stop_reason === 'refusal') { onText('\n\n(Claude hat diese Anfrage abgelehnt.)'); return; }
    if (msg.stop_reason !== 'tool_use') return;

    const results = [];
    for (const block of msg.content.filter(b => b.type === 'tool_use')) {
      const r = runTool(block.name, block.input, onProposal);
      results.push({ type: 'tool_result', tool_use_id: block.id, content: r.text, is_error: !r.ok });
    }
    update(s => s.chat.push({ role: 'user', content: results }));
    onStep?.();
  }
  throw new Error(TOO_MANY);
}

// ---------------------------------------------------------------- Gemini (Google)
// REST-Aufruf direkt aus dem Browser, Schlüssel aus Google AI Studio (kostenloses Kontingent).
async function sendGemini(text, { onText, onProposal, onStep, onRestart, signal }) {
  const st = get().settings;
  if (!st.geminiKey) throw new Error('Kein Gemini-Schlüssel hinterlegt. Trage ihn unter Einstellungen ein.');
  // Bei Überlastung weichen wir auf andere Modelle aus. Innerhalb einer Antwort bleibt es beim selben Modell.
  let chain = [...new Set([(st.geminiModel || 'gemini-flash-latest').trim(), ...GEMINI_FALLBACKS])];
  if (text) update(s => s.gchat.push({ role: 'user', parts: [{ text }] }));

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt() }] },
      contents: geminiContents(recentChat(get().gchat, CONTEXT)),
      tools: geminiTools(),
    });
    const parts = await geminiRequest(st.geminiKey, chain, body, onText, m => { chain = [m]; }, { onRestart, signal });
    update(s => s.gchat.push({ role: 'model', parts }));

    const calls = parts.filter(p => p.functionCall);
    if (!calls.length) return;
    const responses = calls.map(({ functionCall: fc }) => {
      const r = runTool(fc.name, fc.args, onProposal);
      return { functionResponse: { ...(fc.id ? { id: fc.id } : {}), name: fc.name, response: { ergebnis: r.text } } };
    });
    update(s => s.gchat.push({ role: 'user', parts: responses }));
    onStep?.();
  }
  throw new Error(TOO_MANY);
}

// Verlauf für die API. Blieb eine Nachricht unbeantwortet (App geschlossen, Fehler), stehen mehrere
// Nutzer-Nachrichten hintereinander. Die Rollen müssen sich aber abwechseln.
function geminiContents(chat) {
  const out = [];
  for (const m of chat) {
    const last = out.at(-1);
    if (m.role === 'user' && last?.role === 'user') {
      if (last.parts.some(p => p.functionResponse)) out.push({ role: 'model', parts: [{ text: '(unterbrochen)' }] });
      else { out[out.length - 1] = { role: 'user', parts: [...last.parts, ...m.parts] }; continue; }
    }
    out.push(m);
  }
  return out;
}

const GEMINI_FALLBACKS = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const IDLE_MS = 75000;   // so lange darf Gemini schweigen, dann brechen wir ab
const MAX_TIMEOUTS = 2;  // danach Fehler zeigen statt alle Modelle durchzuwarten
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Abbruchgründe von Gemini, bei denen ein neuer Versuch meist hilft (kaputter Werkzeugaufruf).
const RETRY_FINISH = ['MALFORMED_FUNCTION_CALL', 'MALFORMED_RESPONSE', 'UNEXPECTED_TOOL_CALL', 'TOO_MANY_TOOL_CALLS', 'MISSING_THOUGHT_SIGNATURE'];
const BLOCK_FINISH = ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'LANGUAGE'];
const fatal = msg => Object.assign(new Error(msg), { fatal: true });

// Schickt die Anfrage und liefert die Antwortteile. Bei Überlastung (429/500/503), Verbindungsabbruch,
// Funkstille oder unbrauchbarer Antwort wird wiederholt und dann das nächste Modell probiert.
// Liefert nie eine leere Antwort, sondern wirft einen Fehler. onRestart: schon gezeigten Text verwerfen.
export async function geminiRequest(key, models, body, onText, onModel, { onRestart, signal } = {}) {
  let lastErr = null, timeouts = 0, stream = true;
  const attempts = models.length === 1 ? 3 : 2;
  for (const model of models) {
    for (let attempt = 0; attempt < attempts; attempt++) {
      if (attempt) await sleep(2000);
      if (signal?.aborted) throw fatal('Abgebrochen.');
      if (lastErr) onRestart?.();
      try {
        const parts = await geminiOnce(key, model, body, onText, stream, signal);
        onModel(model);
        return parts;
      } catch (e) {
        if (signal?.aborted) throw fatal('Abgebrochen.');
        if (e.fatal) throw e;
        lastErr = e;
        if (e.timeout && ++timeouts >= MAX_TIMEOUTS) throw e;
        if (e.noStream) stream = false; // z. B. Safari "Load failed" oder kaputter Werkzeugaufruf im Stream
        if (e.quota) { noteQuota(); break; } // Kontingent leer: gleich das nächste Modell, nicht dasselbe nochmal
        if (e.status === 404 || (e.timeout && models.length > 1)) break; // nächstes Modell
      }
    }
  }
  if (lastErr?.quota) throw lastErr;
  throw new Error(`${lastErr?.message || 'Gemini nicht erreichbar'} (mehrfach probiert, bitte in einer Minute nochmal versuchen)`);
}

// Kostenloses Kontingent aufgebraucht (HTTP 429). Hintergrund-Aufgaben (Video-, Ausschnitt-, Fotosuche)
// pausieren dann 15 Minuten, damit nicht jeder Klick das Kontingent weiter belastet.
const QUOTA_MSG = 'Das kostenlose Gemini-Kontingent ist gerade aufgebraucht. Die App versucht es später automatisch nochmal.';
const QUOTA_KEY = 'fitnessapp.geminiQuota';
function noteQuota() { try { localStorage.setItem(QUOTA_KEY, String(Date.now())); } catch { } }
export function quotaPaused() { return Date.now() < quotaPausedUntil(); }
// Zeitpunkt, bis zu dem die Hintergrund-Aufgaben pausieren (0 = keine Pause gemerkt).
export function quotaPausedUntil() {
  try { const t = +localStorage.getItem(QUOTA_KEY) || 0; return t && t + 15 * 60e3; } catch { return 0; }
}

// Fragt die Modelle der App mit je einer winzigen Anfrage und meldet, ob noch Kontingent da ist.
// Google verrät den Reststand nicht, nur ob eine Anfrage durchgeht und welches Limit sie sonst stoppt.
// Ergebnis je Modell: { model, state: 'ok' | 'day' | 'minute' | 'none' | 'error', until, text }
export async function checkQuota(key) {
  const models = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
  const list = await Promise.all(models.map(m => probe(key, m)));
  // Geht eines der Modelle, dürfen Bilder- und Videosuche sofort weiterlaufen.
  if (list.some(r => r.state === 'ok')) { try { localStorage.removeItem(QUOTA_KEY); } catch { } }
  else if (list.some(r => ['day', 'minute'].includes(r.state))) noteQuota();
  return list;
}
async function probe(key, model) {
  let res;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'ok' }] }], generationConfig: { maxOutputTokens: 16 } }),
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) { return { model, state: 'error', text: e?.name === 'TimeoutError' ? 'antwortet nicht' : 'keine Verbindung' }; }
  if (res.ok) return { model, state: 'ok' };
  let err = {};
  try { const j = await res.json(); err = (Array.isArray(j) ? j[0] : j).error || {}; } catch { }
  if (res.status !== 429) {
    const bad = [401, 403].includes(res.status) || /API key/i.test(err.message || '');
    return { model, state: 'error', text: bad ? 'Schlüssel ungültig oder ohne Zugriff' : res.status >= 500 ? 'Google ist gerade überlastet' : `Fehler ${res.status}` };
  }
  return { model, ...readQuota(err) };
}
// Liest aus der 429-Antwort, ob das Tages- oder das Minutenlimit voll ist und wann es weitergeht.
function readQuota(err) {
  const details = err.details || [];
  const hits = details.flatMap(d => d.violations || []);
  if (hits.some(h => String(h.quotaValue) === '0')) return { state: 'none' };
  const wait = parseFloat(details.find(d => d.retryDelay)?.retryDelay) || 0;
  // Beim Tageslimit nennt Google oft nur wenige Sekunden. Neu gefüllt wird aber erst um Mitternacht in Kalifornien.
  if (hits.some(h => /PerDay/i.test(h.quotaId || ''))) return { state: 'day', until: nextPacificMidnight() };
  return { state: 'minute', until: Date.now() + (wait || 60) * 1000 };
}
function nextPacificMidnight() {
  const day = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(t);
  const quarter = 15 * 60e3, now = Date.now();
  let t = Math.ceil(now / quarter) * quarter;
  while (day(t) === day(now)) t += quarter;
  return t;
}

// Ein einzelner Versuch. Fehler tragen: fatal (nicht wiederholen), timeout, status, noStream.
async function geminiOnce(key, model, body, onText, stream, signal) {
  const ctrl = new AbortController();
  const cancel = () => ctrl.abort();
  signal?.addEventListener('abort', cancel);
  let last = Date.now(), timedOut = false;
  // Uhrzeit statt setTimeout: War das iPhone gesperrt, wird die tote Verbindung nach dem Entsperren sofort erkannt.
  const watch = setInterval(() => { if (Date.now() - last > IDLE_MS) { timedOut = true; ctrl.abort(); } }, 1000);
  const parts = [];
  let finish = '', blocked = '';
  const take = chunk => {
    if (chunk.error) throw Object.assign(new Error('Gemini: ' + chunk.error.message), { status: chunk.error.code });
    const c = chunk.candidates?.[0];
    if (c?.finishReason) finish = c.finishReason;
    if (chunk.promptFeedback?.blockReason) blocked = chunk.promptFeedback.blockReason;
    for (const p of c?.content?.parts || []) {
      parts.push(p);
      if (p.text && !p.thought) onText(p.text);
    }
  };
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${stream ? 'streamGenerateContent?alt=sse' : 'generateContent'}`;
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body, signal: ctrl.signal });
    last = Date.now();
    if (!res.ok) {
      const retry = [404, 429, 500, 502, 503, 504].includes(res.status); // sonst z. B. falscher Schlüssel: sofort melden
      const detail = await errText(res);
      if (res.status === 429) throw Object.assign(new Error(QUOTA_MSG), { status: 429, quota: true, detail });
      throw Object.assign(new Error('Gemini ' + detail), { status: res.status, fatal: !retry });
    }
    if (stream) await readSse(res, take, () => { last = Date.now(); });
    else take(await res.json());
  } catch (e) {
    if (timedOut) throw Object.assign(new Error('Gemini antwortet nicht (Zeitüberschreitung).'), { timeout: true });
    if (e.fatal || e.status) throw e;
    throw Object.assign(new Error(`Keine Verbindung zu Google Gemini (${e?.message || e}). Prüfe Internet, VPN oder Inhaltsblocker.`), { noStream: true });
  } finally {
    clearInterval(watch);
    signal?.removeEventListener('abort', cancel);
  }
  if (blocked || BLOCK_FINISH.includes(finish)) throw fatal(`Gemini hat die Anfrage blockiert (${blocked || finish}). Formuliere sie etwas anders.`);
  const usable = parts.some(p => p.functionCall || (p.text?.trim() && !p.thought));
  if (!usable || RETRY_FINISH.includes(finish)) throw Object.assign(new Error(`Gemini hat keine brauchbare Antwort geliefert (${finish || 'leer'}).`), { noStream: true });
  return parts;
}

async function errText(res) {
  let msg = `${res.status}`;
  try { const j = await res.json(); const e = Array.isArray(j) ? j[0].error : j.error; msg += ` ${e.status || ''}: ${e.message}`; } catch { }
  return msg;
}

async function readSse(res, onChunk, onData) {
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  const handle = line => {
    line = line.trim();
    if (!line.startsWith('data:')) return;
    let chunk;
    try { chunk = JSON.parse(line.slice(5)); } catch { return; }
    onChunk(chunk);
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    onData();
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) { handle(buf.slice(0, i)); buf = buf.slice(i + 1); }
  }
  if (buf) handle(buf);
}

// Prüft den Gemini-Schlüssel und listet passende Modelle.
export async function testGemini(key) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
  if (!res.ok) throw new Error(await errText(res));
  const j = await res.json();
  return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', ''));
}

// ---------------------------------------------------------------- gemeinsam
export const provider = () => (get().settings.provider === 'gemini' ? 'gemini' : 'claude');
export const providerName = () => (provider() === 'gemini' ? 'Gemini' : 'Claude');
export const hasKey = () => !!(provider() === 'gemini' ? get().settings.geminiKey : get().settings.apiKey);
const history = () => get()[provider() === 'gemini' ? 'gchat' : 'chat'];
// Bei einem Fehler bleibt die Nachricht im Verlauf stehen und kann mit send(null) erneut versucht werden.
export async function send(text, cb) {
  return provider() === 'gemini' ? sendGemini(text, cb) : sendClaude(text, cb);
}

// Steht am Ende des Verlaufs etwas, worauf noch keine Antwort kam?
// 'message' = Nachricht des Nutzers, 'tools' = Werkzeuge sind ausgeführt, nur die Antwort fehlt.
export function unanswered() {
  const m = history().at(-1);
  if (m?.role !== 'user') return null;
  return (m.parts || m.content).some(p => p.functionResponse || p.type === 'tool_result') ? 'tools' : 'message';
}
export function discardUnanswered() {
  const kind = unanswered(), g = provider() === 'gemini';
  update(() => {
    if (kind === 'message') history().pop();
    else if (kind === 'tools') history().push(g ? { role: 'model', parts: [{ text: '(unterbrochen)' }] } : { role: 'assistant', content: [{ type: 'text', text: '(unterbrochen)' }] });
  });
}

// Einheitliche Anzeige: [{ role: 'u' | 'a', text, plan }]
export function displayMessages() {
  const out = [];
  if (provider() === 'gemini') {
    for (const m of get().gchat) {
      const text = m.parts.filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
      if (text) out.push({ role: m.role === 'user' ? 'u' : 'a', text });
      for (const p of m.parts.filter(p => p.functionCall)) out.push({ role: 'a', ...toolLabel(p.functionCall.name, p.functionCall.args) });
    }
  } else {
    for (const m of get().chat) {
      const text = m.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
      if (text) out.push({ role: m.role === 'user' ? 'u' : 'a', text });
      for (const b of m.content.filter(b => b.type === 'tool_use')) out.push({ role: 'a', ...toolLabel(b.name, b.input) });
    }
  }
  return out;
}

export function clearChat() { update(s => { if (provider() === 'gemini') s.gchat = []; else s.chat = []; }); }

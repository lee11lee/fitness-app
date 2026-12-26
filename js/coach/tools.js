// Werkzeuge, mit denen der Coach etwas in der App tun kann. Jedes hat eine Beschreibung für das Modell (name, description,
// input_schema), eine Funktion run(args, onProposal), die { ok, text } für das Modell liefert, und eine Zeile für den Chat (label).
import { update, allExercises, exById, isFav } from '../store.js';
import { dayDate, keepPreview, shownDays, weekDays, weekStart } from '../weeks.js';
import { needsNoGear } from '../alternatives.js';
import { smallestStep } from '../progress.js';
import { DAYS, dayWithDate, isPast, today } from '../dates.js';
import { uid, cleanDay, cleanExercise, cleanSets, cleanSport } from '../validate.js';
import { MUSCLES, PATTERNS, GROUPS } from '../exercises.js';
import { count } from '../format.js';
import { LEVELS, findSport, newSport, sportById } from '../sports.js';

// Name der Woche für das Modell -> Abstand zur laufenden Woche
export const WEEKS = { diese: 0, naechste: 1, uebernaechste: 2, in_3_wochen: 3, in_4_wochen: 4, in_5_wochen: 5, in_6_wochen: 6, in_7_wochen: 7 };
const WEEK_PARAM = { type: 'string', enum: Object.keys(WEEKS), description: 'Für welche Woche. Jede Woche hat einen eigenen Plan.' };
// Montag der Woche, die der Coach nennt
const startOf = week => weekStart(WEEKS[week] ?? 0);
const MUSCLE_KEYS = Object.keys(MUSCLES);
// Liste oder leere Liste, falls das Modell etwas anderes schickt
const list = value => (Array.isArray(value) ? value : []);
// Rückmeldung an das Modell: hat geklappt
const done = text => ({ ok: true, text });
// Rückmeldung an das Modell: ging nicht, mit Grund
const failed = text => ({ ok: false, text });

// ---------------------------------------------------------------- Plan vorschlagen
const GOAL_KEYS = { hypertrophie: 'hyp', maximalkraft: 'max', kraftausdauer: 'end', schnellkraft: 'pow' };

// Gewicht für eine leichtere oder schwerere Woche, auf den kleinsten Sprung der Übung gerundet
function scaledWeight(exId, weight, percent) {
  if (!(weight > 0) || percent === 100) return weight;
  const step = smallestStep(exById(exId), weight);
  return Math.max(step, Math.round((weight * percent) / 100 / step) * step);
}

// Titel eines Tages ohne Übungen: ein eigener Name wie „Physio“ bleibt, alles wie „Ruhe“ oder „Pause“ heißt Ruhetag
function restTitle(title) {
  const name = String(title || '').trim();
  return !name || /^(ruhe|pause|frei\b|rest\b)/i.test(name) ? 'Ruhetag' : name.slice(0, 80);
}

// Übung zu dem, was das Modell als ID schickt. Legt es Übung und Plan in einer Antwort an, kennt es die neue ID noch nicht und nennt den Namen
function findExercise(idOrName) {
  const name = String(idOrName ?? '').trim().toLowerCase();
  return exById(idOrName) || allExercises().find(ex => ex.name.toLowerCase() === name);
}

// Wandelt den vorgeschlagenen Tag in das Format der App um. Alle Übungen darin müssen bekannt sein. percent, extraSets: Anpassung für diese Woche
function toDay(day, percent, extraSets) {
  const wanted = list(day.uebungen).map(x => ({ ...x, id: findExercise(x.id).id }));
  if (!wanted.length) return { title: restTitle(day.titel), items: [], goal: undefined };
  const { title, goal, items } = cleanDay({
    title: String(day.titel || 'Training'),
    goal: GOAL_KEYS[day.ziel],
    items: wanted.map(x => {
      const values = cleanSets({ sets: x.saetze, reps: x.wdh, weight: x.gewicht, rest: x.pause });
      return {
        exId: x.id,
        ...values,
        sets: values.sets + extraSets, // cleanDay hält die Grenzen ein
        weight: scaledWeight(x.id, values.weight, percent),
        note: x.notiz,
        warm: x.aufwaermsaetze,
      };
    }),
  });
  // Supersatz: eine Übung und die nächste bekommen dieselbe Kennung
  items.forEach((it, i) => {
    if (wanted[i].supersatz === true && items[i + 1] && !it.ss) it.ss = items[i + 1].ss = uid();
  });
  return { title, items, goal };
}

// Zahl zwischen min und max, sonst fallback
const between = (value, min, max, fallback) => (Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback);
// Gewünschte Wochen: [{ name, percent, extraSets }], jede nur einmal
function wantedWeeks({ wochen, woche }) {
  const entries = list(wochen).length ? wochen : [woche || 'diese'];
  const byName = new Map();
  for (const entry of entries) {
    const { woche: name, gewicht_prozent, saetze_plus } = typeof entry === 'string' ? { woche: entry } : entry || {};
    byName.set(name, { name, percent: between(gewicht_prozent, 30, 130, 100), extraSets: Math.round(between(saetze_plus, -3, 3, 0)) });
  }
  return [...byName.values()];
}

const planTool = {
  name: 'plan_vorschlagen',
  description: 'Schlägt den Plan für eine oder mehrere der acht Wochen vor. Gilt derselbe Plan in mehreren Wochen, einmal mit allen Wochen aufrufen; unterscheiden sich die Übungen oder Wiederholungen, je Abschnitt einmal aufrufen. Alle Vorschläge sammeln sich, der Nutzer sieht sie und übernimmt sie zusammen. Ein neuer Vorschlag ersetzt den offenen für dieselbe Woche. Nur verwenden, wenn der Nutzer Änderungen möchte oder zustimmt. Nur die Tage schicken, die sich ändern, jeden davon mit allen Übungen, auch den bisherigen, die bleiben sollen. Soll nur etwas dazukommen, am Tag ergaenzen: true setzen und nur die neuen Übungen schicken. Tage, die fehlen, bleiben, wie sie sind, ebenso vergangene Tage und alles schon Abgehakte. Eine leere Liste macht einen Tag zum Ruhetag. Neue Übungen vorher mit uebung_anlegen anlegen.',
  input_schema: {
    type: 'object',
    properties: {
      wochen: {
        type: 'array',
        description: 'Alle Wochen, für die dieser Plan gilt.',
        items: {
          type: 'object',
          properties: {
            woche: WEEK_PARAM,
            gewicht_prozent: { type: 'integer', description: 'Gewichte dieser Woche in Prozent der Angaben in tage, 30 bis 130, z. B. 60 für eine leichte Woche. Ohne Angabe 100.' },
            saetze_plus: { type: 'integer', description: 'So viele Sätze je Übung mehr oder (negativ) weniger als in tage, -3 bis 3. Ohne Angabe 0.' },
          },
          required: ['woche'],
        },
      },
      dauerhaft: { type: 'boolean', description: 'true = spätere, noch nicht angelegte Wochen des Programms bauen auf diesem Plan auf. false = einmalige Ausnahme (Urlaub, leichte Woche), danach geht es weiter wie bisher.' },
      zusammenfassung: { type: 'string', description: 'Kurz, was sich ändert und warum.' },
      tage: {
        type: 'object',
        description: 'Schlüssel: mo, di, mi, do, fr, sa, so. Nur Tage, die sich ändern.',
        properties: Object.fromEntries(DAYS.map(d => [d.key, {
          type: 'object',
          properties: {
            titel: { type: 'string', description: 'Name des Tages, z. B. "Rücken fit" oder "Physio". Eigene Namen des Nutzers behalten.' },
            ziel: { type: 'string', enum: ['hypertrophie', 'maximalkraft', 'kraftausdauer', 'schnellkraft'], description: 'Trainingsziel des Tages. Bei Yoga und Beweglichkeit weglassen.' },
            ergaenzen: { type: 'boolean', description: 'true = die Übungen kommen zu denen dazu, die an dem Tag schon stehen. false = sie ersetzen sie.' },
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
      },
    },
    required: ['wochen', 'dauerhaft', 'zusammenfassung', 'tage'],
  },

  // Zeigt den Vorschlag an, übernommen wird er erst per Knopf
  run(args, onProposal) {
    if (!args.tage) return failed('Ungültiger Plan, Feld tage fehlt.');
    const changed = DAYS.map(d => d.key).filter(key => args.tage[key]);
    if (!changed.length) return failed('In tage steht kein Wochentag. Erlaubt sind: mo, di, mi, do, fr, sa, so.');
    // Lieber gar kein Vorschlag als einer, in dem Übungen fehlen: Der Nutzer würde ihn übernehmen und sie im Plan vermissen
    const unknown = changed.flatMap(key => list(args.tage[key].uebungen).map(x => x?.id)).filter(id => !findExercise(id));
    if (unknown.length) return failed(`Kein Vorschlag angezeigt, diese Übungen gibt es nicht: ${unknown.join(', ')}. Nimm IDs aus der Liste oder lege sie mit uebung_anlegen an und schick den Vorschlag dann noch einmal.`);
    const targets = wantedWeeks(args);
    const wrong = targets.filter(({ name }) => !Object.hasOwn(WEEKS, name));
    if (wrong.length) return failed(`Unbekannte Woche. Erlaubt sind: ${Object.keys(WEEKS).join(', ')}`);
    // Vergangenes bleibt, wie es war
    const open = targets.map(target => ({ ...target, start: startOf(target.name) }))
      .map(target => ({ ...target, keys: changed.filter(key => !isPast(dayDate(key, target.start))) }))
      .filter(({ keys }) => keys.length);
    if (!open.length) return failed(`Kein Vorschlag angezeigt, diese Tage sind schon vorbei. Heute ist ${dayWithDate(today())}.`);
    const summary = String(args.zusammenfassung || '');
    for (const { start, keys, percent, extraSets } of open) {
      const days = Object.fromEntries(keys.map(key => [key, { ...toDay(args.tage[key], percent, extraSets), ...(args.tage[key].ergaenzen === true && { add: true }) }]));
      onProposal({ summary, days, start, once: args.dauerhaft === false });
    }
    const dates = open.flatMap(({ start, keys }) => keys.map(key => dayWithDate(dayDate(key, start))));
    return done(`Vorschlag wurde dem Nutzer mit einem Übernehmen-Button angezeigt, für: ${dates.join('; ')}. Stimmt ein Tag nicht, schick ihn sofort richtig noch einmal. Erst wenn er darauf tippt, steht er im Plan.`);
  },
  label: args => ({ plan: args.zusammenfassung || '' }),
};

// ---------------------------------------------------------------- Tag benennen
const nameTool = {
  name: 'tag_benennen',
  description: 'Gibt einem Wochentag im Plan einen Namen, z. B. "Rücken fit" oder "Physio", auch Tagen ohne Übungen. Gilt sofort, Übungen und Sport bleiben unverändert. Nur nutzen, wenn der Nutzer das möchte.',
  input_schema: {
    type: 'object',
    properties: {
      wochen: { type: 'array', items: WEEK_PARAM, description: 'In welchen Wochen. Soll der Name immer gelten, alle acht nennen.' },
      tag: { type: 'string', enum: DAYS.map(d => d.key) },
      name: { type: 'string', description: 'Kurzer Name, höchstens 40 Zeichen. "Ruhetag" entfernt den eigenen Namen an einem Tag ohne Übungen.' },
    },
    required: ['wochen', 'tag', 'name'],
  },

  // Benennt den Tag in allen genannten Wochen, früheste zuerst
  run(args) {
    const day = DAYS.find(d => d.key === args.tag);
    const name = String(args.name || '').trim().slice(0, 40);
    const offsets = [...new Set(list(args.wochen))].map(week => (Object.hasOwn(WEEKS, week) ? WEEKS[week] : -1)).sort((a, b) => a - b);
    if (!day || !name) return failed('Tag oder Name fehlt.');
    if (!offsets.length || offsets[0] < 0) return failed(`Unbekannte Woche. Erlaubt sind: ${Object.keys(WEEKS).join(', ')}`);
    for (const start of offsets.map(weekOffset => weekStart(weekOffset))) {
      if (shownDays(start)[day.key].title === name) continue; // Programmwochen übernehmen den Namen schon aus der Woche davor
      keepPreview(start);
      update(() => { weekDays(start)[day.key].title = name; });
    }
    return done(`${day.name} heißt jetzt „${name}“ (${count(offsets.length, 'Woche', 'Wochen')}).`);
  },
  // Zeile im Chat
  label: args => ({ info: `${DAYS.find(d => d.key === args.tag)?.name || 'Tag'} benannt: ${args.name || ''}` }),
};

// ---------------------------------------------------------------- Übung anlegen
const exerciseTool = {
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

  // Legt die Übung geprüft in der Bibliothek an
  run(args) {
    if (!args.name) return failed('Name fehlt.');
    const favourite = args.favorit ? ', ist jetzt Favorit' : '';
    const existing = allExercises().find(ex => ex.name.toLowerCase() === args.name.toLowerCase());
    if (existing) {
      if (args.favorit && !isFav(existing.id)) update(s => s.favs.push(existing.id));
      return done(`Gibt es schon, ID: ${existing.id}${favourite}`);
    }
    // Falsche Muskeln, Muster und Gruppen sortiert cleanExercise aus
    const ex = cleanExercise({
      id: 'c_' + uid(),
      byCoach: true,
      name: args.name,
      en: args.name_englisch,
      equipment: args.ausruestung,
      level: args.niveau,
      pattern: args.muster,
      primary: args.hauptmuskeln,
      secondary: args.hilfsmuskeln,
      groups: [args.gruppe],
      tense: args.anspannen,
      back: args.ruecken,
      why: args.warum,
      setup: args.ausgangsposition,
      steps: args.schritte,
      cues: args.darauf_achten,
      mistakes: args.haeufige_fehler,
      audio: args.audio,
      video: '', // sucht die App, bevorzugt auf Lees Kanälen
      defaults: { sets: args.saetze, reps: args.wdh, weight: args.gewicht, rest: args.pause },
    });
    update(s => {
      s.custom.push(ex);
      if (args.favorit) s.favs.push(ex.id);
    });
    return done(`Angelegt mit ID: ${ex.id}${favourite}`);
  },
  label: args => ({ info: `Neue Übung angelegt${args.favorit ? ' und favorisiert' : ''}: ${args.name || ''}`, exName: args.name }),
};

// ---------------------------------------------------------------- Favorit
const favouriteTool = {
  name: 'favorit_setzen',
  description: 'Fügt eine Übung oder eine Sportart zu den Favoriten des Nutzers hinzu oder entfernt sie.',
  input_schema: {
    type: 'object',
    properties: { id: { type: 'string', description: 'Übungs-ID, bei Sport der Name aus den bekannten Sportarten' }, favorit: { type: 'boolean' } },
    required: ['id', 'favorit'],
  },

  // Setzt oder entfernt einen Favoriten, Übung oder Sportart
  run(args) {
    const ex = exById(args.id);
    const target = ex || findSport(args.id);
    if (!target) return failed(`Unbekannte ID ${args.id}`);
    const listName = ex ? 'favs' : 'favSports';
    update(s => {
      s[listName] = s[listName].filter(id => id !== target.id);
      if (args.favorit) s[listName].push(target.id);
    });
    return done('Erledigt.');
  },
  // Zeile im Chat
  label(args) {
    const name = exById(args.id)?.name || findSport(args.id)?.name || args.id;
    return { info: `${args.favorit ? '⭐ Zu Favoriten hinzugefügt' : 'Aus Favoriten entfernt'}: ${name}` };
  },
};

// ---------------------------------------------------------------- Sport
// Neue Sportart, die es in der Liste noch nicht gibt
function createSport(name, muscles) {
  const id = 's_' + uid();
  update(s => {
    s.sports.push({ id, name, muscles: list(muscles).filter(m => MUSCLE_KEYS.includes(m)) });
  });
  return sportById(id);
}

const sportTool = {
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

  // Trägt Sport in die Woche ein oder nimmt ihn heraus (0 Minuten)
  run(args) {
    const day = DAYS.find(d => d.key === args.tag);
    const name = String(args.sport || '').trim().slice(0, 60);
    if (!day || !name) return failed('Tag oder Sport fehlt.');
    const plan = weekDays(startOf(args.woche))[day.key];
    const known = findSport(name);
    const minutes = Number(args.minuten);
    if (!(minutes > 0)) {
      if (!plan.sport.some(a => a.id === known?.id)) return failed(`${name} steht am ${day.name} nicht im Plan.`);
      update(() => { plan.sport = plan.sport.filter(a => a.id !== known.id); });
      return done('Entfernt.');
    }
    const sport = known || createSport(name, args.hauptmuskeln);
    const level = Number(Object.keys(LEVELS).find(key => LEVELS[key] === args.intensitaet)) || 2;
    update(() => {
      const entry = cleanSport(newSport(sport.id, minutes, level));
      const i = plan.sport.findIndex(a => a.id === sport.id);
      if (i >= 0) plan.sport[i] = { ...entry, uid: plan.sport[i].uid };
      else plan.sport.push(entry);
    });
    return done(`Eingetragen: ${day.name}, ${sport.name}. Bezieh das ab jetzt in den Plan ein.`);
  },
  // Zeile im Chat
  label(args) {
    const day = DAYS.find(d => d.key === args.tag)?.name || '';
    return { info: `${Number(args.minuten) > 0 ? 'Sport eingetragen' : 'Sport entfernt'}: ${args.sport || ''}, ${day}` };
  },
};

// ---------------------------------------------------------------- Einzelne Übungen vorschlagen
const MAX_OFFERS = 4; // je Liste
const OFFER_LIST = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      id: { type: 'string', description: 'Übungs-ID aus der Liste im Systemprompt' },
      saetze: { type: 'integer' },
      wdh: { type: 'string', description: 'z. B. "8-10" oder "30 Sek"' },
      gewicht: { type: 'number', description: 'kg, 0 = Körpergewicht' },
      pause: { type: 'integer', description: 'Sekunden' },
      warum: { type: 'string', description: 'Höchstens 10 Wörter in Alltagssprache, was die Übung bringt.' },
    },
    required: ['id', 'saetze', 'wdh', 'gewicht', 'pause', 'warum'],
  },
};
// Bekannte Übungen einer Liste: [{ id, values, why }]. Ohne Geräte fällt weg, was doch ein Gerät braucht
function offersFrom(entries, withoutGear) {
  const fits = entry => {
    const ex = exById(entry?.id);
    return ex && (!withoutGear || needsNoGear(ex, true)); // Bei eigenen Übungen ist das Gerät oft unbekannt
  };
  const unique = list(entries).filter(fits).filter((entry, i, all) => all.findIndex(other => other.id === entry.id) === i);
  return unique.slice(0, MAX_OFFERS).map(entry => ({
    id: entry.id,
    values: cleanSets({ sets: entry.saetze, reps: entry.wdh, weight: withoutGear ? 0 : entry.gewicht, rest: entry.pause }),
    why: String(entry.warum || '').slice(0, 120),
  }));
}

const offerTool = {
  name: 'uebungen_vorschlagen',
  description: 'Zeigt dem Nutzer einzelne Übungen als Ergänzung zu seinem Plan, in zwei Listen: mit und ohne Geräte. Zu jeder gibt es einen Knopf, mit dem er sie selbst auf heute, morgen oder einen anderen Tag legt. Der übrige Plan bleibt unverändert.',
  input_schema: {
    type: 'object',
    properties: {
      mit_geraeten: { ...OFFER_LIST, description: 'Zwei bis vier Übungen mit Geräten, die der Nutzer laut Profil hat.' },
      ohne_geraete: { ...OFFER_LIST, description: 'Zwei bis vier Übungen nur mit dem eigenen Körper, höchstens mit Matte, Stuhl, Wand oder Treppenstufe. Keine Zusatzgewichte, auch keine Übung, bei der „Kurzhanteln oder Körpergewicht“ steht.' },
    },
    required: ['mit_geraeten', 'ohne_geraete'],
  },

  // Die Karte steht im Chatverlauf, gespeichert wird erst per Knopf
  run(args) {
    const { gear, bare } = this.label(args).offers;
    if (!gear.length && !bare.length) return failed('Keine der IDs passt. Nimm IDs aus der Liste der verfügbaren Übungen, unter ohne_geraete nur Übungen ohne Geräte.');
    const shown = [...gear, ...bare].map(({ id }) => id);
    const dropped = [...list(args.mit_geraeten), ...list(args.ohne_geraete)].map(entry => entry?.id).filter(id => !shown.includes(id));
    return done(`Dem Nutzer mit Knöpfen zum Eintragen angezeigt.${dropped.length ? ` Weggelassen (unbekannt, zu viele oder braucht Geräte): ${dropped.join(', ')}` : ''}`);
  },
  // Karte im Chat
  label: args => ({ offers: { gear: offersFrom(args.mit_geraeten, false), bare: offersFrom(args.ohne_geraete, true) } }),
};

// ---------------------------------------------------------------- Für die Gespräche
const TOOLS = [planTool, offerTool, nameTool, exerciseTool, favouriteTool, sportTool];
// Werkzeug zu dem Namen, den das Modell nennt
const toolByName = name => TOOLS.find(tool => tool.name === name);

// Beschreibungen im Format von Claude. Gemini nennt das Feld für die Parameter anders.
export const claudeTools = TOOLS.map(({ name, description, input_schema }) => ({ name, description, input_schema }));
export const geminiTools = [{
  functionDeclarations: TOOLS.map(({ name, description, input_schema }) => ({ name, description, parameters: input_schema })),
}];

// Führt ein Werkzeug aus. Unerwartete Argumente vom Modell dürfen den Chat nicht abbrechen: Der Fehler geht als Ergebnis zurück.
export function runTool(name, args, onProposal) {
  try {
    return toolByName(name)?.run(args || {}, onProposal) || failed('Unbekanntes Werkzeug');
  } catch (e) {
    console.error(e);
    return failed(`Fehler im Werkzeug: ${e?.message || e}`);
  }
}
// Anzeige eines Werkzeugaufrufs im Chat: { plan }, { offers } oder { info, exName }
export const toolLabel = (name, args) => toolByName(name)?.label(args || {}) || { info: name };

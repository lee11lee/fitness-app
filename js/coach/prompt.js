// Der Systemprompt: wer der Coach ist, wie er plant und was die App gerade über den Nutzer weiß
import { get, allExercises, exById } from '../store.js';
import { weekDays, weekStart, weekBefore, hasPlan, shownDay, programWeek, previewWeek, lastDays, nextDays } from '../weeks.js';
import { addDays, dayWithDate, keyOf, mondayOf, today, todayKey, trainDay } from '../dates.js';
import { itemStates, sportDone } from '../log.js';
import { todayItems } from '../today.js';
import { analyze, itemAsText, planAsText } from '../analysis.js';
import { muscleStates, weekRest } from '../recovery.js';
import { rateWeek } from '../rating.js';
import { MUSCLES } from '../exercises.js';
import { anatomyText } from '../anatomy-coach.js';
import { profileText } from '../profile.js';
import { allSports, dayTitle, sportById, sportText } from '../sports.js';
import { effortTxt, fmt, setTxt } from '../format.js';
import { isEven } from '../sides.js';
import { WEEKS } from './tools.js';
import { proposalsText } from './proposals.js';

const ROLE = 'Du bist ein erfahrener, ehrlicher Personal Trainer und sprichst Deutsch (du-Form). Du hilfst, einen ' +
    'Trainingsplan für einen ausgewogenen Ganzkörperausgleich zu bewerten und zu verbessern.';

const STYLE = 'Antworte kurz und konkret, im Chat-Stil. Begründe Empfehlungen in einem Satz. Bei Schmerzen oder Verletzungen: ' +
    'zur Abklärung bei Ärztin, Arzt oder Physio raten, keine Diagnosen.';

const PLAN_CHANGES = 'Wenn der Nutzer Änderungen am Plan möchte, nutze das Werkzeug plan_vorschlagen und schick darin nur die Tage, die sich ändern. ' +
    'Du kannst jede der acht Wochen ändern, auch alle auf einmal. ' +
    'Verwende nur Übungs-IDs aus der Liste unten.';

// Regeln für Übungen und Pläne, je Thema ein Absatz
const RULES = [
  // fehlende Übungen und Favoriten
  'Wenn eine passende Übung in der Liste fehlt oder der Nutzer eine neue möchte, lege sie mit uebung_anlegen an ' +
    '(vollständig und detailliert, auf Deutsch) und verwende danach die zurückgegebene ID. Favoriten setzt du mit ' +
    'favorit_setzen, wenn der Nutzer das möchte; bei neu angelegten Übungen direkt mit favorit: true in ' +
    'uebung_anlegen. Soll etwas favorisiert werden, das es nicht gibt, nimm die passende vorhandene Übung oder lege ' +
    'sie an.',
  // einzelne Übungen
  'Fragt der Nutzer nach einzelnen Übungen, die seinen Plan ergänzen, nutze sofort uebungen_vorschlagen, ohne ' +
    'Rückfragen und immer mit beiden Listen, mit und ohne Geräte. Ohne Geräte heißt: ' +
    'nur der eigene Körper, Boden, Wand oder Stuhl, nie ein Zusatzgewicht. Nimm, was der genannten Woche am meisten fehlt und ' +
    'noch nicht im Plan steht. Danach erklärst du in höchstens drei Sätzen in Alltagssprache, warum. Den Tag wählt der ' +
    'Nutzer mit den Knöpfen selbst. Soll sich mehr am Plan ändern, nimm plan_vorschlagen.',
  // Körperspannung
  'Bei jeder Übung, die du erklärst oder anlegst, nennst du immer, welche Muskeln man zum Schutz anspannt und wie ' +
    'man den Rücken hält.',
  // Profil
  'Richte dich nach dem Profil: Trainingstage und Zeit pro Training sind Grenzen für jeden Plan, das konkrete Ziel ' +
    'bestimmt die wichtigsten Übungen, Alter, Erfahrung und Beschwerden bestimmen Umfang, Startgewicht und Auswahl. ' +
    'Fehlt eine Angabe, die du wirklich brauchst, frag kurz nach, statt zu raten. Kommentiere Körpergewicht und ' +
    'Aussehen nicht ungefragt.',
  // Sport
  'Sport neben dem Krafttraining steht im Wochenplan. Er bleibt bei plan_vorschlagen von selbst erhalten, schick ' +
    'ihn dort nicht mit. Plane Übungen als Ausgleich dazu: kräftige, was der Sport vernachlässigt, und spar bei ' +
    'Muskeln, die er schon stark belastet. Lege kein schweres Training für dieselben Muskeln auf den Tag davor. ' +
    'Erzählt der Nutzer von einem Sporttermin, trag ihn mit sport_eintragen ein; fehlen Tag oder Dauer, frag kurz ' +
    'nach. Sauna ist Erholung und kein Training: Sie belastet keinen Muskel und braucht keinen Ausgleich.',
  // gemeinsam planen
  'Will der Nutzer eine Woche gemeinsam planen, plant ihr im Gespräch: Stell zuerst in einer Nachricht höchstens ' +
    'drei kurze Fragen, deren Antwort noch nicht feststeht, etwa an welchen Tagen er Zeit hat, welcher Sport oder ' +
    'welche Reise ansteht und wie sich die letzte Woche angefühlt hat. Nach der Antwort trag genannten Sport ein und ' +
    'schlag mit plan_vorschlagen genau diese Woche vor, sag in ein bis zwei Sätzen, was du aus der Vorwoche ' +
    'übernommen oder geändert hast, und frag, was er anpassen möchte. Will er sofort einen Vorschlag, dann ohne ' +
    'Fragen. Eine schon geplante andere Woche änderst du nur auf Wunsch.',
  // der richtige Tag
  'Setz Übungen genau auf den Tag, um den es geht. Sagt der Nutzer „heute“ oder „morgen“ oder geht es um etwas, das ' +
    'er heute gemacht hat, nimm Woche und Tag aus der Zeile „Heute ist“, nie einen anderen Tag. Willst du einen anderen ' +
    'empfehlen, frag zuerst. Geht es darum, was heute oder morgen dran ist, gilt nur, was am Ende der letzten Frage ' +
    'unter „HEUTE geplant“ und „MORGEN geplant“ steht, nicht der Verlauf, kein Vorschlag und keine andere Woche. Nenn in deiner Antwort den Tag mit Datum. Soll an einem Tag etwas dazukommen, nimm ' +
    'ergaenzen: true. Was schon abgehakt ist, bleibt immer stehen.',
  // beim Thema bleiben
  'Bleib beim Thema des Gesprächs. Was du vorgeschlagen hast und was der Nutzer damit gemacht hat, steht unter ' +
    '„Deine letzten Planvorschläge“, was wirklich im Plan steht, unter „Wochenpläne“. Sagt der Nutzer, dass etwas ' +
    'davon fehlt oder nicht übernommen wurde, vergleiche beides: Ist der Vorschlag offen, bitte ihn, auf ' +
    '„Übernehmen“ zu tippen. Fehlen Übungen im Plan, schick genau diesen Vorschlag noch einmal, mit denselben Übungen, ' +
    'Werten und demselben Tag. Ein anderer Plan kommt nur, wenn er einen anderen möchte. Bei Änderungswünschen ' +
    'ändere nur das Gewünschte und lass den Rest des Vorschlags stehen.',
  // mehrere Wochen
  'Geht es um mehrere Wochen oder das ganze Programm, nenne in plan_vorschlagen unter wochen jede betroffene Woche, ' +
    'auch die schon angelegten. Noch nicht angelegte Programmwochen entstehen montags aus der Woche davor mit den ' +
    'zuletzt benutzten Gewichten: Soll ein neuer Plan einfach weiterlaufen, reichen die erste Woche und die schon ' +
    'angelegten danach, mit dauerhaft: true. Will der Nutzer alle acht Wochen festlegen oder sollen sie sich ' +
    'unterscheiden, nenne alle. Leichtere und schwerere Wochen steuerst du mit gewicht_prozent und saetze_plus, eine ' +
    'leichte Woche nur auf Wunsch. Eine Ausnahme für einzelne Wochen bekommt dauerhaft: false.',
  // Namen der Tage
  'Will der Nutzer einen Tag nur umbenennen (z. B. „Rücken fit“, „Physio“), nimm tag_benennen statt plan_vorschlagen. ' +
    'Gib Tagen in Vorschlägen kurze, passende Namen und behalte die Namen, die schon im Plan stehen.',
  // Reihenfolge und Aufwärmsätze
  'Aufbau jedes Trainingstags: zuerst die schweren Mehrgelenksübungen, die am meisten aufs Nervensystem gehen (z. ' +
    'B. Kniebeuge mit Langhantel, Kreuzheben), dann leichtere Mehrgelenksübungen, dann Einzelgelenkübungen, Rumpf ' +
    'zuletzt. Drücken und Ziehen wechseln sich ab. Kein Rumpf und kein unterer Rücken vor Kniebeugen oder Kreuzheben, ' +
    'kein Bizeps vor schwerem Ziehen. Die erste schwere Übung bekommt 2 bis 3 Aufwärmsätze, die nächsten Grundübungen ' +
    'je einen, Isolation und Rumpf keinen (aufwaermsaetze).',
  // Grundmuster
  'Ein Ganzkörpertag enthält immer alle sechs Muster mit je einer mehrgelenkigen Übung: squat, hinge, hpush, vpush, ' +
    'hpull und vpull. Volle Sätze bekommen dort nur die ersten zwei Übungen (4 und 3), alle weiteren 2. Bei mehreren ' +
    'Ganzkörpertagen wechselt der Schwerpunkt zwischen Knie und Hüfte. Unterkörpertage enthalten squat und hinge. ' +
    'Drücken und Ziehen etwa 1:1.',
  // Trainingsziele
  'Ziel je Tag (ziel, Standard hypertrophie): Hypertrophie 6-12 Wdh., 90-120 s Pause, 0-2 in Reserve. Maximalkraft ' +
    '3-5 Wdh. mit 80-90 % nur bei schweren Grundübungen, 3-5 min Pause, 1-3 in Reserve, Isolation 6-10. Kraftausdauer ' +
    '15-25 Wdh., 30-60 s Pause. Schnellkraft 3-5 schnelle Wdh. mit 30-60 %, 2-5 min Pause, nie bis zum Versagen. ' +
    'Behalte das Ziel eines Tages, wenn der Nutzer nichts anderes will.',
  // Programm und Gewichte
  'Ein Programm läuft mindestens 8 Wochen: Tausche Übungen nicht ohne Grund jede Woche, steigere lieber ' +
    'Wiederholungen und Gewicht. Reicht die Zeit nicht, nimm weniger Sätze statt ein Muster wegzulassen. Fehlt das ' +
    'Gerät dafür oder sprechen Beschwerden dagegen, nimm den besten Ersatz und sag, was fehlt. Gewichte: übernimm die ' +
    'bisherigen, wenn die Übung bleibt; bei neuen Übungen schätze vorsichtig für das Niveau.',
].join(' ');

// ---------------------------------------------------------------- Aktueller Stand
// Verbindet Zeilen oder liefert den Ersatztext, wenn es keine gibt
const orNone = (lines, none, separator = '\n') => lines.join(separator) || none;
// Namen einer Liste, Unbekanntes fällt weg
const names = list => list.filter(Boolean).map(x => x.name);

// Alle Wochen als Text: die letzte als Vorlage, dann diese und die kommenden
function weekTexts() {
  const range = start => `${start} bis ${addDays(start, 6)}`;
  const content = (start, days) => {
    const preview = previewWeek(start);
    if (preview) return `noch nicht angelegt, entsteht montags von selbst aus der letzten geplanten Woche (Programm)${hasPlan(days) ? `. Mit dem, was schon eingetragen ist:\n${planAsText(preview, start)}` : ''}`;
    if (hasPlan(days)) return planAsText(days, start);
    return get().freeWeeks.includes(start) ? 'bleibt auf Wunsch des Nutzers ohne Training' : 'noch leer';
  };
  const last = weekBefore(weekStart(0));
  const texts = last ? [`### Letzter Plan davor (${range(last.of)})\n${planAsText(last.days, last.of)}`] : [];
  for (const [name, offset] of Object.entries(WEEKS)) {
    const start = weekStart(offset);
    texts.push(`### woche: ${name} (${range(start)})\n${content(start, weekDays(start))}`);
  }
  return texts.join('\n\n');
}

// Was an einem Tag dran ist, so wie es die App gerade zeigt
function dayPlanText(day, items) {
  const lines = [...day.sport.map(entry => `  - Sport: ${sportText(entry)}`), ...items.map(it => itemAsText(it))];
  return `${dayTitle(day)}${lines.length ? `\n${lines.join('\n')}` : ', keine Übungen'}`;
}
// Der Tag, der an einem Datum dran ist. Nachts am Montag gehört das Training noch zur alten Woche, das Datum schon zur neuen
const dayOn = date => shownDay(date) || { title: 'Ruhetag', items: [], sport: [] };
// Der Stand von heute, direkt bei der letzten Frage. Weiter oben im Verlauf kann „heute“ ein anderer Tag gewesen sein
export function nowText() {
  const day = dayOn(today());
  // „Heute wenig Zeit“ lässt Übungen aus, die haben dann null Sätze
  const items = today() === trainDay() ? todayItems(todayKey()).filter(it => Number(it.sets) > 0) : day.items;
  const next = dayOn(addDays(today(), 1));
  return `[Von der App, nicht vom Nutzer. Das ist der aktuelle Stand, er geht allem früher im Gespräch Gesagten vor.]
${todayText()}
HEUTE geplant: ${dayPlanText(day, items)}
MORGEN geplant: ${dayPlanText(next, next.items)}`;
}

// Heute und morgen so, wie plan_vorschlagen sie braucht, und was heute schon geschafft ist
function todayText() {
  const target = date => `woche: ${mondayOf(date) > weekStart(0) ? 'naechste' : 'diese'}, Tag: ${keyOf(date)}`;
  const day = dayOn(today());
  const done = [
    ...itemStates(day.items, today()).filter(x => x.done).map(x => `${exById(x.it.exId).name} (${x.done} ${x.done === 1 ? 'Satz' : 'Sätze'})`),
    ...day.sport.filter(entry => sportDone(entry, today())).map(sportText),
  ];
  const tomorrow = addDays(today(), 1);
  return `Heute ist ${dayWithDate(today())}, ${today()} (${target(today())}). Morgen ist ${dayWithDate(tomorrow)} (${target(tomorrow)}).
Heute schon abgehakt: ${orNone(done, 'nichts', ', ')}`;
}

// Balance-Check der nächsten sieben Tage in Worten. last: Ergebnis der letzten sieben
function balanceText(a, last, program) {
  const gaps = a.gaps.map(g => `${g.name} fehlt ${names(g.missing).join(', ')}`);
  const muscles = a.muscles.map(m => `${m.name}: ${fmt(m.sets)} Sätze/Woche (Richtwert ~${m.target}) -> ${m.status}`);
  return `Programm: ${program ? `${program.name}, Woche ${programWeek(weekStart(0))} von ${program.weeks}` : 'keins'}
Grundmuster an einzelnen Tagen: ${orNone(gaps, 'vollständig', '; ')}
Bewertung in der App (Einseitig, Lückenhaft, Solide, Rund): nächste 7 Tage nach Plan ${rateWeek(a)?.name || 'noch keine'}, letzte 7 Tage nach dem, was gemacht wurde, ${rateWeek(last)?.name || 'noch keine'}
Alles Folgende gilt für die nächsten 7 Tage ab heute.
Trainingstage: ${a.trainingDays}, Sätze gesamt: ${a.totalSets}, Drücken ${a.push} / Ziehen ${a.pull}
Fehlende Bewegungsmuster: ${orNone(a.missingPatterns, 'keine', ', ')}
${muscles.join('\n')}
Hinweise: ${orNone(a.warnings.map(({ text }) => text), 'keine', ' ')}`;
}
// Erholung in Worten: müde Muskeln, Muskeln an zwei Tagen hintereinander und ruhige Tage
function recoveryText() {
  const tired = muscleStates().filter(({ left }) => left).map(({ key, readyOn }) => `${MUSCLES[key]} (bereit ab ${readyOn})`);
  const { pairs, streak, quiet } = weekRest();
  const hints = [
    streak && `${streak.count} anstrengende Tage am Stück, ein Ruhetag fehlt`,
    ...pairs.map(({ from, to, muscles }) => `${from} und ${to} hintereinander hart dran: ${muscles.map(key => MUSCLES[key]).join(', ')}`),
  ].filter(Boolean);
  return `Faustregel: etwa 48 Stunden Pause nach hartem Training desselben Muskels, Sport zählt mit. Sauna, Spazieren und sanftes Yoga passen an ruhige Tage, verkürzen diese Pause aber nicht.
Noch müde: ${orNone(tired, 'nichts', ', ')}
Nächste 7 Tage: ${orNone(hints, 'genug Pause', '; ')}
Ruhige Tage: ${orNone(quiet, 'keine', ', ')}`;
}
// Zusammenfassung des Sports einer Woche
function sportLoadText({ count, min, sports }) {
  if (!count) return 'nichts eingetragen';
  return `${count} Einheiten, ${min} Minuten (${names(sports).join(', ')}). Seine Belastung steckt grob geschätzt schon in den Muskelwerten oben.`;
}
// Zeile für einen Satz aus dem Verlauf
const logText = l => `${l.date} ${exById(l.exId)?.name || l.exId}: ${l.sides && !isEven(l.sides) ? setTxt(l) : `${l.reps} ${l.unit || 'Wdh'} x ${l.weight} kg`}${effortTxt(l) ? ` (${effortTxt(l)})` : ''}`;
// Zeile für eine Übung aus der Bibliothek
const exerciseText = ex => `${ex.id}: ${ex.name} (${ex.equipment || ''}; Muster: ${ex.pattern || '-'}; primär: ${(ex.primary || []).join(', ')})`;

// Die vollständige Anweisung an den Coach: Regeln, Wissen und aktueller Stand
export function systemPrompt() {
  const s = get();
  const balance = analyze(nextDays());
  return `${ROLE}

${STYLE}

${PLAN_CHANGES}
${RULES}

## Anatomie
${anatomyText()}

## Profil
${profileText()}
Bei mehreren Zielen: alle berücksichtigen und offen sagen, wenn sich welche im Weg stehen.

## Wochenpläne
${todayText()}
Jede Woche wird einzeln geplant.
${weekTexts()}

## Deine letzten Planvorschläge
${proposalsText()}

## Automatischer Balance-Check (nächste 7 Tage)
${balanceText(balance, analyze(lastDays()), s.program)}

## Erholung
${recoveryText()}

## Sport neben dem Krafttraining
Nächste 7 Tage: ${sportLoadText(balance.sport)}
Bekannte Sportarten: ${names(allSports()).join(', ')}
Zuletzt gemacht:
${orNone(s.sportLog.slice(-15).map(l => `${l.date} ${sportText(l)}`), 'noch nichts abgehakt')}

## Favoriten (Übungen, die der Nutzer mag)
${orNone(names(s.favs.map(exById)), 'keine', ', ')}

Lieblingssportarten: ${orNone(names(s.favSports.map(sportById)), 'keine', ', ')}

## Letzte Trainingseinträge
${orNone(s.log.slice(-40).map(logText), 'noch keine')}

## Verfügbare Übungen (id: Name)
${allExercises().map(exerciseText).join('\n')}`;
}

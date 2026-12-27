// „Das macht deinen Plan runder“: bis zu drei Übungen, die der Woche am meisten bringen, mit oder ohne Geräte.
// Anders als der kurze Ausgleich (counter.js) sind es normale Übungen mit vollen Sätzen, die im Plan bleiben.
// Welche das sind, hängt auch von „Über dich“ ab (js/fit.js) und davon, was am Tag davor und danach ansteht.
import { exById, newItem } from './store.js';
import { addDays, keyOf, mondayOf } from './dates.js';
import { analyze, countMuscles } from './analysis.js';
import { withOwnGear } from './alternatives.js';
import { isGentle, isTooHard, ownMinutes, wishFor } from './fit.js';
import { MUSCLE_WORDS } from './exercises.js';
import { minutes } from './short.js';
import { sportById, sportLoad } from './sports.js';
import { shownDay } from './weeks.js';

// Bekannte, gut erlernbare Übungen. Schweres wie Kreuzheben mit der Langhantel schlägt die App nicht von selbst vor
const WITH_GEAR = [
  'goblet_squat', 'leg_press', 'rdl', 'hip_thrust', 'back_ext', 'leg_curl', 'calf_raise', 'db_bench', 'incline_db', 'db_ohp', 'lateral_raise',
  'lat_pulldown', 'db_row', 'cable_row', 'band_row', 'face_pull', 'reverse_fly', 'band_pull_apart', 'db_curl', 'hammer_curl', 'triceps_pushdown',
  'oh_triceps', 'pallof', 'farmers_walk', 'copenhagen_plank', 'step_up',
];
// Nur der eigene Körper, höchstens mit Matte, Wand oder Stuhl. Nichts, wofür Bild oder Anleitung Hanteln zeigen
const WITHOUT_GEAR = [
  'pushup', 'wall_sit', 'glute_bridge', 'surf_cossack', 'achilles_slow_straight', 'surf_paddle', 'surf_ytw', 'superman', 'side_plank',
  'dead_bug', 'bird_dog', 'plank',
];
export const COMPLEMENT_IDS = [...WITH_GEAR, ...WITHOUT_GEAR]; // für tests/statisch.mjs

const COUNT = 3;
const ENOUGH = 0.8; // ab diesem Anteil am Richtwert gilt ein Muskel in analysis.js als versorgt
const LEAST = 0.15; // darunter lohnt sich eine weitere Übung nicht

// Übungen, die in Frage kommen. Passt zur Ausstattung aus „Über dich“ nichts, gelten alle, denn man hat ja „Mit Geräten“ gewählt
function pool(withGear) {
  if (!withGear) return WITHOUT_GEAR;
  return withOwnGear(WITH_GEAR.map(exById)).map(ex => ex.id);
}
// Tage mit zusätzlichen Übungen an einem Wochentag, ohne etwas zu speichern
function daysWith(days, key, ids) {
  return { ...days, [key]: { ...days[key], items: [...days[key].items, ...ids.map(newItem)] } };
}
// Wie gut die Woche versorgt ist: je Muskel höchstens 1, dazu ein wenig für jede vorhandene Bewegung
function coverage({ muscles, missingPatterns }) {
  const filled = muscles.reduce((sum, { ratio }) => sum + Math.min(1, ratio / ENOUGH), 0);
  return filled - missingPatterns.length * 0.2;
}

// ---------------------------------------------------------------- Müde Muskeln
const TIRED = 3; // ab so vielen Sätzen am Nachbartag braucht ein Muskel Erholung
// Muskeln, die ein Tag mit Training und Sport fordert: Muskel -> Sätze
function dayLoad(day) {
  if (!day) return {};
  const load = countMuscles(day.items.map(it => [exById(it.exId), Number(it.sets) || 0]));
  const sport = sportLoad(day.sport || []).sets;
  for (const muscle in load) load[muscle] += sport[muscle];
  return load;
}
// Was am Tag vor und nach einem Datum stark gefordert ist: { before, after }, je eine Menge von Muskeln
export function tiredAround(days, date) {
  const dayAt = iso => (mondayOf(iso) === mondayOf(date) ? days[keyOf(iso)] : shownDay(iso));
  const tired = iso => new Set(Object.entries(dayLoad(dayAt(iso))).filter(([, sets]) => sets >= TIRED).map(([muscle]) => muscle));
  return { before: tired(addDays(date, -1)), after: tired(addDays(date, 1)) };
}
// Trifft die Übung einen Muskel, der am Nachbartag gebraucht wird?
export const isTiring = (ex, { before, after }) => (ex.primary || []).some(muscle => before.has(muscle) || after.has(muscle));

// ---------------------------------------------------------------- Auswahl
const WISH_BONUS = 1.35; // passt zu einem Ziel aus „Über dich“
const SPORT_BONUS = 1.25; // gleicht den Sport der Woche aus
const TIRED_MALUS = 0.5;
const isSportHelp = (days, id) => sportsOf(days).some(sport => sport.help.includes(id));
// Sportarten der Woche
const sportsOf = days => [...new Set(Object.values(days).flatMap(day => (day.sport || []).map(entry => entry.id)))].map(sportById).filter(Boolean);

// Die Übung aus ids, die der Woche an diesem Tag am meisten bringt, oder undefined. chosen: schon gewählte
export function bestAddition(days, date, ids, chosen = []) {
  const key = keyOf(date);
  const now = coverage(analyze(daysWith(days, key, chosen)));
  const tired = tiredAround(days, date);
  const rate = id => {
    const ex = exById(id);
    const gain = coverage(analyze(daysWith(days, key, [...chosen, id]))) - now;
    const factor = (wishFor(ex) ? WISH_BONUS : 1) * (isSportHelp(days, id) ? SPORT_BONUS : 1) * (isTiring(ex, tired) ? TIRED_MALUS : 1);
    return { id, gain, score: gain * factor };
  };
  const [best] = ids.filter(id => !chosen.includes(id) && isGentle(exById(id)) && !isTooHard(exById(id)))
    .map(rate).filter(({ gain }) => gain >= LEAST).sort((a, b) => b.score - a.score);
  return best?.id;
}
// Minuten, die das Krafttraining an einem Tag mit diesen Übungen dauert
export const minutesWith = (days, date, ids) => minutes(daysWith(days, keyOf(date), ids)[keyOf(date)].items, {});
// Bis zu drei Übungen für ein Datum. days: gezeigte Woche, avoid: nicht vorschlagen, have: schon gewählte.
// Reicht die Zeit aus „Über dich“ nicht für alle, sind es weniger, aber mindestens eine
export function suggestComplement(days, date, { withGear, have = [], avoid = [] }) {
  const planned = Object.values(days).flatMap(day => day.items.map(it => it.exId));
  const open = geared => pool(geared).filter(id => !planned.includes(id) && !avoid.includes(id));
  const limit = ownMinutes();
  const chosen = [...have];
  while (chosen.length < COUNT) {
    // Geben die eigenen Geräte nichts mehr her, hilft oft noch eine Übung ohne
    const best = bestAddition(days, date, open(withGear), chosen) || (withGear && bestAddition(days, date, open(false), chosen));
    if (!best || (limit && chosen.length && minutesWith(days, date, [...chosen, best]) > limit)) break;
    chosen.push(best);
  }
  return chosen;
}

// Bewegungen in Alltagssprache
const PATTERN_WORDS = {
  squat: 'Eine Kniebeuge', hinge: 'Kraft aus der Hüfte', lunge: 'Etwas Einbeiniges', hpush: 'Drücken nach vorn', vpush: 'Drücken über Kopf',
  hpull: 'Rudern', vpull: 'Ziehen von oben', antiext: 'Ein stabiler Bauch', antirot: 'Der seitliche Rumpf', carry: 'Tragen',
};
// Warum gerade diese Übung? Ein Satz, der wichtigste Grund zuerst
export function reasonFor(days, date, id) {
  const ex = exById(id);
  const { missingPatterns, push, pull, sport } = analyze(days);
  const { before, after } = tiredAround(days, date);
  const wish = wishFor(ex);
  const help = sportsOf(days).find(({ help: ids }) => ids.includes(id));
  if (help) return `Guter Ausgleich zu ${help.name}.`;
  if (wish) return wish.why;
  if (missingPatterns.includes(ex.pattern)) return `${PATTERN_WORDS[ex.pattern]} fehlt diese Woche noch ganz.`;
  if (/pull$/.test(ex.pattern) && push + sport.push > pull + sport.pull) return 'Du drückst bisher mehr, als du ziehst.';
  if (/push$/.test(ex.pattern) && pull + sport.pull > push + sport.push) return 'Du ziehst bisher mehr, als du drückst.';
  const rested = [...before, ...after].filter(muscle => muscle in MUSCLE_WORDS);
  if (rested.length && !isTiring(ex, { before, after })) return `Schont, was am Tag ${after.size ? 'danach' : 'davor'} dran ist.`;
  return 'Bringt deiner Woche gerade am meisten.';
}
// Bewertung der Woche, wenn die Übungen eingetragen sind
export const analyzeWith = (days, date, ids) => analyze(daysWith(days, keyOf(date), ids));

// Womit lässt sich eine Übung ersetzen, wenn das Gerät fehlt oder besetzt ist?
import { allExercises, exById, get } from './store.js';
import { equal } from './traits.js';

// Was eine Übung braucht: mehrere Möglichkeiten, jede eine Liste von Geräten (Namen wie unter „Über dich“, 'Maschine' gibt es nur im Studio).
// Schlüssel ist die Geräteangabe der Übung. Neue Geräteangabe hier ergänzen (tests/statisch.mjs prüft das).
const NEED = {
  'Kurzhantel oder Kettlebell': [['Kurzhanteln'], ['Kettlebell']],
  'Kettlebell oder Kurzhantel': [['Kurzhanteln'], ['Kettlebell']],
  'Schwere Kurzhanteln oder Kettlebells': [['Kurzhanteln'], ['Kettlebell']],
  'Langhantel, Rack': [['Langhantel', 'Rack']],
  'Langhantel oder Kurzhanteln': [['Langhantel'], ['Kurzhanteln']],
  'Langhantel': [['Langhantel']],
  'Langhantel, Flachbank': [['Langhantel', 'Hantelbank']],
  'Bank, Langhantel mit Polster': [['Langhantel', 'Hantelbank']],
  'Kettlebell': [['Kettlebell']],
  'Kurzhanteln': [['Kurzhanteln']],
  'Bank, Kurzhanteln': [['Kurzhanteln', 'Hantelbank']],
  'Kurzhantel, Bank': [['Kurzhanteln']],
  'Kurzhanteln, Flachbank': [['Kurzhanteln', 'Hantelbank']],
  'Kurzhanteln, Schrägbank': [['Kurzhanteln', 'Hantelbank']],
  'Kurzhanteln, Bank mit Lehne': [['Kurzhanteln']], // wie beim Rudern geht statt der Bank auch ein stabiler Stuhl
  'Box oder Bank, Kurzhanteln': [['Box oder Stufe'], ['Hantelbank']],
  'Bank': [['Hantelbank'], ['Box oder Stufe']],
  'Box oder Stufe': [['Box oder Stufe']],
  'Langhantel, Landmine oder Zimmerecke': [['Langhantel']],
  'Kurzhanteln oder Körpergewicht': [[]],
  'Stufe, Maschine oder Kurzhantel': [[]], // Treppenstufe reicht
  'Beinpresse': [['Maschine']],
  'Beinbeuger-Maschine': [['Maschine']],
  'Beinstrecker-Maschine': [['Maschine']],
  'Latzug-Maschine': [['Maschine']],
  'Hyperextension-Bank': [['Maschine']],
  'Barren / Dip-Station': [['Barren']],
  'Klimmzugstange': [['Klimmzugstange']],
  'Stange im Rack, Ringe oder TRX': [['Rack', 'Langhantel'], ['Ringe oder Schlingentrainer']],
  'Kabelzug': [['Kabelzug']],
  'Kabelzug (zwei Seiten)': [['Kabelzug']],
  'Kabelzug mit Seil oder Band': [['Kabelzug'], ['Widerstandsbänder']],
  'Kabelzug mit Seil oder Kurzhantel': [['Kabelzug'], ['Kurzhanteln']],
  'Kabelzug oder Band': [['Kabelzug'], ['Widerstandsbänder']],
  'Widerstandsband': [['Widerstandsbänder']],
  'Bauchroller, Matte': [['Bauchroller']],
};
// Überall machbar
const FREE = /^(Körpergewicht|Matte|Wand|Flacher Boden|Treppenstufe|Rack oder Türrahmen)/;
export const needOf = ex => NEED[ex.equipment] || (FREE.test(ex.equipment || '') ? [[]] : null); // null = unbekannt (eigene Übungen)
const STUDIO = new Set(['Maschine', 'Bauchroller', 'Kurzhanteln', 'Kettlebell', 'Langhantel', 'Hantelbank', 'Rack', 'Klimmzugstange', 'Barren', 'Widerstandsbänder', 'Kabelzug', 'Box oder Stufe']);

// Von Hand ergänzt, wo Muskel und Bewegung allein nichts Brauchbares finden. Trifft den Muskel, ist aber nicht dasselbe.
const EXTRA = {
  leg_ext: ['bulgarian', 'goblet_squat', 'step_up', 'reverse_lunge'],
  leg_curl: ['surf_sl_rdl', 'rdl', 'yoga_bridge'], nordic_curl: ['surf_sl_rdl', 'rdl', 'yoga_bridge'],
  copenhagen_plank: ['surf_cossack', 'side_plank'],
  ohp: ['pushup'], db_ohp: ['pushup'], lateral_raise: ['ohp', 'db_ohp'],
  db_curl: ['chinup', 'band_row'], hammer_curl: ['chinup', 'band_row'],
  triceps_pushdown: ['dips', 'pushup'], oh_triceps: ['dips', 'pushup'],
  pullup: ['band_row', 'surf_ytw'], chinup: ['band_row', 'surf_ytw'], lat_pulldown: ['band_row', 'surf_ytw'], surf_band_pull: ['surf_ytw'],
  bb_row: ['surf_ytw', 'superman'], db_row: ['surf_ytw', 'superman'], cable_row: ['surf_ytw', 'superman'], inverted_row: ['surf_ytw', 'superman'], band_row: ['surf_ytw', 'superman'],
  face_pull: ['reverse_fly', 'surf_ytw'], band_pull_apart: ['reverse_fly', 'surf_ytw'], back_ext: ['superman', 'yoga_bridge'],
  reverse_fly: ['face_pull', 'surf_ytw', 'band_pull_apart'],
  suitcase_carry: ['farmers_walk', 'side_plank'], overhead_carry: ['pallof', 'side_plank'],
};
const RELATED = [['squat', 'lunge'], ['antiext', 'antirot']]; // ähnlich genug, wenn auch die Muskeln passen
const MIN_SCORE = 3; // darunter trainiert die Übung etwas anderes

// Anteil gemeinsamer Einträge zweier Listen, 0 bis 1
function overlap(a = [], b = []) {
  const common = a.filter(item => b.includes(item)).length;
  return common ? common / new Set([...a, ...b]).size : 0;
}
// Wie gut b die Übung a ersetzt: Hauptmuskeln zählen am meisten, dann die Bewegung, dann die Hilfsmuskeln
function similarity(a, b) {
  const main = overlap(a.primary, b.primary);
  if (!main) return 0;
  const isRelated = RELATED.some(group => group.includes(a.pattern) && group.includes(b.pattern));
  let move = 0;
  if (a.pattern && a.pattern === b.pattern) move = 2.5;
  else if (isRelated) move = 1;
  const kind = a.stretch !== b.stretch ? -4 : 0; // eine Dehnung ersetzt keine Kraftübung
  return main * 4 + overlap(a.secondary, b.secondary) + move + kind;
}
// Punkte einer möglichen Alternative. Eigene Übungen und Surf-Übungen stehen etwas weiter hinten, EXTRA rückt nach vorn
function scoreFor(ex, other) {
  const isSurf = item => item.groups?.includes('surf');
  const own = other.custom ? 0.2 : 0;
  const surf = isSurf(other) && !isSurf(ex) ? 1.5 : 0;
  const extra = (EXTRA[ex.id] || []).indexOf(other.id);
  return Math.max(similarity(ex, other) - own - surf, extra >= 0 ? 3.5 - extra / 10 : 0);
}

// Möglichkeiten für other, die ohne das fehlende Gerät von ex auskommen. null = unbekannt, [] = braucht dasselbe Gerät
function optionsWithout(ex, other) {
  const options = needOf(other);
  const needsNothing = options?.some(gear => !gear.length);
  if (other.equipment === ex.equipment && !needsNothing) return [];
  const missing = new Set((needOf(ex) || []).map(gear => gear[0])); // das Hauptgerät steht vorn: Ohne Langhantel ist die Bank ja noch da
  missing.delete('Maschine'); // Maschinen sind verschiedene Geräte: nur dieselbe Angabe zählt als dasselbe Gerät
  return options && options.filter(gear => !gear.some(name => missing.has(name)));
}

// Liefert eine Prüfung, ob ein Gerät laut „Über dich“ da ist. Im Studio gilt das für alles aus STUDIO
function ownedGear() {
  const own = String(get().profile.equipment || '').split('; ');
  const inGym = own.some(name => /studio|gym/i.test(name));
  return name => own.includes(name) || (inGym && STUDIO.has(name));
}
// Zeigt die Übung ein Gewicht oder eine Maschine, auch wenn es nur eine Möglichkeit ist?
const WEIGHTS = /hantel|kettlebell|maschine|scheibe|rucksack|weste/i;
// Geht die Übung nur mit dem eigenen Körper, höchstens mit Matte, Stuhl, Wand oder Stufe? „Kurzhanteln oder Körpergewicht“ zählt nicht:
// Bild und Anleitung zeigen Hanteln. ifUnknown: Antwort bei eigenen Übungen mit unbekanntem Gerät
export function needsNoGear(ex, ifUnknown = false) {
  if (WEIGHTS.test(ex.equipment || '')) return false;
  const options = needOf(ex);
  return options ? options.some(gear => !gear.length) : ifUnknown;
}
// Geht die Übung mit der Ausstattung aus „Über dich“?
export function fitsOwnGear(ex) {
  const have = ownedGear();
  return !!needOf(ex)?.some(gear => gear.every(have));
}

// Nennt „Über dich“ ein Gerät, mit dem eine Übung der App geht? „Nur Körpergewicht“ und „Matte“ sind keins
const ownsGear = () => allExercises().some(ex => fitsOwnGear(ex) && needOf(ex).every(gear => gear.length));
// Die Übungen aus einer Liste, die mit der eigenen Ausstattung gehen. Ist kein Gerät angegeben, alle:
// Wer „Mit Geräten“ wählt, hat ja welche
export const withOwnGear = list => (ownsGear() ? list.filter(fitsOwnGear) : list);

// Der beste Ersatz für eine Übung aus pool, sonst undefined
export function alternativeFor(id, pool) {
  const ex = exById(id);
  if (!ex) return undefined;
  const found = pool.filter(other => other.id !== id).map(other => ({ other, score: scoreFor(ex, other), isEqual: equal(ex, other) }));
  return found.filter(({ score }) => score >= MIN_SCORE).sort((a, b) => b.isEqual - a.isEqual || b.score - a.score)[0]?.other;
}

// Beste Alternativen: { fits: mit deiner Ausstattung möglich, others: braucht etwas, das du nicht angegeben hast }
// Was dasselbe Gerät braucht, fällt weg. skip: Übungen, die am Tag schon stehen
export function alternatives(id, skip = [], count = 5) {
  const ex = exById(id);
  if (!ex) return { fits: [], others: [] };
  const have = ownedGear();
  const found = [];
  for (const other of allExercises()) {
    if (other.id === id || other.name === ex.name || skip.includes(other.id)) continue;
    const options = optionsWithout(ex, other);
    const score = scoreFor(ex, other);
    if (options?.length === 0 || score < MIN_SCORE) continue;
    found.push({ ex: other, score, isEqual: equal(ex, other), isPossible: !options || options.some(gear => gear.every(have)) });
  }
  found.sort((a, b) => b.isEqual - a.isEqual || b.score - a.score); // Gleichwertiges zuerst
  const best = (isPossible, n) => found.filter(entry => entry.isPossible === isPossible).slice(0, n).map(entry => entry.ex);
  return { fits: best(true, count), others: best(false, 3) };
}

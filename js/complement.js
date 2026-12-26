// „Das macht deinen Plan runder“: bis zu drei Übungen, die der Woche am meisten bringen, mit oder ohne Geräte.
// Anders als der kurze Ausgleich (counter.js) sind es normale Übungen mit vollen Sätzen, die im Plan bleiben.
import { exById, newItem } from './store.js';
import { keyOf } from './dates.js';
import { analyze } from './analysis.js';
import { fitsOwnGear } from './alternatives.js';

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
  const own = WITH_GEAR.filter(id => fitsOwnGear(exById(id)));
  return own.length ? own : WITH_GEAR;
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

// Bis zu drei Übungen für ein Datum. days: gezeigte Woche, avoid: nicht vorschlagen, have: schon gewählte
export function suggestComplement(days, date, { withGear, have = [], avoid = [] }) {
  const key = keyOf(date);
  const planned = Object.values(days).flatMap(day => day.items.map(it => it.exId));
  const chosen = [...have];
  while (chosen.length < COUNT) {
    const now = coverage(analyze(daysWith(days, key, chosen)));
    const [best] = pool(withGear)
      .filter(id => !planned.includes(id) && !chosen.includes(id) && !avoid.includes(id))
      .map(id => ({ id, gain: coverage(analyze(daysWith(days, key, [...chosen, id]))) - now }))
      .sort((a, b) => b.gain - a.gain);
    if (!best || best.gain < LEAST) break;
    chosen.push(best.id);
  }
  return chosen;
}
// Bewertung der Woche, wenn die Übungen eingetragen sind
export const analyzeWith = (days, date, ids) => analyze(daysWith(days, keyOf(date), ids));

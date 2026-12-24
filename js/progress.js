// Aus dem Verlauf abgeleitet: Steigerung vorschlagen, Rückblick auf Wochen, Bestwerte
import { get, exById, lastTime, isoDate } from './store.js';
import { groupsOf } from './exercises.js';
import { countMuscles } from './analysis.js';
import { repsUnit } from './format.js';

const DAY = 864e5;
export const dateOf = iso => new Date(iso + 'T12:00'); // mittags, damit die Zeitumstellung keinen Tag verschiebt
export const addDays = (iso, n) => { const d = dateOf(iso); d.setDate(d.getDate() + n); return isoDate(d); };
export const mondayOf = iso => addDays(iso, -((dateOf(iso).getDay() + 6) % 7));

// Üblicher kleinster Sprung: Kurzhanteln 1 oder 2 kg, sonst 2,5 kg, schwere Beinübungen 5 kg
function step(ex, w) {
  if (w < 10) return 1;
  if (/kurzhantel|kettlebell/i.test(ex.equipment) && !/langhantel|kabel|maschine/i.test(ex.equipment)) return 2;
  return ['squat', 'hinge'].includes(ex.pattern) && w >= 60 ? 5 : 2.5;
}
// Antworten auf „Wie schwer war's?“: 'easy', 'hard' oder '' (gemischt, gut oder nichts angetippt)
export function effort(sets) {
  const rated = sets.filter(l => l.feel), hard = rated.filter(l => l.feel === 3).length;
  if (hard && hard * 2 >= rated.length) return 'hard';
  return rated.length * 2 >= sets.length && rated.length && rated.every(l => l.feel === 1) ? 'easy' : '';
}
// Letztes Mal in allen Sätzen das obere Ziel geschafft? Dann { weight } oder { reps } fürs nächste Mal, sonst null.
// War es hart, bleibt alles gleich. War es leicht, reicht bei Gewichten schon das untere Ziel, und der Sprung darf doppelt so groß sein.
// goal 'pow': Schnellkraft bleibt leicht, da zählt das Tempo und nicht mehr Gewicht.
export function suggestion(it, goal) {
  if (goal === 'pow') return null;
  const ex = exById(it.exId), last = lastTime(it.exId), m = /(\d+)(?:\s*[-–]\s*(\d+))?/.exec(it.reps);
  if (!ex || !last || !m || ex.stretch || groupsOf(ex).includes('mobility') || Date.now() - dateOf(last.date) > 35 * DAY) return null;
  const unit = repsUnit(it.reps), top = Number(m[2] || m[1]), felt = effort(last.sets);
  const from = Math.min(...last.sets.map(l => Number(l.weight) || 0)), got = n => last.sets.every(l => parseFloat(l.reps) >= n);
  if (felt === 'hard' || last.sets.length < Number(it.sets) || last.sets.some(l => (l.unit || 'Wdh.') !== unit) || !got(felt === 'easy' && from ? Number(m[1]) : top)) return null;
  if (from) {
    const one = step(ex, from), jump = felt === 'easy' && got(top) && one * 2 <= from * 0.15 ? one * 2 : one;
    const weight = Math.round((from + jump) * 100) / 100;
    return Number(it.weight) < weight ? { weight } : null;
  }
  if (Number(it.weight) || unit === 'm' || top >= (unit === 'Sek.' ? 60 : 20)) return null;
  const plus = unit === 'Sek.' ? 5 : top >= 10 ? 2 : 1;
  return { reps: it.reps.replace(m[0], m[2] ? `${+m[1] + plus}-${top + plus}` : `${top + plus}`) };
}

// Rückblick auf eine Woche: { sets, days, sportMin, muscles: Muskel -> Sätze, bests: [{ ex, now, before, unit }] }
export function week(monday) {
  const end = addDays(monday, 7), s = get();
  const log = s.log.filter(l => l.date >= monday && l.date < end);
  const sport = s.sportLog.filter(l => l.date >= monday && l.date < end);
  const bests = [];
  for (const id of new Set(log.map(l => l.exId))) {
    const ex = exById(id), mine = log.filter(l => l.exId === id), before = s.log.filter(l => l.exId === id && l.date < monday);
    if (!ex || !before.length) continue;
    // Höchstes Gewicht, ohne Gewicht die meisten Wiederholungen oder Sekunden
    const kg = [...mine, ...before].some(l => Number(l.weight)), val = l => (kg ? Number(l.weight) || 0 : parseFloat(l.reps) || 0);
    const now = Math.max(...mine.map(val)), old = Math.max(...before.map(val));
    if (now > old) bests.push({ ex, now, before: old, unit: kg ? 'kg' : mine[0].unit || 'Wdh.' });
  }
  return {
    sets: log.length, days: new Set(log.map(l => l.date)).size, sportMin: sport.reduce((n, a) => n + a.min, 0), bests,
    muscles: countMuscles(log.map(l => [exById(l.exId), 1])),
  };
}

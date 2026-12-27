// Aus dem Verlauf abgeleitet: Steigerung vorschlagen, Rückblick auf Wochen, Bestwerte
import { get, exById } from './store.js';
import { lastTime } from './log.js';
import { WEEK_MS, addDays, dateOf } from './dates.js';
import { groupsOf } from './exercises.js';
import { countMuscles } from './analysis.js';
import { sportLoad } from './sports.js';
import { effortOf, repsUnit } from './format.js';

// ---------------------------------------------------------------- Steigerung
const MAX_AGE = 5 * WEEK_MS; // nach einer längeren Pause nicht gleich steigern

// Üblicher kleinster Sprung: Kurzhanteln 1 oder 2 kg, sonst 2,5 kg, schwere Beinübungen 5 kg
export function smallestStep(ex, weight) {
  if (weight < 10) return 1;
  if (/kurzhantel|kettlebell/i.test(ex.equipment) && !/langhantel|kabel|maschine/i.test(ex.equipment)) return 2;
  return ['squat', 'hinge'].includes(ex.pattern) && weight >= 60 ? 5 : 2.5;
}

const EASY = 6; // bis hierher war ein Satz leicht
const HARD = 9; // ab hier war er hart
// Antworten auf den RPE-Regler (1 bis 10): 'easy', 'hard' oder '' (gemischt, gut oder nichts angegeben)
export function effort(sets) {
  const rated = sets.map(effortOf).filter(Boolean);
  const hard = rated.filter(rpe => rpe >= HARD).length;
  if (hard && hard * 2 >= rated.length) return 'hard';
  const enoughRated = rated.length && rated.length * 2 >= sets.length;
  return enoughRated && rated.every(rpe => rpe <= EASY) ? 'easy' : '';
}

// Letztes Mal in allen Sätzen das obere Ziel geschafft? Dann { weight } oder { reps } fürs nächste Mal, sonst null.
// War es hart, bleibt alles gleich. War es leicht, reicht bei Gewichten schon das untere Ziel, und der Sprung darf doppelt
// so groß sein. goal 'pow': Schnellkraft bleibt leicht, da zählt das Tempo und nicht mehr Gewicht.
export function suggestion(it, goal) {
  const ex = exById(it.exId);
  const range = /(\d+)(?:\s*[-–]\s*(\d+))?/.exec(it.reps);
  if (goal === 'pow' || !ex || !range || ex.stretch || groupsOf(ex).includes('mobility')) return null;
  const last = lastTime(it.exId);
  if (!last || Date.now() - dateOf(last.date) > MAX_AGE) return null;
  const low = Number(range[1]);
  const top = Number(range[2] || range[1]);
  const unit = repsUnit(it.reps);
  const felt = effort(last.sets);
  const reached = reps => last.sets.every(entry => parseFloat(entry.reps) >= reps);
  const sameUnit = last.sets.every(entry => (entry.unit || 'Wdh.') === unit);
  const weight = Math.min(...last.sets.map(entry => Number(entry.weight) || 0));
  if (felt === 'hard' || last.sets.length < Number(it.sets) || !sameUnit) return null;
  if (!reached(felt === 'easy' && weight ? low : top)) return null;
  if (weight) return moreWeight(it, ex, weight, felt === 'easy' && reached(top));
  return Number(it.weight) ? null : moreReps(it.reps, range[0], low, top, unit);
}
// canDouble: doppelter Sprung, solange er höchstens 15 % ausmacht
function moreWeight(it, ex, from, canDouble) {
  const step = smallestStep(ex, from);
  const jump = canDouble && step * 2 <= from * 0.15 ? step * 2 : step;
  const weight = Math.round((from + jump) * 100) / 100;
  return Number(it.weight) < weight ? { weight } : null;
}
// Ohne Gewicht: mehr Wiederholungen oder Sekunden. rangeText: die Zahlen in der Angabe reps
function moreReps(reps, rangeText, low, top, unit) {
  const isTime = unit === 'Sek.';
  if (unit === 'm' || top >= (isTime ? 60 : 20)) return null;
  let plus = 1;
  if (isTime) plus = 5;
  else if (top >= 10) plus = 2;
  const hasRange = /[-–]/.test(rangeText);
  return { reps: reps.replace(rangeText, hasRange ? `${low + plus}-${top + plus}` : `${top + plus}`) };
}

// ---------------------------------------------------------------- Rückblick
// Eine Woche ab monday: { sets, days, sportMin, muscles: Muskel -> Sätze samt Sport, sport: Muskel -> davon geschätzt aus Sport, bests: neue Bestwerte }
export function weekReview(monday) {
  const { log, sportLog } = get();
  const end = addDays(monday, 7);
  const inWeek = entry => entry.date >= monday && entry.date < end;
  const done = log.filter(inWeek);
  const exIds = [...new Set(done.map(entry => entry.exId))];
  const sportEntries = sportLog.filter(inWeek);
  const sport = sportLoad(sportEntries).sets;
  const muscles = countMuscles(done.map(entry => [exById(entry.exId), 1]));
  for (const muscle in muscles) muscles[muscle] += sport[muscle];
  return {
    sets: done.filter(entry => !exById(entry.exId)?.stretch).length, // Dehnen zählt wie in der Balance nicht als Satz
    days: new Set(done.map(entry => entry.date)).size,
    sportMin: sportEntries.reduce((sum, entry) => sum + entry.min, 0),
    muscles, sport,
    bests: exIds.map(exId => newBest(exId, done, log.filter(entry => entry.date < monday))).filter(Boolean),
  };
}
// { ex, now, before, unit } oder null. Es zählt das höchste Gewicht, ohne Gewicht die meisten Wiederholungen oder Sekunden
function newBest(exId, weekLog, earlierLog) {
  const ex = exById(exId);
  const mine = weekLog.filter(entry => entry.exId === exId);
  const earlier = earlierLog.filter(entry => entry.exId === exId);
  if (!ex || !earlier.length) return null;
  const withWeight = [...mine, ...earlier].some(entry => Number(entry.weight));
  const best = entries => Math.max(...entries.map(entry => (withWeight ? Number(entry.weight) : parseFloat(entry.reps)) || 0));
  const now = best(mine);
  const before = best(earlier);
  return now > before ? { ex, now, before, unit: withWeight ? 'kg' : mine[0].unit || 'Wdh.' } : null;
}

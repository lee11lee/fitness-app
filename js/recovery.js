// Erholung: Welche Muskeln sind noch müde, welche wieder bereit? Und lässt die Woche genug Ruhe? Steht neben der Balance,
// denn Erholung trainiert nichts. Faustregel: nach viel Arbeit zwei Tage Pause für denselben Muskel, nach wenig einer.
// Sauna, Spazieren und Ähnliches (rest in js/sports.js) verkürzt das nicht, es passt nur gut an ruhige Tage.
import { exById } from './store.js';
import { addDays, trainDay } from './dates.js';
import { TARGET, countMuscles } from './analysis.js';
import { SPORTS, sportById, sportLoad } from './sports.js';
import { countedDays, lastDays, nextDays, shownDay } from './weeks.js';

export const HARD = 3; // ab so vielen Sätzen am Tag war ein Muskel hart dran
const SOME = 1.5; // ab so vielen hat er überhaupt gearbeitet, darunter ist es Bewegung
const PAUSE = 2; // Tage, bis ein hart trainierter Muskel wieder bereit ist, etwa 48 Stunden
const MAX_STREAK = 6; // so viele anstrengende Tage am Stück sind ohne Hinweis in Ordnung

const MUSCLES = Object.keys(TARGET);
// Sporteinträge, die der Erholung dienen
export const REST_SPORTS = SPORTS.filter(sport => sport.rest);

// Sätze je Muskel an einem Tag, Training und Sport zusammen: Muskel -> Sätze
export function dayLoad(day) {
  if (!day) return {};
  const load = countMuscles(day.items.map(it => [exById(it.exId), Number(it.sets) || 0]));
  const sport = sportLoad(day.sport || []).sets;
  for (const muscle in load) load[muscle] += sport[muscle];
  return load;
}
// Muskeln, die an einem Tag hart dran sind
export function hardMuscles(day) {
  const load = dayLoad(day);
  return Object.keys(load).filter(muscle => load[muscle] >= HARD);
}

// ---------------------------------------------------------------- Muskeln heute
// Was einen Muskel an einem Tag gefordert hat, als Namen
function causesOf(day, muscle) {
  const exercises = day.items.map(it => exById(it.exId)).filter(ex => ex && !ex.stretch && [...ex.primary, ...(ex.secondary || [])].includes(muscle));
  const sports = day.sport.map(entry => sportById(entry.id)).filter(sport => sport?.load[muscle]);
  return [...new Set([...sports, ...exercises].map(({ name }) => name))];
}
// Stand aller Muskeln nach dem, was wirklich gemacht wurde: [{ key, left, readyOn, causes, status }]. left: Tage, bis er bereit
// ist, status: 'missing' müde, 'low' ab morgen bereit, 'ok' bereit, dieselben Wörter wie bei der Figur der Balance
export function muscleStates() {
  const done = Object.values(lastDays());
  const recent = [0, 1].map(ago => done.find(({ date }) => date === addDays(trainDay(), -ago)));
  const loads = recent.map(dayLoad);
  return MUSCLES.map(key => {
    const pauses = loads.map((load, ago) => (load[key] >= HARD ? PAUSE : load[key] >= SOME ? 1 : 0) - ago);
    const left = Math.max(0, ...pauses);
    return {
      key, left,
      readyOn: addDays(trainDay(), left),
      causes: [...new Set(recent.flatMap((day, ago) => (left && pauses[ago] === left ? causesOf(day, key) : [])))],
      status: left > 1 ? 'missing' : left ? 'low' : 'ok',
    };
  });
}

// ---------------------------------------------------------------- Die Woche
// Ist ein Tag anstrengend? Erholung und ein geplanter kurzer Ausgleich machen ihn nicht dazu
export function isActive(day) {
  const planned = new Set(shownDay(day.date)?.items.map(it => it.uid));
  const items = day.items.filter(it => !(it.extra && planned.has(it.uid)));
  const sport = day.sport.filter(entry => !sportById(entry.id)?.rest);
  return Object.values(dayLoad({ items, sport })).some(sets => sets >= SOME);
}
// Sechs vergangene Tage (nur Gemachtes), heute und die nächsten sechs (Plan), nach Datum sortiert
function timeline() {
  const sorted = days => Object.values(days).sort((a, b) => a.date.localeCompare(b.date));
  return [...sorted(countedDays(addDays(trainDay(), -7))).slice(1), ...sorted(nextDays())];
}
// Derselbe Muskel an zwei Tagen hintereinander hart dran: [{ from, to, muscles }]. Was heute schon geschafft ist, lässt sich
// nicht mehr verschieben und fehlt deshalb
function findPairs(days) {
  const doneToday = new Set(hardMuscles(Object.values(lastDays()).find(({ date }) => date === trainDay())));
  return days.slice(1).map((day, i) => {
    const before = new Set(hardMuscles(days[i]));
    const isOpen = muscle => day.date !== trainDay() || !doneToday.has(muscle);
    const muscles = hardMuscles(day).filter(muscle => before.has(muscle) && MUSCLES.includes(muscle) && isOpen(muscle));
    return { from: days[i].date, to: day.date, muscles };
  }).filter(({ to, muscles }) => to >= trainDay() && muscles.length);
}
// Zu viele anstrengende Tage am Stück, die noch andauern: { count, lightest } oder null. lightest: kommender Tag mit der
// geringsten Belastung, dort fällt eine Pause am leichtesten
function findStreak(days) {
  const runs = [[]];
  for (const day of days) {
    if (isActive(day)) runs.at(-1).push(day);
    else runs.push([]);
  }
  const isAhead = ({ date }) => date > trainDay();
  const run = runs.find(list => list.length > MAX_STREAK && list.some(isAhead));
  if (!run) return null;
  const total = day => Object.values(dayLoad(day)).reduce((sum, sets) => sum + sets, 0);
  return { count: run.length, lightest: run.filter(isAhead).sort((a, b) => total(a) - total(b))[0].date };
}
// Wie erholsam die nächsten sieben Tage sind: { pairs, streak, quiet, isEmpty }. quiet: Daten der ruhigen Tage
export function weekRest() {
  const days = timeline();
  const ahead = days.filter(({ date }) => date >= trainDay());
  const quiet = ahead.filter(day => !isActive(day)).map(({ date }) => date);
  return { pairs: findPairs(days), streak: findStreak(days), quiet, isEmpty: quiet.length === ahead.length };
}

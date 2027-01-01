// Entwicklung über mehrere Wochen: wie oft trainiert, bei welchen Übungen stärker, welche Muskeln mehr oder weniger bekommen.
// Gerechnet wird nur aus dem Verlauf. Die Zeit ist in Blöcke zu sieben Tagen geteilt, der letzte endet heute oder,
// solange heute noch nichts abgehakt ist, gestern. So sind alle gleich lang, und ein offenes Training drückt die Werte nicht.
import { get, exById } from './store.js';
import { DAY_MS, addDays, dateOf, today } from './dates.js';
import { TARGET, countMuscles, rateMuscle } from './analysis.js';
import { isPassive, sportLoad } from './sports.js';
import { fmt } from './format.js';

// Zeiträume zur Auswahl. weeks: Länge, step: so viele Wochen fasst ein Balken zusammen
export const RANGES = [{ name: '4 Wochen', weeks: 4, step: 1 }, { name: '12 Wochen', weeks: 12, step: 1 }, { name: '1 Jahr', weeks: 52, step: 4 }];

const UP = 1.005; // ab hier zählt es als stärker, darunter ist es Rundung
const DOWN = 0.97; // eine Wiederholung weniger ist noch kein Rückschritt

// Einträge zwischen zwei Daten, beide eingeschlossen
const between = (entries, from, to) => entries.filter(({ date }) => date >= from && date <= to);
// Tage von einem Datum bis zu einem anderen, beide mitgezählt
const daysFrom = (from, to) => Math.round((dateOf(to) - dateOf(from)) / DAY_MS) + 1;

// Letzter Tag, der zählt: heute, sobald etwas abgehakt ist, sonst gestern
function lastDay() {
  const { log, sportLog } = get();
  const now = today();
  return [...log, ...sportLog].some(({ date }) => date === now) ? now : addDays(now, -1);
}
// Datum des ältesten Eintrags im Verlauf, leer = noch keiner
function firstDate() {
  const { log, sportLog } = get();
  return [...log, ...sportLog].reduce((first, { date }) => (!first || date < first ? date : first), '');
}

// ---------------------------------------------------------------- Wie oft
// Tage mit Training und Tage nur mit Sport, dazu das Volumen: Kraftsätze und bewegtes Gewicht in kg
export function activity(from, to) {
  const sets = between(get().log, from, to);
  const sport = between(get().sportLog, from, to).filter(({ id }) => !isPassive(id)); // Sauna ist kein aktiver Tag
  const training = new Set(sets.map(({ date }) => date));
  return {
    from, to,
    training: training.size,
    sportOnly: new Set(sport.map(({ date }) => date).filter(date => !training.has(date))).size,
    sets: sets.filter(({ exId }) => !exById(exId)?.stretch).length, // Dehnen zählt wie in der Balance nicht als Satz
    kg: sets.filter(({ unit }) => !unit).reduce((sum, { weight, reps }) => sum + (Number(weight) || 0) * (parseFloat(reps) || 0), 0), // Sekunden und Meter lassen sich nicht mitrechnen
  };
}
// Ein Eintrag je Balken, der älteste zuerst
function timeline({ weeks, step }, end) {
  const length = step * 7;
  return Array.from({ length: weeks / step }, (_, i, to = addDays(end, -length * (weeks / step - 1 - i))) => activity(addDays(to, 1 - length), to));
}
// So viele Wochen in Folge, bis zum letzten Tag, der zählt, gab es Training oder Sport
export function streak(end = lastDay()) {
  const first = firstDate();
  let weeks = 0;
  for (let to = end; first && to >= first; to = addDays(to, -7)) {
    const { training, sportOnly } = activity(addDays(to, -6), to);
    if (!training && !sportOnly) break;
    weeks++;
  }
  return weeks;
}

// ---------------------------------------------------------------- Stärker?
// Wie viel ein Satz wert ist, damit 8 × 22,5 kg und 12 × 20 kg vergleichbar sind: bei Gewichten die geschätzte Maximalkraft
// (Formel von Epley), ohne Gewicht die Wiederholungen oder Sekunden
function setValue({ weight, reps }, withWeight) {
  const amount = parseFloat(reps) || 0;
  if (!withWeight) return amount;
  return amount > 1 ? Number(weight) * (1 + amount / 30) : amount * (Number(weight) || 0);
}
// Der beste Satz jedes Trainings, das älteste zuerst: [{ date, entry, value }]. entries: Verlauf einer Übung.
// Hat sich die Einheit geändert (Sekunden statt Wiederholungen), zählt nur die jüngste
export function bestSets(entries) {
  const unit = entries.at(-1)?.unit;
  const same = entries.filter(entry => entry.unit === unit);
  const withWeight = same.some(({ weight }) => Number(weight) > 0);
  const best = new Map();
  for (const entry of same) {
    const value = setValue(entry, withWeight);
    if (value > (best.get(entry.date)?.value || 0)) best.set(entry.date, { date: entry.date, entry, value });
  }
  return [...best.values()].sort((a, b) => a.date.localeCompare(b.date));
}
// Trainingsgewicht je Training, das älteste zuerst, gleiche Form wie bestSets(): value ist das schwerste Gewicht, bei Übungen
// ohne Gewicht die meisten Wiederholungen oder Sekunden
function trainingWeights(points, entries) {
  const withWeight = points.some(({ entry }) => Number(entry.weight) > 0);
  if (!withWeight) return points;
  return points.map(({ date }) => {
    const sets = entries.filter(entry => entry.date === date);
    const value = Math.max(...sets.map(({ weight }) => Number(weight) || 0));
    const heaviest = sets.filter(({ weight }) => (Number(weight) || 0) === value);
    return { date, value, entry: heaviest.reduce((best, entry) => (parseFloat(entry.reps) > parseFloat(best.reps) ? entry : best)) };
  });
}
// Geschätzte Maximalkraft in kg aus dem besten Satz, 0 = nicht schätzbar. Bei vielen Wiederholungen wird es zu ungenau
export function maxStrength(entries) {
  const usable = entries.filter(({ weight, reps, unit }) => Number(weight) > 0 && !unit && parseFloat(reps) <= 12);
  return Math.max(0, ...usable.map(entry => setValue(entry, true)));
}

// Unterschied zwischen zwei Sätzen in Worten: „+2,5 kg“, sonst „+2 Wdh.“. sign: 1 = stärker, -1 = schwächer
function changeText(before, now, sign) {
  const kilos = (Number(now.weight) || 0) - (Number(before.weight) || 0);
  const amount = (parseFloat(now.reps) || 0) - (parseFloat(before.reps) || 0);
  const mark = sign > 0 ? '+' : '−';
  return kilos * sign > 0 ? `${mark}${fmt(Math.abs(kilos))} kg` : `${mark}${fmt(Math.abs(amount))} ${now.unit || 'Wdh.'}`;
}
// Vergleicht das erste mit dem letzten Training einer Übung im Zeitraum. null: zu wenig Trainings
function compare(exId, entries, from) {
  const ex = exById(exId);
  if (!ex || ex.stretch) return null;
  const all = bestSets(entries);
  const points = all.filter(({ date }) => date >= from);
  if (points.length < 2) return null;
  const [first, last] = [points[0], points.at(-1)];
  const ratio = last.value / (first.value || last.value / 2); // von 0 kg auf ein Gewicht: gilt als doppelt
  const trend = ratio >= UP ? 1 : ratio < DOWN ? -1 : 0;
  const earlier = Math.max(0, ...all.filter(({ date }) => date < from).map(({ value }) => value), first.value);
  const weights = trainingWeights(points, entries);
  return { ex, points, weights, first, last, ratio, trend, change: trend ? changeText(first.entry, last.entry, trend) : '', isBest: points.some(({ value }) => value > earlier) };
}
// Alle vergleichbaren Übungen: die größte Steigerung zuerst
function compareAll(from, to) {
  const byExercise = new Map();
  for (const entry of between(get().log, '', to)) {
    if (!byExercise.has(entry.exId)) byExercise.set(entry.exId, []);
    byExercise.get(entry.exId).push(entry);
  }
  return [...byExercise].map(([exId, entries]) => compare(exId, entries, from)).filter(Boolean).sort((a, b) => b.ratio - a.ratio);
}

// So viel Prozent hat sich das Trainingsgewicht im Schnitt verändert. null: keine Übung mit Gewicht. exercises: aus compareAll()
export function weightChange(exercises) {
  const ratios = exercises.filter(({ weights }) => weights[0].value > 0 && Number(weights[0].entry.weight) > 0).map(({ weights }) => weights.at(-1).value / weights[0].value);
  return ratios.length ? Math.round((ratios.reduce((sum, ratio) => sum + ratio, 0) / ratios.length - 1) * 100) : null;
}

// ---------------------------------------------------------------- Muskeln
// Sätze je Muskel und Woche im Schnitt, samt Sport, bewertet wie in der Balance: { muscles }
function musclesPerWeek(from, to) {
  const weeks = Math.max(1, daysFrom(from, to) / 7);
  const sets = countMuscles(between(get().log, from, to).map(({ exId }) => [exById(exId), 1]));
  const sport = sportLoad(between(get().sportLog, from, to)).sets;
  return { muscles: Object.keys(TARGET).map(key => rateMuscle(key, (sets[key] + sport[key]) / weeks, sport[key] / weeks)) };
}

// ---------------------------------------------------------------- Alles zusammen
// Entwicklung in einem Zeitraum aus RANGES. before: Tage mit Training oder Sport im gleich langen Zeitraum davor, null = so weit
// reicht der Verlauf nicht zurück. bodyBefore: Muskeln davor, null = weniger als zwei Wochen bekannt, das wäre Zufall
export function development(range, end = lastDay()) {
  const days = range.weeks * 7;
  const from = addDays(end, 1 - days);
  const [beforeFrom, beforeTo] = [addDays(from, -days), addDays(from, -1)];
  const first = firstDate();
  const later = (a, b) => (a > b ? a : b);
  const before = activity(beforeFrom, beforeTo);
  return {
    from, hasLog: !!first,
    total: activity(from, end),
    before: first && first <= beforeFrom ? before : null,
    bars: timeline(range, end),
    exercises: compareAll(from, end),
    body: musclesPerWeek(first ? later(first, from) : from, end),
    bodyBefore: first && first <= addDays(beforeTo, -13) ? musclesPerWeek(later(first, beforeFrom), beforeTo) : null,
  };
}

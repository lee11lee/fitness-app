// Der Verlauf: erledigte Sätze und erledigter Sport
import { get, update } from './store.js';
import { today, trainDay } from './dates.js';

// Sätze seit Beginn des Trainingstags (4 Uhr früh)
export function setsToday() {
  const from = trainDay();
  return get().log.filter(entry => entry.date >= from);
}

// Verlauf einer Übung, neueste zuerst: [{ date, sets: [Einträge] }]
export function history(exId) {
  const byDate = new Map();
  for (const entry of get().log) {
    if (entry.exId !== exId) continue;
    if (!byDate.has(entry.date)) byDate.set(entry.date, []);
    byDate.get(entry.date).push(entry);
  }
  return [...byDate].sort(([a], [b]) => (a < b ? 1 : -1)).map(([date, sets]) => ({ date, sets }));
}

// Das letzte Training dieser Übung vor heute
export function lastTime(exId) {
  const current = new Set(setsToday().map(entry => entry.date)).add(today());
  return history(exId).find(day => !current.has(day.date)) || null;
}

// Der jüngste Satz dieser Übung
export const lastLog = exId => get().log.findLast(entry => entry.exId === exId) || null;

// ---------------------------------------------------------------- Sport
// Gehört ein Eintrag im Verlauf zu diesem Sport von heute?
const isSportEntry = (entry, sport) => entry.uid === sport.uid && entry.date === today();
// Heute schon erledigt?
export const sportDone = sport => get().sportLog.some(entry => isSportEntry(entry, sport));

// Heute erledigten Sport abhaken oder den Haken zurücknehmen
export function toggleSportDone(sport) {
  const done = sportDone(sport);
  update(s => {
    if (done) s.sportLog = s.sportLog.filter(entry => !isSportEntry(entry, sport));
    else s.sportLog.push({ ...sport, date: today() });
  });
}

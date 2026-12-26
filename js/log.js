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
// Gehört ein Eintrag im Verlauf zu diesem Sport an diesem Tag?
const isSportEntry = (entry, sport, date) => entry.uid === sport.uid && entry.date === date;
// Eintrag im Verlauf zu einer uid, sonst undefined
export const loggedSport = (uid, date) => get().sportLog.find(entry => isSportEntry(entry, { uid }, date));
// An diesem Tag erledigt?
export const sportDone = (sport, date) => !!loggedSport(sport.uid, date);

// Hält Sport als erledigt fest oder ändert den Eintrag. Sortiert nach Datum, auch wenn man später nachträgt
export function logSport(sport, date) {
  update(s => {
    const others = s.sportLog.filter(entry => !isSportEntry(entry, sport, date));
    s.sportLog = [...others, { ...sport, date }].sort((a, b) => a.date.localeCompare(b.date));
  });
}
// Nimmt erledigten Sport aus dem Verlauf
export function unlogSport(sport, date) {
  update(s => { s.sportLog = s.sportLog.filter(entry => !isSportEntry(entry, sport, date)); });
}
// Hakt Sport ab oder nimmt den Haken zurück
export function toggleSportDone(sport, date) {
  if (sportDone(sport, date)) unlogSport(sport, date);
  else logSport(sport, date);
}

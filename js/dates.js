// Datum und Wochentage. Ein Datum ist überall ein Text wie '2026-12-24', gerechnet wird mittags,
// damit die Zeitumstellung keinen Tag verschiebt.

export const DAY_MS = 864e5;
export const WEEK_MS = 7 * DAY_MS;

// Wochentage in der Reihenfolge der Anzeige. key ist der Schlüssel im gespeicherten Plan.
export const DAYS = [
  { key: 'mo', name: 'Montag', short: 'Mo' },
  { key: 'di', name: 'Dienstag', short: 'Di' },
  { key: 'mi', name: 'Mittwoch', short: 'Mi' },
  { key: 'do', name: 'Donnerstag', short: 'Do' },
  { key: 'fr', name: 'Freitag', short: 'Fr' },
  { key: 'sa', name: 'Samstag', short: 'Sa' },
  { key: 'so', name: 'Sonntag', short: 'So' },
];
export const dayName = key => DAYS.find(d => d.key === key).name;

// Position in der Woche mit Montag = 0 (JavaScript zählt ab Sonntag)
const weekdayIndex = date => (date.getDay() + 6) % 7;
export const todayDay = () => DAYS[weekdayIndex(new Date())];
export const todayKey = () => todayDay().key;

export const isIsoDate = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value);
export const dateOf = iso => new Date(iso + 'T12:00');
export function isoDate(date) {
  const twoDigits = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}
export const today = () => isoDate(new Date());

export function addDays(iso, count) {
  const date = dateOf(iso);
  date.setDate(date.getDate() + count);
  return isoDate(date);
}
export const mondayOf = iso => addDays(iso, -weekdayIndex(dateOf(iso)));

// Der Trainingstag endet erst um 4 Uhr früh, damit ein Training über Mitternacht zusammenbleibt.
export const trainDay = () => isoDate(new Date(Date.now() - 4 * 3600e3));
export const isPast = iso => iso < trainDay();

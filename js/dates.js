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
// „Montag“ zu mo
export const dayName = key => DAYS.find(d => d.key === key).name;

// Position in der Woche mit Montag = 0 (JavaScript zählt ab Sonntag)
const weekdayIndex = date => (date.getDay() + 6) % 7;
// Heutiger Wochentag { key, short, name }
export const todayDay = () => DAYS[weekdayIndex(new Date())];
// Schlüssel des heutigen Wochentags, etwa mo
export const todayKey = () => todayDay().key;

// Ist das ein Datum der Form 2026-12-24?
export const isIsoDate = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value);
// Date-Objekt zu einem Datum. Mittags, damit die Zeitumstellung nichts verschiebt
export const dateOf = iso => new Date(iso + 'T12:00');
// Datum der Form 2026-12-24 zu einem Date-Objekt
export function isoDate(date) {
  const twoDigits = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}
// Heutiges Datum
export const today = () => isoDate(new Date());

// Datum count Tage später, negativ = früher
export function addDays(iso, count) {
  const date = dateOf(iso);
  date.setDate(date.getDate() + count);
  return isoDate(date);
}
// Schlüssel des Wochentags zu einem Datum
export const keyOf = iso => DAYS[weekdayIndex(dateOf(iso))].key;
// Montag der Woche, in der ein Datum liegt
export const mondayOf = iso => addDays(iso, -weekdayIndex(dateOf(iso)));

// „Samstag, 26.12. (heute)“
export function dayWithDate(iso) {
  const [, month, day] = iso.split('-');
  const near = { [today()]: ' (heute)', [addDays(today(), 1)]: ' (morgen)' }[iso] || '';
  return `${dayName(keyOf(iso))}, ${+day}.${+month}.${near}`;
}

// Der Trainingstag endet erst um 4 Uhr früh, damit ein Training über Mitternacht zusammenbleibt.
export const trainDay = () => isoDate(new Date(Date.now() - 4 * 3600e3));
// Liegt ein Datum vor dem laufenden Trainingstag?
export const isPast = iso => iso < trainDay();

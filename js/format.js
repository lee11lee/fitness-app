// Gemeinsame Helfer für Texte und Zahlen in der Anzeige
import { MUSCLES } from './exercises.js';
import { isEven } from './sides.js';

const HTML_CHARS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
// Maskiert Text für HTML. Pflicht für alles, was der Nutzer, der Coach oder ein Link geliefert hat.
export const esc = text => String(text ?? '').replace(/[&<>"']/g, c => HTML_CHARS[c]);

// Zahl mit Komma, höchstens zwei Nachkommastellen
export const fmt = n => String(Math.round(n * 100) / 100).replace('.', ',');
// Auf halbe Sätze gerundet, denn Hilfsmuskeln zählen halb
export const fmtHalf = n => fmt(Math.round(n * 2) / 2);
// Zahl aus einem Eingabefeld, mit Komma oder Punkt
export const decimal = text => Math.min(1000, Math.max(0, parseFloat(String(text ?? '').replace(',', '.')) || 0));
// „1 Übung“, „3 Übungen“
export const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// Aufzählung in einem Satz: „Brust, Po und Waden“
export const sentence = words => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} und ${words.at(-1)}`);
// Sekunden als „1:05“
export const clock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

// Datum als „24.12.“, in anderen Jahren als „24.12.25“
export function dateDe(iso) {
  const [year, month, day] = String(iso).split('-');
  return `${+day}.${+month}.${year === String(new Date().getFullYear()) ? '' : year.slice(2)}`;
}

// Einheit einer Wiederholungsangabe: „30 Sek“ und „45 s“ sind Sekunden, „30-40 m“ Meter
export function repsUnit(reps) {
  if (/\d\s*(s|sek)\b|sekunden/i.test(reps)) return 'Sek.';
  return /\d\s*m\b|meter/i.test(reps) ? 'm' : 'Wdh.';
}
// „20 kg“ oder „Körpergewicht“
export const weightTxt = weight => (Number(weight) ? `${fmt(Number(weight))} kg` : 'Körpergewicht');
// Ein gemachter Satz: „8 × 22,5 kg“, „30 Sek.“
export function setTxt(entry) {
  if (entry.sides && !isEven(entry.sides)) return sidesTxt(entry);
  const amount = `${entry.reps || '–'}${entry.unit ? ' ' + entry.unit : ''}`;
  if (Number(entry.weight)) return `${amount} × ${fmt(Number(entry.weight))} kg`;
  return entry.unit ? amount : `${amount} Wdh.`;
}
// Links und rechts verschieden: „L 8 · R 10 × 20 kg“, „L 8 × 20 kg · R 8 × 22 kg“
function sidesTxt({ sides: { L, R }, unit }) {
  if (Number(L.weight) !== Number(R.weight)) return `L ${setTxt({ ...L, unit })} · R ${setTxt({ ...R, unit })}`;
  return `L ${L.reps || '–'} · R ${setTxt({ ...R, unit })}`;
}
// Vorgeschlagene Steigerung { weight } oder { reps }: „22,5 kg“, „10-12“
export const raiseTxt = raise => (raise.weight ? `${fmt(raise.weight)} kg` : raise.reps);
// „2 Aufwärmsätze“
export const warmTxt = n => `${n} Aufwärm${n > 1 ? 'sätze' : 'satz'}`;
// Anstrengung eines Satzes (RPE): entry.rpe geht von 1 (kaum anstrengend) bis 10 (maximal). Bis v1.96.0 gab es nur drei Antworten in entry.feel, die bleiben so gespeichert
const OLD_FEEL = { 1: { word: 'leicht', rpe: 5 }, 2: { word: 'gut', rpe: 7 }, 3: { word: 'hart', rpe: 9 } };
// Anstrengung eines Satzes von 1 bis 10, alte Antworten umgerechnet, 0 = nicht angegeben
export const effortOf = entry => entry.rpe || OLD_FEEL[entry.feel]?.rpe || 0;
// „RPE 8“, bei alten Antworten das Wort von damals, leer = nicht angegeben
export const effortTxt = entry => (entry.rpe ? `RPE ${entry.rpe}` : OLD_FEEL[entry.feel]?.word || '');
// Was eine Zahl von 1 bis 10 heißt. isReps: Der Satz zählt in Wiederholungen
export function effortWord(rpe, isReps) {
  const word = rpe < 4 ? 'kaum anstrengend' : rpe < 7 ? 'leicht' : rpe < 9 ? 'fordernd' : rpe < 10 ? 'hart' : 'maximale Anstrengung';
  return isReps && rpe >= 7 && rpe < 10 ? `${word}, ${10 - rpe} wäre${rpe < 9 ? 'n' : ''} noch gegangen` : word;
}

// Muskelname ohne den Zusatz in Klammern
export const muscleName = key => MUSCLES[key]?.split(' (')[0];

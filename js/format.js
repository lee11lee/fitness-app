// Gemeinsame Helfer für Texte und Zahlen in der Anzeige
import { MUSCLES } from './exercises.js';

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
  const amount = `${entry.reps || '–'}${entry.unit ? ' ' + entry.unit : ''}`;
  if (Number(entry.weight)) return `${amount} × ${fmt(Number(entry.weight))} kg`;
  return entry.unit ? amount : `${amount} Wdh.`;
}
// Vorgeschlagene Steigerung { weight } oder { reps }: „22,5 kg“, „10-12“
export const raiseTxt = raise => (raise.weight ? `${fmt(raise.weight)} kg` : raise.reps);
// „2 Aufwärmsätze“
export const warmTxt = n => `${n} Aufwärm${n > 1 ? 'sätze' : 'satz'}`;
// Antworten auf „Wie schwer war's?“
export const FEEL = { 1: 'leicht', 2: 'gut', 3: 'hart' };

// Muskelname ohne den Zusatz in Klammern
export const muscleName = key => MUSCLES[key]?.split(' (')[0];

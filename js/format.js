// Gemeinsame Helfer für die Anzeige
import { fmt } from './analysis.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Zahl aus einem Eingabefeld, mit Komma oder Punkt
export const decimal = t => Math.min(1000, Math.max(0, parseFloat(String(t ?? '').replace(',', '.')) || 0));
// Einheit einer Wiederholungsangabe: „30 Sek“ und „45 s“ sind Sekunden, „30-40 m“ Meter
export const repsUnit = r => /\d\s*(s|sek)\b|sekunden/i.test(r) ? 'Sek.' : /\d\s*m\b|meter/i.test(r) ? 'm' : 'Wdh.';
export const dateDe = d => { const [y, m, t] = String(d).split('-'); return `${+t}.${+m}.${y === String(new Date().getFullYear()) ? '' : y.slice(2)}`; };
// Ein gemachter Satz: „8 × 22,5 kg“, „30 Sek.“
export const setTxt = l => `${l.reps || '–'}${l.unit ? ' ' + l.unit : ''}${Number(l.weight) ? ` × ${fmt(Number(l.weight))} kg` : l.unit ? '' : ' Wdh.'}`;
export const FEEL = { 1: 'leicht', 2: 'gut', 3: 'hart' }; // „Wie schwer war's?“
export const weightTxt = w => (Number(w) ? `${fmt(Number(w))} kg` : 'Körpergewicht');

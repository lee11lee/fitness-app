// Haltetimer für Übungen mit Sekunden: 5 Sekunden zum Einrichten, dann herunterzählen, bei „pro Seite“ mit Seitenwechsel.
// Ein laufender Timer ist { secs, min, sides, start: Zeitpunkt, ab dem gehalten wird }.
import { tone } from '../audio.js';
import { repsUnit } from '../format.js';

const LEAD = 5; // Sekunden zum Einrichten
const SWITCH = 5; // Sekunden für den Seitenwechsel
const END_TONE = [990, 0.45]; // Höhe und Länge des Schlusstons
const LOW_TONE = 620;

// Timer zu einer Übung im Plan, null = die Übung wird nicht gehalten. min: unteres Ziel bei „20-30 Sek“
export function holdFor(it) {
  if (repsUnit(it.reps) !== 'Sek.') return null;
  const [, from, to] = /(\d+)(?:\s*[-–]\s*(\d+))?/.exec(it.reps) || [];
  const secs = Math.min(1800, Number(to || from) || 0);
  return secs ? { secs, min: to ? Number(from) : 0, sides: /seite|bein|arm/i.test(it.reps) ? 2 : 1 } : null;
}
// „2 × 30 s“ für den Knopf
export function holdText(it) {
  const { sides, secs } = holdFor(it);
  return `${sides > 1 ? '2 × ' : ''}${secs} s`;
}
// Startet die Zeit nach ein paar Sekunden zum Einrichten
export const startHoldTimer = hold => ({ ...hold, start: Date.now() + LEAD * 1000 });
// Zeitpunkt, zu dem alle Seiten gehalten sind
export const holdEnd = hold => hold.start + (hold.sides * hold.secs + (hold.sides - 1) * SWITCH) * 1000;

// Wo der Timer steht: { phase: 'lead' | 'hold' | 'switch' | 'end', side, left: Sekunden, held: gehalten }
export function holdState(hold, at = Date.now()) {
  const { secs, sides } = hold;
  const time = (at - hold.start) / 1000;
  const secondSide = secs + SWITCH;
  if (time < 0) return { phase: 'lead', side: 1, left: -time, held: 0 };
  if (time < secs) return { phase: 'hold', side: 1, left: secs - time, held: time };
  if (sides === 1 || time >= secondSide + secs) return { phase: 'end', side: sides, left: 0, held: secs };
  if (time < secondSide) return { phase: 'switch', side: 1, left: secondSide - time, held: secs };
  return { phase: 'hold', side: 2, left: secondSide + secs - time, held: time - secondSide };
}

// Gehaltene Sekunden beider Seiten: [erste, zweite], null = nur eine Seite oder die zweite war noch nicht dran
export function heldSides(hold, at) {
  const { side, held } = holdState(hold, at);
  return side === 2 ? [hold.secs, Math.round(held)] : null;
}

// Pieptöne ab Beginn des Einrichtens: hoch = los, tief = unteres Ziel geschafft, lang = Ende
export function holdTones({ secs, min, sides }) {
  const starts = Array.from({ length: sides }, (_, side) => LEAD + side * (secs + SWITCH));
  return starts.flatMap(at => [tone(at), ...(min ? [tone(at + min, LOW_TONE)] : []), tone(at + secs, ...END_TONE)]);
}
// Dauer in Sekunden samt Einrichten
export const holdLength = hold => LEAD + (holdEnd(hold) - hold.start) / 1000;
// Der jüngste Ton, der zwischen zwei Zeitpunkten fällig war
export function dueTone(hold, after, now) {
  const begin = hold.start - LEAD * 1000;
  return holdTones(hold).findLast(({ at }) => begin + at * 1000 <= now && begin + at * 1000 > after);
}

// Aus den Übungen des Tages wird ein geführter Ablauf: was dran ist, in welcher Reihenfolge und wie lange.
// Ein Schritt ist { exId, uid: Eintrag im Plan ('' beim Aufwärmen), amount: Umfang als Text, secs: Sekunden je Seite,
// sides: 1 oder 2, isHold: wird gehalten, posture: Körperlage, round: wievielte Runde }.
import { get, exById } from '../store.js';
import { groupsOf } from '../exercises.js';
import { warmAmount } from '../warmup.js';
import { motionFor } from '../motions3d-coach.js';

const MOTION_SPEED = 0.5; // so schnell zeigt die Figur im Training ihre Bewegung
const DEFAULT_CYCLE = 6; // Sekunden je Wiederholung, wenn es keine Bewegung gibt
const MIN_SECS = 15;
const MAX_SECS = 60; // je Seite, länger wird es zäh
const TALK_SECS = 18; // Ansage und Übergang je Schritt, nur für die geschätzte Dauer

// Beim Aufwärmen geht es vom Boden in den Stand, danach steht man bereit fürs Training. Dehnen und Yoga enden im Liegen
const RISING = ['lying', 'sitting', 'kneeling', 'standing'];
const SINKING = ['standing', 'kneeling', 'sitting', 'lying'];
export const POSTURE_NAMES = { lying: 'im Liegen', sitting: 'im Sitzen', kneeling: 'auf Händen oder Knien', standing: 'im Stehen' };

// Körperlage nach der beschriebenen Ausgangsposition
export function postureOf(ex) {
  const setup = ex.setup || '';
  if (/rückenlage|bauchlage|seitenlage|bäuchlings|auf den rücken|auf die seite|auf den bauch/i.test(setup)) return 'lying';
  if (/sitz/i.test(setup)) return 'sitting';
  if (/vierfüßler|liegestütz|im stütz|knie(n|stand)|knie auf eine|aufrecht knien|hände etwas weiter|unterarme auf/i.test(setup)) return 'kneeling';
  return 'standing';
}
// Ordnet nach Körperlage, gleiche bleiben in ihrer Reihenfolge
const byPosture = (steps, order) => steps.toSorted((a, b) => order.indexOf(a.posture) - order.indexOf(b.posture));

// Zeigt die Bewegung schon beide Seiten, im Wechsel oder gleichzeitig?
const showsBothSides = motion => motion.keys.some(key => /^Seite wechseln|^Auf dem anderen Bein|in beiden Händen/.test(key.label));
// Sekunden, die ein Durchgang der Bewegung im Bild dauert
const cycleSeconds = motion => (motion ? motion.keys.reduce((sum, key) => sum + key.d, 0) / MOTION_SPEED : DEFAULT_CYCLE);

// Dauer und Seiten zu einer Angabe wie „8 ×“, „20 Sek. pro Seite“ oder „30-45 s“. Bei zwei Zahlen gilt die kleinere
export function timing(ex, amount) {
  const motion = motionFor(ex);
  const count = Number(/\d+/.exec(amount)?.[0]) || 8;
  const isHold = /\d\s*(sek|s\b)/i.test(amount);
  const isPerSide = /pro (seite|bein|arm)/i.test(amount);
  const sides = isPerSide && (isHold || !motion || !showsBothSides(motion)) ? 2 : 1;
  const secs = isHold ? count : count * cycleSeconds(motion);
  return { secs: Math.round(Math.min(MAX_SECS, Math.max(MIN_SECS, secs))), sides, isHold };
}
// Ein Schritt des Ablaufs
function stepFor(exId, amount, uid = '', round = 1) {
  const ex = exById(exId);
  return { exId, uid, amount: String(amount), round, posture: postureOf(ex), ...timing(ex, String(amount)) };
}

// ---------------------------------------------------------------- Aufwärmen
// Schritte für das Aufwärmen eines Tages. done: schon abgehakte Übungen
export function warmupSteps(dayKey, done = []) {
  const ids = get().days[dayKey].warmup.filter(id => exById(id) && !done.includes(id));
  return byPosture(ids.map(id => stepFor(id, warmAmount(id))), RISING);
}

// ---------------------------------------------------------------- Yoga und Dehnen im Training
// Passt die Übung in einen fließenden Teil? Nur ruhige ohne Gewicht, Kraftübungen behalten Sätze und Pausen
export function isFlowItem(it) {
  const ex = exById(it.exId);
  return !!ex && !Number(it.weight) && !it.ss && (!!ex.stretch || groupsOf(ex).includes('yoga'));
}
// Offene Yoga- und Dehnübungen des laufenden Trainings, Runde für Runde: erst jede einmal, dann alle mit einem zweiten Satz
export function flowSteps(session) {
  const open = session.items.flatMap((it, i) => {
    const left = session.canPlay(i) && isFlowItem(it) ? Number(it.sets) - session.doneSets(i) : 0;
    return left > 0 ? [{ it, left }] : [];
  });
  const rounds = Math.max(0, ...open.map(({ left }) => left));
  return Array.from({ length: rounds }, (_, round) => {
    const steps = open.filter(({ left }) => left > round).map(({ it }) => stepFor(it.exId, it.reps, it.uid, round + 1));
    return byPosture(steps, SINKING);
  }).flat();
}

// Geschätzte Dauer in Minuten
export const flowMinutes = steps => Math.max(1, Math.round(steps.reduce((sum, step) => sum + step.secs * step.sides + TALK_SECS, 0) / 60));

// „Wenig Zeit“: den heutigen Tag auf die wichtigsten Übungen kürzen. Ändert nie den Plan, nur die Zahl der Sätze für heute.
import { exById } from './store.js';
import { partner } from './today.js';
import { repsUnit } from './format.js';
import { groupsOf } from './exercises.js';
import { mixRest, mixStage } from './goals.js';

const MAX_SETS = 30;

// ---------------------------------------------------------------- Dauer
const PER_SET = 10; // Sekunden zum Einrichten je Satz
const PER_EXERCISE = 60; // Weg und Aufbau je Übung
const PER_WARM_SET = 45;

// Sekunden für einen Satz, geschätzt aus der oberen Wiederholungszahl
function setSeconds(reps) {
  const numbers = (String(reps).match(/\d+/g) || [10]).slice(0, 2).map(Number);
  const perRep = { 'Sek.': 1, m: 1.2, 'Wdh.': 3.5 }[repsUnit(reps)];
  const sides = /seite|bein|arm/i.test(reps) ? 2 : 1;
  return Math.max(...numbers) * perRep * sides;
}
// Geschätzte Dauer in Minuten. sets: Sätze je Übung (uid), done: schon geschaffte Sätze je Position,
// mix: Tag im Wechsel, dort ist die Pause zwischen zwei verschiedenen Übungen kürzer
export function minutes(items, sets, done = [], mix = false) {
  const left = i => Math.max(0, (sets[items[i].uid] ?? Number(items[i].sets)) - (done[i] || 0));
  const round = mix ? items.map((it, i) => i).filter(i => left(i) && exById(items[i].exId) && mixStage(items, i) === 1) : [];
  // Pause nach einem Satz. Im Wechsel geschätzt mit der Übung, die in der Runde folgt
  const restAfter = (it, i) => {
    const next = round[(round.indexOf(i) + 1) % round.length];
    return round.length > 1 && round.includes(i) ? mixRest(it, items[next]) : Number(it.rest) || 0;
  };
  const seconds = (it, i) => {
    if (!left(i) || !exById(it.exId)) return 0;
    const mate = partner(items, i);
    const rest = mate > i && left(mate) ? 0 : restAfter(it, i); // im Supersatz folgt die Pause erst nach dem Partner
    const start = done[i] ? 0 : PER_EXERCISE + (Number(it.warm) || 0) * PER_WARM_SET;
    return left(i) * (setSeconds(it.reps) + PER_SET + rest) + start;
  };
  return Math.round(items.reduce((sum, it, i) => sum + seconds(it, i), 0) / 60);
}

// ---------------------------------------------------------------- Kürzen
const FAMILY = { squat: 'Beine', lunge: 'Beine', hinge: 'Hüfte', hpush: 'Drücken', vpush: 'Drücken', hpull: 'Ziehen', vpull: 'Ziehen' };

// Wichtig zuerst: große Grundübungen, möglichst je eine für Beine, Hüfte, Drücken und Ziehen. Dann Rumpf, dann alles andere.
function ranked(items) {
  const left = items.map((it, i) => ({ i, uid: it.uid, ex: exById(it.exId) })).filter(x => x.ex);
  const ordered = [];
  const families = new Set(); // schon abgedeckt
  const muscles = new Set();
  const moveScore = ex => {
    const family = FAMILY[ex.pattern];
    if (family) return families.has(family) ? 40 : 100;
    if (ex.stretch || groupsOf(ex).includes('mobility')) return 0;
    return ex.pattern ? 30 : 20;
  };
  const score = ({ ex, i }) => {
    const isNewMuscle = !(ex.primary || []).some(muscle => muscles.has(muscle));
    return moveScore(ex) + (isNewMuscle ? 15 : 0) - i / 100;
  };
  while (left.length) {
    const best = left.reduce((a, b) => (score(b) > score(a) ? b : a));
    left.splice(left.indexOf(best), 1);
    ordered.push(best);
    families.add(FAMILY[best.ex.pattern]);
    for (const muscle of best.ex.primary || []) muscles.add(muscle);
  }
  return ordered;
}

// Sätze je Übung, die in die Zeit passen. Geschaffte Sätze bleiben, mindestens ein offener Satz bleibt übrig.
export function shorten(items, limit, done = [], mix = false) {
  const sets = Object.fromEntries(items.map((it, i) => [it.uid, done[i] || 0]));
  const order = ranked(items);
  // Erhöht eine Übung auf n Sätze, wenn die Zeit reicht
  const raiseTo = ({ i, uid }, n) => {
    const before = sets[uid];
    const wanted = Math.min(Number(items[i].sets), n);
    if (wanted <= before) return;
    sets[uid] = wanted;
    if (minutes(items, sets, done, mix) > limit) sets[uid] = before;
  };
  // Erst jede Übung mit zwei Sätzen, dann reihum einen mehr
  for (const entry of order) raiseTo(entry, 2);
  for (let n = 3; n <= MAX_SETS; n++) {
    for (const entry of order) if (sets[entry.uid] === n - 1) raiseTo(entry, n);
  }
  const hasOpenSet = items.some((it, i) => sets[it.uid] > (done[i] || 0));
  const firstOpen = order.find(({ i }) => (done[i] || 0) < Number(items[i].sets));
  if (!hasOpenSet && firstOpen) sets[firstOpen.uid]++;
  return sets;
}

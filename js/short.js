// „Wenig Zeit“: den heutigen Tag auf die wichtigsten Übungen kürzen. Ändert nie den Plan, nur die Zahl der Sätze für heute.
import { exById, partner } from './store.js';
import { repsUnit } from './format.js';
import { groupsOf } from './exercises.js';

const FAMILY = { squat: 'Beine', lunge: 'Beine', hinge: 'Hüfte', hpush: 'Drücken', vpush: 'Drücken', hpull: 'Ziehen', vpull: 'Ziehen' };
const twice = r => (/seite|bein|arm/i.test(r) ? 2 : 1);

// Geschätzte Dauer in Minuten. sets: Sätze je Übung (uid), done: schon geschaffte Sätze je Position
export function minutes(items, sets, done = []) {
  let sec = 0;
  const left = i => Math.max(0, (sets[items[i].uid] ?? Number(items[i].sets)) - (done[i] || 0));
  items.forEach((it, i) => {
    const n = left(i), nums = (String(it.reps).match(/\d+/g) || [10]).map(Number), reps = Math.max(...nums.slice(0, 2));
    if (!n || !exById(it.exId)) return;
    const work = repsUnit(it.reps) === 'Sek.' ? reps : repsUnit(it.reps) === 'm' ? reps * 1.2 : reps * 3.5;
    const j = partner(items, i), noRest = j > i && left(j); // im Supersatz folgt die Pause erst nach dem Partner
    sec += n * (work * twice(it.reps) + 10 + (noRest ? 0 : Number(it.rest) || 0)) + (done[i] ? 0 : 60 + (Number(it.warm) || 0) * 45);
  });
  return Math.round(sec / 60);
}

// Wichtig zuerst: große Grundübungen, möglichst je eine für Beine, Hüfte, Drücken und Ziehen. Dann Rumpf, dann alles andere.
function ranked(items) {
  const left = items.map((it, i) => ({ i, uid: it.uid, ex: exById(it.exId) })).filter(x => x.ex), out = [], fams = new Set(), muscles = new Set();
  const score = ({ ex, i }) => {
    const fam = FAMILY[ex.pattern], easy = ex.stretch || groupsOf(ex).includes('mobility');
    return (fam ? (fams.has(fam) ? 40 : 100) : easy ? 0 : ex.pattern ? 30 : 20) + ((ex.primary || []).some(m => muscles.has(m)) ? 0 : 15) - i / 100;
  };
  while (left.length) {
    const best = left.reduce((a, b) => (score(b) > score(a) ? b : a));
    left.splice(left.indexOf(best), 1); out.push(best);
    if (FAMILY[best.ex.pattern]) fams.add(FAMILY[best.ex.pattern]);
    for (const m of best.ex.primary || []) muscles.add(m);
  }
  return out;
}

// Sätze je Übung, die in die Zeit passen. Geschaffte Sätze bleiben, mindestens ein offener Satz bleibt übrig.
export function shorten(items, min, done = []) {
  const sets = Object.fromEntries(items.map((it, i) => [it.uid, done[i] || 0])), order = ranked(items);
  const grow = ({ i, uid }, to) => {
    const old = sets[uid], n = Math.min(Number(items[i].sets), to);
    if (n <= old) return;
    sets[uid] = n;
    if (minutes(items, sets, done) > min) sets[uid] = old;
  };
  for (const x of order) grow(x, 2);
  for (let n = 3; n <= 30; n++) for (const x of order) if (sets[x.uid] === n - 1) grow(x, n);
  if (!items.some((it, i) => sets[it.uid] > (done[i] || 0))) {
    const x = order.find(({ i }) => (done[i] || 0) < Number(items[i].sets));
    if (x) sets[x.uid]++;
  }
  return sets;
}

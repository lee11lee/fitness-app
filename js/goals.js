// Trainingsziele und die eine zentrale Reihenfolge-Logik. Aus Ziel und Position im Tag folgen Sätze, Wiederholungen, Pause und Aufwärmsätze.
import { exById, partner, uid, lastTime, history } from './store.js';
import { repsUnit } from './format.js';
import { groupsOf } from './exercises.js';
import { traits, BASICS } from './traits.js';

export const GOALS = {
  hyp: { name: 'Hypertrophie', load: '60–80 % vom Maximum', reserve: '0–2 Wdh. in Reserve',
    proof: 'Gut belegt: rund 10 Sätze pro Muskel und Woche. Mehr als 90 Sekunden Pause bringt kaum Zusatznutzen. Die genaue Wiederholungszahl ist eher Konvention.',
    text: 'Muskeln wachsen durch genug anstrengende Sätze pro Woche. Nimm ein Gewicht, bei dem am Ende höchstens zwei saubere Wiederholungen übrig wären.' },
  max: { name: 'Maximalkraft', load: '80–90 % vom Maximum', reserve: '1–3 Wdh. in Reserve',
    proof: 'Gut belegt: Lasten ab 80 % und die wichtigsten Übungen zuerst. Pausenlänge und Reserve sind Konvention.',
    text: 'Wenige schwere Wiederholungen mit langen Pausen machen dich bei den Grundübungen stärker. Beende den Satz, solange noch ein bis drei saubere Wiederholungen übrig wären.' },
  end: { name: 'Kraftausdauer', load: '30–60 % vom Maximum', reserve: 'leicht und zügig',
    proof: 'Dünn belegt: Die ACSM nennt 2026 zu wenig Daten für genaue Vorgaben. Die Werte hier sind Konvention.',
    text: 'Viele Wiederholungen mit leichtem Gewicht und kurzen Pausen lassen dich länger durchhalten. Supersätze passen hier besonders gut.' },
  pow: { name: 'Schnellkraft', load: '30–60 % vom Maximum', reserve: 'weit weg vom Limit',
    proof: 'Gut belegt: 30 bis 70 % und so schnell wie möglich, höchstens 24 Wiederholungen je Übung. Pausenlänge ist Konvention.',
    text: 'Beweg ein leichtes Gewicht so schnell und sauber wie möglich. Beende den Satz, sobald du langsamer wirst.' },
};
export const DEFAULT_GOAL = 'hyp';

const LEGS = ['knee', 'hip'], PUSH = ['hpush', 'vpush'], PULL = ['hpull', 'vpull'];
const SIZE = { quads: 0, hamstrings: 0, glutes: 0, chest: 1, lats: 1, upperback: 1, lowerback: 1, adductors: 1, frontdelt: 2, sidedelt: 2, reardelt: 2 }; // sonst 3: Arme, Waden
const isEasy = ex => ex.stretch || (groupsOf(ex)[0] === 'mobility');
const rehab = ex => isEasy(ex) || /^achilles_/.test(ex.id); // feste Vorgaben, die kein Ziel ändert
const both = it => ({ it, ex: exById(it.exId) });

// ---------------------------------------------------------------- Reihenfolge
// 1 explosiv oder technisch schwer, 2 schwere Grundübung, 3 leichtere Grundübung, 4 Isolation, 5 Rumpf, 6 Dehnen
export function tier(ex) {
  if (!ex || isEasy(ex)) return 6;
  const t = traits(ex);
  if (t.explosive || (t.multi && t.cns === 3 && t.skill === 3)) return 1;
  if (t.move === 'core') return 5;
  return !t.multi || t.move === 'iso' ? 4 : t.cns >= 2 ? 2 : 3;
}
// Bei Grundübungen zählt nur Beine vor Oberkörper: Wer dort vorn steht, darf der Plan bestimmen (wechselnder Schwerpunkt)
const size = ex => { const t = traits(ex); return t.multi && BASICS.includes(t.move) ? (LEGS.includes(t.move) ? 0 : 1) : SIZE[ex.primary?.[0]] ?? 3; };
export function side(ex) {
  const { move } = traits(ex), m = ex.primary?.[0];
  if (PUSH.includes(move)) return 'push';
  if (PULL.includes(move)) return 'pull';
  if (move !== 'iso') return '';
  return ['chest', 'triceps', 'frontdelt', 'sidedelt'].includes(m) ? 'push' : ['lats', 'upperback', 'reardelt', 'biceps'].includes(m) ? 'pull' : '';
}
// Sortiert einen Tag. Rumpf und unterer Rücken kommen dadurch nie vor Kniebeugen, Bizeps nie vor schweres Ziehen.
// Supersätze bleiben zusammen und stehen dort, wo ihre wichtigere Übung hingehört.
export function sortItems(items) {
  const blocks = [];
  items.forEach((it, i) => { const j = partner(items, i); if (j < i && j >= 0) return; blocks.push(j > i ? [it, items[j]] : [it]); });
  const key = b => b.map(it => exById(it.exId)).map(ex => (ex ? tier(ex) * 10 + size(ex) : 99)).sort((a, z) => a - z)[0];
  const list = blocks.map((b, i) => ({ b, i, k: key(b), side: b.length > 1 ? '' : side(exById(b[0].exId) || {}), plane: exById(b[0].exId)?.pattern?.[0] })).sort((a, z) => a.k - z.k || a.i - z.i);
  const out = [];
  while (list.length) { // Bei Gleichstand Drücken und Ziehen abwechseln, möglichst in derselben Ebene
    const last = out.at(-1), same = list.filter(x => x.k === list[0].k), other = last?.side ? same.filter(x => x.side && x.side !== last.side) : [];
    const next = other.find(x => x.plane === last.plane) || other[0] || same[0];
    list.splice(list.indexOf(next), 1); out.push(next);
  }
  return out.flatMap(x => x.b);
}

// ---------------------------------------------------------------- Zielwerte
// Ein Ganzkörpertag trainiert Beine, Drücken und Ziehen. Damit er nicht ausufert, bekommen dort nur die ersten zwei Übungen den vollen Umfang.
export function fullBody(items) {
  const m = items.map(it => exById(it.exId)).filter(Boolean).map(ex => traits(ex)).filter(t => t.multi).map(t => t.move);
  return [LEGS, PUSH, PULL].every(g => g.some(x => m.includes(x)));
}
// Welche der sechs Grundmuster fehlen? Es zählen nur mehrgelenkige Übungen
export const missingBasics = (items, need = BASICS) => need.filter(b => !items.some(it => { const ex = exById(it.exId), t = ex && !ex.stretch && traits(ex); return t && t.multi && t.move === b; }));

//        [Sätze erste, zweite, weitere, weitere am Ganzkörpertag], Pause [erste zwei, weitere, Isolation], Aufwärmsätze der ersten
const RULE = {
  hyp: { sets: [4, 3, 3, 2], rest: [120, 90, 60], warm: 2 },
  max: { sets: [4, 3, 3, 2], rest: [240, 120, 90], warm: 3 },
  end: { sets: [3, 2, 2, 2], rest: [60, 45, 30], warm: 1 },
  pow: { sets: [4, 3, 3, 2], rest: [180, 120, 60], warm: 3 },
};
function repsFor(goal, t, main, own) { // own: eigenes Körpergewicht als Last (Klimmzüge, Dips)
  if (own && goal === 'hyp') return '6-10';
  if (own && goal === 'end') return '8-15';
  if (goal === 'hyp') return !t.multi ? '10-15' : t.cns === 3 ? '6-8' : '8-12';
  if (goal === 'max') return !t.multi ? '6-10' : main && t.heavy ? '3-5' : '6-8';
  if (goal === 'end') return !t.multi ? '15-25' : t.skill === 3 ? '15' : '15-20'; // schwierige Technik nicht bis zur Erschöpfung
  return !t.multi ? '8-10' : '3-5';
}
const FAMILY = { knee: 'knee', hip: 'hip', hpush: 'push', vpush: 'push', hpull: 'pull', vpull: 'pull' };
// Werte aller Übungen eines Tages für ein Ziel: Liste von { sets, reps, rest, warm }, null = Übung bleibt, wie sie ist
// easy: Einstiegswochen eines Programms, die ersten zwei Übungen haben einen Satz weniger (ease merkt sich das)
export function goalValues(items, goal, easy = false) {
  const r = RULE[goal], full = fullBody(items), warmed = new Set();
  let n = 0; // wievielte Grundübung
  return items.map(both).map(({ it, ex }) => {
    if (!ex || rehab(ex)) return null;
    const t = traits(ex), basic = t.multi && BASICS.includes(t.move), pos = basic ? n++ : 9, main = pos < 2;
    const less = easy && main && r.sets[pos] > 2;
    const sets = main ? r.sets[pos] - less : full ? r.sets[3] : goal === 'pow' && !basic ? 2 : r.sets[2];
    const each = /pro \S+/.exec(it.reps)?.[0], unit = repsUnit(it.reps);
    if (t.move === 'core' || unit !== 'Wdh.') return { sets: Math.min(Number(ex.defaults?.sets) || 3, sets), reps: it.reps, rest: Math.min(Number(it.rest) || 45, 60), warm: 0, ease: undefined };
    const noLoad = !Number(it.weight) && (Number(ex.defaults?.weight) || !t.heavy);
    let warm = 0;
    if (basic && t.cns >= 2 && !warmed.has(FAMILY[t.move])) warm = !warmed.size ? r.warm : goal === 'end' ? 0 : 1;
    if (basic) warmed.add(FAMILY[t.move]);
    return { sets, reps: repsFor(goal, t, main, t.heavy && !Number(ex.defaults?.weight)) + (each ? ` ${each}` : ''), rest: r.rest[main ? 0 : basic ? 1 : 2], warm: noLoad ? Math.min(warm, t.explosive ? 1 : 0) : warm, ease: less ? 1 : undefined };
  });
}
const NUMS = ['sets', 'reps', 'rest', 'warm', 'weight'];
const pick = it => Object.fromEntries(NUMS.map(k => [k, it[k] ?? 0]).concat([['ease', it.ease]]));
// Schaltet einen Tag auf ein Ziel um. Die bisherigen Werte bleiben je Ziel gespeichert (vals), 'own' sind die Werte vor der ersten Auswahl.
export function setGoal(day, goal, easy = false) {
  const from = day.goal || 'own';
  if (from === goal) return;
  day.vals = { ...day.vals, [from]: Object.fromEntries(day.items.map(it => [it.uid, pick(it)])) };
  for (const it of day.items) if (it.plain) { Object.assign(it, it.plain); delete it.plain; } // explosive Varianten gibt es nur bei Schnellkraft
  const saved = day.vals[goal] || {}, calc = goal === 'own' ? [] : goalValues(day.items, goal, easy);
  day.items.forEach((it, i) => Object.assign(it, saved[it.uid] || calc[i] || {}));
  day.goal = goal === 'own' ? undefined : goal;
  day.askW = day.goal && weightHints(day).length ? true : undefined;
}
// Ziele sind nur sinnvoll, wo es Kraftübungen gibt. Maximalkraft braucht etwas zum Beladen.
export const canGoal = day => day.items.some(it => { const ex = exById(it.exId); return ex && !rehab(ex); });
export const goalOk = (day, goal) => goal !== 'max' || day.items.some(it => { const ex = exById(it.exId); return ex && traits(ex).heavy; });

// Schnellkraft: explosive Varianten für die erste Knie- und die erste Hüftübung, [{ uid, to }]
const JUMP = { knee: 'surf_squat_jump', hip: 'kb_swing' };
export function explosiveSwaps(day) {
  const out = [];
  for (const [move, to] of Object.entries(JUMP)) {
    const its = day.items.filter(it => { const ex = exById(it.exId), t = ex && traits(ex); return t?.multi && t.move === move; });
    if (its.length && !its.some(it => traits(exById(it.exId)).explosive)) out.push({ uid: its[0].uid, to });
  }
  return out;
}

// ---------------------------------------------------------------- Gewicht
const topReps = r => { const m = /(\d+)(?:\s*[-–]\s*(\d+))?/.exec(r); return m ? Number(m[2] || m[1]) : 0; };
// Geschätztes Maximum (Formel von Epley). Aus dem letzten Training der vergangenen 90 Tage, sonst aus dem Gewicht vor der Umstellung. Eine Schätzung, kein Test.
function estimateMax(it, before) {
  const seen = lastTime(it.exId) || history(it.exId)[0], last = seen && Date.now() - Date.parse(seen.date) < 90 * 864e5 ? seen : null, sets = (last?.sets || []).filter(l => Number(l.weight) && (l.unit || 'Wdh.') === 'Wdh.' && parseFloat(l.reps) > 0);
  if (sets.length) return Math.max(...sets.map(l => Number(l.weight) * (1 + Math.min(15, parseFloat(l.reps)) / 30)));
  const w = Number(before?.weight), r = topReps(before?.reps || '');
  return w && r && repsUnit(before.reps) === 'Wdh.' ? w * (1 + Math.min(15, r + 2) / 30) : 0;
}
// Vorschläge für passende Gewichte: [{ uid, ex, from, to }]. Übernommen wird nur auf Knopfdruck.
export function weightHints(day) {
  if (!day.goal) return [];
  const before = day.vals?.own || day.vals?.hyp || {};
  return day.items.map(both).map(({ it, ex }) => {
    if (!ex || rehab(ex) || !Number(it.weight) || repsUnit(it.reps) !== 'Wdh.') return null;
    const max = estimateMax(it, before[it.uid]); if (!max) return null;
    const t = traits(ex), share = day.goal === 'pow' && t.multi ? 0.45 : 1 / (1 + (topReps(it.reps) + 2) / 30);
    const bar = /^Langhantel/.test(ex.equipment || ''), step = bar || max * share >= 30 ? 2.5 : 1;
    const to = Math.max(bar ? 20 : 1, Math.floor(max * share / step + 1e-6) * step), from = Number(it.weight);
    return Math.abs(to - from) < step ? null : { uid: it.uid, ex, from, to };
  }).filter(Boolean);
}

// ---------------------------------------------------------------- Supersätze
const AUTO = 'auto_'; // so beginnen Paare, die die App gebildet hat
export const hasAuto = items => items.some(it => it.ss?.startsWith(AUTO));
// Ab der dritten Übung Drücken und Ziehen paaren. Gibt eine neue Liste zurück, die ersten zwei bleiben allein.
export function pairUp(items) {
  const out = items.slice(0, 2).map(it => ({ ...it })), rest = items.slice(2).map(it => ({ ...it }));
  while (rest.length) {
    const a = rest.shift(), ex = exById(a.exId), s = ex && !a.ss && !rehab(ex) && side(ex);
    out.push(a);
    if (!s) continue;
    const fit = rest.filter(b => { const e = exById(b.exId), z = e && !b.ss && !rehab(e) && side(e); return z && z !== s && traits(e).multi === traits(ex).multi; });
    const b = fit.find(b => exById(b.exId).pattern?.[0] === ex.pattern?.[0]) || fit[0];
    if (!b) continue;
    rest.splice(rest.indexOf(b), 1); a.ss = b.ss = AUTO + uid(); out.push(b);
  }
  return out;
}
export const unpair = items => items.map(it => (it.ss?.startsWith(AUTO) ? { ...it, ss: undefined } : it));

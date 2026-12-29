// Trainingsziele und die eine zentrale Reihenfolge-Logik. Aus Ziel und Position im Tag folgen Sätze, Wiederholungen, Pause und Aufwärmsätze.
import { exById } from './store.js';
import { mainItems, partner } from './today.js';
import { lastTime, history } from './log.js';
import { DAY_MS } from './dates.js';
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
    text: 'Viele Wiederholungen mit leichtem Gewicht und kurzen Pausen lassen dich länger durchhalten. Nimm ein Gewicht, mit dem alle Wiederholungen sauber bleiben.' },
  pow: { name: 'Schnellkraft', load: '30–60 % vom Maximum', reserve: 'weit weg vom Limit',
    proof: 'Gut belegt: 30 bis 70 % und so schnell wie möglich, höchstens 24 Wiederholungen je Übung. Pausenlänge ist Konvention.',
    text: 'Beweg ein leichtes Gewicht so schnell und sauber wie möglich. Beende den Satz, sobald du langsamer wirst.' },
};
export const DEFAULT_GOAL = 'hyp';

const LEGS = ['knee', 'hip'];
const PUSH = ['hpush', 'vpush'];
const PULL = ['hpull', 'vpull'];
// Größe des Hauptmuskels, 0 = groß. Alles Übrige ist 3: Arme, Waden
const SIZE = { quads: 0, hamstrings: 0, glutes: 0, chest: 1, lats: 1, upperback: 1, lowerback: 1, adductors: 1, frontdelt: 2, sidedelt: 2, reardelt: 2 };

// Übung zu einem Eintrag im Plan
const exOf = it => exById(it.exId);
// Dehnung oder Mobilität
const isEasy = ex => ex.stretch || groupsOf(ex)[0] === 'mobility';
// Schweres Halten für eine Sehne hat eine feste Dosis: 3 Sekunden bei hoher Last, siehe exercises-single.js
const isTendonHold = ex => !!ex.tendon && ex.contraction === 'isometrisch';
const isRehab = ex => isEasy(ex) || /^achilles_/.test(ex.id) || isTendonHold(ex); // feste Vorgaben, die kein Ziel ändert
// Sprünge, Landungen, Kontrollübungen und langsames Absenken: Es zählt jede einzelne saubere Wiederholung, nicht die Ermüdung. Sie behalten ihre
// Empfehlung bei jedem Ziel. Für Sprünge rät die NSCA Einsteigern zu etwa 40 Bodenkontakten je Einheit mit vollen Pausen
const isTechnique = ex => ['Plyometrie', 'Kontrolle'].includes(ex.category) || ex.contraction === 'exzentrisch';
// Bleibt die Übung bei jedem Ziel gleich?
export const keepsValues = ex => isRehab(ex) || isTechnique(ex);
// Mehrgelenkige Übung aus einem der sechs Grundmuster
const isBasic = t => t.multi && BASICS.includes(t.move);

// ---------------------------------------------------------------- Reihenfolge
// 1 explosiv oder technisch schwer, 2 schwere Grundübung, 3 leichtere Grundübung, 4 Isolation, 5 Rumpf, 6 Dehnen
export function tier(ex) {
  if (!ex || isEasy(ex)) return 6;
  const t = traits(ex);
  if (t.explosive || (t.multi && t.cns === 3 && t.skill === 3)) return 1;
  if (t.move === 'core') return 5;
  if (!t.multi || t.move === 'iso') return 4;
  return t.cns >= 2 ? 2 : 3;
}
// Bei Grundübungen zählt nur Beine vor Oberkörper: Wer dort vorn steht, darf der Plan bestimmen (wechselnder Schwerpunkt)
function size(ex) {
  const t = traits(ex);
  if (isBasic(t)) return LEGS.includes(t.move) ? 0 : 1;
  return SIZE[ex.primary?.[0]] ?? 3;
}
// Gehört die Übung zum Drücken ('push'), zum Ziehen ('pull') oder zu keinem von beiden ('')?
export function side(ex) {
  const { move } = traits(ex);
  const muscle = ex.primary?.[0];
  if (PUSH.includes(move)) return 'push';
  if (PULL.includes(move)) return 'pull';
  if (move !== 'iso') return '';
  if (['chest', 'triceps', 'frontdelt', 'sidedelt'].includes(muscle)) return 'push';
  return ['lats', 'upperback', 'reardelt', 'biceps'].includes(muscle) ? 'pull' : '';
}

// Sortiert einen Tag. Rumpf und unterer Rücken kommen dadurch nie vor Kniebeugen, Bizeps nie vor schweres Ziehen.
export function sortItems(items) {
  const left = blocksOf(items).map(describeBlock).sort((a, b) => a.rank - b.rank || a.index - b.index);
  const sorted = [];
  while (left.length) {
    const next = nextBlock(left, sorted.at(-1));
    left.splice(left.indexOf(next), 1);
    sorted.push(next);
  }
  return sorted.flatMap(entry => entry.block);
}
// Supersätze bleiben zusammen, jede andere Übung steht für sich
function blocksOf(items) {
  const blocks = [];
  items.forEach((it, i) => {
    const mate = partner(items, i);
    const isSecond = mate >= 0 && mate < i;
    if (!isSecond) blocks.push(mate > i ? [it, items[mate]] : [it]);
  });
  return blocks;
}
// rank: Ein Supersatz steht dort, wo seine wichtigere Übung hingehört. side und plane: für das Abwechseln
function describeBlock(block, index) {
  const first = exOf(block[0]);
  const rankOf = ex => (ex ? tier(ex) * 10 + size(ex) : 99);
  return {
    block, index,
    rank: Math.min(...block.map(it => rankOf(exOf(it)))),
    side: block.length > 1 ? '' : side(first || {}),
    plane: first?.pattern?.[0],
  };
}
// Bei Gleichstand Drücken und Ziehen abwechseln, möglichst in derselben Ebene
function nextBlock(left, last) {
  const equal = left.filter(entry => entry.rank === left[0].rank);
  const opposite = last?.side ? equal.filter(entry => entry.side && entry.side !== last.side) : [];
  return opposite.find(entry => entry.plane === last.plane) || opposite[0] || equal[0];
}

// ---------------------------------------------------------------- Im Wechsel
// Platz an einem Tag „im Wechsel“ (day.mix): 0 schwere Langhantel- und Sprungübungen am Stück und zuerst, solange man frisch ist,
// 1 reihum je ein Satz, 2 Dehnen und Mobilität am Stück zum Schluss. Ein Supersatz richtet sich nach seiner schwereren Übung
export function mixStage(items, i) {
  const pair = [items[i], items[partner(items, i)]].map(it => it && exOf(it)).filter(Boolean);
  if (pair.some(ex => traits(ex).cns === 3)) return 0;
  return pair.every(isEasy) ? 2 : 1;
}
// Pause in Sekunden, wenn nach it reihum eine andere Übung kommt: die halbe, solange beide keinen Hauptmuskel teilen
export function mixRest(it, next) {
  const rest = Number(it.rest) || 0;
  const muscles = exOf(it)?.primary || [];
  const isShared = (exOf(next)?.primary || []).some(muscle => muscles.includes(muscle));
  return isShared ? rest : Math.round(rest / 10) * 5;
}

// ---------------------------------------------------------------- Aufbau eines Tages
// Ein Ganzkörpertag trainiert Beine, Drücken und Ziehen. Damit er nicht ausufert, bekommen dort nur die ersten zwei Übungen
// den vollen Umfang.
export function fullBody(items) {
  const moves = items.map(exOf).filter(Boolean).map(traits).filter(t => t.multi).map(t => t.move);
  return [LEGS, PUSH, PULL].every(group => group.some(move => moves.includes(move)));
}
// Welche der sechs Grundmuster fehlen? Es zählen nur mehrgelenkige Übungen
export function missingBasics(items, need = BASICS) {
  const trained = items.map(exOf).filter(ex => ex && !ex.stretch).map(traits).filter(t => t.multi).map(t => t.move);
  return need.filter(move => !trained.includes(move));
}

// ---------------------------------------------------------------- Zielwerte
// sets: Sätze der ersten, zweiten und jeder weiteren Übung, dann jeder weiteren am Ganzkörpertag
// rest: Pause der ersten zwei, der weiteren und der Isolationsübungen. warm: Aufwärmsätze der ersten Übung
const RULE = {
  hyp: { sets: [4, 3, 3, 2], rest: [120, 90, 60], warm: 2 },
  max: { sets: [4, 3, 3, 2], rest: [240, 120, 90], warm: 3 },
  end: { sets: [3, 2, 2, 2], rest: [60, 45, 30], warm: 1 },
  pow: { sets: [4, 3, 3, 2], rest: [180, 120, 60], warm: 3 },
};
const FAMILY = { knee: 'knee', hip: 'hip', hpush: 'push', vpush: 'push', hpull: 'pull', vpull: 'pull' };

// t: Merkmale der Übung. isMain: eine der ersten zwei. usesBody: eigenes Körpergewicht als Last (Klimmzüge, Dips)
function repsFor(goal, t, isMain, usesBody) {
  switch (goal) {
    case 'hyp':
      if (usesBody) return '6-10';
      if (!t.multi) return '10-15';
      return t.cns === 3 ? '6-8' : '8-12';
    case 'max':
      if (!t.multi) return '6-10';
      return isMain && t.heavy ? '3-5' : '6-8';
    case 'end':
      if (usesBody) return '8-15';
      if (!t.multi) return '15-25';
      return t.skill === 3 ? '15' : '15-20'; // schwierige Technik nicht bis zur Erschöpfung
    default:
      return t.multi ? '3-5' : '8-10';
  }
}

// Werte aller Übungen eines Tages für ein Ziel: Liste von { sets, reps, rest, warm, ease }, null = Übung bleibt, wie sie ist.
// easy: Einstiegswochen eines Programms, die ersten zwei Übungen haben einen Satz weniger (ease merkt sich das)
export function goalValues(items, goal, easy = false) {
  const rule = RULE[goal];
  const isFull = fullBody(items);
  const warmed = new Set(); // Bewegungen, die schon aufgewärmt sind
  let basicCount = 0;
  return items.map(it => {
    const ex = exOf(it);
    if (!ex || isRehab(ex) || it.extra) return null;
    if (isTechnique(ex)) {
      const { sets, reps, rest } = ex.defaults;
      return { sets: isFull ? Math.min(sets, 2) : sets, reps, rest, warm: 0, ease: undefined };
    }
    const t = traits(ex);
    const basic = isBasic(t);
    const pos = basic ? basicCount++ : Infinity; // wievielte Grundübung
    const isMain = pos < 2;
    const isEased = easy && isMain && rule.sets[pos] > 2;
    let sets = rule.sets[2];
    if (isMain) sets = rule.sets[pos] - (isEased ? 1 : 0);
    else if (isFull) sets = rule.sets[3];
    else if (goal === 'pow' && !basic) sets = 2;

    if (t.move === 'core' || repsUnit(it.reps) !== 'Wdh.') { // Rumpf und alles auf Zeit oder Strecke
      return { sets: Math.min(Number(ex.defaults?.sets) || 3, sets), reps: it.reps, rest: Math.min(Number(it.rest) || 45, 60), warm: 0, ease: undefined };
    }
    const usuallyLoaded = Number(ex.defaults?.weight);
    const isUnloaded = !Number(it.weight) && (usuallyLoaded || !t.heavy);
    const each = /pro \S+/.exec(it.reps)?.[0]; // „pro Seite“ bleibt stehen
    const warm = basic ? warmSetsFor(goal, t, warmed) : 0;
    let rest = rule.rest[2];
    if (isMain) rest = rule.rest[0];
    else if (basic) rest = rule.rest[1];
    return {
      sets,
      reps: repsFor(goal, t, isMain, (t.heavy || t.skill === 3) && !usuallyLoaded) + (each ? ` ${each}` : ''),
      rest,
      warm: isUnloaded ? Math.min(warm, t.explosive ? 1 : 0) : warm,
      ease: isEased ? 1 : undefined,
    };
  });
}
// Die erste Grundübung wärmt am meisten auf, danach reicht ein Satz je neuer Bewegung. Merkt sich die Bewegung in warmed
function warmSetsFor(goal, t, warmed) {
  const family = FAMILY[t.move];
  const isFirst = !warmed.size;
  const isNew = !warmed.has(family);
  warmed.add(family);
  if (t.cns < 2 || !isNew) return 0;
  if (isFirst) return RULE[goal].warm;
  return goal === 'end' ? 0 : 1;
}

// ---------------------------------------------------------------- Ziel umschalten
const NUMBERS = ['sets', 'reps', 'rest', 'warm', 'weight'];
// Die Werte einer Übung, die ein Ziel verändert
const valuesOf = it => ({ ...Object.fromEntries(NUMBERS.map(key => [key, it[key] ?? 0])), ease: it.ease });

// Schaltet einen Tag auf ein Ziel um. Die bisherigen Werte bleiben je Ziel gespeichert (vals), 'own' sind die Werte vor der
// ersten Auswahl. Beim ersten Mal je Ziel passt sich auch das Gewicht an. Liefert, wie viele Gewichte sich geändert haben.
export function setGoal(day, goal, easy = false) {
  const from = day.goal || 'own';
  if (from === goal) return 0;
  day.vals = { ...day.vals, [from]: Object.fromEntries(day.items.map(it => [it.uid, valuesOf(it)])) };
  for (const it of day.items) {
    if (!it.plain) continue;
    Object.assign(it, it.plain); // explosive Varianten gibt es nur bei Schnellkraft
    delete it.plain;
  }
  const saved = day.vals[goal] || {};
  const calculated = goal === 'own' ? [] : goalValues(day.items, goal, easy);
  day.items.forEach((it, i) => Object.assign(it, saved[it.uid] || calculated[i] || {}));
  day.goal = goal === 'own' ? undefined : goal;
  if (day.full && day.goal) goalValues(day.full, goal, easy).forEach((values, i) => Object.assign(day.full[i], values)); // auch im eigentlichen Plan
  const before = day.vals.own || day.vals.hyp || {};
  const hints = day.goal ? mainItems(day).filter(it => !saved[it.uid]).map(it => weightHint(it, goal, before[it.uid])).filter(Boolean) : [];
  for (const { uid, to } of hints) day.items.find(it => it.uid === uid).weight = to;
  return hints.length;
}
// Ziele sind nur sinnvoll, wo es Kraftübungen gibt. Maximalkraft braucht etwas zum Beladen.
export const canGoal = day => mainItems(day).some(it => {
  const ex = exOf(it);
  return ex && !isRehab(ex);
});
// Passt dieses Ziel zu den Übungen des Tages?
export const goalOk = (day, goal) => goal !== 'max' || day.items.some(it => {
  const ex = exOf(it);
  return ex && traits(ex).heavy;
});

// Schnellkraft: explosive Varianten für die erste Knie- und die erste Hüftübung, [{ uid, to }]
const JUMP = { knee: 'surf_squat_jump', hip: 'kb_swing' };
// Vorschläge für einen Tag, leer wenn schon etwas Explosives dabei ist
export function explosiveSwaps(day) {
  const swaps = [];
  for (const [move, to] of Object.entries(JUMP)) {
    const found = mainItems(day).filter(exOf).map(it => ({ uid: it.uid, ...traits(exOf(it)) })).filter(t => t.multi && t.move === move);
    if (found.length && !found.some(t => t.explosive)) swaps.push({ uid: found[0].uid, to });
  }
  return swaps;
}

// ---------------------------------------------------------------- Gewicht
const MAX_AGE = 90 * DAY_MS; // ältere Trainings sagen nichts mehr über das heutige Maximum

// Obere Zahl aus „8-12“
function topReps(text) {
  const range = /(\d+)(?:\s*[-–]\s*(\d+))?/.exec(text);
  return range ? Number(range[2] || range[1]) : 0;
}
// Geschätztes Maximum nach der Formel von Epley, über 15 Wiederholungen wird sie zu ungenau
const epley = (weight, reps) => weight * (1 + Math.min(15, reps) / 30);

// Aus dem letzten Training der vergangenen 90 Tage, sonst aus dem Gewicht vor der Umstellung (before). Eine Schätzung, kein Test.
function estimateMax(it, before) {
  const last = lastTime(it.exId) || history(it.exId)[0];
  const isRecent = last && Date.now() - Date.parse(last.date) < MAX_AGE;
  const sets = (isRecent ? last.sets : []).filter(entry => Number(entry.weight) && (entry.unit || 'Wdh.') === 'Wdh.' && parseFloat(entry.reps) > 0);
  if (sets.length) return Math.max(...sets.map(entry => epley(Number(entry.weight), parseFloat(entry.reps))));
  const weight = Number(before?.weight);
  const reps = topReps(before?.reps || '');
  return weight && reps && repsUnit(before.reps) === 'Wdh.' ? epley(weight, reps + 2) : 0; // +2: Wiederholungen in Reserve
}

// Gewicht für eine frisch eingetragene Übung passend zum Ziel. before: ihre übliche Empfehlung { reps, weight }
export const goalWeight = (it, goal, before) => weightHint(it, goal, before)?.to ?? it.weight;
// Passendes Gewicht für eine Übung: { uid, ex, from, to }, null = passt schon oder zu wenig bekannt
function weightHint(it, goal, before) {
  const ex = exOf(it);
  if (!ex || keepsValues(ex) || !Number(it.weight) || repsUnit(it.reps) !== 'Wdh.') return null;
  const max = estimateMax(it, before);
  if (!max) return null;
  const share = goal === 'pow' && traits(ex).multi ? 0.45 : 1 / (1 + (topReps(it.reps) + 2) / 30);
  const isBarbell = /^Langhantel/.test(ex.equipment || '');
  const step = isBarbell || max * share >= 30 ? 2.5 : 1;
  const to = Math.max(isBarbell ? 20 : 1, Math.floor((max * share) / step + 1e-6) * step);
  const from = Number(it.weight);
  return Math.abs(to - from) < step ? null : { uid: it.uid, ex, from, to };
}

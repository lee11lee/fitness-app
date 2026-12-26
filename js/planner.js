// Der Wochenplaner der App, ganz ohne Coach: verteilt Ganzkörper-, Oberkörper- und Unterkörpertage auf die gewählten Tage
// und sucht Übungen dazu. Es gelten dieselben Regeln wie bei den Startplänen (js/plans.js, js/goals.js).
import { exById, get } from './store.js';
import { DAYS, isPast } from './dates.js';
import { dayDate, shownDays, weekBefore, weekWithDone } from './weeks.js';
import { mainItems } from './today.js';
import { itemStates } from './log.js';
import { sportById, sportLoad } from './sports.js';
import { DEFAULT_GOAL, goalValues, sortItems } from './goals.js';
import { minutes, shorten } from './short.js';
import { bestAddition, tiredAround } from './complement.js';
import { candidates, freshItem, pickFor } from './pick.js';
import { experience, ownDays, ownMinutes } from './fit.js';
import { renewWarmup } from './warmup.js';

const USUAL_DAYS = 3;
const USUAL_MINUTES = 60;
const MAX_EXTRA = 2; // so viele Übungen für Muskeln, die sonst zu kurz kommen, je Tag
const HARD_SPORT = 8; // ab so vielen geschätzten Sätzen am Tag ist Sport anstrengend

const move = name => ({ move: name });
const muscle = name => ({ muscle: name });
const UPPER = [move('hpush'), move('hpull'), move('vpush'), move('vpull'), muscle('reardelt')];
const LOWER = [move('knee'), move('hip'), move('knee'), muscle('calves'), move('core')];
// Aufgaben je Art des Tages. Bei zwei Fassungen wechselt der Schwerpunkt
const SLOTS = {
  full: [
    [move('knee'), move('hip'), ...UPPER.slice(0, 4), move('core')],
    [move('hip'), move('knee'), ...UPPER.slice(2, 4), ...UPPER.slice(0, 2), move('core')],
  ],
  upper: [[...UPPER, muscle('biceps')], [...UPPER.slice(2, 4), ...UPPER.slice(0, 2), muscle('reardelt'), muscle('triceps')]],
  lower: [LOWER, [move('hip'), move('knee'), muscle('hamstrings'), muscle('adductors'), move('core')]],
};
// Für ganz kurze Tage: das Wichtigste vorn, Drücken und Ziehen im Wechsel
const BRIEF = 30; // Minuten, darunter reicht die Zeit nicht für alle Grundbewegungen
const BRIEF_SLOTS = [
  [move('knee'), move('hpush'), move('hpull'), move('core')],
  [move('hip'), move('vpull'), move('vpush'), move('core')],
];
const TITLES = { full: 'Ganzkörper', upper: 'Oberkörper', lower: 'Unterkörper', bare: 'Ohne Geräte' };
const LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];

// ---------------------------------------------------------------- Welche Tage?
// Alle Auswahlen von count Einträgen aus list
function choose(list, count) {
  if (!count) return [[]];
  return list.flatMap((first, i) => choose(list.slice(i + 1), count - 1).map(rest => [first, ...rest]));
}
// Sport eines Tages in geschätzten Sätzen: insgesamt und für die Beine
function sportOn(day) {
  const { sets } = sportLoad(day?.sport || []);
  const sum = list => list.reduce((a, b) => a + b, 0);
  return { all: sum(Object.values(sets)), legs: sum(LEGS.map(name => sets[name])) };
}
// Günstige Trainingstage: so, wie sie schon geplant sind oder letzte Woche waren, sonst mit Abstand und nicht neben hartem Sport
export function suggestDays(start) {
  const days = shownDays(start);
  const open = DAYS.map(d => d.key).filter(key => !isPast(dayDate(key, start)));
  const trainingIn = week => Object.keys(week).filter(key => mainItems(week[key]).length);
  const now = trainingIn(days);
  const ahead = now.filter(key => open.includes(key));
  if (ahead.length) return ahead;
  // Was diese Woche schon trainiert ist, zählt mit. Verpasstes darf nachgeholt werden
  const trained = now.filter(key => startedItems(days[key], dayDate(key, start)).length);
  const before = weekBefore(start);
  const usual = before ? trainingIn(before.days).filter(key => open.includes(key)) : [];
  if (!now.length && usual.length && (!ownDays() || usual.length === ownDays())) return usual;
  const count = Math.min(Math.max(0, (ownDays() || USUAL_DAYS) - trained.length), open.length);
  const place = key => DAYS.findIndex(d => d.key === key);
  const next = count < 4 ? 2 : 0.25; // ab vier Tagen wechseln Ober- und Unterkörper, dann darf es am nächsten Tag weitergehen
  const last = trained.length ? place(trained.at(-1)) : -9;
  const cost = keys => keys.reduce((sum, key, i) => {
    const gap = place(key) - (i ? place(keys[i - 1]) : last);
    const isThird = gap === 1 && i > 1 && place(keys[i - 1]) - place(keys[i - 2]) === 1;
    return sum + (gap === 1 ? next : 0) + (gap === 2 ? 0.1 : 0) + (isThird ? 0.5 : 0) + (sportOn(days[key]).all >= HARD_SPORT ? 2 : 0) + (place(key) > 4 ? 0.3 : 0);
  }, 0);
  const bestOf = n => choose(open, n).map(keys => ({ keys, cost: cost(keys) })).sort((a, b) => a.cost - b.cost)[0].keys;
  const isTight = keys => keys.some((key, i) => i && place(key) - place(keys[i - 1]) === 1);
  const best = bestOf(count);
  // Mitten in der Woche ist oft kein Platz mehr für alle: lieber ein Tag weniger als Ganzkörper an zwei Tagen hintereinander
  return count < 4 && isTight(best) ? bestOf(count - 1) : best;
}
export const suggestMinutes = () => ownMinutes() || USUAL_MINUTES;

// ---------------------------------------------------------------- Welche Art Tag?
// Art je Trainingstag. Bis drei Tage Ganzkörper, ab vier Ober- und Unterkörper im Wechsel, Beine möglichst nicht neben Beinsport
function kindsFor(keys, days) {
  if (keys.length < 4) return keys.map(() => 'full');
  const kinds = choose(keys, Math.floor(keys.length / 2)).map(lower => keys.map(key => (lower.includes(key) ? 'lower' : 'upper')));
  const legsNear = key => {
    const i = DAYS.findIndex(d => d.key === key);
    return [i, i + 1].reduce((sum, n) => sum + (sportOn(days[DAYS[n]?.key]).legs >= HARD_SPORT / 2 ? 1 : 0), 0);
  };
  const cost = list => list.reduce((sum, kind, i) => sum + (i && kind === list[i - 1] ? 3 : 0) + (kind === 'lower' ? legsNear(keys[i]) * 2 : 0) + (i ? 0 : kind === 'lower' ? 0.1 : 0), 0);
  return kinds.sort((a, b) => cost(a) - cost(b))[0];
}
// Ziel des Tages: Wer vor allem stärker werden will und Erfahrung hat, trainiert schwer
function goalFor() {
  const { goal } = get().profile;
  return /Stärker werden/.test(goal) && !/Muskeln aufbauen/.test(goal) && experience() > 1 ? 'max' : DEFAULT_GOAL;
}

// ---------------------------------------------------------------- Die Woche
// Plant eine Woche. choices: Tag -> 'gear' oder 'bare', limit: Minuten je Tag, avoid: IDs, die nicht wiederkommen sollen.
// Liefert nur geänderte Tage für fillWeek(): { mo: { title, items, goal } }. Vergangenes und Abgehaktes bleibt dort stehen
export function planWeek(start, choices, limit, avoid = new Set()) {
  const shown = shownDays(start);
  const done = weekWithDone(start); // spontaner Sport und Nachgetragenes ermüden auch
  const open = DAYS.map(d => d.key).filter(key => !isPast(dayDate(key, start)));
  const chosen = open.filter(key => choices[key]);
  const week = Object.fromEntries(DAYS.map(({ key }) => [key, open.includes(key) ? { ...done[key], items: startedItems(shown[key], dayDate(key, start)) } : done[key]]));
  const geared = chosen.filter(key => choices[key] === 'gear');
  const kinds = kindsFor(geared, shown);
  const context = {
    used: new Set(Object.values(week).flatMap(day => day.items.map(it => it.exId))),
    avoid,
    sportHelp: new Set(Object.values(shown).flatMap(day => day.sport.flatMap(entry => sportById(entry.id)?.help || []))),
  };
  const counts = {};
  const goal = goalFor();
  const result = {};
  for (const key of chosen) {
    const bare = choices[key] === 'bare';
    const kind = bare ? 'full' : kinds[geared.indexOf(key)];
    const label = bare ? 'bare' : kind;
    const slotsOf = kind === 'full' && limit < BRIEF ? BRIEF_SLOTS : SLOTS[kind];
    const n = (counts[label] = (counts[label] || 0) + 1);
    const items = fillSlots(slotsOf[(n - 1) % 2], week, dayDate(key, start), week[key].items, { ...context, bare });
    week[key] = { ...week[key], items: withValues(items, goal, bare) };
    result[key] = { title: `${TITLES[label]} ${'ABCDEFG'[n - 1]}`, goal, bare };
  }
  for (const key of chosen) {
    const { bare, ...day } = result[key];
    const date = dayDate(key, start);
    const items = withExtras(week, key, date, limit, { goal, bare, avoid });
    week[key] = { ...week[key], items };
    result[key] = { ...day, items, warmup: renewWarmup(week[key]) };
  }
  // Tage, die frei bleiben sollen, verlieren ihr bisheriges Training. Namen wie „Physio“ an Tagen ohne Übungen bleiben
  for (const key of open) if (!choices[key] && shown[key].items.length) result[key] = { title: 'Ruhetag', items: [], warmup: renewWarmup({ ...shown[key], items: [] }), goal: undefined };
  return result;
}
// Übungen, die an diesem Tag schon angefangen sind. fillWeek() lässt sie stehen
const startedItems = (day, date) => itemStates(day.items, date).filter(({ done }) => done > 0).map(({ it }) => it);
// Sucht zu jeder Aufgabe eine Übung
function fillSlots(slots, week, date, started, options) {
  const { before, after } = tiredAround(week, date);
  const tired = new Set([...before, ...after]);
  const items = [...started];
  slots.forEach((slot, i) => {
    const ex = pickFor(slot, items.map(it => it.exId), { ...options, tired, isMain: i < 2 });
    if (!ex) return;
    options.used.add(ex.id);
    items.push(freshItem(ex, options.bare));
  });
  return items;
}
// Ordnet den Tag und setzt die Werte zum Ziel. Ohne Geräte gelten die üblichen Werte der Übungen
function withValues(items, goal, bare) {
  const sorted = sortItems(items);
  if (bare) return sorted;
  const values = goalValues(sorted, goal);
  return sorted.map((it, i) => ({ ...it, ...values[i] }));
}
// Bringt den Tag auf die gewünschte Zeit: kürzt oder ergänzt, was der Woche noch am meisten bringt
function withExtras(week, key, date, limit, { goal, bare, avoid }) {
  let { items } = week[key];
  if (minutes(items, {}) > limit) return shortened(items, limit);
  const pool = candidates(bare).map(ex => ex.id).filter(id => !avoid.has(id));
  for (let n = 0; n < MAX_EXTRA; n++) {
    const taken = new Set(Object.values(week).flatMap(day => day.items.map(it => it.exId)));
    const id = bestAddition({ ...week, [key]: { ...week[key], items } }, date, pool.filter(other => !taken.has(other) && !items.some(it => it.exId === other)));
    if (!id) break;
    const longer = withValues([...items, freshItem(exById(id), bare)], goal, bare);
    if (minutes(longer, {}) > limit) break;
    items = longer;
  }
  return items;
}
// Kürzt auf die wichtigsten Übungen und Sätze
function shortened(items, limit) {
  const sets = shorten(items, limit);
  return items.filter(it => sets[it.uid]).map(it => ({ ...it, sets: sets[it.uid] }));
}

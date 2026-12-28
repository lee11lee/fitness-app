// Einen geplanten Tag umstellen: mit oder ohne Geräte und auf die Zeit, die man hat. Gilt nur für dieses Datum.
// day.items ist immer das, was dran ist. day.full merkt sich den eigentlichen Plan, day.fit die Wahl { bare, min }.
import { exById } from './store.js';
import { alternativeFor, needsNoGear } from './alternatives.js';
import { equal, traits } from './traits.js';
import { goalValues } from './goals.js';
import { minutes, shorten } from './short.js';
import { fullItems, planned } from './today.js';
import { candidates, freshItem, isBareItem, pickFor } from './pick.js';

const LEAST_ITEMS = 4; // fällt ohne Geräte viel weg, füllt die App bis hierher auf
const FILLERS = ['core', 'knee', 'hpush', 'hip', 'hpull', 'vpull'].map(move => ({ move }));

// Braucht am Tag nichts ein Gerät?
export const isBareDay = items => items.length > 0 && items.map(planned).every(isBareItem);

// Der Tag in einer anderen Fassung: { items, dropped: Namen ohne guten Ersatz }. done: geschaffte Sätze je uid.
// fit: { bare: true | false, min: Minuten oder 0 für die volle Länge }
export function adaptDay(day, { bare, min }, done = {}) {
  const base = baseItems(day, done);
  const fits = isBareDay(base) === bare;
  const { items, dropped } = fits ? { items: base, dropped: [] } : changeGear(day, base, bare, done);
  if (!min) return { items, dropped };
  const sets = shorten(items, min, items.map(it => done[it.uid] || 0), day.mix);
  return { items: items.filter(it => sets[it.uid] > 0).map(it => ({ ...it, sets: sets[it.uid] })), dropped };
}
// Der eigentliche Plan. Ein Ersatz, der schon angefangen ist, bleibt an der Stelle der geplanten Übung
function baseItems(day, done) {
  const full = fullItems(day);
  const started = day.items.filter(it => it.was && done[it.uid] && !full.some(x => x.uid === it.uid));
  return [...started, ...full.filter(it => !started.some(x => x.was === it.exId))];
}
// Tauscht jede Übung, die nicht zur Wahl passt. Angefangene bleiben
function changeGear(day, base, bare, done) {
  const pool = candidates(bare);
  const dropped = [];
  const taken = base.map(it => it.exId);
  const items = base.flatMap(it => {
    if (done[it.uid] || !needsChange(it, bare)) return [it];
    if (bare && needsNoGear(exById(it.exId))) return [{ ...it, weight: 0 }]; // nur das Zusatzgewicht fällt weg
    const other = alternativeFor(it.exId, pool.filter(ex => !taken.includes(ex.id)));
    if (!other) {
      dropped.push(exById(it.exId)?.name);
      return bare ? [] : [it];
    }
    taken.push(other.id);
    return [{ ...freshItem(other, bare), ...(it.extra && { extra: 1 }), was: it.exId }];
  });
  if (bare) fill(items, Math.min(LEAST_ITEMS, base.length), taken);
  return { items: withGoal(items, day.goal, bare), dropped };
}
// Muss die Übung weichen? Mit Geräten bleiben Rumpfübungen, Dehnungen und der kurze Ausgleich, wie sie sind
function needsChange(it, bare) {
  const ex = exById(it.exId);
  if (!ex) return false;
  return bare ? !isBareItem(it) : traits(ex).move !== 'core' && !ex.stretch && !it.extra;
}
// Ergänzt Übungen ohne Geräte, bis genug zusammenkommt
function fill(items, wanted, taken) {
  for (const slot of FILLERS) {
    if (items.length >= wanted) return;
    const ex = pickFor(slot, taken, { bare: true });
    if (!ex) continue;
    taken.push(ex.id);
    items.push({ ...freshItem(ex, true), was: ex.id });
  }
}
// Mit Geräten bekommt gleichwertiger Ersatz die Werte des Trainingsziels, ohne Geräte gelten die der Übung
function withGoal(items, goal, bare) {
  if (!goal || bare) return items;
  const values = goalValues(items, goal);
  return items.map((it, i) => (it.was && equal(exById(it.exId), exById(it.was)) ? { ...it, ...values[i] } : it));
}
// Dauer der vollen Fassung ohne Aufwärmen
export const fullMinutes = (day, bare) => minutes(adaptDay(day, { bare, min: 0 }).items, {}, [], day.mix);

// Der heutige Trainingstag: Fortschritt, „Wenig Zeit“ und Übungen, die nur für heute getauscht sind.
// Der Wochenplan selbst bleibt dabei immer unverändert.
import { get, update, save, newItem } from './store.js';
import { setsToday } from './log.js';
import { trainDay } from './dates.js';

// Übungen eines Tages ohne den kurzen Ausgleich (extra, js/counter.js). Der gilt nur einmal und macht noch keinen Trainingstag
export const mainItems = day => day.items.filter(it => !it.extra);

// Der eigentliche Plan eines Tages, auch wenn er für dieses Datum umgestellt ist (js/adapt.js). Geänderte Werte und selbst
// ergänzte Übungen kommen mit, was die App nur als Ersatz eingesetzt hat (was), nicht
export function fullItems(day) {
  if (!day.full) return day.items;
  const now = new Map(day.items.map(it => [it.uid, it]));
  const own = day.items.filter(it => !it.was && !day.full.some(x => x.uid === it.uid));
  // Ohne Geräte steht dort 0. Wurde die Übung getauscht, gilt das Gewicht der neuen
  const weightOf = it => {
    const current = now.get(it.uid);
    return current && (!day.fit?.bare || current.exId !== it.exId) ? current.weight : it.weight;
  };
  return [...day.full.map(it => ({ ...it, ...now.get(it.uid), sets: it.sets, weight: weightOf(it) })), ...own];
}

// ---------------------------------------------------------------- Supersatz
// Partner einer Übung im Supersatz (Position) oder -1. Nur direkte Nachbarn zählen, nach dem Umsortieren löst sich das Paar.
export function partner(items, i) {
  const group = items[i]?.ss;
  if (!group) return -1;
  if (items[i + 1]?.ss === group) return i + 1;
  return items[i - 1]?.ss === group ? i - 1 : -1;
}

// ---------------------------------------------------------------- Wenig Zeit
// Heute gekürzt? Dann die Sätze je Übung (uid), sonst null
export function shortSets(dayKey) {
  const short = get().days[dayKey]?.short;
  return short?.date === trainDay() ? short.sets : null;
}
// Merkt sich die kürzere Fassung für heute, null = wieder alles
export function setShort(dayKey, sets) {
  update(s => { s.days[dayKey].short = sets ? { date: trainDay(), sets } : undefined; });
}
// Übungen eines Tages, wie sie heute dran sind. Gekürzte Tage behalten alle Positionen, ausgelassene Übungen haben 0 Sätze.
export function todayItems(dayKey) {
  const { items } = get().days[dayKey];
  const sets = shortSets(dayKey);
  if (!sets) return items;
  return items.map(it => ({ ...it, sets: Math.min(Number(it.sets), sets[it.uid] ?? Number(it.sets)) }));
}

// ---------------------------------------------------------------- Nur heute getauscht
// So steht die Übung wirklich im Plan, auch wenn sie heute getauscht ist
export function planned(it) {
  if (!it.swap) return it;
  const { date, n, ...original } = it.swap;
  return { ...it, ...original, swap: undefined };
}

// Übung nur für heute ersetzen. Schon geschaffte Sätze zählen mit: Von der neuen kommt nur noch der Rest.
// goalSets: Wiederholungen und Pause des Trainingsziels, wenn der Ersatz gleichwertig ist
export function swapToday(dayKey, itemUid, exId, weight, goalSets) {
  const { items } = get().days[dayKey];
  const index = items.findIndex(x => x.uid === itemUid);
  const it = items[index];
  if (!it) return;
  const short = shortSets(dayKey);
  const shortCount = short?.[itemUid];
  const done = dayProgress(dayKey).done[index];
  const { swap, uid, ss, ...original } = it;
  const replacement = {
    ...newItem(exId),
    uid: itemUid,
    sets: Math.max(1, Number(it.sets) - done),
    weight,
    warm: 0,
    ease: undefined,
    plain: undefined,
    ...goalSets,
    swap: swap || { ...original, date: trainDay(), n: shortCount },
  };
  update(() => {
    Object.assign(it, replacement);
    if (shortCount) short[itemUid] = Math.max(1, shortCount - done);
  });
}

// Getauschte Übungen zurücksetzen: eine bestimmte oder alle von früheren Tagen
export function unswap(itemUid) {
  const isDue = it => it.swap && (itemUid ? it.uid === itemUid : it.swap.date !== trainDay());
  let changed = false;
  for (const day of Object.values(get().days)) {
    for (const it of day.items.filter(isDue)) {
      if (day.short && it.swap.n) day.short.sets[it.uid] = it.swap.n;
      Object.assign(it, planned(it));
      changed = true;
    }
  }
  if (changed) save();
}

// ---------------------------------------------------------------- Fortschritt
// Heute erledigte Sätze eines Plantags: { done: [Anzahl je Übung], sets, total }
export function dayProgress(dayKey) {
  const items = todayItems(dayKey);
  const max = items.map(it => Number(it.sets) || 0);
  const done = items.map(() => 0);
  const unmatched = [];
  for (const entry of setsToday()) {
    if (entry.day && entry.day !== dayKey) continue;
    const i = items.findIndex(it => it.uid === entry.uid && it.exId === entry.exId);
    if (i < 0) unmatched.push(entry);
    else if (done[i] < max[i]) done[i]++;
  }
  // Einträge ohne passende uid (ältere Version, Plan inzwischen geändert) über die Übung zuordnen.
  for (const entry of unmatched) {
    const i = items.findIndex((it, j) => it.exId === entry.exId && done[j] < max[j]);
    if (i >= 0) done[i]++;
  }
  const sum = numbers => numbers.reduce((a, b) => a + b, 0);
  return { done, sets: sum(done), total: sum(max) };
}

// Heutige Sätze eines Plantags löschen. Alte Einträge ohne Tagesangabe gehören dazu, wenn die Übung im Plan steht.
export function resetToday(dayKey) {
  const planIds = new Set(get().days[dayKey].items.map(it => it.exId));
  const gone = new Set(setsToday().filter(entry => (entry.day ? entry.day === dayKey : planIds.has(entry.exId))));
  update(s => { s.log = s.log.filter(entry => !gone.has(entry)); });
}

// Der Wochenplan über mehrere Wochen. Jede Woche hat ihren eigenen Plan. Beim Planen gilt die gerade angesehene Woche
// (0 = diese), beim Trainieren immer die laufende. start ist überall der Montag einer Woche als Datum.
import { get, update, save, exById } from './store.js';
import { fullItems, mainItems, planned } from './today.js';
import { itemStates } from './log.js';
import { emptyWeek, uid } from './validate.js';
import { DAYS, DAY_MS, WEEK_MS, addDays, keyOf, mondayOf, trainDay, today, isPast } from './dates.js';

// Unabhängige Kopie
const copy = value => JSON.parse(JSON.stringify(value));
// Wochen zwischen zwei Montagen
const weeksBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / WEEK_MS);

// ---------------------------------------------------------------- Angesehene Woche
export const WEEKS_AHEAD = 7; // mit der laufenden acht, so lang wie ein Programm
let viewed = 0; // Abstand zur laufenden Woche, negativ = früher

// Gezeigte Woche: 0 = laufende, 1 = nächste
export const week = () => viewed;
// Wechselt die gezeigte Woche
export function setWeek(offset) {
  viewed = Math.min(WEEKS_AHEAD, Math.max(firstWeek(), Number(offset) || 0));
}
// Montag einer Woche, gezählt ab der laufenden
export const weekStart = (offset = viewed) => addDays(get().weekOf || mondayOf(trainDay()), 7 * offset);
// Abstand einer Woche zur laufenden, 0 = diese, begrenzt auf die planbaren
export const offsetOf = start => Math.min(WEEKS_AHEAD, Math.max(0, weeksBetween(weekStart(0), start)));
export const dayDate = (key, start = weekStart()) => addDays(start, DAYS.findIndex(d => d.key === key));

// Der gespeicherte Plan einer Woche, zum Lesen und Ändern
export function weekDays(start = weekStart()) {
  const s = get();
  return start === weekStart(0) ? s.days : (s.weeks[start] ||= emptyWeek());
}

// Geplanter Tag an einem Datum oder undefined, nur zum Lesen. Legt anders als weekDays() keine Woche an
export function plannedDay(date) {
  const start = mondayOf(date);
  const days = start === weekStart(0) ? get().days : get().weeks[start];
  return days?.[keyOf(date)];
}

// Was an einem Datum dran ist, kommende Programmtage eingeschlossen, oder undefined. Nur zum Lesen
export function shownDay(date) {
  const start = mondayOf(date);
  return previewWeek(start)?.[keyOf(date)] || plannedDay(date);
}

// Steht irgendwo eine Übung?
const hasItems = days => Object.values(days).some(d => d.items.length);
// Steht irgendwo Training, mehr als nur ein kurzer Ausgleich?
const hasTraining = days => Object.values(days).some(d => mainItems(d).length);
// Steht irgendwo eine Übung oder Sport?
export const hasPlan = days => Object.values(days).some(d => d.items.length || d.sport.length);
// Sortiert nach dem Montag
const byDate = (a, b) => (a.of < b.of ? -1 : 1);

// Wochen, auf die test zutrifft, älteste zuerst: [{ of: Montag, days }]
function weeksWhere(test) {
  const all = [...Object.entries(get().weeks).map(([of, days]) => ({ of, days })), { of: weekStart(0), days: get().days }];
  return all.filter(w => test(w.days)).sort(byDate);
}
// Jüngste Woche mit Inhalt vor start: { of, days } oder null
export const weekBefore = (start = weekStart()) => weeksWhere(hasPlan).filter(w => w.of < start).at(-1) || null;
// So weit lässt sich zurückblättern: 0 oder negativ
export function firstWeek() {
  const now = weekStart(0);
  const oldest = weeksWhere(hasPlan)[0]?.of;
  return oldest && oldest < now ? -weeksBetween(oldest, now) : 0;
}

// Neue Woche: der vorbereitete Plan rückt nach, die alte wandert zu den früheren und wird nie gelöscht.
// Nicht während eines Trainings aufrufen. Gibt zurück, ob eine neue Woche begonnen hat.
export function rollWeek() {
  const s = get();
  const now = mondayOf(trainDay());
  if (s.weekOf === now) return false;
  if (!s.weekOf || s.weekOf > now) { // erster Start mit Wochen, oder die Uhr ging vor
    s.weekOf = now;
    save();
    return false;
  }
  if (hasPlan(s.days)) s.weeks[s.weekOf] = s.days;
  s.days = s.weeks[now] || emptyWeek();
  delete s.weeks[now];
  s.folded = Object.fromEntries(Object.entries(s.folded).filter(([date]) => date >= now));
  if (s.undoPlan && (s.undoPlan.of || '') < now) s.undoPlan = null;
  s.weekOf = now;
  viewed = 0;
  if (programWeek(now)) continueProgram(now);
  save();
  return true;
}

// ---------------------------------------------------------------- Programm
// Ein Plan läuft über mindestens 8 Wochen. Jede neue Woche entsteht montags aus der letzten geplanten: mit allen Änderungen
// und den zuletzt benutzten Gewichten. Selbst geplante Wochen bleiben, wie sie sind. Nach Woche 8 läuft es weiter, bis man
// etwas anderes wählt.
const PROGRAM_WEEKS = 8;
const EASE_WEEKS = 2; // sanfter Einstieg: so viele Wochen mit weniger Sätzen

// Programm über PROGRAM_WEEKS Wochen. ease: sanfter Einstieg
const makeProgram = (name, start, ease) => ({ name, start, weeks: PROGRAM_WEEKS, ease: !!ease });
export const startProgram = (name, ease = false, start = weekStart()) => update(s => {
  s.program = makeProgram(name, start, ease);
  s.freeWeeks = [];
});
// Beendet das Programm, der Plan bleibt
export const endProgram = () => update(s => { s.program = null; });

// Wievielte Woche des Programms, 0 = kein Programm
export function programWeek(start = weekStart()) {
  const { program } = get();
  return program && start >= program.start ? weeksBetween(program.start, start) + 1 : 0;
}
// Gehört die Woche zum sanften Einstieg?
export function easyWeek(start = weekStart()) {
  const n = programWeek(start);
  return !!get().program?.ease && n > 0 && n <= EASE_WEEKS;
}

// Ein Trainingstag für die nächste Programmwoche: neue uids, zuletzt benutzte Gewichte. grow: der Einstieg ist vorbei
function nextProgramDay(source, grow) {
  const day = copy(source);
  const newUid = {}; // alte uid -> neue uid
  const endEase = x => {
    if (grow && x.ease) {
      x.sets = Math.min(30, Number(x.sets) + 1);
      delete x.ease;
    }
    return x;
  };
  const items = mainItems({ items: fullItems(day) }).map(old => {
    const it = endEase({ ...planned(old), uid: uid() });
    newUid[old.uid] = it.uid;
    const lastSet = get().log.findLast(entry => entry.uid === old.uid && entry.exId === it.exId);
    return Number(lastSet?.weight) ? { ...it, weight: lastSet.weight } : it;
  });
  // Gemerkte Werte je Trainingsziel auf die neuen uids umschreiben
  const moveValues = values => Object.fromEntries(
    Object.entries(values).filter(([id]) => newUid[id]).map(([id, x]) => [newUid[id], endEase(x)]),
  );
  const vals = day.vals && Object.fromEntries(Object.entries(day.vals).map(([goal, values]) => [goal, moveValues(values)]));
  return { title: day.title, warmup: day.warmup, items, goal: day.goal, mix: day.mix, vals, askW: undefined, short: undefined, full: undefined, fit: undefined };
}
// Trainingstage und benannte Tage, mit denen das Programm eine Woche ohne Übungen füllt, aus der letzten geplanten. null = nichts zu füllen.
function programDays(start) {
  const source = weeksWhere(hasTraining).filter(w => w.of < start).at(-1);
  const target = weekDays(start);
  if (!source || hasTraining(target) || get().freeWeeks.includes(start)) return null;
  const grow = !easyWeek(start);
  const next = (day, key) => {
    if (mainItems(day).length) { // ein schon geplanter Ausgleich bleibt stehen
      const program = nextProgramDay(day, grow);
      return { ...program, items: [...program.items, ...target[key].items] };
    }
    return day.title === 'Ruhetag' ? null : { title: day.title }; // eigener Name wie „Physio“ zieht mit
  };
  return Object.fromEntries(DAYS.map(({ key }) => [key, next(source.days[key], key)]).filter(([, day]) => day));
}
// Legt eine Woche des Programms an. Gibt zurück, ob etwas dazukam.
function continueProgram(start) {
  const days = programDays(start);
  const target = weekDays(start);
  for (const key in days) Object.assign(target[key], days[key]);
  return !!days;
}

// Kommende Programmwoche, die noch nicht angelegt ist: so sähe sie nach heutigem Stand aus. Sonst null. Speichert nichts.
export function previewWeek(start = weekStart()) {
  const days = start > weekStart(0) && programWeek(start) ? programDays(start) : null;
  return days && Object.fromEntries(Object.entries(weekDays(start)).map(([key, d]) => [key, { ...d, ...days[key] }]));
}
// Was die Anzeige zeigt: die Vorschau oder der gespeicherte Plan
export const shownDays = (start = weekStart()) => previewWeek(start) || weekDays(start);
// Bleibt eine kommende Programmwoche nach einer Änderung ohne Training, ist das gewollt (Urlaub): Das Programm füllt sie dann
// nicht wieder auf. Kommt wieder Training dazu, gilt das nicht mehr. Nach jedem Leeren, Entfernen und Verschieben aufrufen
export const settleWeek = start => update(s => {
  s.freeWeeks = s.freeWeeks.filter(of => of !== start && of >= weekStart(0));
  if (start > weekStart(0) && programWeek(start) && !hasTraining(weekDays(start))) s.freeWeeks.push(start);
});
// Vor der ersten Änderung an einer Vorschau die ganze Woche anlegen, sonst bliebe sie am Montag bis auf diese Änderung leer
export function keepPreview(start = weekStart()) {
  if (previewWeek(start)) {
    continueProgram(start);
    save();
  }
}

// Was an sieben Tagen hintereinander wirklich zählt, als Tage mit ihrem Datum: { mo: { date, items, sport, … }, … }.
// An vergangenen Tagen nur, was gemacht wurde (Verpasstes fehlt also), ab heute der Plan, mit onlyDone auch heute nur Gemachtes.
// Dazu überall, was ungeplant gemacht wurde: spontaner Sport, nachgetragene Übungen, mehr Sätze als geplant.
// Nur zum Rechnen in Balance und Vorschlägen, der Plan bleibt, wie er ist
export function countedDays(first, onlyDone = false) {
  const { log, sportLog } = get();
  const isOver = date => onlyDone || isPast(date);
  const counted = new Set(); // Sätze, die schon bei einer geplanten Übung stehen
  const byDay = DAYS.map((_, i) => addDays(first, i)).map(date => {
    const shown = shownDay(date) || emptyWeek()[keyOf(date)];
    const items = itemStates(shown.items, date).flatMap(({ it, entries }) => {
      const mine = entries.slice(0, Number(it.sets) || 0);
      mine.forEach(entry => counted.add(entry));
      if (!isOver(date)) return [it];
      return mine.length ? [{ ...it, swap: undefined, exId: mine[0].exId, sets: mine.length }] : [];
    });
    return { date, shown, items };
  });
  return Object.fromEntries(byDay.map(({ date, shown, items }) => {
    const sets = new Map(); // Übung -> ungeplante Sätze
    for (const entry of log) if (entry.date === date && !counted.has(entry)) sets.set(entry.exId, (sets.get(entry.exId) || 0) + 1);
    const more = [...sets].filter(([exId]) => exById(exId)).map(([exId, count]) => ({ uid: uid(), exId, sets: count, reps: '10', weight: 0, rest: 60, extra: 1 }));
    const done = sportLog.filter(entry => entry.date === date);
    const open = isOver(date) ? [] : shown.sport.filter(entry => !done.some(({ uid: id }) => id === entry.uid));
    return [keyOf(date), { ...shown, date, items: [...items, ...more], sport: [...done, ...open] }];
  }));
}
// Eine Kalenderwoche
export const weekWithDone = (start = weekStart()) => countedDays(start);
// Die letzten sieben Tage samt heute: nur, was gemacht wurde
export const lastDays = () => countedDays(addDays(trainDay(), -6), true);
// Die nächsten sieben Tage ab heute, wie geplant
export const nextDays = () => countedDays(trainDay());
// Zeitraum, für den Balance und Vorschläge gelten: in der laufenden Woche die nächsten sieben Tage, sonst die gezeigte Woche
export const balanceDays = () => (viewed ? weekWithDone() : nextDays());
// Der Zeitraum, in dem ein Datum bewertet wird
export function daysAround(date) {
  const isSoon = !isPast(date) && date < addDays(trainDay(), 7);
  return isSoon ? nextDays() : weekWithDone(mondayOf(date));
}

// ---------------------------------------------------------------- Ganze Wochen ändern
// Übernimmt den letzten Plan in eine leere Woche
export function copyWeek(start = weekStart()) {
  update(s => { s.freeWeeks = s.freeWeeks.filter(of => of !== start); });
  if (programWeek(start) && continueProgram(start)) return save(); // im Programm: ohne Sport, mit den letzten Gewichten
  const source = weekBefore(start);
  const target = weekDays(start);
  if (!source || hasPlan(target)) return; // nie etwas Geplantes überschreiben
  const days = copy(source.days);
  update(() => {
    for (const { key } of DAYS) {
      const { title, warmup, goal, mix, sport } = days[key];
      target[key] = {
        title, warmup, goal, mix,
        sport: sport.map(a => ({ ...a, uid: uid() })),
        items: mainItems({ items: fullItems(days[key]) }).map(it => ({ ...planned(it), uid: uid() })),
      };
    }
  });
}

// Zwei Tage tauschen ihren ganzen Inhalt, auch über Wochen hinweg. Ist einer leer, ist das ein Verschieben. a, b: { start, key }
export function swapDays(a, b) {
  keepPreview(a.start);
  keepPreview(b.start);
  const weekA = weekDays(a.start);
  const weekB = weekDays(b.start);
  const withoutToday = d => ({ ...d, short: undefined, items: d.items.map(planned) }); // „nur heute“-Änderungen ziehen nicht mit
  update(() => { [weekA[a.key], weekB[b.key]] = [withoutToday(weekB[b.key]), withoutToday(weekA[a.key])]; });
  settleWeek(a.start);
  settleWeek(b.start);
}

// Ersetzt den Plan einer Woche (Startplan, Link, Coach, leeren), siehe setPlans
export const setPlan = (days, label, start = weekStart(), program) => setPlans([{ start, days }], label, program);

// Übungen eines Tages, von denen schon mindestens ein Satz abgehakt ist
const tickedItems = (items, date) => itemStates(items, date).filter(({ done }) => done > 0).map(({ it }) => it);
// Hängt an base an, was mit anderen Übungen darin noch fehlt
function withMissing(base, more) {
  const ids = new Set(base.map(it => it.exId));
  return [...base, ...more.filter(it => !ids.has(it.exId))];
}

// Ganze Woche aus einzelnen geänderten Tagen: Alle anderen bleiben, wie sie gerade zu sehen sind, vergangene immer. Abgehakte
// Übungen bleiben stehen. add an einem Tag: nur dazulegen, nichts ersetzen. Sport lässt setPlans ohnehin stehen
export function fillWeek(start, changed) {
  const shown = shownDays(start);
  const unchanged = key => {
    const { sport, ...day } = copy(shown[key]);
    return day;
  };
  const replaced = (key, { add, ...day }) => {
    const before = unchanged(key);
    // Kopie, damit Vorschlag und Plan nicht dieselben Einträge teilen. Inzwischen gelöschte Übungen fallen weg
    const items = copy(day.items).filter(it => exById(it.exId));
    if (add && before.items.length) return { ...before, items: withMissing(before.items, items) };
    return { ...copy(day), mix: before.mix, items: withMissing(tickedItems(before.items, dayDate(key, start)), items) };
  };
  const isChanged = key => changed[key] && !isPast(dayDate(key, start));
  return Object.fromEntries(DAYS.map(({ key }) => [key, isChanged(key) ? replaced(key, changed[key]) : unchanged(key)]));
}

// Ersetzt den Plan einer oder mehrerer Wochen. Sport bleibt stehen, alles zusammen lässt sich mit einem Tipp zurückholen.
// plans: [{ start, days, once }], once = die folgende Woche des Programms bleibt, wie sie in der Vorschau steht
// program: undefined = laufendes Programm bleibt, null = endet, sonst { name, ease } = beginnt in der frühesten Woche
// alwaysUndo: auch wenn die Woche vorher leer war
export function setPlans(plans, label, program, alwaysUndo = false) {
  const sorted = [...plans].sort((a, b) => (a.start < b.start ? -1 : 1));
  const first = sorted[0].start;
  // Beginnt ein neues Programm erst später, bleiben die Wochen des alten bis dahin stehen
  if (program) for (let n = 1; weekStart(n) < first; n++) keepPreview(weekStart(n));
  const starts = sorted.map(plan => plan.start);
  const wasPreview = !!previewWeek(first); // auch eine geleerte Vorschau lässt sich zurückholen
  const kept = sorted.filter(plan => plan.once).map(plan => addDays(plan.start, 7)).filter(start => !starts.includes(start) && previewWeek(start));
  const [before, ...others] = [...starts, ...kept].map(start => ({ of: start, days: copy(weekDays(start)) }));
  kept.forEach(keepPreview);
  const emptied = { title: "Ruhetag", short: undefined, full: undefined, fit: undefined, goal: undefined, mix: undefined, vals: undefined, askW: undefined };
  const changesProgram = program !== undefined;
  update(s => {
    if (alwaysUndo || wasPreview || others.length || hasItems(before.days)) {
      s.undoPlan = { label, at: Date.now(), ...before, others, ...(changesProgram && { program: s.program }) };
    }
    if (changesProgram) {
      s.program = program && makeProgram(program.name, first, program.ease);
      s.freeWeeks = s.freeWeeks.filter(of => of < first); // das neue Programm füllt wieder jede Woche
    }
    for (const { start, days } of sorted) {
      const target = weekDays(start);
      for (const { key } of DAYS) Object.assign(target[key], { ...emptied, items: [] }, days[key]);
    }
  });
  starts.forEach(settleWeek);
}
const UNDO_MS = 3 * DAY_MS; // so lange lässt sich ein ersetzter Plan zurückholen
// Lässt sich die letzte Änderung noch zurückholen?
export const canUndoPlan = () => !!get().undoPlan && Date.now() - get().undoPlan.at <= UNDO_MS;
// Holt den vorherigen Plan aller geänderten Wochen zurück. Was seitdem abgehakt wurde, bleibt trotzdem stehen
export function undoPlan() {
  const undo = get().undoPlan;
  update(s => {
    for (const { of, days } of [undo, ...(undo.others || [])]) {
      const target = weekDays(of || weekStart(0));
      for (const { key } of DAYS) {
        const { title, items, warmup, goal, mix, vals, full, fit } = days[key];
        const ticked = tickedItems(target[key].items, dayDate(key, of || weekStart(0)));
        Object.assign(target[key], { title, items: withMissing(items, ticked), warmup, goal, mix, vals, full, fit, askW: undefined, short: undefined });
      }
    }
    if ('program' in undo) s.program = undo.program;
    for (const proposal of s.proposals) if (proposal.at === undo.at) proposal.status = 'undone';
    s.undoPlan = null;
  });
  // Eine Woche, die vorher nur Vorschau war, wird wieder eine
  const restored = [undo, ...(undo.others || [])].map(({ of }) => of || weekStart(0));
  update(s => { s.freeWeeks = s.freeWeeks.filter(start => !restored.includes(start)); });
}

// ---------------------------------------------------------------- Auf- und zuklappen
// Zugeklappte Tage bleiben zu. Der heutige geht von selbst auf, außer er wurde heute zugeklappt.
// Vergangene klappen zu, bis man sie öffnet.
export function isFolded(key) {
  const date = dayDate(key);
  const mark = get().folded[date];
  if (isPast(date)) return mark !== '+' + today();
  return !!mark && (date !== today() || mark === today());
}
// Klappt Tage einer Woche zu (closed) oder auf
export function fold(keys, closed, start = weekStart()) {
  update(s => {
    for (const date of keys.map(key => dayDate(key, start))) {
      if (closed) s.folded[date] = today();
      else if (isPast(date)) s.folded[date] = '+' + today();
      else delete s.folded[date];
    }
  });
}

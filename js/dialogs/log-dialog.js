// Übungen ohne Timer abhaken: einzeln im Plan, alles Offene eines Tages auf einmal oder eine, die nicht im Plan stand
import { allExercises, exById, newItem } from '../store.js';
import { plannedDay, weekStart } from '../weeks.js';
import { keyOf, mondayOf, today } from '../dates.js';
import { itemStates, logSets, openItems, unlogSets } from '../log.js';
import { todayItems } from '../today.js';
import { uid } from '../validate.js';
import { dayTitle } from '../sports.js';
import { count, dateDe, decimal, esc, fmt, repsUnit } from '../format.js';
import { SIDES, sideFields, tracksSides } from '../sides.js';
import { workout, firstNumber } from '../training/workout.js';
import { byId, valueOf } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast, undoToast } from '../ui/notify.js';

const MAX_SETS = 30;
let draft = { date: '', rows: [] }; // offenes Fenster, rows wie aus openItems()

const isNow = date => date === today() && mondayOf(date) === weekStart(0);
// Läuft an dem Tag gerade ein Training? Dann zählt das Training selbst, mit Hinweis
function isRunning(date) {
  const running = isNow(date) && workout.session?.day === keyOf(date);
  if (running) toast('An dem Tag läuft gerade ein Training');
  return running;
}
// Übungen an einem Datum, heute so gekürzt, wie sie dran sind
const itemsOn = date => (isNow(date) ? todayItems(keyOf(date)) : plannedDay(date)?.items || []);

// Einzelne Übung im Plan antippen: Offenes mit den Werten aus dem Plan abhaken, Erledigtes nach Rückfrage zurücknehmen
function tickItem({ date, uid: itemUid }) {
  if (isRunning(date)) return;
  const state = itemStates(itemsOn(date), date).find(({ it }) => it.uid === itemUid);
  if (!state) return;
  const { it, entries, left } = state;
  const { name } = exById(it.exId);
  if (left) return store(entriesOf(state, date, { sets: left, reps: firstNumber(it.reps), weight: Number(it.weight) || 0 }), name);
  if (!confirm(`${name}: Haken wirklich wegnehmen? ${count(entries.length, 'Satz verschwindet', 'Sätze verschwinden')} aus dem Verlauf.`)) return;
  unlogSets(entries);
  router.renderInPlace();
  toast('Haken entfernt');
}

// Fenster mit allem, was an einem Tag noch offen ist
function openDay(date) {
  if (isRunning(date)) return;
  const day = plannedDay(date);
  const rows = openItems(itemsOn(date), date);
  if (!rows.length) return toast('Alles schon abgehakt');
  showForm(date, rows, `${dayTitle(day)} am ${dateDe(date)}`, 'Vorausgefüllt mit den Werten aus dem Plan. Schalte aus, was du nicht gemacht hast, und ändere, was anders war.');
}
// Auswahl einer Übung, die nicht im Plan stand
function openChoice(date) {
  const names = allExercises().map(ex => [ex.id, ex.name]).sort((a, b) => a[1].localeCompare(b[1], 'de'));
  modal.open(`Übung am ${dateDe(date)}`, `<label class="f"><span>Was hast du gemacht?</span><select id="l-ex">${names.map(([id, name]) => `<option value="${esc(id)}">${esc(name)}</option>`).join('')}</select></label>
    <button class="primary big" style="margin-top:12px" data-action="log-chosen" data-date="${date}">Weiter</button>`);
}
// Formular mit Sätzen, Wiederholungen und Gewicht je Übung
function showForm(date, rows, title, note) {
  draft = { date, rows };
  const field = (id, label, value, mode) => `<label class="f"><span>${label}</span><input id="${id}" inputmode="${mode}" autocomplete="off" value="${esc(value)}"></label>`;
  // Wiederholungen und Gewicht, side: 'L', 'R' oder leer
  const values = (it, id, side = '') => {
    const name = side && `${SIDES[side]}: `;
    return field(`l-reps-${id}`, `${name}${repsUnit(it.reps)}`, firstNumber(it.reps), 'numeric') + field(`l-weight-${id}`, `${name}kg`, fmt(Number(it.weight) || 0), 'decimal');
  };
  const fields = (it, left, i) => {
    const sets = field(`l-sets-${i}`, 'Sätze', left, 'numeric');
    if (!tracksSides(exById(it.exId))) return `<div class="inputs three">${sets}${values(it, i)}</div>`;
    return `<div class="inputs three">${sets}${values(it, i, 'L')}</div><div class="inputs three right-side"><span></span>${values(it, `${i}-r`, 'R')}</div>`;
  };
  const row = ({ it, done, left }, i) => `<label class="toggle"><input type="checkbox" id="l-on-${i}" checked><span class="grow">${esc(exById(it.exId).name)}${done ? ` <span class="muted small">${count(done, 'Satz', 'Sätze')} schon abgehakt</span>` : ''}</span></label>
    ${fields(it, left, i)}`;
  modal.open(title, `<p class="muted small">${note}</p>${rows.map(row).join('')}
    <button class="primary big" data-action="log-save">Abhaken</button>`);
}
// Werte einer Zeile aus dem Formular, 0 Sätze = ausgeschaltet
function typed(i) {
  const values = id => ({ reps: valueOf(`l-reps-${id}`).trim().slice(0, 40), weight: decimal(valueOf(`l-weight-${id}`)) });
  const sets = byId(`l-on-${i}`).checked ? Math.min(MAX_SETS, Math.max(0, parseInt(valueOf(`l-sets-${i}`)) || 0)) : 0;
  return { sets, ...(byId(`l-reps-${i}-r`) ? sideFields(values(i), values(`${i}-r`)) : values(i)) };
}
// Neue Sätze einer Übung für den Verlauf
function entriesOf({ it, done }, date, { sets, ...values }) {
  const unit = repsUnit(it.reps);
  const base = { date, day: keyOf(date), uid: it.uid, exId: it.exId, ...values, ...(unit !== 'Wdh.' && { unit }) };
  return Array.from({ length: sets }, (_, n) => ({ ...base, id: uid(), set: done + n + 1 }));
}
// Speichert alles Eingeschaltete aus dem Formular
function save() {
  const entries = draft.rows.flatMap((row, i) => entriesOf(row, draft.date, typed(i)));
  if (!entries.length) return toast('Nichts ausgewählt');
  modal.close();
  store(entries);
}
// Schreibt Sätze in den Verlauf, mit „Rückgängig“
function store(entries, name = '') {
  logSets(entries);
  router.renderInPlace();
  undoToast(`${name ? `${name}: ` : ''}${count(entries.length, 'Satz', 'Sätze')} abgehakt`, () => {
    unlogSets(entries);
    router.renderInPlace();
  });
}

actions.register({
  'tick-item': tickItem,
  'log-day': data => openDay(data.date),
  'log-exercise': data => openChoice(data.date),
  'log-chosen': data => {
    const it = newItem(valueOf('l-ex'));
    showForm(data.date, [{ it, done: 0, left: it.sets }], `Übung am ${dateDe(data.date)}`, 'Trag ein, was du geschafft hast.');
  },
  'log-save': save,
});

// Übungen nachträglich abhaken: alles Offene eines Tages auf einmal oder eine einzelne, die nicht im Plan stand
import { allExercises, exById, newItem } from '../store.js';
import { plannedDay, weekStart } from '../weeks.js';
import { keyOf, mondayOf, today } from '../dates.js';
import { logSets, openItems, unlogSets } from '../log.js';
import { todayItems } from '../today.js';
import { uid } from '../validate.js';
import { dayTitle } from '../sports.js';
import { count, dateDe, decimal, esc, fmt, repsUnit } from '../format.js';
import { workout, firstNumber } from '../training/workout.js';
import { byId, valueOf } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast, undoToast } from '../ui/notify.js';

const MAX_SETS = 30;
let draft = { date: '', rows: [] }; // offenes Fenster, rows wie aus openItems()

// Fenster mit allem, was an einem Tag noch offen ist
function openDay(date) {
  const isNow = date === today() && mondayOf(date) === weekStart(0);
  if (isNow && workout.session?.day === keyOf(date)) return toast('An dem Tag läuft gerade ein Training');
  const day = plannedDay(date);
  const rows = day ? openItems(isNow ? todayItems(keyOf(date)) : day.items, date) : [];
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
  const row = ({ it, done, left }, i) => `<label class="toggle"><input type="checkbox" id="l-on-${i}" checked><span class="grow">${esc(exById(it.exId).name)}${done ? ` <span class="muted small">${count(done, 'Satz', 'Sätze')} schon abgehakt</span>` : ''}</span></label>
    <div class="inputs three">${field(`l-sets-${i}`, 'Sätze', left, 'numeric')}${field(`l-reps-${i}`, repsUnit(it.reps), firstNumber(it.reps), 'numeric')}${field(`l-weight-${i}`, 'kg', fmt(Number(it.weight) || 0), 'decimal')}</div>`;
  modal.open(title, `<p class="muted small">${note}</p>${rows.map(row).join('')}
    <button class="primary big" data-action="log-save">Abhaken</button>`);
}
// Sätze einer Zeile für den Verlauf
function entriesOf({ it, done }, i) {
  if (!byId(`l-on-${i}`).checked) return [];
  const unit = repsUnit(it.reps);
  const sets = Math.min(MAX_SETS, Math.max(0, parseInt(valueOf(`l-sets-${i}`)) || 0));
  const base = {
    date: draft.date, day: keyOf(draft.date), uid: it.uid, exId: it.exId,
    reps: valueOf(`l-reps-${i}`).trim().slice(0, 40),
    weight: decimal(valueOf(`l-weight-${i}`)),
    ...(unit !== 'Wdh.' && { unit }),
  };
  return Array.from({ length: sets }, (_, n) => ({ ...base, id: uid(), set: done + n + 1 }));
}
// Speichert alles Eingeschaltete, mit „Rückgängig“
function save() {
  const entries = draft.rows.flatMap(entriesOf);
  if (!entries.length) return toast('Nichts ausgewählt');
  logSets(entries);
  modal.close();
  router.renderInPlace();
  undoToast(`${count(entries.length, 'Satz', 'Sätze')} abgehakt`, () => {
    unlogSets(entries);
    router.renderInPlace();
  });
}

actions.register({
  'log-day': data => openDay(data.date),
  'log-exercise': data => openChoice(data.date),
  'log-chosen': data => {
    const it = newItem(valueOf('l-ex'));
    showForm(data.date, [{ it, done: 0, left: it.sets }], `Übung am ${dateDe(data.date)}`, 'Trag ein, was du geschafft hast.');
  },
  'log-save': save,
});

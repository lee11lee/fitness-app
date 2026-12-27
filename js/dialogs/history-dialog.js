// Verlauf einer Übung, Sätze ändern oder zurücknehmen und die Frage „Wie schwer war's?“
import { get, update, exById, isExpert } from '../store.js';
import { history } from '../log.js';
import { bestSets, maxStrength } from '../development.js';
import { esc, fmt, decimal, dateDe, setTxt, FEEL } from '../format.js';
import { workout } from '../training/workout.js';
import { valueOf } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast } from '../ui/notify.js';
import { fact, unit } from '../ui/parts.js';
import { curveHtml } from '../ui/development-page.js';

// Gespeicherter Satz zu einer ID
const entryById = id => get().log.find(entry => entry.id === id);
// Name der Übung eines Satzes, fertig für HTML
const exerciseName = entry => esc(exById(entry.exId)?.name || 'Übung');
// Erster Buchstabe groß
const capitalize = text => text[0].toUpperCase() + text.slice(1);

// ---------------------------------------------------------------- Wie schwer war's?
// Freiwillig: Ohne Antippen läuft alles von selbst weiter. Nochmal antippen nimmt die Antwort zurück.
export function feelButtons(entry) {
  if (exById(entry.exId)?.stretch) return '';
  const button = ([value, label]) => {
    const on = entry.feel === Number(value);
    return `<button data-action="feel" data-id="${entry.id}" data-v="${value}" class="${on ? 'on' : ''}" aria-pressed="${on}">${capitalize(label)}</button>`;
  };
  return `<div class="feel" data-id="${entry.id}"><span class="small muted">Wie schwer war's?</span>${Object.entries(FEEL).map(button).join('')}</div>`;
}
// Speichert „Wie schwer war's?“, nochmal getippt nimmt es zurück
function setFeel({ id, v }) {
  const entry = entryById(id);
  if (!entry) return;
  const value = Number(v);
  update(() => { entry.feel = entry.feel === value ? undefined : value; });
  document.querySelectorAll(`.feel[data-id="${id}"] button`).forEach(button => {
    const on = Number(button.dataset.v) === entry.feel;
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', on);
  });
}

// ---------------------------------------------------------------- Verlauf
const MAX_DAYS = 60; // so viele Trainings zeigt der Verlauf

// Öffnet den Verlauf einer Übung
function openHistory(exId) {
  const days = history(exId);
  const name = `<div class="lead">${esc(exById(exId)?.name || 'Übung')}</div>`;
  modal.open('Verlauf', name + (days.length ? historyHtml(days) : '<p class="empty">Noch keine Sätze.</p>'));
}
// Alle Trainingstage mit ihren Sätzen
function historyHtml(days) {
  const all = days.flatMap(day => day.sets);
  // Bestwert: höchstes Gewicht, ohne Gewicht die meisten Wiederholungen oder Sekunden
  const withWeight = all.some(entry => Number(entry.weight) > 0);
  const value = entry => (withWeight ? Number(entry.weight) : parseFloat(entry.reps)) || 0;
  const best = sets => Math.max(0, ...sets.map(value));
  const unitName = withWeight ? 'kg' : esc(all[0].unit || 'Wdh.');

  const setButton = entry => `<button data-action="edit-set" data-id="${entry.id}" data-back="1">${esc(setTxt(entry))}${entry.feel ? ` <span class="muted">${FEEL[entry.feel]}</span>` : ''}</button>`;
  const dayRow = (day, i) => {
    const previous = days[i + 1];
    const diff = previous ? best(day.sets) - best(previous.sets) : 0;
    const diffText = diff ? `<span class="${diff > 0 ? 'up' : 'muted'}">${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))} ${unitName}</span>` : '';
    return `<div class="hist"><div class="row"><b class="grow">${dateDe(day.date)}</b>${diffText}</div>
        <div class="hist-sets">${day.sets.map(setButton).join('')}</div></div>`;
  };
  return `
    <div class="facts">${fact('Bestwert', fmt(best(all)) + unit(unitName), { fill: true })}
      ${fact('Trainings', days.length)}${fact('Sätze', all.length)}</div>
    ${isExpert() ? strengthHtml(all) : ''}
    <p class="note">Tippe auf einen Satz, um ihn zu ändern oder zu löschen.</p>
    ${days.slice(0, MAX_DAYS).map(dayRow).join('')}`;
}

// Nur im Expertenmodus: Kurve der besten Sätze und die geschätzte Maximalkraft
function strengthHtml(entries) {
  const max = maxStrength(entries);
  const inOrder = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  return `${max ? `<div class="facts">${fact('Geschätzte Maximalkraft', `ca. ${fmt(Math.round(max))}${unit('kg')}`)}</div>` : ''}${curveHtml(bestSets(inOrder))}`;
}

// ---------------------------------------------------------------- Satz ändern
// back '1': danach zurück zum Verlauf
function openSetEditor({ id, back = '' }) {
  const entry = entryById(id);
  if (!entry) return;
  modal.open('Satz ändern', `<div class="lead">${exerciseName(entry)}</div><p class="muted small">${dateDe(entry.date)} · Satz ${esc(entry.set)}</p>
    <div class="inputs"><label class="f"><span>Geschafft (${esc(entry.unit || 'Wdh.')})</span><input id="e-reps" inputmode="numeric" autocomplete="off" value="${esc(entry.reps)}"></label>
      <label class="f"><span>Gewicht (kg)</span><input id="e-weight" inputmode="decimal" autocomplete="off" value="${fmt(Number(entry.weight))}"></label></div>
    ${feelButtons(entry)}
    <button class="primary big" data-action="save-set" data-id="${id}" data-back="${back}">Speichern</button>
    <div class="btn-row"><button class="danger" data-action="undo-set" data-id="${id}" data-back="${back}">Satz löschen</button></div>`);
}
// Speichert einen korrigierten Satz. back: danach zurück zum Verlauf
function saveSet({ id, back }) {
  const entry = entryById(id);
  if (!entry) return;
  const reps = valueOf('e-reps').trim().slice(0, 40);
  const weight = decimal(valueOf('e-weight'));
  update(() => Object.assign(entry, { reps, weight }));
  workout.setEdited(entry);
  returnFromEditor(entry.exId, back);
  toast('Geändert');
}
// Löscht einen Satz. back: danach zurück zum Verlauf
function undoSet({ id, back }) {
  const entry = entryById(id);
  if (!entry || (back && !confirm('Diesen Satz löschen?'))) return;
  workout.undoSet(entry);
  returnFromEditor(entry.exId, back);
  toast('Satz zurückgenommen');
}
// Zurück zum Verlauf oder zur Seite darunter
function returnFromEditor(exId, back) {
  if (!back && modal.isOpen) modal.close();
  router.render();
  if (back) openHistory(exId);
}

actions.register({
  feel: setFeel,
  history: data => openHistory(data.id),
  'edit-set': openSetEditor,
  'save-set': saveSet,
  'undo-set': undoSet,
});

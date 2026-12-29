// Verlauf einer Übung, Sätze ändern oder zurücknehmen und der RPE-Regler (Anstrengung von 1 bis 10)
import { get, update, exById, isExpert } from '../store.js';
import { history } from '../log.js';
import { bestSets, maxStrength } from '../development.js';
import { SIDES, compareSides, isEven, sideFields, sidesOf, tracksSides } from '../sides.js';
import { esc, fmt, decimal, dateDe, setTxt, effortOf, effortTxt, effortWord } from '../format.js';
import { workout } from '../training/workout.js';
import { byId, valueOf } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { followPointer } from '../ui/pointer.js';
import { toast } from '../ui/notify.js';
import { fact, unit } from '../ui/parts.js';
import { curveHtml } from '../ui/development-page.js';

// Gespeicherter Satz zu einer ID
const entryById = id => get().log.find(entry => entry.id === id);
// Name der Übung eines Satzes, fertig für HTML
const exerciseName = entry => esc(exById(entry.exId)?.name || 'Übung');

// ---------------------------------------------------------------- RPE-Regler
const EFFORT_MAX = 10;
// Klassen eines Felds im Regler: gefüllt bis zum Wert, value 0 = nichts gewählt
const stepClass = (n, value) => (n === value ? 'on now' : n < value ? 'on' : '');
// Was der gewählte Wert heißt
const effortLabel = (value, entry) => (value ? `RPE ${value}: ${effortWord(value, !entry.unit)}` : 'Tippen oder ziehen');
// Freiwillig: Ohne Angabe läuft alles von selbst weiter. Antippen oder ziehen wählt einen Wert von 1 bis 10
export function effortSlider(entry) {
  if (exById(entry.exId)?.stretch) return '';
  const value = effortOf(entry);
  const label = effortLabel(value, entry);
  const steps = Array.from({ length: EFFORT_MAX }, (_, i) => `<i class="${stepClass(i + 1, value)}" style="--n:${i}">${i + 1}</i>`);
  return `<div class="feel" data-id="${entry.id}"><div class="row"><span class="grow">RPE: Wie anstrengend war's?</span><button class="ghost small" data-action="effort-clear" data-id="${entry.id}" ${value ? '' : 'hidden'}>Löschen</button></div>
    <div class="feel-bar" role="slider" tabindex="0" aria-label="RPE, Anstrengung von 1 bis 10" aria-valuemin="1" aria-valuemax="${EFFORT_MAX}" aria-valuenow="${value || 1}" aria-valuetext="${value ? label : 'nicht angegeben'}">${steps.join('')}</div>
    <div class="row small muted feel-ends"><span class="grow">Kaum anstrengend</span><span>Maximale Anstrengung</span></div>
    <p class="feel-text" aria-live="polite">${label}</p></div>`;
}
// Zeigt einen anderen Wert im Regler. Die Felder bleiben dieselben Elemente, sonst verliert iOS den Finger beim Ziehen
function showEffort(box, value) {
  const label = effortLabel(value, entryById(box.dataset.id) || {});
  const bar = box.querySelector('.feel-bar');
  bar.querySelectorAll('i').forEach((step, i) => { step.className = stepClass(i + 1, value); });
  bar.setAttribute('aria-valuenow', value || 1);
  bar.setAttribute('aria-valuetext', value ? label : 'nicht angegeben');
  box.querySelector('.feel-text').textContent = label;
  box.querySelector('button').hidden = !value;
}
// Zeigt überall wieder, was gespeichert ist
function showSavedEffort() {
  for (const box of document.querySelectorAll('.feel')) showEffort(box, effortOf(entryById(box.dataset.id) || {}));
}
// Speichert den Wert, 0 = Angabe löschen. Er ersetzt auch eine alte Antwort aus drei Stufen
function saveEffort(id, value) {
  const entry = entryById(id);
  if (!entry) return;
  update(() => Object.assign(entry, { rpe: value || undefined, feel: undefined }));
  showSavedEffort();
}
// Finger oder Maus auf dem Regler: beim Ziehen nur anzeigen, beim Loslassen speichern. Scrollt der Finger, bleibt alles beim Alten
function dragEffort(start) {
  const bar = start.target.closest?.('.feel-bar');
  if (!bar || start.button || !start.isPrimary) return;
  const box = bar.closest('.feel');
  const { left, width } = bar.getBoundingClientRect();
  const valueAt = e => Math.min(EFFORT_MAX, Math.max(1, Math.ceil(((e.clientX - left) / width) * EFFORT_MAX)));
  showEffort(box, valueAt(start));
  followPointer(start, {
    onMove: e => showEffort(box, valueAt(e)),
    onEnd: e => (e.type === 'pointerup' ? saveEffort(box.dataset.id, valueAt(e)) : showSavedEffort()),
  });
}
// Pfeiltasten auf dem Regler
function stepEffort(event) {
  const box = event.target.closest?.('.feel-bar')?.closest('.feel');
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
  if (!box || !step) return;
  event.preventDefault();
  saveEffort(box.dataset.id, Math.min(EFFORT_MAX, Math.max(1, effortOf(entryById(box.dataset.id)) + step)));
}
document.addEventListener('pointerdown', dragEffort);
document.addEventListener('keydown', stepEffort);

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

  const setButton = entry => `<button data-action="edit-set" data-id="${entry.id}" data-back="1">${esc(setTxt(entry))}${effortTxt(entry) ? ` <span class="muted">${effortTxt(entry)}</span>` : ''}</button>`;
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
    ${sidesHtml(days)}
    ${isExpert() ? strengthHtml(all) : ''}
    <p class="note">Tippe auf einen Satz, um ihn zu ändern oder zu löschen.</p>
    ${days.slice(0, MAX_DAYS).map(dayRow).join('')}`;
}

const SIDE_DAYS = 4; // so viele der letzten Trainings gehen in den Vergleich der Seiten ein
// Vergleich von links und rechts, leer ohne getrennte Angaben
function sidesHtml(days) {
  const recent = days.filter(day => day.sets.some(entry => entry.sides)).slice(0, SIDE_DAYS);
  const diff = compareSides(recent.flatMap(day => day.sets));
  if (!diff) return '';
  const text = diff.percent ? `${SIDES[diff.side]} ${diff.percent} % stärker` : 'Beide Seiten gleich stark';
  return `<div class="last-time side-diff"><span class="grow"><span class="pl">Links und rechts · ${recent.length > 1 ? `letzte ${recent.length} Trainings` : 'letztes Training'}</span><b>${text}</b></span></div>`;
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
    <div class="inputs">${editorFields(entry)}</div>
    ${effortSlider(entry)}
    <button class="primary big" data-action="save-set" data-id="${id}" data-back="${back}">Speichern</button>
    <div class="btn-row"><button class="danger" data-action="undo-set" data-id="${id}" data-back="${back}">Satz löschen</button></div>`);
}
// Felder des Fensters, bei einseitigen Übungen für links und rechts
function editorFields(entry) {
  const unitName = esc(entry.unit || 'Wdh.');
  const fields = (suffix, repsLabel, weightLabel, { reps, weight }) => `<label class="f"><span>${repsLabel} (${unitName})</span><input id="e-reps${suffix}" inputmode="numeric" autocomplete="off" value="${esc(reps)}"></label>
      <label class="f"><span>${weightLabel} (kg)</span><input id="e-weight${suffix}" inputmode="decimal" autocomplete="off" value="${fmt(Number(weight))}"></label>`;
  if (!entry.sides && !tracksSides(exById(entry.exId))) return fields('', 'Geschafft', 'Gewicht', entry);
  const { L, R } = sidesOf(entry);
  return fields('', SIDES.L, SIDES.L, L) + fields('-r', SIDES.R, SIDES.R, R);
}
// Eingaben einer Seite aus dem Fenster
const typedSide = suffix => ({ reps: valueOf(`e-reps${suffix}`).trim().slice(0, 40), weight: decimal(valueOf(`e-weight${suffix}`)) });
// Speichert einen korrigierten Satz. back: danach zurück zum Verlauf
function saveSet({ id, back }) {
  const entry = entryById(id);
  if (!entry) return;
  const left = typedSide('');
  const right = byId('e-reps-r') ? typedSide('-r') : left;
  // Stand der Satz ohne Seiten im Verlauf und bleibt er auf beiden gleich, wurden sie nie getrennt gezählt
  const isSplit = entry.sides || !isEven({ L: left, R: right });
  update(() => Object.assign(entry, isSplit ? sideFields(left, right) : left));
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
  'effort-clear': data => saveEffort(data.id, 0),
  history: data => openHistory(data.id),
  'edit-set': openSetEditor,
  'save-set': saveSet,
  'undo-set': undoSet,
});

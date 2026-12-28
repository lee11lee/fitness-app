// Vollbild im Training: die Figur groß, dazu nur Übungsliste, Satz, Wiederholungen, Gewicht und Zeit.
// Eingaben, Verlauf und alles Weitere stehen in der normalen Ansicht (workout-view.js), die auch die Uhren weiterzählt.
import { exById } from '../store.js';
import { warmSets } from '../warmup.js';
import { esc, fmt } from '../format.js';
import { holdFor, holdText } from '../training/hold-timer.js';
import { byId } from '../ui/dom.js';
import { bigReps, fact, unit } from '../ui/parts.js';
import { soundButton } from './sound-button.js';

export const FULL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const CLOSE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';

// Knöpfe für die freie Reihenfolge. „Später“ fehlt, wenn nichts anderes offen ist oder ohnehin die nächste Übung kommt
export function orderButtons(session) {
  const canPostpone = session.otherThanNow() >= 0 && !(session.isResting && session.nextStep() !== session.idx);
  return `<div class="btn-row wo-order">${canPostpone ? '<button data-action="wo-later">Später</button>' : ''}<button data-action="wo-order">Reihenfolge</button></div>`;
}
// Was nach der Pause kommt
export function nextInfo(session) {
  const next = session.nextStep();
  if (next < 0) return 'Letzter Satz geschafft!';
  if (next === session.idx) return `Gleich: Satz ${session.set + 1} von ${session.item.sets}`;
  const done = session.doneSets(next);
  return `Gleich: ${esc(exById(session.items[next].exId).name)}${done ? `, Satz ${done + 1} von ${esc(session.items[next].sets)}` : ''}`;
}

// Das ganze Vollbild. figureHtml: Platzhalter der 3D-Figur oder die Fotos
export const fullHtml = (session, figureHtml) => `<div class="wo-full" id="wo-full">
    <div class="wf-top"><h2>${esc(exById(session.item.exId).name)}</h2><span id="wo-clock" role="timer" aria-label="Trainingszeit"></span>
      ${soundButton()}<button data-action="wo-full-off" aria-label="Vollbild schließen">${CLOSE_ICON}Schließen</button></div>
    ${listHtml(session)}
    <div class="wf-fig">${figureHtml}</div>
    <div class="wf-panel">${panelHtml(session)}</div>
  </div>`;

// Übungen des Tages mit erledigten Sätzen, antippen springt dorthin
function listHtml(session) {
  const button = (it, i) => {
    if (!session.canPlay(i)) return '';
    const done = session.doneSets(i);
    const isCurrent = i === session.idx;
    return `<button class="${isCurrent ? 'on' : ''}" data-action="wo-goto" data-uid="${esc(it.uid)}" ${isCurrent ? 'aria-current="step"' : ''}><span>${esc(exById(it.exId).name)}</span><b>${done >= Number(it.sets) ? '✓ ' : ''}${done}/${esc(it.sets)}</b></button>`;
  };
  return `<div class="wf-list" id="wf-list">${session.items.map(button).join('')}</div>`;
}
// Schiebt die laufende Übung in der Liste in die Mitte
export function showCurrent() {
  const list = byId('wf-list');
  const current = list.querySelector('.on');
  if (current) list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
}

// Unterer Teil: Pause, Haltetimer, Aufwärmsatz oder Satz
function panelHtml(session) {
  if (session.isResting) return restHtml(session);
  if (session.hold) return holdHtml(session);
  return setHtml(session);
}
// Pause mit Uhr
const restHtml = session => `<span class="section-label">Pause</span>
    <div class="timer" id="timer">--</div>
    <div class="progress"><i id="rest-bar" style="width:0%"></i></div>
    <p class="muted">${nextInfo(session)}</p>
    <div class="btn-row"><button data-action="rest-add">+30 s</button><button class="primary" data-action="rest-skip">Weiter</button></div>
    ${orderButtons(session)}`;
// Laufender Haltetimer
const holdHtml = session => `<span class="section-label" id="hold-label"></span>
    <div class="timer" id="hold-n">--</div>
    <div class="progress"><i id="hold-bar" style="width:0%"></i></div>
    <p class="muted">Satz ${session.set} von ${esc(session.item.sets)} · ${esc(session.item.reps)}</p>
    <div class="btn-row"><button data-action="hold-stop">Abbrechen</button><button class="primary" data-action="set-done" id="hold-done">Fertig</button></div>`;
// Satz, Ziel und Gewicht mit dem Knopf zum Abhaken. Gezählt wird das Ziel, ändern geht in der normalen Ansicht
function setHtml(session) {
  const it = session.item;
  const planned = Number(session.weightOf(it));
  const sets = session.warm ? warmSets(it, planned) : null;
  const now = sets ? { label: 'Aufwärmsatz', nr: session.warm, of: sets.length, ...sets[session.warm - 1] } : { label: 'Satz', nr: session.set, of: it.sets, reps: it.reps, weight: planned };
  const load = now.weight ? `${fmt(now.weight)}${unit('kg')}` : sets && planned ? 'ohne' : 'Körper&shy;gewicht';
  const button = !sets && holdFor(it)
    ? `<button class="big primary" data-action="hold-start">Timer starten<span class="unit"> · ${esc(holdText(it))}</span></button>`
    : `<button class="big primary" data-action="set-done">${now.label} fertig</button>`;
  return `<div class="facts target">${fact(now.label, `${now.nr}${unit(`/ ${esc(now.of)}`)}`, { fill: true })}${fact('Ziel', bigReps(now.reps))}${fact('Gewicht', load, { size: now.weight ? 'big' : '' })}</div>
    ${button}
    ${orderButtons(session)}`;
}

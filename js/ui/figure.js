// Das 3D-Modell einer Übung. Der Code dafür (muscle3d.js mit three.js) wird erst geladen, wenn eine Figur zu sehen ist.
// Bis dahin steht das Vorschaubild da.
import { get, update, isExpert } from '../store.js';
import { motionFor } from '../motions3d-coach.js';
import '../motions3d-single.js'; // meldet alle Bewegungen an, auch Yoga, Surf und die einseitigen
import { workout } from '../training/workout.js';
import { design } from './design.js';
import { modal } from './modal.js';
import { thumb, photoTags } from './exercise-media.js';

const SLOW_MS = 30000;
// Vorschaubild, bis das 3D-Modell geladen ist
const poster = ex => `<img class="m3d-poster" src="${thumb(ex)}" alt="">`;
// Lädt die 3D-Anzeige erst bei Bedarf
const loadViewer = () => import('../muscle3d.js');

// ---------------------------------------------------------------- Übungsseite
// Last- und Kraftarm (Option, nur im Expertenmodus): Gewicht aus dem Plan dieser Woche, sonst der Richtwert der Übung. null = nicht anzeigen
export function leverFor(ex) {
  const { settings, days, profile } = get();
  if (!isExpert() || !settings.levers || !motionFor(ex)?.levers) return null;
  const inPlan = Object.values(days).flatMap(day => day.items).find(it => it.exId === ex.id && it.weight > 0);
  return {
    kg: Number(inPlan?.weight || ex.defaults?.weight) || 0,
    body: Number(profile.weight) || 0,
    nums: !!settings.leverNums,
    on: !settings.leversHidden,
    save: on => update(s => { s.settings.leversHidden = !on; }),
  };
}

// Setzt die Figur in den Rahmen .m3d der Übungsseite
export function mountModel(box, ex) {
  if (box.dataset.mounted) return;
  const run = (box.dataset.mounted = String(performance.now()));
  const isCurrent = () => box.dataset.mounted === run;
  const stage = box.querySelector('.m3d-stage');
  const fail = error => {
    if (isCurrent()) showLoadError(stage, error, () => {
      delete box.dataset.mounted;
      mountModel(box, ex);
    });
  };
  stage.innerHTML = `${poster(ex)}<div class="m3d-hint">Lädt …</div>`;
  const timeout = setTimeout(() => fail('Zeitüberschreitung'), SLOW_MS);
  loadViewer()
    .then(viewer => viewer.mount3d(box, ex, fail, isCurrent, null, leverFor(ex)))
    .catch(fail)
    .finally(() => clearTimeout(timeout));
}
// Nie stumm beim Laden stehen bleiben
function showLoadError(stage, error, retry) {
  console.warn('3D-Modell', error);
  stage.innerHTML = '<div class="m3d-fail"><p>Das 3D-Modell konnte nicht geladen werden. Prüf kurz die Verbindung und versuch es noch einmal.</p><button class="small">Nochmal versuchen</button></div>';
  stage.querySelector('button').addEventListener('click', retry);
}

// ---------------------------------------------------------------- Training
// Fotos statt 3D-Modell, antippen öffnet die Übung
export const photoBox = ex => `<div class="ex-imgs anim" style="margin-top:12px" data-action="detail" data-id="${ex.id}">${photoTags(ex)}</div>`;

// Figur im Training. Sie überlebt das Neuzeichnen der Seite (nach jedem Satz) und den Wechsel ins Vollbild. Unter offenen
// Fenstern steht sie still, in der Pause auch, außer im Vollbild.
let current = null; // { id, element, failed, design }

// Element der Figur, null = es gibt keine, dann Fotos zeigen
export function workoutFigure(ex) {
  const isSame = current?.id === ex.id && current.design === design();
  if (!motionFor(ex) || (isSame && current.failed)) return null;
  if (isSame && current.element.isConnected) return current.element;
  const element = document.createElement('div');
  const mine = (current = { id: ex.id, element, failed: false, design: design() });
  element.className = 'm3d wo-fig';
  Object.assign(element.dataset, { action: 'detail', id: ex.id });
  element.innerHTML = `<div class="m3d-stage">${poster(ex)}</div>`;
  const fail = error => { // ohne Netz oder 3D: wie früher die Fotos
    console.warn('3D im Training', error);
    mine.failed = true;
    if (element.isConnected) element.outerHTML = photoBox(ex);
  };
  const isCurrent = () => current === mine;
  const isPaused = () => modal.isOpen || (!!workout.session?.restEnd && !workout.session.full);
  setTimeout(() => loadViewer().then(viewer => viewer.mount3d(element, ex, fail, isCurrent, isPaused)).catch(fail));
  return element;
}

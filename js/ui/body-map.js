// Körperkarte und Anatomie-Abschnitt auf der Übungsseite.
// Vorderseite immer, Rückseite nur wenn nötig. Mit beiden Seiten dreht sich die Figur alle paar Sekunden weich um
// (Überblendung mit leichter Drehung). Antippen der Figur oder des Schalters wechselt von Hand und stoppt das Drehen.
import { exById, isExpert } from '../store.js';
import { MUSCLES } from '../exercises.js';
import { ANATOMY, bodyMapFor, groupForPath } from '../anatomy.js';
import { deepFor, sourcesFor } from '../anatomy-coach.js';
import { PATHS, VIEWBOX } from '../bodypaths.js';
import { esc, muscleName } from '../format.js';
import { $modal } from './dom.js';
import { actions } from './actions.js';

const VIEW_NAME = { front: 'Vorne', back: 'Hinten' };
const [, , WIDTH, HEIGHT] = VIEWBOX.split(' ');
const TURN_MS = 3600;

// ---------------------------------------------------------------- Aufbau
// level: Fläche der Karte -> Stufe der Farbe, on: wird gerade gezeigt
function viewSvg(view, level, on) {
  const path = ([id, { t: [x, y], d }]) => `<path class="l${level[id]}" data-action="bm-muscle" data-p="${id}" transform="translate(${x} ${y})" d="${d}"/>`;
  const paths = Object.entries(PATHS[view]).filter(([id]) => level[id]).map(path);
  return `<svg class="bm-view${on ? ' on' : ''}" data-view="${view}" viewBox="${VIEWBOX}" role="img" aria-label="Körper ${VIEW_NAME[view]}">
    <image href="img/anatomy/${view}.webp" width="${WIDTH}" height="${HEIGHT}"/>${paths.join('')}</svg>`;
}
// Körperkarte mit markierten Muskeln
function mapHtml({ level, views }) {
  const canTurn = views.length > 1;
  const button = view => `<button class="${view === views[0] ? 'on' : ''}" data-action="bm-view" data-v="${view}">${VIEW_NAME[view]}</button>`;
  return `<div class="bm${canTurn ? ' auto' : ''}" data-views="${views.join(',')}">
        <div class="bm-stage" data-action="bm-flip">${views.map((view, i) => viewSvg(view, level, i === 0)).join('')}</div>
        ${canTurn ? `<div class="bm-switch">${['front', 'back'].map(button).join('')}</div>` : `<div class="bm-switch single"><span>${VIEW_NAME[views[0]]}</span></div>`}
      </div>`;
}

// Ein Muskel mit Ursprung, Ansatz, Funktion und Links zum Nachlesen
function partHtml(part) {
  const link = source => `<a href="${esc(source.url)}" target="_blank" rel="noopener">${esc(source.name)}</a>`;
  return `<div class="anat-part">
        <div class="an">${esc(part.name)} <span class="muted">${esc(part.latin)}</span></div>
        <dl><dt>Ursprung</dt><dd>${esc(part.origin)}</dd><dt>Ansatz</dt><dd>${esc(part.insertion)}</dd><dt>Funktion</dt><dd>${esc(part.function)}</dd></dl>
        <p class="muted small anat-src">Nachlesen: ${sourcesFor(part.latin).map(link).join(' · ')}</p>
      </div>`;
}

// Ganzer Abschnitt „Muskeln“ einer Übung. Ursprung, Ansatz und Funktion nur im Expertenmodus
export function anatomyHtml(ex) {
  const main = (ex.primary || []).filter(muscle => MUSCLES[muscle]);
  const helping = (ex.secondary || []).filter(muscle => MUSCLES[muscle] && !main.includes(muscle));
  const why = ex.why ? `<h3>Warum so?</h3><p>${esc(ex.why)}</p>` : '';
  if (!main.length && !helping.length) return why;
  const chips = (label, labelClass, muscles, chipClass) => {
    const chip = muscle => `<button class="pill ${chipClass}" data-action="anat-m" data-m="${muscle}">${esc(muscleName(muscle))}</button>`;
    return muscles.length ? `<span class="${labelClass}">${label}</span><div>${muscles.map(chip).join('')}</div>` : '';
  };
  const muscleDetails = muscle => `<details id="anat-${muscle}" data-m="${muscle}">
      <summary>${esc(MUSCLES[muscle])}${main.includes(muscle) ? '' : ' <span class="muted small">Hilfsmuskel</span>'}</summary>
      ${ANATOMY[muscle].parts.map(partHtml).join('')}
    </details>`;
  const deepDetails = part => `<details><summary>${esc(part.name)} <span class="muted small">Arbeitet mit</span></summary>${partHtml(part)}</details>`;
  return `
    <div class="anat" data-ex-id="${esc(ex.id)}">
      ${mapHtml(bodyMapFor(ex))}
      <div class="anat-side">
        ${chips('Hauptmuskeln', 'label', main, 'p')}
        ${chips('Hilfsmuskeln', 'label dim', helping, '')}
        <p class="muted small">Antippen ${isExpert() ? 'zeigt Ursprung, Ansatz und Funktion' : 'hebt den Muskel hervor'}.</p>
      </div>
    </div>
    ${why}
    ${isExpert() ? `<h3>Muskeln im Detail</h3>
    <div class="anat-list">${[...main, ...helping].filter(muscle => ANATOMY[muscle]).map(muscleDetails).join('')}${deepFor(ex.id).map(deepDetails).join('')}</div>` : ''}`;
}

// ---------------------------------------------------------------- Drehen
let timer = null;
// Nach dem Einfügen in die Seite aufrufen: startet das automatische Umdrehen
export function startTurning(root) {
  clearInterval(timer);
  const map = root.querySelector('.bm.auto');
  if (!map || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  timer = setInterval(() => {
    if (!map.isConnected) clearInterval(timer);
    else if (map.classList.contains('auto') && !document.hidden) turn(map);
  }, TURN_MS);
}
// Hält das automatische Drehen an
const stopTurning = map => map.classList.remove('auto');

// Dreht auf die andere Seite
function turn(map) {
  const [first, second] = map.dataset.views.split(',');
  const isFirst = map.querySelector('.bm-view.on').dataset.view === first;
  showView(map, isFirst && second ? second : first);
}
// Zeigt 'front' oder 'back'
function showView(map, view) {
  const current = map.querySelector('.bm-view.on');
  const next = map.querySelector(`.bm-view[data-view="${view}"]`);
  if (!next || next === current) return;
  // Drehrichtung: nach hinten nach links weg, nach vorne nach rechts weg
  map.classList.toggle('to-back', view === map.dataset.views.split(',')[1]);
  current.classList.replace('on', 'off');
  next.classList.remove('off');
  next.classList.add('on');
  map.querySelectorAll('.bm-switch button').forEach(button => button.classList.toggle('on', button.dataset.v === view));
}

// ---------------------------------------------------------------- Muskel antippen
// Hebt einen Muskel hervor, dreht die Karte auf seine Seite und klappt die Beschreibung auf
function selectMuscle(muscle) {
  const anatomy = ANATOMY[muscle];
  if (!anatomy) return;
  const paths = [...anatomy.front, ...anatomy.back];
  $modal.querySelectorAll('.bm path').forEach(path => path.classList.toggle('sel', paths.includes(path.dataset.p)));
  $modal.querySelectorAll('.anat-side .pill').forEach(chip => chip.classList.toggle('sel', chip.dataset.m === muscle));
  const map = $modal.querySelector('.bm');
  const view = anatomy.needs === 'back' || !anatomy.front.length ? 'back' : 'front';
  const views = map.dataset.views.split(',');
  if (views.length > 1 && views.includes(view)) {
    stopTurning(map);
    showView(map, view);
  }
  const details = $modal.querySelector(`#anat-${muscle}`);
  if (!details) return;
  details.open = true;
  details.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

actions.register({
  'bm-flip': (data, element) => {
    const map = element.closest('.bm');
    stopTurning(map);
    turn(map);
  },
  'bm-view': (data, element) => {
    const map = element.closest('.bm');
    stopTurning(map);
    showView(map, data.v);
  },
  'bm-muscle': (data, element) => {
    const muscle = groupForPath(exById(element.closest('.anat').dataset.exId), data.p);
    if (muscle) selectMuscle(muscle);
  },
  'anat-m': data => selectMuscle(data.m),
});

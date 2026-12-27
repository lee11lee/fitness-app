// Fenster „Nach Muskel suchen“: Muskel an der Figur oder in der Liste antippen, dann seine Übungen ansehen
import { isExpert } from '../store.js';
import { MUSCLES } from '../exercises.js';
import { latinNames } from '../anatomy.js';
import { esc, muscleName } from '../format.js';
import { $modal, byId } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { modal } from '../ui/modal.js';
import { muscleAt, muscleFigureHtml, paintMuscle } from '../ui/muscle-figure.js';

// Die Muskeln nach Körperregion
export const REGIONS = {
  'Brust und Schultern': ['chest', 'frontdelt', 'sidedelt', 'reardelt'],
  Rücken: ['upperback', 'lats', 'lowerback'],
  Arme: ['biceps', 'triceps', 'forearms'],
  Bauch: ['abs', 'obliques'],
  'Po und Beine': ['glutes', 'quads', 'hamstrings', 'adductors', 'calves', 'shin'],
};

// Öffnet das Fenster. muscle: schon gewählter Muskel oder leer
function openMuscleFinder(muscle = '') {
  const button = key => `<button data-action="finder-pick" data-m="${key}">${esc(MUSCLES[key])}</button>`;
  const region = ([name, keys]) => `<span class="section-label">${name}</span><div class="pick-row">${keys.map(button).join('')}</div>`;
  modal.open('Nach Muskel suchen', `<p class="muted small">Tippe an der Figur oder in der Liste auf einen Muskel.</p>
    ${muscleFigureHtml()}
    <div class="pick-go"><button class="primary big" id="finder-go" data-action="muscle-list"></button><p class="muted small" id="finder-latin"></p></div>
    ${Object.entries(REGIONS).map(region).join('')}`);
  $modal.querySelector('.pick-figs').addEventListener('click', async e => {
    if (!e.target.matches('.pick-fig')) return;
    const tapped = await muscleAt(e);
    if (tapped && byId('finder-go')) choose(tapped);
  });
  choose(muscle);
}
// Hebt einen Muskel an der Figur und in der Liste hervor, leer = noch keiner
function choose(muscle) {
  const go = byId('finder-go');
  go.disabled = !muscle;
  go.dataset.m = muscle;
  go.textContent = muscle ? `Übungen zeigen: ${muscleName(muscle)}` : 'Muskel wählen';
  byId('finder-latin').textContent = muscle && isExpert() ? latinNames(muscle) : '';
  for (const button of $modal.querySelectorAll('.pick-row button')) {
    const on = button.dataset.m === muscle;
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', on);
  }
  paintMuscle($modal, muscle).catch(e => console.warn('Figur', e));
}

actions.register({
  'muscle-finder': data => openMuscleFinder(data.m),
  'finder-pick': data => choose(data.m),
});

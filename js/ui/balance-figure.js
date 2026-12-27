// Stehende 3D-Figur für die Balance: Jeder Muskel trägt die Farbe seiner Stufe.
// Sie ist aus dem 3D-Modell der App vorgerendert (tools/balancefigur) und braucht deshalb beim Ansehen keine 3D-Grafik:
// img/balance/ enthält je Seite die ganze Figur in jeder Farbe und eine Maske je Muskel. Hier wird daraus ein Bild.
import { TARGET } from '../analysis.js';
import { esc } from '../format.js';
import { FigureImages, HEIGHT, WIDTH } from './figure-images.js';

// Farben der Muskeln als [Rot, Grün, Blau]. In der App dieselben Töne als --lv-ok, --lv-low, --lv-missing (css/style.css)
export const LEVEL_COLORS = { ok: [111, 154, 107], low: [216, 194, 114], missing: [173, 79, 70] };
export const LEVEL_NAMES = { ok: 'Genug', low: 'Etwas mehr', missing: 'Fehlt' };

const MUSCLES = Object.keys(TARGET);
const VIEW_NAMES = { front: 'von vorne', back: 'von hinten' };

// Stufe eines Muskels aus analyze(): Sehr viel zählt hier auch als genug
export const levelOf = ({ status }) => (status === 'high' ? 'ok' : status);

const images = new FigureImages('balance', MUSCLES);

// Platz für eine Figur. result: Ergebnis von analyze(), view: 'front' oder 'back', label: Beschreibung für Vorlesehilfen
export function figureHtml(result, view, label) {
  const levels = result.muscles.map(levelOf).join();
  return `<canvas class="bal-fig" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="${esc(label)}, ${VIEW_NAMES[view]}" data-view="${view}" data-levels="${levels}"></canvas>`;
}

// Malt alle Figuren in einem Bereich der Seite
export function paintFigures(root) {
  for (const canvas of root.querySelectorAll('.bal-fig')) paint(canvas).catch(e => console.warn('Figur', e));
}
// Malt eine Figur: erst ganz in der Farbe „genug“, darüber die Muskeln der anderen Stufen
async function paint(canvas) {
  const { view } = canvas.dataset;
  const levels = canvas.dataset.levels.split(',');
  const load = name => images.load(`${view}-${name}`);
  const [ok, low, missing, masks] = await Promise.all(['ok', 'low', 'missing', 'masks'].map(load));
  const context = canvas.getContext('2d');
  context.drawImage(ok, 0, 0);
  for (const [level, figure] of [['low', low], ['missing', missing]]) {
    const muscles = MUSCLES.filter((_, i) => levels[i] === level);
    if (muscles.length) context.drawImage(images.cutOut(figure, masks, muscles), 0, 0);
  }
  canvas.dataset.painted = '1';
}

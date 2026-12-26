// Stehende 3D-Figur für die Balance: Jeder Muskel trägt die Farbe seiner Stufe.
// Sie ist aus dem 3D-Modell der App vorgerendert (tools/balancefigur) und braucht deshalb beim Ansehen keine 3D-Grafik:
// img/balance/ enthält je Seite die ganze Figur in jeder Farbe und eine Maske je Muskel. Hier wird daraus ein Bild.
import { TARGET } from '../analysis.js';
import { esc } from '../format.js';

// Farben der Muskeln als [Rot, Grün, Blau]. In der App dieselben Töne als --lv-ok, --lv-low, --lv-missing (css/style.css)
export const LEVEL_COLORS = { ok: [204, 170, 114], low: [152, 110, 82], missing: [88, 112, 136] };
export const LEVEL_NAMES = { ok: 'Genug', low: 'Etwas mehr', missing: 'Fehlt' };
// Maße der Bilder. Die Masken sind kleiner und liegen in Reihen zu je MASK_COLUMNS nebeneinander, in der Reihenfolge von TARGET
export const WIDTH = 330;
export const HEIGHT = 720;
export const MASK_SCALE = 0.5;
export const MASK_COLUMNS = 6;

const MUSCLES = Object.keys(TARGET);
const VIEW_NAMES = { front: 'von vorne', back: 'von hinten' };

// Stufe eines Muskels aus analyze(): Sehr viel zählt hier auch als genug
export const levelOf = ({ status }) => (status === 'high' ? 'ok' : status);

const images = new Map(); // Name -> Versprechen auf das geladene Bild
// Lädt ein Bild aus img/balance/ und hebt es auf
function loadImage(name) {
  if (!images.has(name)) {
    const image = new Image();
    image.src = `img/balance/${name}.webp`;
    images.set(name, image.decode().then(() => image).catch(e => {
      images.delete(name); // beim nächsten Mal nochmal versuchen
      throw e;
    }));
  }
  return images.get(name);
}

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
  const load = name => loadImage(`${view}-${name}`);
  const [ok, low, missing, masks] = await Promise.all(['ok', 'low', 'missing', 'masks'].map(load));
  const context = canvas.getContext('2d');
  context.drawImage(ok, 0, 0);
  for (const [level, figure] of [['low', low], ['missing', missing]]) {
    const muscles = MUSCLES.filter((_, i) => levels[i] === level);
    if (muscles.length) context.drawImage(cutOut(figure, masks, muscles), 0, 0);
  }
  canvas.dataset.painted = '1';
}
// Schneidet Muskeln aus einem Bild der Figur aus
function cutOut(figure, masks, muscles) {
  const layer = document.createElement('canvas');
  layer.width = WIDTH;
  layer.height = HEIGHT;
  const context = layer.getContext('2d');
  const width = WIDTH * MASK_SCALE;
  const height = HEIGHT * MASK_SCALE;
  for (const muscle of muscles) {
    const i = MUSCLES.indexOf(muscle);
    context.drawImage(masks, (i % MASK_COLUMNS) * width, Math.floor(i / MASK_COLUMNS) * height, width, height, 0, 0, WIDTH, HEIGHT);
  }
  context.globalCompositeOperation = 'source-in';
  context.drawImage(figure, 0, 0);
  return layer;
}

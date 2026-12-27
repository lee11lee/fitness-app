// Figur zum Antippen im Fenster „Nach Muskel suchen“: alle Muskeln in Grau, der gewählte in Orange.
// Die Bilder liegen in img/muskeln/ und kommen aus tools/balancefigur
import { MUSCLES } from '../exercises.js';
import { FigureImages, HEIGHT, WIDTH } from './figure-images.js';

// Farben der Figur als [Rot, Grün, Blau]
export const PICK_COLORS = { plain: [150, 153, 162], pick: [232, 104, 44] };
const VIEWS = { front: 'Vorne', back: 'Hinten' };
const REACH = 26; // so weit daneben (in Bildpunkten der Figur) zählt ein Tipp noch zum nächsten Muskel

const images = new FigureImages('muskeln', Object.keys(MUSCLES));

// Vorder- und Rückseite nebeneinander
export const muscleFigureHtml = () => `<div class="pick-figs">${Object.entries(VIEWS).map(([view, name]) => `<figure><canvas class="pick-fig" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="Figur von ${name.toLowerCase()}" data-view="${view}"></canvas><figcaption>${name}</figcaption></figure>`).join('')}</div>`;

// Zeichnet beide Seiten, muscle in Orange
export async function paintMuscle(root, muscle) {
  await Promise.all([...root.querySelectorAll('.pick-fig')].map(async canvas => {
    const { view } = canvas.dataset;
    canvas.dataset.muscle = muscle;
    const [plain, pick, masks] = await Promise.all(['plain', 'pick', 'masks'].map(name => images.load(`${view}-${name}`)));
    if (canvas.dataset.muscle !== muscle) return; // inzwischen wurde ein anderer gewählt
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.drawImage(plain, 0, 0);
    if (muscle) context.drawImage(images.cutOut(pick, masks, [muscle]), 0, 0);
    canvas.dataset.painted = muscle || 'none';
  }));
}
// Muskel, auf den getippt wurde. event: Klick auf eine der Figuren
export async function muscleAt(event) {
  const { left, top, width, height } = event.target.getBoundingClientRect();
  const x = ((event.clientX - left) / width) * WIDTH;
  const y = ((event.clientY - top) / height) * HEIGHT;
  return images.muscleNear(await images.load(`${event.target.dataset.view}-masks`), x, y, REACH);
}

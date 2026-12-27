// Vorgerenderte stehende Figur (tools/balancefigur): je Seite die ganze Figur in mehreren Farben und eine Maske je Muskel.
// Daraus entsteht ein Bild, in dem einzelne Muskeln eine andere Farbe haben, ganz ohne 3D-Grafik.

// Maße der Bilder. Die Masken sind kleiner und liegen in Reihen zu je MASK_COLUMNS nebeneinander
export const WIDTH = 330;
export const HEIGHT = 720;
export const MASK_SCALE = 0.5;
export const MASK_COLUMNS = 6;
const MASK_WIDTH = WIDTH * MASK_SCALE;
const MASK_HEIGHT = HEIGHT * MASK_SCALE;
const VISIBLE = 128; // ab dieser Deckkraft gehört ein Punkt der Maske zum Muskel

// Leere Zeichenfläche
function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Bilder einer Figur aus einem Ordner
export class FigureImages {
  #images = new Map(); // Name -> Versprechen auf das geladene Bild
  #maskPixels = new Map(); // Maskenbild -> seine Bildpunkte

  // folder: Ordner unter img/, muscles: Muskeln in der Reihenfolge der Masken
  constructor(folder, muscles) {
    this.folder = folder;
    this.muscles = muscles;
  }

  // Lädt ein Bild und hebt es auf
  load(name) {
    if (!this.#images.has(name)) {
      const image = new Image();
      image.src = `img/${this.folder}/${name}.webp`;
      this.#images.set(name, image.decode().then(() => image).catch(e => {
        this.#images.delete(name); // beim nächsten Mal nochmal versuchen
        throw e;
      }));
    }
    return this.#images.get(name);
  }

  // Linke obere Ecke der Maske eines Muskels
  #maskOrigin(muscle) {
    const i = this.muscles.indexOf(muscle);
    return [(i % MASK_COLUMNS) * MASK_WIDTH, Math.floor(i / MASK_COLUMNS) * MASK_HEIGHT];
  }

  // Schneidet Muskeln aus einem Bild der Figur aus
  cutOut(figure, masks, muscles) {
    const layer = createCanvas(WIDTH, HEIGHT);
    const context = layer.getContext('2d');
    for (const muscle of muscles) context.drawImage(masks, ...this.#maskOrigin(muscle), MASK_WIDTH, MASK_HEIGHT, 0, 0, WIDTH, HEIGHT);
    context.globalCompositeOperation = 'source-in';
    context.drawImage(figure, 0, 0);
    return layer;
  }

  // Muskel an einem Punkt der Figur: der mit der größten Fläche im Umkreis, erst ganz nah, dann bis reach Bildpunkte entfernt.
  // So stören schmale Streifen nicht, die nur zwischen zwei Muskeln durchscheinen. Ohne Treffer undefined
  muscleNear(masks, x, y, reach) {
    return this.#largestWithin(masks, x, y, reach / 4) || this.#largestWithin(masks, x, y, reach);
  }
  // Der Muskel mit den meisten Bildpunkten im Kreis um x, y
  #largestWithin(masks, x, y, radius) {
    const [centerX, centerY, r] = [x, y, radius].map(value => Math.round(value * MASK_SCALE));
    const { data, width } = this.#pixelsOf(masks);
    // Zählt die Bildpunkte eines Muskels im Kreis
    const area = muscle => {
      const [left, top] = this.#maskOrigin(muscle);
      let points = 0;
      for (let py = Math.max(0, centerY - r); py <= Math.min(MASK_HEIGHT - 1, centerY + r); py++) {
        for (let px = Math.max(0, centerX - r); px <= Math.min(MASK_WIDTH - 1, centerX + r); px++) {
          const isInside = (px - centerX) ** 2 + (py - centerY) ** 2 <= r ** 2;
          if (isInside && data[((top + py) * width + left + px) * 4 + 3] >= VISIBLE) points++;
        }
      }
      return points;
    };
    const [best] = this.muscles.map(muscle => ({ muscle, points: area(muscle) })).sort((a, b) => b.points - a.points);
    return best.points ? best.muscle : undefined;
  }

  // Bildpunkte der Masken, einmal gelesen
  #pixelsOf(masks) {
    if (!this.#maskPixels.has(masks)) {
      const context = createCanvas(masks.naturalWidth, masks.naturalHeight).getContext('2d', { willReadFrequently: true });
      context.drawImage(masks, 0, 0);
      this.#maskPixels.set(masks, context.getImageData(0, 0, masks.naturalWidth, masks.naturalHeight));
    }
    return this.#maskPixels.get(masks);
  }
}

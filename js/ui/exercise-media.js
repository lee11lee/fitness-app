// Bilder und Videos einer Übung oder Sportart, wie sie überall in der App angezeigt werden
import { EXERCISES, groupsOf, imgUrls } from '../exercises.js';
import { motionKey } from '../motions3d-coach.js';
import { SPORTS } from '../sports.js';
import { get } from '../store.js';
import { ytId } from '../validate.js';
import { esc } from '../format.js';

const FALLBACK_IMAGE = 'icons/ruecken-192.png';

// Der eigene Link geht vor, sonst das hinterlegte Video der Übung
export const videoLink = ex => get().videos[ex.id] || ex.video || '';

// Fotos einer Übung; ohne eigenes Foto das Vorschaubild ihres Videos
export function photoUrls(ex) {
  const own = imgUrls(ex);
  if (own.length) return own;
  const video = ytId(videoLink(ex));
  return video ? [`https://i.ytimg.com/vi/${video}/mqdefault.jpg`] : [];
}
// Bild-Elemente aller Fotos einer Übung
export const photoTags = ex => photoUrls(ex).map(url => `<img src="${esc(url)}" alt="">`).join('');

// Kleines Vorschaubild in Listen, einheitlich aus dem 3D-Modell gerendert (img/thumb/<id>.jpg, eigene Übungen
// coach_<Bewegung>.jpg). Selbst eingetragene Bilder gehen vor. Ohne 3D-Bewegung bleibt das Foto.
const isBuiltIn = id => EXERCISES.some(ex => ex.id === id);
// Adresse des kleinen Vorschaubilds
function thumbUrl(ex) {
  if (!ex.custom) return `img/thumb/${ex.id}.jpg`;
  const motion = !ex.imageUrl && motionKey(ex);
  if (motion) return `img/thumb/${isBuiltIn(motion) ? '' : 'coach_'}${motion}.jpg`;
  return photoUrls(ex)[0] || FALLBACK_IMAGE;
}
// Dieselbe Adresse, fertig für HTML
export const thumb = ex => esc(thumbUrl(ex));

// Vorschaubild einer Sportart (tools/sportbilder), eigene Sportarten teilen sich eines
export const sportThumb = id => `img/sport/${SPORTS.some(sport => sport.id === id) ? id : 'eigene'}.jpg`;

// Hauptgruppe einer Übung, bestimmt die Farbe der Karte und der Zeile im Plan (Farben: --kind in style.css)
export const kindOf = ex => groupsOf(ex)[0];

// Bild nicht ladbar (offline, gelöscht): Platzhalter statt kaputtem Symbol
export function installImageFallback() {
  document.addEventListener('error', e => {
    const { target } = e;
    if (target.tagName === 'IMG' && target.getAttribute('src') !== FALLBACK_IMAGE) target.src = FALLBACK_IMAGE;
  }, true);
}

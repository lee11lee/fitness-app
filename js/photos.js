// Gibt eigenen Übungen (z. B. vom Coach angelegt) automatisch ein Bild. Reihenfolge:
// 1. ohne Gemini: gleicher Name in der freien Sammlung free-exercise-db oder geprüftes Video (js/photomatch.js)
// 2. Gemini wählt ein Foto aus der Namensliste, nur Namen aus der Liste werden angenommen
// 3. Gemini sucht ein Video. Bei Videos dient das Vorschaubild als Bild.
import { get, update } from './store.js';
import { FLASH, FLASH_LITE, geminiText, quotaPaused } from './coach/gemini-api.js';
import { findVideo, videoExists } from './videos.js';
import { ytId, ytUrl } from './validate.js';
import { DAY_MS } from './dates.js';
import { REPLACED, knownVideo, photoByName } from './photomatch.js';

const RETRY_VIDEO = DAY_MS; // nichts gefunden: am nächsten Tag nochmal suchen
const RETRY_ERROR = 15 * 60e3; // Fehler oder leeres Kontingent: nach 15 Minuten nochmal
const MAX_PER_REQUEST = 25; // so viele Übungen auf einmal an Gemini

let running = false;
let failedAt = 0;
let retryTimer = null;

// ---------------------------------------------------------------- Was fehlt noch?
// Gibt es schon ein Video, eigenes oder eingebautes?
const hasVideo = ex => !!ytId(get().videos[ex.id] || ex.video);
// Weder eigenes Bild noch Foto aus der Sammlung
const hasNoPhoto = ex => !ex.imageUrl && !ex.photo;
const needsPhoto = ex => hasNoPhoto(ex) && ex.photoFor !== ex.name; // photoFor: für diesen Namen schon gesucht
// Fehlt ein Video, nach dem heute noch nicht gesucht wurde?
function needsVideo(ex) {
  const searchedLately = ex.videoFor === ex.name && Date.now() - (ex.videoAt || 0) < RETRY_VIDEO;
  return hasNoPhoto(ex) && !hasVideo(ex) && !searchedLately;
}
// Fehlt überhaupt noch ein Bild?
const needsImage = ex => needsPhoto(ex) || needsVideo(ex);

// Ändert einzelne Felder einer eigenen Übung
const patch = (id, changes) => update(s => {
  const ex = s.custom.find(item => item.id === id);
  if (ex) Object.assign(ex, changes);
});
const loadPhotoNames = async () => (await import('./photodb.js')).default; // 20 KB, nur laden, wenn es etwas zu suchen gibt

// ---------------------------------------------------------------- Ohne Gemini
// Geht auch ohne Schlüssel und bei leerem Kontingent
async function matchLocal(onDone) {
  replaceOldVideos(onDone);
  await removeDeadVideos(onDone);
  const open = get().custom.filter(needsImage);
  if (!open.length) return;
  const names = await loadPhotoNames();
  for (const ex of open) {
    const photo = needsPhoto(ex) ? photoByName(ex, names) : null;
    const video = photo ? null : knownVideo(ex);
    if (!photo && !video) continue;
    if (photo) patch(ex.id, { photo, photoFor: ex.name });
    else patch(ex.id, { photo: null, photoFor: ex.name, ...(hasVideo(ex) ? {} : { video: ytUrl(video), videoOk: video }) });
    onDone(ex.id);
  }
}
// Tauscht gespeicherte Videos anderer Kanäle gegen die von Lees Kanälen
function replaceOldVideos(onDone) {
  for (const ex of get().custom) {
    const better = REPLACED[ytId(ex.video)];
    if (!better) continue;
    patch(ex.id, { video: ytUrl(better), videoOk: better });
    onDone(ex.id);
  }
}
// Vom Coach erfundene Video-Links zeigen nur ein graues Bild: prüfen und entfernen
async function removeDeadVideos(onDone) {
  const isUnchecked = ex => ex.byCoach && ytId(ex.video) && ex.videoOk !== ytId(ex.video);
  for (const ex of get().custom.filter(isUnchecked)) {
    const id = ytId(ex.video);
    const exists = await videoExists(id); // null: nicht prüfbar, etwa ohne Netz
    if (exists === true) patch(ex.id, { videoOk: id });
    if (exists === false) {
      patch(ex.id, { video: '' });
      onDone(ex.id);
    }
  }
}

// ---------------------------------------------------------------- Mit Gemini
// Auftrag an Gemini: jeder Übung ein Foto aus der Liste zuordnen
function photoPrompt(exercises, names) {
  const describe = (ex, i) => `${i + 1}. ${ex.name}${ex.en ? ` (englisch: ${ex.en})` : ''}; Gerät: ${ex.equipment || '-'}; Ausgangsposition: ${(ex.setup || '-').slice(0, 200)}`;
  return `Ordne jeder Übung das Foto zu, das genau diese Bewegung zeigt. Zur Auswahl stehen nur die Einträge der Liste unten.
Gleiche Körperhaltung (stehend, sitzend, liegend), gleiche Bewegung und möglichst gleiches Gerät. Zeigt kein Eintrag die Übung richtig, nimm null. Ein falsches Foto ist schlimmer als keins.
Antworte nur mit einem JSON-Objekt: Nummer der Übung als Schlüssel, exakter Listeneintrag oder null als Wert, z. B. {"1":"Face_Pull","2":null}.

Übungen:
${exercises.map(describe).join('\n')}

Liste:
${names.join('\n')}`;
}
// Fragt Gemini und speichert die Zuordnung
async function matchPhotos(exercises) {
  const names = await loadPhotoNames();
  const text = await geminiText([FLASH_LITE, FLASH], {
    contents: [{ role: 'user', parts: [{ text: photoPrompt(exercises, names) }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json' },
  });
  const answer = JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, ''));
  const known = new Set(names);
  exercises.forEach((ex, i) => {
    const photo = answer?.[i + 1];
    patch(ex.id, { photo: known.has(photo) ? photo : null, photoFor: ex.name });
  });
}
// Erst alle Fotos in einer Anfrage, dann je Übung ein Video
async function searchGemini(onDone) {
  const exercises = get().custom.filter(needsPhoto).slice(0, MAX_PER_REQUEST);
  if (exercises.length) {
    await matchPhotos(exercises);
    exercises.forEach(ex => onDone(ex.id));
  }
  let lastError = null;
  for (const ex of get().custom.filter(needsVideo)) {
    try {
      await findVideo(ex);
      patch(ex.id, { videoFor: ex.name, videoAt: Date.now() });
      onDone(ex.id);
    } catch (e) {
      lastError = e;
      if (e?.quota) break; // jeder andere Fehler hält die übrigen Übungen nicht auf
    }
  }
  if (lastError) throw lastError;
}

// ---------------------------------------------------------------- Ablauf
// Füllt alle fehlenden Bilder auf. onDone(id) nach jeder fertigen Übung. Holt nach Fehlern von selbst nach.
// now: Wartezeit nach einem Fehler überspringen
export async function fillPhotos(onDone, { now = false } = {}) {
  if (running) return;
  if (now) failedAt = 0;
  running = true;
  try {
    await matchLocal(onDone);
    const canAsk = get().settings.geminiKey && navigator.onLine !== false;
    if (canAsk && get().custom.some(needsImage)) {
      const mustWait = quotaPaused() || Date.now() - failedAt < RETRY_ERROR;
      if (mustWait) retryLater(onDone);
      else await searchGemini(onDone);
    }
  } catch (e) {
    failedAt = Date.now();
    console.warn('Bildersuche:', e);
    retryLater(onDone);
  } finally {
    running = false;
  }
}
// Neuer Versuch, wenn die Wartezeit vorbei ist
function retryLater(onDone) {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => fillPhotos(onDone), RETRY_ERROR + 5000);
}

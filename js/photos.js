// Gibt eigenen Übungen (z. B. vom Coach angelegt) automatisch ein Bild. Reihenfolge:
// 1. ohne Gemini: gleicher Name in der freien Sammlung free-exercise-db oder geprüftes Video (js/photomatch.js)
// 2. Gemini wählt ein Foto aus der Namensliste, nur Namen aus der Liste werden angenommen
// 3. Gemini sucht ein Video. Bei Videos dient das Vorschaubild als Bild.
import { get, update } from './store.js';
import { geminiRequest, quotaPaused } from './chat.js';
import { findVideo, videoExists, ytId } from './videos.js';
import { REPLACED, knownVideo, photoByName } from './photomatch.js';

const MODELS = ['gemini-flash-lite-latest', 'gemini-flash-latest'];
const RETRY_VIDEO = 24 * 3600e3; // nichts gefunden: am nächsten Tag nochmal suchen
const RETRY_ERROR = 15 * 60e3;   // Fehler oder leeres Kontingent: nach 15 Minuten nochmal
let running = false;
let failedAt = 0;
let timer = null;

const hasVideo = ex => !!ytId(get().videos[ex.id] || ex.video);
const noPhoto = ex => !ex.imageUrl && !ex.photo;
const needsPhoto = ex => noPhoto(ex) && ex.photoFor !== ex.name; // photoFor: für diesen Namen schon gesucht
const needsVideo = ex => noPhoto(ex) && !hasVideo(ex) && !(ex.videoFor === ex.name && Date.now() - (ex.videoAt || 0) < RETRY_VIDEO);
const patch = (id, o) => update(s => { const x = s.custom.find(x => x.id === id); if (x) Object.assign(x, o); });

function prompt(list, ids) {
  return 'Ordne jeder Übung das Foto zu, das genau diese Bewegung zeigt. Zur Auswahl stehen nur die Einträge der Liste unten.\n' +
    'Gleiche Körperhaltung (stehend, sitzend, liegend), gleiche Bewegung und möglichst gleiches Gerät. Zeigt kein Eintrag die Übung richtig, nimm null. Ein falsches Foto ist schlimmer als keins.\n' +
    'Antworte nur mit einem JSON-Objekt: Nummer der Übung als Schlüssel, exakter Listeneintrag oder null als Wert, z. B. {"1":"Face_Pull","2":null}.\n\n' +
    'Übungen:\n' + list.map((e, i) => `${i + 1}. ${e.name}${e.en ? ` (englisch: ${e.en})` : ''}; Gerät: ${e.equipment || '-'}; Ausgangsposition: ${(e.setup || '-').slice(0, 200)}`).join('\n') +
    '\n\nListe:\n' + ids.join('\n');
}

async function matchPhotos(list) {
  const ids = (await import('./photodb.js')).default;
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt(list, ids) }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json' },
  });
  const parts = await geminiRequest(get().settings.geminiKey, MODELS, body, () => { }, () => { });
  const answer = JSON.parse(parts.filter(p => p.text && !p.thought).map(p => p.text).join('').replace(/^\s*```(?:json)?|```\s*$/g, ''));
  const known = new Set(ids);
  list.forEach((e, i) => patch(e.id, { photo: known.has(answer?.[i + 1]) ? answer[i + 1] : null, photoFor: e.name }));
}

// Alles, was ohne Gemini geht (auch ohne Schlüssel und bei leerem Kontingent).
async function matchLocal(onDone) {
  for (const ex of get().custom) {
    const neu = REPLACED[ytId(ex.video)];
    if (neu) { patch(ex.id, { video: 'https://www.youtube.com/watch?v=' + neu, videoOk: neu }); onDone(ex.id); }
  }
  // Vom Coach erfundene Video-Links zeigen nur ein graues Bild: prüfen und entfernen.
  for (const ex of get().custom.filter(e => e.byCoach && ytId(e.video) && e.videoOk !== ytId(e.video))) {
    const id = ytId(ex.video), ok = await videoExists(id);
    if (ok === true) patch(ex.id, { videoOk: id });
    else if (ok === false) { patch(ex.id, { video: '' }); onDone(ex.id); }
  }
  const open = get().custom.filter(e => needsPhoto(e) || needsVideo(e));
  if (!open.length) return;
  const ids = (await import('./photodb.js')).default;
  for (const ex of open) {
    const photo = needsPhoto(ex) ? photoByName(ex, ids) : null;
    const video = photo ? null : knownVideo(ex);
    if (photo) patch(ex.id, { photo, photoFor: ex.name });
    else if (video) patch(ex.id, { photo: null, photoFor: ex.name, ...(hasVideo(ex) ? {} : { video: 'https://www.youtube.com/watch?v=' + video, videoOk: video }) });
    else continue;
    onDone(ex.id);
  }
}

async function searchGemini(onDone) {
  const list = get().custom.filter(needsPhoto).slice(0, 25);
  if (list.length) { await matchPhotos(list); list.forEach(e => onDone(e.id)); }
  let err = null;
  for (const ex of get().custom.filter(needsVideo)) {
    try {
      await findVideo(ex);
      patch(ex.id, { videoFor: ex.name, videoAt: Date.now() });
      onDone(ex.id);
    } catch (e) { err = e; if (e?.quota) break; } // ein Fehler hält die anderen Übungen nicht auf
  }
  if (err) throw err;
}

// Füllt alle fehlenden Bilder auf. onDone(id) nach jeder fertigen Übung. Holt nach Fehlern von selbst nach.
export async function fillPhotos(onDone, { now = false } = {}) { // now: Wartezeit nach einem Fehler überspringen
  if (running) return;
  if (now) failedAt = 0;
  running = true;
  try {
    await matchLocal(onDone);
    const open = get().custom.some(e => needsPhoto(e) || needsVideo(e));
    if (open && get().settings.geminiKey && navigator.onLine !== false) {
      if (quotaPaused() || Date.now() - failedAt < RETRY_ERROR) later(onDone);
      else await searchGemini(onDone);
    }
  } catch (e) {
    failedAt = Date.now();
    console.warn('Bildersuche:', e);
    later(onDone);
  } finally { running = false; }
}

function later(onDone) {
  clearTimeout(timer);
  timer = setTimeout(() => fillPhotos(onDone), RETRY_ERROR + 5000);
}

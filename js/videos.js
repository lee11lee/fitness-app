// Findet automatisch ein passendes YouTube-Anleitungsvideo für Übungen ohne Video (eigene Übungen, Coach-Übungen) und in
// jedem Video den Ausschnitt mit der Vorführung. Nutzt Gemini (kostenloser AI-Studio-Schlüssel) mit Google-Suche und prüft
// jeden Treffer über das Vorschaubild, damit keine erfundenen Links gespeichert werden. Abgespielt wird in player.js.
import { get, update, allExercises } from './store.js';
import { ytId, ytUrl } from './validate.js';
import { CLIPS } from './clips.js';
import { channelText } from './channels.js';
import { geminiText, backgroundAllowed, FLASH, FLASH_LITE } from './coach/gemini-api.js';

const MODELS = [FLASH, FLASH_LITE];
// Name für die Suche, mit englischem Namen
const nameFor = ex => (ex.en ? `${ex.name} (englisch: ${ex.en})` : ex.name);
// Gesucht wird nur mit Gemini-Schlüssel
export const canSearch = () => !!get().settings.geminiKey;

// ---------------------------------------------------------------- Videosuche
const searching = new Map(); // exId -> laufende Suche
// Läuft für diese Übung gerade eine Videosuche?
export const isSearching = exId => searching.has(exId);

// Gibt es das Video? YouTube liefert für unbekannte IDs ein 120 px breites Platzhalterbild.
// true / false, oder null, wenn es sich gerade nicht prüfen lässt (offline, Zeitüberschreitung).
export function videoExists(id) {
  return new Promise(resolve => {
    const img = new Image();
    const timeout = setTimeout(() => resolve(null), 8000);
    const finish = result => {
      clearTimeout(timeout);
      resolve(result);
    };
    img.onload = () => finish(img.naturalWidth > 120);
    img.onerror = () => finish(null);
    img.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  });
}

// Auftrag an Gemini: ein Video finden. exclude: IDs, die nicht passen
const searchPrompt = (ex, exclude) =>
  `Suche mit der Google-Suche auf YouTube ein gutes Anleitungsvideo zur Kraftübung "${nameFor(ex)}"${ex.equipment ? `, Ausrüstung: ${ex.equipment}` : ''}.\n` +
  'Anforderungen: zeigt genau diese Übung mit sauberer Technik und erklärt die Ausführung, ' +
  `Suche zuerst auf diesen Kanälen und nimm ein Video von dort, wenn es passt: ${channelText}. ` +
  'Nur wenn dort nichts Passendes ist, von anderen bekannten Trainern oder Physiotherapeuten. Deutsch oder Englisch, eher kurz (unter 10 Minuten), ' +
  'kein Short, kein komplettes Workout.\n' +
  (exclude.length ? `Nicht diese Videos: ${exclude.map(ytUrl).join(', ')}\n` : '') +
  'Antworte nur mit bis zu drei vollständigen YouTube-Links (https://www.youtube.com/watch?v=...), der beste zuerst, ein Link pro Zeile.';

// Sucht ein Video und prüft, ob es wirklich existiert
async function searchVideoId(ex, exclude) {
  const text = await geminiText(MODELS, {
    contents: [{ role: 'user', parts: [{ text: searchPrompt(ex, exclude) }] }],
    tools: [{ google_search: {} }],
  });
  const ids = [...text.matchAll(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/g)].map(m => m[1]);
  for (const id of new Set(ids)) {
    if (!exclude.includes(id) && (await videoExists(id))) return id;
  }
  return null;
}

// Sucht ein Video und speichert es. Liefert den Link oder null. Mehrfachaufrufe teilen sich eine Suche.
// replace: ein anderes als das jetzige und die früher probierten
export function findVideo(ex, { replace = false } = {}) {
  if (!searching.has(ex.id)) searching.set(ex.id, searchAndSave(ex, replace).finally(() => searching.delete(ex.id)));
  return searching.get(ex.id);
}
// Sucht und speichert. replace: ein anderes als das bisherige
async function searchAndSave(ex, replace) {
  const tried = get().videoTried?.[ex.id] || [];
  const exclude = replace ? [...new Set([...tried, videoOf(ex)].filter(Boolean))] : [];
  const id = await searchVideoId(ex, exclude);
  if (!id) return null;
  update(s => {
    s.videos[ex.id] = ytUrl(id);
    s.videoTried ||= {};
    s.videoTried[ex.id] = [...new Set([...tried, id, ...exclude])].slice(-10);
  });
  return ytUrl(id);
}

// ---------------------------------------------------------------- Bewegungs-Ausschnitt
// Gemini schaut sich das YouTube-Video an (YouTube-Link als Eingabe) und nennt die paar Sekunden, in denen die Übung am
// saubersten vorgeführt wird. Gespeichert je Übung in state.clips: { v: Video, s: Start, e: Ende, own: selbst neu gesucht,
// q: 2 = mit der Vorgabe „mehrere Wiederholungen“ gesucht } oder ein Fehlversuch { v, fail: Zeitpunkt, why, quota, final }.
const MIN_CLIP = 8; // Sekunden: mehrere Wiederholungen statt eines kurzen Moments (Lees Wunsch)
const MAX_CLIP = 25;
const RETRY_QUOTA = 15 * 60e3;
const RETRY_FAILED = 12 * 3600e3; // Fehlversuche nicht ständig wiederholen, das kostet Kontingent

const findingClip = new Map(); // exId -> laufende Suche
// Läuft für diese Übung gerade die Suche nach dem Ausschnitt?
export const isFindingClip = exId => findingClip.has(exId);

// Gespeicherter Ausschnitt { v: Video, s: Start, e: Ende }
const savedClip = exId => get().clips?.[exId];
// Gehört der Ausschnitt zu diesem Video, und stimmen die Zeiten?
const isValid = (clip, videoId) => !!clip && clip.v === videoId && clip.e > clip.s;
// Der letzte Fehlversuch. Einträge ohne Grund (v1.18.0) zählen nicht
function failedClip(exId, videoId) {
  const clip = savedClip(exId);
  return clip?.v === videoId && clip.fail && clip.why ? clip : null;
}

// Reihenfolge: selbst neu gesuchter Ausschnitt, fest hinterlegter (js/clips.js), von Gemini gefundener
export function clipFor(exId, videoId) {
  const saved = savedClip(exId);
  const own = isValid(saved, videoId) ? saved : null;
  if (own?.own) return own;
  if (CLIPS[videoId]) return { v: videoId, s: CLIPS[videoId][0], e: CLIPS[videoId][1], fixed: true };
  return own && { ...own, e: Math.max(own.e, own.s + MIN_CLIP) }; // bis v1.37.0 waren viele nur 3 Sekunden lang
}
// Warum die letzte Suche nichts ergab, null = kein Fehlschlag
export const clipFailure = (exId, videoId) => failedClip(exId, videoId)?.why || null;

// Lohnt sich eine Suche nach dem Ausschnitt?
export function canFindClip(exId, videoId) {
  if (!backgroundAllowed() || clipFor(exId, videoId) || isFindingClip(exId)) return false;
  const failed = failedClip(exId, videoId);
  return !failed || Date.now() - failed.fail >= (failed.quota ? RETRY_QUOTA : RETRY_FAILED);
}

// Sekunden als „01:42“
const minSec = t => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.round(t % 60)).padStart(2, '0')}`;
// Auftrag an Gemini: die Stelle finden, an der die Übung gezeigt wird
const clipPrompt = (ex, avoid) =>
  `Das Video ist eine Anleitung zur Übung "${nameFor(ex)}". Finde den Abschnitt, in dem die Übung selbst am deutlichsten vorgeführt wird: ` +
  'eine Person macht mindestens 2 bis 4 vollständige Wiederholungen am Stück, gut sichtbar, möglichst ohne Texttafeln, Schnitte, Zeitlupe oder Nahaufnahmen von Gesicht oder Händen. ' +
  'Bei Halteübungen und Dehnungen: vom Einnehmen der Position bis zum ruhigen Halten. ' +
  'Der Abschnitt soll 10 bis 20 Sekunden lang sein, nie kürzer als 8, und genau am Anfang einer Wiederholung beginnen. ' +
  'Antworte NUR mit Start und Ende ab Videobeginn im Format MM:SS-MM:SS, zum Beispiel 01:42-01:56. ' +
  'Wenn das Video die Übung gar nicht vorführt, antworte nur mit KEINE.' +
  (avoid ? ` Der Abschnitt ${minSec(avoid.s)}-${minSec(avoid.e)} war nicht gut, nimm einen anderen.` : '');

// Liest „01:42-01:56“, auch Sekunden wie „102-116“. null = keine brauchbare Angabe
function parseRange(text) {
  const time = '(?:(\\d+):)?(\\d+(?:[.,]\\d+)?)';
  const match = text.match(new RegExp(`${time}\\s*(?:[-–—]|bis)\\s*${time}`));
  if (!match) return null;
  const seconds = (min, sec) => (Number(min) || 0) * 60 + parseFloat(sec.replace(',', '.'));
  const start = Math.max(0, Math.floor(seconds(match[1], match[2])));
  const end = Math.ceil(seconds(match[3], match[4]));
  if (!(end > start) || end - start > 90) return null;
  return { s: start, e: Math.min(Math.max(end, start + MIN_CLIP), start + MAX_CLIP) };
}

// Sucht und speichert einen Ausschnitt. avoid: dieser passt nicht, einen anderen nehmen. Mehrfachaufrufe teilen sich eine Suche.
export function findClip(ex, videoId, avoid = null) {
  if (!findingClip.has(ex.id)) findingClip.set(ex.id, searchClip(ex, videoId, avoid).finally(() => findingClip.delete(ex.id)));
  return findingClip.get(ex.id);
}
// Fragt Gemini und speichert die Stelle. avoid: bisheriger Ausschnitt
async function searchClip(ex, videoId, avoid) {
  const store = clip => update(s => { (s.clips ||= {})[ex.id] = clip; });
  // Ein vorhandener Ausschnitt bleibt bei Fehlern erhalten. final: Gemini hat das Video gesehen, nochmal fragen bringt nichts.
  const fail = reason => {
    const old = savedClip(ex.id);
    store(isValid(old, videoId) ? { ...old, ...(reason.final && { q: 2 }) } : { v: videoId, fail: Date.now(), ...reason });
  };
  let text;
  try {
    text = await geminiText(MODELS, {
      contents: [{ role: 'user', parts: [{ file_data: { file_uri: ytUrl(videoId) } }, { text: clipPrompt(ex, avoid) }] }],
      generationConfig: { temperature: avoid ? 0.7 : 0 },
    });
  } catch (e) {
    fail({ why: String(e?.message || e).slice(0, 160), quota: !!e?.quota });
    throw e;
  }
  const range = parseRange(text);
  if (range) {
    const clip = { v: videoId, ...range, q: 2, ...(avoid && { own: true }) };
    store(clip);
    return clip;
  }
  const notShown = /KEINE/i.test(text);
  const answer = text ? ` („${text.slice(0, 60)}“).` : '.';
  fail({ final: notShown, why: notShown ? 'Gemini findet im Video keine Vorführung der Übung.' : 'Gemini hat keine Zeitangabe geliefert' + answer });
  return null;
}

// ---------------------------------------------------------------- Ausschnitte auf Vorrat
// Alle fehlenden Ausschnitte nacheinander suchen, damit beim Öffnen einer Übung niemand warten muss.
// Fertige bleiben gespeichert: Nach einem Abbruch (Kontingent, App geschlossen) geht es dort weiter.
let batch = null; // { done, total, stop }
// Stand der Suche nach allen Ausschnitten, null = läuft nicht
export const batchState = () => batch;
// Hält die Suche nach dem laufenden Video an
export function stopBatch() {
  if (batch) batch.stop = true;
}

// YouTube-ID des Videos einer Übung
const videoOf = ex => ytId(get().videos[ex.id] || ex.video);
// Zahl der Übungen mit fertigem Ausschnitt
export const clipsReady = () => allExercises().filter(ex => clipFor(ex.id, videoOf(ex))).length;
// Übungen mit Video, aber ohne Ausschnitt
export function clipsMissing() {
  return allExercises().filter(ex => {
    const videoId = videoOf(ex);
    const clip = savedClip(ex.id);
    const isSettled = clip?.v === videoId && (clip.q || clip.own || clip.final);
    return videoId && !CLIPS[videoId] && !isSettled;
  });
}

// onProgress nach jedem Video. Liefert { error, left } oder null, wenn die Suche schon läuft.
export async function findAllClips(onProgress) {
  if (batch) return null;
  const queue = clipsMissing();
  const run = (batch = { done: 0, total: queue.length, stop: false });
  let error = null;
  let failedInRow = 0;
  const lock = await Promise.resolve(navigator.wakeLock?.request('screen')).catch(() => null); // Bildschirm anlassen
  onProgress();
  const worker = async () => {
    while (!run.stop && queue.length) {
      const ex = queue.shift();
      try {
        await findClip(ex, videoOf(ex));
        failedInRow = 0;
      } catch (e) {
        error = e;
        if (e?.quota || ++failedInRow >= 4) run.stop = true;
      }
      run.done++;
      onProgress();
    }
  };
  await Promise.all([worker(), worker()]);
  lock?.release().catch(() => {});
  batch = null;
  onProgress();
  return { error, left: clipsMissing().length };
}

// Gefundene und korrigierte Stellen je Video, die noch nicht fest in js/clips.js stehen, als JSON. '' = nichts Neues
export function clipsText(appVersion) {
  const clips = {};
  for (const ex of allExercises()) {
    const videoId = videoOf(ex);
    const clip = savedClip(ex.id);
    if (!isValid(clip, videoId)) continue;
    const fixed = CLIPS[videoId];
    const isNew = fixed ? clip.own && (clip.s !== fixed[0] || clip.e !== fixed[1]) : clip.q || clip.own;
    if (isNew) clips[videoId] = [clip.s, clip.e];
  }
  return Object.keys(clips).length ? JSON.stringify({ type: 'fitnessapp-ausschnitte', appVersion, clips }) : '';
}

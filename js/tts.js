// Natürliche Sprachausgabe über Gemini-TTS. Ergebnis ist eine WAV-Datei, die über ein normales Audio-Element läuft und sich so
// (anders als die iOS-Sprachausgabe) mit Spotify & Co. mischen lässt. Jede Ansage wird im Cache gespeichert und danach
// ohne Internet und ohne Kontingent wiederverwendet.
import { get } from './store.js';
import { wavBlob } from './wav.js';

// Versuchsreihenfolge; die erste funktionierende Variante wird gemerkt.
const METHODS = [
  { api: 'interactions', model: 'gemini-3.8-flash-tts' },
  { api: 'interactions', model: 'gemini-3.8-flash-lite-tts' },
  { api: 'generate', model: 'gemini-3.1-flash-tts-preview' },
  { api: 'generate', model: 'gemini-2.5-flash-preview-tts' },
];
const METHOD_KEY = 'tts-method'; // Nummer der Variante, die zuletzt ging
const API = 'https://generativelanguage.googleapis.com/v1beta';

export const GEMINI_VOICES = [
  ['Kore', 'Kore – weiblich, klar'],
  ['Aoede', 'Aoede – weiblich, locker'],
  ['Leda', 'Leda – weiblich, jung'],
  ['Zephyr', 'Zephyr – weiblich, hell'],
  ['Puck', 'Puck – männlich, munter'],
  ['Charon', 'Charon – männlich, ruhig'],
  ['Fenrir', 'Fenrir – männlich, kräftig'],
  ['Orus', 'Orus – männlich, fest'],
];
// Eingestellte Stimme
const chosenVoice = () => get().settings.geminiVoice || 'Kore';
// Ist der Ton ganz ausgeschaltet?
export const isMuted = () => get().settings.sound === false;
// Ohne Gemini-Schlüssel oder mit Ton aus bleiben die Ansagen stumm, dann wird auch keine erzeugt
export const enabled = () => !!get().settings.geminiKey && !isMuted();

// ---------------------------------------------------------------- Zwischenspeicher
const CACHE = 'tts-v2'; // bei Änderung an Klang/Text hochzählen, alte Caches werden gelöscht
const hasCache = 'caches' in window;

// Löscht Ansagen früherer Fassungen
async function deleteOldCaches() {
  const old = (await caches.keys()).filter(name => name.startsWith('tts-') && name !== CACHE);
  await Promise.all(old.map(name => caches.delete(name)));
}
if (hasCache) deleteOldCaches().catch(() => {});

// Adresse im Speicher, hängt von Stimme, Sprechweise und Text ab
async function cacheKey(text, suffix) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const hash = [...new Uint8Array(digest)].slice(0, 12).map(byte => byte.toString(16).padStart(2, '0')).join('');
  return new URL(`tts/${chosenVoice()}${suffix}/${hash}.wav`, location.href).href;
}

// Liefert eine abspielbare Blob-URL (aus dem Cache oder frisch erzeugt). Wirft bei Fehler.
// Wird dieselbe Ansage gerade schon vorbereitet, wartet der Aufruf darauf, statt sie ein zweites Mal anzufragen.
const pending = new Map();
// text: was gesprochen wird, style: 'training' oder 'guide', isPatient: ein volles Minutenlimit abwarten
export async function audioFor(text, style = 'training', isPatient = false) {
  const key = await cacheKey(text, STYLES[style].suffix);
  if (!pending.has(key)) pending.set(key, loadAudio(key, text, style, isPatient).finally(() => pending.delete(key)));
  return URL.createObjectURL(await pending.get(key));
}

// Holt die Ansage aus dem Speicher oder erzeugt sie
async function loadAudio(key, text, style, isPatient) {
  const cache = hasCache ? await caches.open(CACHE) : null;
  const saved = await cache?.match(key);
  if (saved) return saved.blob();
  let blob;
  try {
    blob = await generate(text, STYLES[style], isPatient);
  } catch (e) {
    const plain = !isPatient && await cache?.match(await cacheKey(text, '')); // Aufnahme von vor v1.91.0, ohne Sprechweise
    if (plain) return plain.blob();
    throw e;
  }
  await cache?.put(key, new Response(blob, { headers: { 'Content-Type': 'audio/wav' } }));
  return blob;
}

// Sorgt dafür, dass die Ansage bereitliegt. Liefert, ob es geklappt hat
export async function prepare(text, style) {
  if (!enabled()) return false;
  try {
    URL.revokeObjectURL(await audioFor(text, style, true));
    return true;
  } catch {
    return false;
  }
}
let prefetchRound = 0; // zählt hoch, wenn wartende Ansagen nicht mehr gebraucht werden
// Bricht das Vorbereiten ab: Das knappe Kontingent geht zuerst an das, was jetzt gebraucht wird
export const cancelPrefetch = () => { prefetchRound++; };
// Ansagen im Voraus erzeugen, nacheinander. Hört auf, wenn das Kontingent für heute leer ist. Liefert, ob es bis zum Ende kam
export async function prefetch(texts, style) {
  const round = prefetchRound;
  for (const text of new Set(texts.filter(Boolean))) {
    if (!enabled() || round !== prefetchRound || navigator.onLine === false) return false;
    if (!(await prepare(text, style)) && isExhausted()) return false;
  }
  return round === prefetchRound;
}

// ---------------------------------------------------------------- Erzeugen
// Adresse und Inhalt der Anfrage. Die beiden Schnittstellen von Google haben verschiedene Formate.
// Der Text wird wörtlich vorgelesen, die Sprechweise gehört deshalb ins eigene Feld style. Die älteren Modelle kennen es nicht.
function request({ api, model }, text, voice, style) {
  if (api === 'interactions') {
    const annotations = style && [{ type: 'speech_metadata', style }];
    return {
      url: `${API}/interactions`,
      body: {
        model,
        input: [{ type: 'user_input', content: [{ type: 'text', text, ...(annotations && { annotations }) }] }],
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ voice }] },
      },
    };
  }
  return {
    url: `${API}/models/${model}:generateContent`,
    body: {
      contents: [{ parts: [{ text }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    },
  };
}

// Sprechweisen: beide warm und freundlich, im Training zügiger und lauter als im geführten Teil.
// suffix: getrennter Platz im Speicher, drive: wie stark die Lautstärke angehoben wird
const WARM = 'warm, gentle yoga teacher guiding one person, soft, close and friendly, with a hint of a smile';
const STYLES = {
  training: { suffix: '-warm', drive: 1.7, style: `${WARM}; relaxed but clear, natural speaking speed` },
  guide: { suffix: '-sanft', drive: 1.2, style: `${WARM}; calm and unhurried, with a relaxed breath between sentences` },
};

// ---------------------------------------------------------------- Kontingent
// Jedes Modell hat sein eigenes Limit je Minute und je Tag. Volle Modelle werden übersprungen, statt sie weiter zu fragen.
const SHORT_WAIT_MS = 70e3; // so lange lohnt sich das Warten, länger ist es ein Tageslimit
const REQUEST_MS = 60e3; // hängende Anfragen abbrechen
const MAX_ROUNDS = 4;
const LONG_PAUSE_MS = 30 * 60e3; // Google nennt das Limit nicht immer. Nach der zweiten Absage in Folge ist es wohl das für den Tag
const fullUntil = new Map(); // Modell -> Zeitpunkt, ab dem es wieder gefragt werden darf
const refusals = new Map(); // Modell -> unklare Absagen in Folge
// Millisekunden, bis das Modell wieder darf
const waitFor = ({ model }) => Math.max(0, (fullUntil.get(model) || 0) - Date.now());
const shortestWait = () => Math.min(...METHODS.map(waitFor));
// Ist für länger als eine Minute Schluss?
export const isExhausted = () => shortestWait() > SHORT_WAIT_MS;
// Sekunden, bis Gemini wieder sprechen darf, 0 = jetzt
export const quotaWait = () => Math.ceil(shortestWait() / 1000);
// Fehler mit der Uhrzeit, ab der es weitergeht
function quotaError() {
  const time = new Date(Date.now() + shortestWait()).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return new Error(`Gemini-Kontingent für Sprache aufgebraucht${shortestWait() ? `, neuer Versuch ab ${time} Uhr` : ''}`);
}
// Merkt sich nach einer 429-Antwort, wie lange das Modell voll ist
async function noteLimit(model, response) {
  const { readLimit } = await import('./coach/gemini-api.js');
  const { error = {} } = await response.json().catch(() => ({}));
  const { until = Date.now() + 12 * 3600e3, isGuess } = readLimit(error);
  if (waitFor({ model })) return; // gleichzeitige Anfragen zählen als eine Absage
  if (isGuess) refusals.set(model, (refusals.get(model) || 0) + 1);
  fullUntil.set(model, isGuess && refusals.get(model) > 1 ? Date.now() + LONG_PAUSE_MS : until + 1000);
}
// Schickt eine Anfrage. Ohne style spricht Gemini neutral
function ask(method, text, style) {
  const { url, body } = request(method, text, chosenVoice(), style);
  const headers = { 'Content-Type': 'application/json', 'x-goog-api-key': get().settings.geminiKey };
  return fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(REQUEST_MS) });
}

// Lässt Gemini den Text sprechen. isPatient: ein volles Minutenlimit abwarten
async function generate(text, style, isPatient) {
  let lastError = null;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const wait = shortestWait();
    if (wait && (!isPatient || isExhausted())) throw quotaError();
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    try {
      return await generateOnce(text, style);
    } catch (e) {
      lastError = e;
      if (e.isFinal || !isPatient) throw e;
    }
  }
  throw lastError;
}
// Fragt die Modelle der Reihe nach, das zuletzt erfolgreiche zuerst
async function generateOnce(text, { style, drive }) {
  const saved = Number(localStorage.getItem(METHOD_KEY));
  const order = [...new Set([METHODS[saved] ? saved : 0, ...METHODS.keys()])];
  let lastError = quotaError();
  for (const number of order) {
    if (waitFor(METHODS[number])) continue;
    let response;
    let audio;
    try {
      response = await ask(METHODS[number], text, style);
      if (response.status === 400) response = await ask(METHODS[number], text); // Sprechweise nicht erlaubt
      if (response.ok) audio = findAudio(await response.json());
    } catch (e) {
      if (e.name === 'TimeoutError') {
        lastError = new Error('Gemini-Sprache antwortet nicht');
        continue;
      }
      throw Object.assign(new Error('keine Internetverbindung'), { isFinal: true });
    }
    if ([401, 403].includes(response.status)) throw Object.assign(new Error('Gemini-Schlüssel ungültig oder ohne Zugriff'), { isFinal: true });
    if (response.status === 429) {
      await noteLimit(METHODS[number].model, response);
      lastError = quotaError();
      continue;
    }
    if (!response.ok) {
      lastError = new Error(`Gemini-Sprache: Fehler ${response.status}`);
      continue;
    }
    if (audio) {
      localStorage.setItem(METHOD_KEY, String(number));
      refusals.delete(METHODS[number].model);
      return toWav(audio, drive);
    }
    lastError = new Error('Gemini hat kein Audio geliefert');
  }
  throw lastError;
}

// Sucht in der Antwort das (letzte) Audiostück, egal in welchem Format die API antwortet
const isWav = data => data.startsWith('UklGR'); // „RIFF“ in Base64
// Art der Daten, je nach Schnittstelle anders geschrieben
const typeOf = x => x.mimeType || x.mime_type || '';
// Durchsucht die Antwort Ebene für Ebene
function findAudio(value) {
  if (!value || typeof value !== 'object') return null;
  const isAudio = typeof value.data === 'string' && value.data.length > 200 && (/audio/i.test(typeOf(value) || value.type) || isWav(value.data));
  return Object.values(value).map(findAudio).findLast(Boolean) || (isAudio ? value : null);
}

// ---------------------------------------------------------------- Lautstärke
// Macht aus der Antwort eine WAV-Datei mit voller Lautstärke
function toWav(audio, drive) {
  const bytes = Uint8Array.from(atob(audio.data), c => c.charCodeAt(0));
  if (isWav(audio.data)) return louderWav(bytes, drive);
  makeLouder(bytes, drive);
  return wavBlob(bytes, Number(/rate=(\d+)/.exec(typeOf(audio))?.[1]) || 24000, 16);
}
// WAV mit Header: "data"-Abschnitt suchen und dort lauter machen (nur bei 16 Bit)
function louderWav(bytes, drive) {
  const view = new DataView(bytes.buffer);
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = String.fromCharCode(...bytes.subarray(offset, offset + 4));
    const length = view.getUint32(offset + 4, true);
    if (id === 'fmt ' && view.getUint16(offset + 22, true) !== 16) break;
    if (id === 'data') {
      makeLouder(bytes.subarray(offset + 8, Math.min(bytes.length, offset + 8 + length)), drive);
      break;
    }
    offset += 8 + length + (length & 1);
  }
  return new Blob([bytes], { type: 'audio/wav' });
}
// Macht die Stimme lauter: auf Maximalpegel normalisieren und mit sanftem Limiter zusätzlich verdichten.
// Ändert die 16-Bit-Tonwerte an Ort und Stelle.
function makeLouder(pcm, strength) {
  const count = pcm.length >> 1;
  const view = new DataView(pcm.buffer, pcm.byteOffset, count * 2);
  let peak = 1;
  for (let i = 0; i < count; i++) peak = Math.max(peak, Math.abs(view.getInt16(i * 2, true)));
  const drive = (strength * 32767) / peak;
  const norm = 1 / Math.tanh((drive * peak) / 32767);
  for (let i = 0; i < count; i++) {
    const x = view.getInt16(i * 2, true) / 32767;
    view.setInt16(i * 2, Math.round(Math.tanh(x * drive) * norm * 32000), true);
  }
}

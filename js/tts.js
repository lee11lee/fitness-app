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
// Ohne Gemini-Schlüssel bleiben die Ansagen stumm
export const enabled = () => !!get().settings.geminiKey;

// ---------------------------------------------------------------- Zwischenspeicher
const CACHE = 'tts-v2'; // bei Änderung an Klang/Text hochzählen, alte Caches werden gelöscht
const hasCache = 'caches' in window;

// Löscht Ansagen früherer Fassungen
async function deleteOldCaches() {
  const old = (await caches.keys()).filter(name => name.startsWith('tts-') && name !== CACHE);
  await Promise.all(old.map(name => caches.delete(name)));
}
if (hasCache) deleteOldCaches().catch(() => {});

// Adresse im Speicher, hängt von Stimme und Text ab
async function cacheKey(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const hash = [...new Uint8Array(digest)].slice(0, 12).map(byte => byte.toString(16).padStart(2, '0')).join('');
  return new URL(`tts/${chosenVoice()}/${hash}.wav`, location.href).href;
}

// Liefert eine abspielbare Blob-URL (aus dem Cache oder frisch erzeugt). Wirft bei Fehler.
// Wird dieselbe Ansage gerade schon vorbereitet, wartet der Aufruf darauf, statt sie ein zweites Mal anzufragen.
const pending = new Map();
// text: was gesprochen wird
export async function audioFor(text) {
  const key = await cacheKey(text);
  if (!pending.has(key)) pending.set(key, loadAudio(key, text).finally(() => pending.delete(key)));
  return URL.createObjectURL(await pending.get(key));
}

const NO_QUOTA = 'Gemini-Kontingent für Sprache aufgebraucht';
let blockedUntil = 0; // nach 429 (Kontingent) eine Weile nicht mehr fragen

// Holt die Ansage aus dem Speicher oder erzeugt sie
async function loadAudio(key, text) {
  const cache = hasCache ? await caches.open(CACHE) : null;
  const saved = await cache?.match(key);
  if (saved) return saved.blob();
  if (Date.now() < blockedUntil) throw new Error(NO_QUOTA);
  const blob = await generate(text);
  await cache?.put(key, new Response(blob, { headers: { 'Content-Type': 'audio/wav' } }));
  return blob;
}

// Ansagen im Voraus erzeugen (nacheinander, bricht beim ersten Fehler ab)
export async function prefetch(texts) {
  if (!enabled()) return;
  for (const text of new Set(texts.filter(Boolean))) {
    try {
      URL.revokeObjectURL(await audioFor(text));
    } catch {
      return;
    }
  }
}

// ---------------------------------------------------------------- Erzeugen
// Adresse und Inhalt der Anfrage. Die beiden Schnittstellen von Google haben verschiedene Formate.
function request({ api, model }, text, voice) {
  if (api === 'interactions') {
    return {
      url: `${API}/interactions`,
      body: {
        model,
        input: [{ type: 'user_input', content: [{ type: 'text', text }] }],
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

// Lässt Gemini die Ansage sprechen
async function generate(text) {
  const saved = Number(localStorage.getItem(METHOD_KEY));
  const order = [...new Set([METHODS[saved] ? saved : 0, ...METHODS.keys()])];
  let lastError = null;
  for (const number of order) {
    const { url, body } = request(METHODS[number], text, chosenVoice());
    const headers = { 'Content-Type': 'application/json', 'x-goog-api-key': get().settings.geminiKey };
    let response;
    try {
      response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    } catch {
      throw new Error('keine Internetverbindung');
    }
    if ([401, 403].includes(response.status)) throw new Error('Gemini-Schlüssel ungültig oder ohne Zugriff');
    if (!response.ok) {
      lastError = new Error(response.status === 429 ? NO_QUOTA : `Gemini-Sprache: Fehler ${response.status}`);
      continue;
    }
    const audio = findAudio(await response.json());
    if (audio) {
      localStorage.setItem(METHOD_KEY, String(number));
      return toWav(audio);
    }
    lastError = new Error('Gemini hat kein Audio geliefert');
  }
  if (lastError.message === NO_QUOTA) blockedUntil = Date.now() + 10 * 60e3;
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
function toWav(audio) {
  const bytes = Uint8Array.from(atob(audio.data), c => c.charCodeAt(0));
  if (isWav(audio.data)) return louderWav(bytes);
  makeLouder(bytes);
  return wavBlob(bytes, Number(/rate=(\d+)/.exec(typeOf(audio))?.[1]) || 24000, 16);
}
// WAV mit Header: "data"-Abschnitt suchen und dort lauter machen (nur bei 16 Bit)
function louderWav(bytes) {
  const view = new DataView(bytes.buffer);
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = String.fromCharCode(...bytes.subarray(offset, offset + 4));
    const length = view.getUint32(offset + 4, true);
    if (id === 'fmt ' && view.getUint16(offset + 22, true) !== 16) break;
    if (id === 'data') {
      makeLouder(bytes.subarray(offset + 8, Math.min(bytes.length, offset + 8 + length)));
      break;
    }
    offset += 8 + length + (length & 1);
  }
  return new Blob([bytes], { type: 'audio/wav' });
}
// Macht die Stimme lauter: auf Maximalpegel normalisieren und mit sanftem Limiter zusätzlich verdichten.
// Ändert die 16-Bit-Tonwerte an Ort und Stelle.
function makeLouder(pcm) {
  const count = pcm.length >> 1;
  const view = new DataView(pcm.buffer, pcm.byteOffset, count * 2);
  let peak = 1;
  for (let i = 0; i < count; i++) peak = Math.max(peak, Math.abs(view.getInt16(i * 2, true)));
  const drive = (2.2 * 32767) / peak;
  const norm = 1 / Math.tanh((drive * peak) / 32767);
  for (let i = 0; i < count; i++) {
    const x = view.getInt16(i * 2, true) / 32767;
    view.setInt16(i * 2, Math.round(Math.tanh(x * drive) * norm * 32000), true);
  }
}

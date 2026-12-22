// Natürliche Sprachausgabe über Gemini-TTS. Ergebnis ist eine WAV-Datei, die über ein normales
// Audio-Element läuft und sich so (anders als die iOS-Sprachausgabe) mit Spotify & Co. mischen lässt.
// Jede Ansage wird im Cache gespeichert und danach ohne Internet und ohne Kontingent wiederverwendet.
import { get } from './store.js';

// Versuchsreihenfolge; die erste funktionierende Variante wird gemerkt.
const METHODS = [
  { api: 'interactions', model: 'gemini-3.8-flash-tts' },
  { api: 'interactions', model: 'gemini-3.8-flash-lite-tts' },
  { api: 'generate', model: 'gemini-3.1-flash-tts-preview' },
  { api: 'generate', model: 'gemini-2.5-flash-preview-tts' },
];
const CACHE = 'tts-v2'; // bei Änderung an Klang/Text hochzählen, alte Caches werden gelöscht
if ('caches' in window) caches.keys().then(ks => ks.filter(k => k.startsWith('tts-') && k !== CACHE).forEach(k => caches.delete(k))).catch(() => { });
export const GEMINI_VOICES = [
  ['Kore', 'Kore – weiblich, klar'], ['Aoede', 'Aoede – weiblich, locker'], ['Leda', 'Leda – weiblich, jung'],
  ['Zephyr', 'Zephyr – weiblich, hell'], ['Puck', 'Puck – männlich, munter'], ['Charon', 'Charon – männlich, ruhig'],
  ['Fenrir', 'Fenrir – männlich, kräftig'], ['Orus', 'Orus – männlich, fest'],
];

let blockedUntil = 0; // nach 429 (Kontingent) eine Weile nicht mehr fragen

export function enabled() {
  const s = get().settings;
  return !!s.geminiKey;
}

async function hash(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function cacheKey(text) {
  const voice = get().settings.geminiVoice || 'Kore';
  return new URL(`tts/${voice}/${await hash(text)}.wav`, location.href).href;
}

// Macht die Stimme lauter: auf Maximalpegel normalisieren und mit sanftem Limiter zusätzlich verdichten.
function louder(pcm) {
  const n = pcm.length >> 1;
  const v = new DataView(pcm.buffer, pcm.byteOffset, n * 2);
  let peak = 1;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(v.getInt16(i * 2, true)));
  const drive = 2.2 * 32767 / peak, norm = 1 / Math.tanh(drive * peak / 32767);
  for (let i = 0; i < n; i++) {
    const x = v.getInt16(i * 2, true) / 32767;
    v.setInt16(i * 2, Math.round(Math.tanh(x * drive) * norm * 32000), true);
  }
  return pcm;
}

function pcmToWav(b64, rate) {
  const pcm = louder(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
  const buf = new ArrayBuffer(44 + pcm.length);
  const v = new DataView(buf);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, pcm.length, true);
  new Uint8Array(buf, 44).set(pcm);
  return new Blob([buf], { type: 'audio/wav' });
}

function request(m, text, voice) {
  if (m.api === 'interactions') return {
    url: 'https://generativelanguage.googleapis.com/v1beta/interactions',
    body: { model: m.model, input: [{ type: 'user_input', content: [{ type: 'text', text }] }],
      response_format: { type: 'audio' }, generation_config: { speech_config: [{ voice }] } },
  };
  return {
    url: `https://generativelanguage.googleapis.com/v1beta/models/${m.model}:generateContent`,
    body: { contents: [{ parts: [{ text }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } },
  };
}

// Sucht in der Antwort das (letzte) Audiostück, egal in welchem Format die API antwortet.
function findAudio(data) {
  let found = null;
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (typeof o.data === 'string' && o.data.length > 200 && (/audio/i.test(o.mimeType || o.mime_type || o.type || '') || /^UklGR/.test(o.data))) found = o;
    for (const v of Object.values(o)) walk(v);
  })(data);
  return found;
}

// WAV mit Header: "data"-Abschnitt suchen und dort lauter machen (16-Bit-PCM vorausgesetzt).
function wavLouder(bytes) {
  const v = new DataView(bytes.buffer);
  let o = 12;
  while (o + 8 <= bytes.length) {
    const id = String.fromCharCode(...bytes.subarray(o, o + 4)), len = v.getUint32(o + 4, true);
    if (id === 'fmt ' && v.getUint16(o + 22, true) !== 16) break;
    if (id === 'data') { louder(bytes.subarray(o + 8, Math.min(bytes.length, o + 8 + len))); break; }
    o += 8 + len + (len & 1);
  }
  return new Blob([bytes], { type: 'audio/wav' });
}

async function generate(text) {
  const s = get().settings;
  const voice = s.geminiVoice || 'Kore';
  const saved = Number(localStorage.getItem('tts-method'));
  const order = Number.isInteger(saved) && METHODS[saved] ? [saved, ...METHODS.keys()].filter((v, i, a) => a.indexOf(v) === i) : [...METHODS.keys()];
  let last = null;
  for (const i of order) {
    const { url, body } = request(METHODS[i], text, voice);
    let res;
    try { res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': s.geminiKey }, body: JSON.stringify(body) }); }
    catch { throw new Error('keine Internetverbindung'); }
    if (res.status === 429) { last = new Error('Gemini-Kontingent für Sprache aufgebraucht'); continue; }
    if (res.status === 401 || res.status === 403) throw new Error('Gemini-Schlüssel ungültig oder ohne Zugriff');
    if (!res.ok) { last = new Error(`Gemini-Sprache: Fehler ${res.status}`); continue; }
    const a = findAudio(await res.json());
    if (!a) { last = new Error('Gemini hat kein Audio geliefert'); continue; }
    localStorage.setItem('tts-method', String(i));
    if (/^UklGR/.test(a.data)) return wavLouder(Uint8Array.from(atob(a.data), c => c.charCodeAt(0)));
    const rate = Number(/rate=(\d+)/.exec(a.mimeType || a.mime_type || '')?.[1]) || 24000;
    return pcmToWav(a.data, rate);
  }
  if (/Kontingent/.test(last?.message)) blockedUntil = Date.now() + 10 * 60 * 1000;
  throw last || new Error('Gemini-Sprache nicht verfügbar');
}

// Liefert eine abspielbare Blob-URL (aus dem Cache oder frisch erzeugt). Wirft bei Fehler.
// Wird dieselbe Ansage gerade schon vorbereitet, wartet der Aufruf darauf, statt sie ein zweites Mal anzufragen.
const pending = new Map();
export async function audioFor(text) {
  const key = await cacheKey(text);
  if (!pending.has(key)) pending.set(key, fetchAudio(key, text).finally(() => pending.delete(key)));
  return URL.createObjectURL(await pending.get(key));
}
async function fetchAudio(key, text) {
  const cache = 'caches' in window ? await caches.open(CACHE) : null;
  const res = cache && await cache.match(key);
  if (res) return res.blob();
  if (Date.now() < blockedUntil) throw new Error('Gemini-Kontingent für Sprache aufgebraucht');
  const blob = await generate(text);
  if (cache) await cache.put(key, new Response(blob, { headers: { 'Content-Type': 'audio/wav' } }));
  return blob;
}

// Ansagen im Voraus erzeugen (nacheinander, bricht beim ersten Fehler ab).
export async function prefetch(texts) {
  if (!enabled()) return;
  for (const t of [...new Set(texts.filter(Boolean))]) {
    try { URL.revokeObjectURL(await audioFor(t)); } catch { return; }
  }
}

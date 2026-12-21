// Audio: Sprachanweisungen (Web Speech API), Pausen-Timer als Audiodatei (läuft auch bei gesperrtem iPhone),
// Bildschirm-wach-halten (Wake Lock) und Lock-Screen-Anzeige (Media Session).
import { get } from './store.js';
import * as tts from './tts.js';

let player = null;
let wakeLock = null;

// Spaßstimmen von iOS/macOS, die für Ansagen ungeeignet sind
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley/i;

// Qualität einer Stimme: Premium > Enhanced/Erweitert > normal (Compact). Höher = besser.
export function voiceQuality(v) {
  const n = `${v.name} ${v.voiceURI || ''}`.toLowerCase();
  if (/premium/.test(n)) return 3;
  if (/enhanced|erweitert|neural|natural/.test(n)) return 2;
  if (/compact|eloquence/.test(n) || NOVELTY.test(v.name)) return 0;
  return 1;
}

function score(v) {
  const lang = (v.lang || '').toLowerCase().replace('_', '-');
  return voiceQuality(v) * 10
    + (lang === 'de-de' ? 3 : 0)                       // Hochdeutsch vor AT/CH
    + (/anna|helena|petra|markus|yannick|viktor/i.test(v.name) ? 1 : 0)
    - (NOVELTY.test(v.name) ? 20 : 0)
    + (v.localService === false ? -1 : 0);             // Online-Stimmen nur als Notlösung
}

// Alle deutschen Stimmen, beste zuerst. Wichtig, weil iOS sonst bei englischer Systemsprache
// gern die englische Standardstimme nimmt.
export function voices() {
  return (window.speechSynthesis?.getVoices() || [])
    .filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith('de'))
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}

export function voiceId(v) { return v.voiceURI || v.name; }

export function voiceLabel(v) {
  const q = ['Einfach', 'Standard', 'Erweitert', 'Premium'][voiceQuality(v)];
  return `${v.name.replace(/\s*\((premium|enhanced|erweitert|compact)\)/i, '')} · ${q} (${v.lang})`;
}

export function pickVoice() {
  const all = voices();
  const want = get().settings.voice;
  return (want && all.find(v => voiceId(v) === want || v.name === want)) || all[0] || null;
}

// iOS lädt die Stimmen verzögert; erst danach ist getVoices() gefüllt.
export function onVoicesReady(cb) {
  if (!('speechSynthesis' in window)) return;
  if (speechSynthesis.getVoices().length) cb();
  speechSynthesis.addEventListener?.('voiceschanged', cb);
}

let voicePlayer = null;
let speakToken = 0;
export let lastTtsError = '';

// Spricht den Text: bevorzugt mit Gemini-Stimme (mischt mit Musik), sonst mit der iOS-Stimme.
export async function speak(text) {
  if (!text) return;
  const token = ++speakToken;
  if (tts.enabled() && voicePlayer) {
    try {
      const url = await tts.audioFor(text);
      if (token !== speakToken) { URL.revokeObjectURL(url); return; }
      lastTtsError = '';
      return await new Promise(resolve => {
        const done = () => { URL.revokeObjectURL(url); resolve(); };
        voicePlayer.onended = voicePlayer.onerror = done;
        voicePlayer.src = url;
        voicePlayer.play().catch(done);
      });
    } catch (e) { lastTtsError = e.message || String(e); /* auf iOS-Stimme ausweichen */ }
    if (token !== speakToken) return;
  }
  return speakSystem(text);
}

function speakSystem(text) {
  return new Promise(resolve => {
    if (!('speechSynthesis' in window) || !text) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE';
    const v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = get().settings.rate || 1;
    u.onend = u.onerror = () => resolve();
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  speakToken++;
  if (voicePlayer) voicePlayer.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
export const prefetchSpeech = tts.prefetch;
export const GEMINI_VOICES = tts.GEMINI_VOICES;

// Musik mischen: Mit "ambient" läuft Spotify & Co. weiter (Ansagen werden nur leiser darübergelegt).
// Mit "auto" darf der Pausen-Timer auch bei gesperrtem Bildschirm piepen, pausiert aber andere Musik.
export function mixMusic() { return !get().settings.bgTimer; }
export function applyAudioSession() {
  try { if (navigator.audioSession) navigator.audioSession.type = mixMusic() ? 'ambient' : 'auto'; } catch { }
}

// Muss in einem Tap-Handler aufgerufen werden: iOS gibt Audio nur nach einer Nutzeraktion frei.
export function unlock() {
  applyAudioSession();
  if (!voicePlayer) {
    voicePlayer = new Audio();
    voicePlayer.setAttribute('playsinline', '');
    voicePlayer.src = wavUrl(0.1, []);
    voicePlayer.play().catch(() => {});
  }
  if (!tts.enabled() && 'speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  }
  if (mixMusic()) return; // kein Audio-Element starten, sonst pausiert iOS die Musik
  if (!player) {
    player = new Audio();
    player.setAttribute('playsinline', '');
    player.preload = 'auto';
  }
  // kurzes stilles Stück abspielen, damit das Element freigeschaltet ist
  player.src = wavUrl(0.2, []);
  player.play().catch(() => {});
}

// Erzeugt eine WAV-Datei: Stille für `seconds` und Pieptöne an den angegebenen Zeitpunkten.
function wavUrl(seconds, beeps) {
  const rate = 8000;
  const n = Math.max(1, Math.round(seconds * rate));
  const buf = new ArrayBuffer(44 + n);
  const v = new DataView(buf);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  str(36, 'data'); v.setUint32(40, n, true);
  const data = new Uint8Array(buf, 44);
  data.fill(128);
  for (const b of beeps) {
    const start = Math.round(b.at * rate), len = Math.round(b.dur * rate);
    for (let i = 0; i < len && start + i < n; i++) {
      const env = Math.min(1, i / 80, (len - i) / 80);
      data[start + i] = 128 + Math.round(90 * env * Math.sin(2 * Math.PI * b.freq * i / rate));
    }
  }
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

// Pausen-Timer als Audio: 3-2-1-Pieps am Ende. Läuft weiter, wenn das iPhone gesperrt ist.
export function startRestAudio(seconds) {
  if (!get().settings.bgTimer || !player) return;
  const s = Math.max(1, seconds);
  const beeps = [];
  for (const t of [3, 2, 1]) if (s - t > 0) beeps.push({ at: s - t, dur: 0.15, freq: 660 });
  beeps.push({ at: s, dur: 0.6, freq: 990 });
  const old = player.src;
  player.src = wavUrl(s + 0.8, beeps);
  player.play().catch(() => {});
  if (old.startsWith('blob:')) URL.revokeObjectURL(old);
}
export function stopRestAudio() { if (player) player.pause(); }

export function beep() {
  if (!player) return;
  player.src = wavUrl(0.7, [{ at: 0, dur: 0.6, freq: 990 }]);
  player.play().catch(() => {});
}

export function setNowPlaying(title, subtitle) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title, artist: subtitle, album: 'Trainingsplan',
    artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
  });
}

export async function keepAwake(on) {
  try {
    if (on && get().settings.wakeLock && 'wakeLock' in navigator) {
      if (!wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch { /* nicht unterstützt oder abgelehnt */ }
}

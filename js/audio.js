// Audio: Sprachansagen (Gemini-Stimme als Audiodatei), Pausen-Timer als Audiodatei (läuft auch bei gesperrtem iPhone),
// Bildschirm-wach-halten (Wake Lock) und Lock-Screen-Anzeige (Media Session).
import { get } from './store.js';
import * as tts from './tts.js';

let player = null;
let wakeLock = null;

let voicePlayer = null;
let speakToken = 0;
const speakingListeners = new Set();
export function onSpeakingChange(fn) { speakingListeners.add(fn); }
const setSpeaking = on => speakingListeners.forEach(fn => fn(on));
export let lastTtsError = '';

export const SPEECH_RATES = [1, 1.1, 1.25, 1.5, 1.75, 2];
// Tempo erst beim Abspielen: gespeicherte Ansagen passen zu jedem Tempo, das kostet kein Kontingent.
// Beim Laden springt playbackRate auf defaultPlaybackRate zurück, deshalb beide setzen. Pieptöne laufen mit 1.
function loadVoice(url, rate = 1) {
  voicePlayer.preservesPitch = voicePlayer.webkitPreservesPitch = true; // schneller, aber nicht höher
  voicePlayer.defaultPlaybackRate = rate;
  voicePlayer.src = url;
  voicePlayer.playbackRate = rate;
}

// Spricht den Text mit der Gemini-Stimme (Audiodatei, mischt sich mit Musik).
export async function speak(text) {
  if (!text) return;
  const token = ++speakToken;
  if (tts.enabled() && voicePlayer) {
    try {
      const url = await tts.audioFor(text);
      if (Date.now() < beepUntil) await new Promise(r => setTimeout(r, beepUntil - Date.now())); // Piepton ausklingen lassen
      if (token !== speakToken) { URL.revokeObjectURL(url); return; }
      lastTtsError = '';
      return await new Promise(resolve => {
        const done = () => { voicePlayer.onpause = voicePlayer.onended = voicePlayer.onerror = null; URL.revokeObjectURL(url); setSpeaking(false); resolve(); };
        voicePlayer.onpause = voicePlayer.onended = voicePlayer.onerror = done;
        loadVoice(url, get().settings.speechRate || 1);
        setSpeaking(true);
        voicePlayer.play().catch(done);
      });
    } catch (e) { lastTtsError = e.message || String(e); }
  } else lastTtsError = get().settings.geminiKey ? '' : 'kein Gemini-Schlüssel eingetragen';
}

export function stopSpeaking() {
  speakToken++;
  if (voicePlayer) voicePlayer.pause();
}
export const prefetchSpeech = tts.prefetch;
export const GEMINI_VOICES = tts.GEMINI_VOICES;

// Musik mischen: Mit "ambient" läuft Spotify & Co. weiter (Ansagen werden nur leiser darübergelegt).
// Mit "auto" darf der Pausen-Timer auch bei gesperrtem Bildschirm piepen, pausiert aber andere Musik.
export function mixMusic() { return !get().settings.bgTimer; }
export function applyAudioSession() {
  try { if (navigator.audioSession) navigator.audioSession.type = mixMusic() ? 'ambient' : 'auto'; } catch { }
}

// Solange das Mikrofon läuft, braucht iOS einen anderen Audio-Modus ("ambient" lässt keine Aufnahme zu).
export function setMicSession(on) {
  if (!on) return applyAudioSession();
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { }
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

// Pausen- und Haltetimer als Audio: Pieptöne zu festen Zeiten. Läuft weiter, wenn das iPhone gesperrt ist.
export function startRestAudio(seconds, beeps = [BEEP(Math.max(1, seconds))]) {
  if (!get().settings.bgTimer || !player) return;
  const s = Math.max(1, seconds);
  const old = player.src;
  player.src = wavUrl(s + 0.6, beeps); // in der Pause nur ein kurzer Piepton am Ende
  player.play().catch(() => {});
  if (old.startsWith('blob:')) URL.revokeObjectURL(old);
}
export function stopRestAudio() { if (player) player.pause(); }

export const BEEP = (at, freq = 990, dur = 0.22) => ({ at, dur, freq });
// Kurzer Piepton (Pausenende). Im Musik-Modus über den Stimmen-Player, damit Spotify weiterläuft.
export function beep(freq, dur) {
  const p = mixMusic() || !player ? voicePlayer : player;
  if (!p || (p === voicePlayer && !voicePlayer.paused)) return; // nicht in eine laufende Ansage piepen
  const url = wavUrl(0.5, [BEEP(0.02, freq, dur)]);
  if (p === voicePlayer) loadVoice(url); else p.src = url;
  beepUntil = Date.now() + 400;
  p.play().catch(() => {});
}
let beepUntil = 0;
// Zwei kurze, tiefere Töne: Satz per Siri angekommen (klingt anders als das Pausenende).
export function confirmTone() {
  if (!voicePlayer?.paused) return;
  loadVoice(wavUrl(0.35, [{ at: 0.02, dur: 0.09, freq: 520 }, { at: 0.16, dur: 0.12, freq: 780 }]));
  voicePlayer.play().catch(() => {});
}

export function setNowPlaying(title, subtitle) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title, artist: subtitle, album: 'Trainingsplan',
    artwork: [{ src: 'icons/ruecken-512.png', sizes: '512x512', type: 'image/png' }],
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

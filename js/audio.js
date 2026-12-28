// Ton: Sprachansagen (Gemini-Stimme als Audiodatei), Pausen-Timer als Audiodatei (läuft auch bei gesperrtem iPhone),
// Bildschirm-wach-halten (Wake Lock) und Lock-Screen-Anzeige (Media Session).
import { get } from './store.js';
import * as tts from './tts.js';
import { wavBlob } from './wav.js';

// Zwei Audio-Elemente: eins für Ansagen, eins für den Pausen-Timer. Beide entstehen erst in unlock().
let voicePlayer = null;
let timerPlayer = null;

// Spielt ab. iOS lehnt das manchmal ab, dann bleibt es eben still
const play = player => player.play().catch(() => {});

export { GEMINI_VOICES, isMuted, prefetch as prefetchSpeech, prepare as prepareSpeech, cancelPrefetch, quotaWait } from './tts.js';
export const SPEECH_RATES = [1, 1.1, 1.25, 1.5, 1.75, 2];

// ---------------------------------------------------------------- Freischalten und Musik
// Musik mischen: Mit "ambient" läuft Spotify & Co. weiter (Ansagen werden nur leiser darübergelegt).
// Mit "auto" darf der Pausen-Timer auch bei gesperrtem Bildschirm piepen, pausiert aber andere Musik.
// Ist der Ton ganz aus, gibt es nichts zu piepen, dann bleibt die Musik immer an.
export const mixMusic = () => tts.isMuted() || !get().settings.bgTimer;
// Audio-Modus von iOS setzen, andere Browser kennen ihn nicht
function setSessionType(type) {
  try {
    if (navigator.audioSession) navigator.audioSession.type = type;
  } catch {}
}
// Audio-Modus passend zur Einstellung „Musik weiterlaufen lassen“
export const applyAudioSession = () => setSessionType(mixMusic() ? 'ambient' : 'auto');
// Solange das Mikrofon läuft, braucht iOS einen anderen Audio-Modus ("ambient" lässt keine Aufnahme zu).
export function setMicSession(on) {
  if (on) setSessionType('play-and-record');
  else applyAudioSession();
}

// Neues Audio-Element, das nicht in den Vollbildmodus springt
function newPlayer() {
  const player = new Audio();
  player.setAttribute('playsinline', '');
  return player;
}
// Muss in einem Tap-Handler aufgerufen werden: iOS gibt Audio nur nach einer Nutzeraktion frei.
// Ein kurzes stilles Stück schaltet das Element frei.
export function unlock() {
  applyAudioSession();
  if (!voicePlayer) {
    voicePlayer = newPlayer();
    voicePlayer.src = toneUrl(0.1, []);
    play(voicePlayer);
  }
  if (mixMusic()) return; // den Timer nicht starten, sonst pausiert iOS die Musik
  if (!timerPlayer) {
    timerPlayer = newPlayer();
    timerPlayer.preload = 'auto';
  }
  timerPlayer.src = toneUrl(0.2, []);
  play(timerPlayer);
}

// ---------------------------------------------------------------- Ansagen
export let lastTtsError = '';
const START_MS = 12000; // so lange darf das Abspielen brauchen, bis etwas zu hören ist
let speakToken = 0; // zählt hoch, damit eine überholte Ansage nicht mehr startet
const speakingListeners = new Set();
// listener(true | false), wenn eine Ansage beginnt oder endet
// Liefert eine Funktion zum Abmelden.
export function onSpeakingChange(listener) {
  speakingListeners.add(listener);
  return () => speakingListeners.delete(listener);
}
// Meldet Beginn und Ende einer Ansage
const setSpeaking = on => speakingListeners.forEach(listener => listener(on));

// Tempo erst beim Abspielen: gespeicherte Ansagen passen zu jedem Tempo, das kostet kein Kontingent.
// Beim Laden springt playbackRate auf defaultPlaybackRate zurück, deshalb beide setzen. Pieptöne laufen mit 1.
function loadVoice(url, rate = 1) {
  voicePlayer.preservesPitch = voicePlayer.webkitPreservesPitch = true; // schneller, aber nicht höher
  voicePlayer.defaultPlaybackRate = rate;
  voicePlayer.src = url;
  voicePlayer.playbackRate = rate;
}

// Spricht den Text mit der Gemini-Stimme (Audiodatei, mischt sich mit Musik). Fertig, wenn die Ansage vorbei ist.
// style: 'training' oder 'guide' (geführter Teil, ruhig und immer in normalem Tempo). maxWait: Kommt die Ansage erst nach so
// vielen Millisekunden, bleibt sie stumm. Liefert, ob etwas zu hören war
export async function speak(text, style = 'training', maxWait = Infinity) {
  if (!text) return false;
  const token = ++speakToken;
  const started = Date.now();
  if (!tts.enabled() || !voicePlayer) {
    if (tts.isMuted()) lastTtsError = 'der Ton ist aus';
    else lastTtsError = get().settings.geminiKey ? '' : 'kein Gemini-Schlüssel eingetragen';
    return false;
  }
  try {
    const url = await tts.audioFor(text, style);
    const beepLeft = beepUntil - Date.now();
    if (beepLeft > 0) await new Promise(resolve => setTimeout(resolve, beepLeft)); // Piepton ausklingen lassen
    if (token === speakToken && Date.now() - started < maxWait) return await playVoice(url, style === 'guide' ? 1 : get().settings.speechRate || 1);
    URL.revokeObjectURL(url);
  } catch (e) {
    lastTtsError = e.message || String(e);
  }
  return false;
}
// Spielt eine Ansage und wartet, bis sie zu Ende ist. Liefert, ob sie zu hören war
function playVoice(url, rate) {
  lastTtsError = '';
  return new Promise(resolve => {
    let isAudible = true;
    const giveUp = setTimeout(() => { // iOS beginnt manchmal nie und meldet auch keinen Fehler
      if (voicePlayer.currentTime > 0) return; // läuft doch, nur die Meldung kam auf einem langsamen Gerät nicht rechtzeitig
      isAudible = false;
      lastTtsError = 'der Ton ließ sich nicht starten';
      finish();
    }, START_MS);
    voicePlayer.onplaying = () => clearTimeout(giveUp);
    const finish = () => {
      clearTimeout(giveUp);
      voicePlayer.onplaying = null;
      voicePlayer.onpause = voicePlayer.onended = voicePlayer.onerror = null;
      URL.revokeObjectURL(url);
      setSpeaking(false);
      resolve(isAudible);
    };
    voicePlayer.onpause = voicePlayer.onended = voicePlayer.onerror = finish;
    loadVoice(url, rate);
    setSpeaking(true);
    voicePlayer.play().catch(() => {
      isAudible = false;
      lastTtsError ||= 'der Ton ließ sich nicht starten';
      finish();
    });
  });
}
// Bricht die laufende Ansage ab
export function stopSpeaking() {
  speakToken++;
  voicePlayer?.pause();
}

// ---------------------------------------------------------------- Pieptöne und Pausen-Timer
const RATE = 8000; // Tonwerte je Sekunde, reicht für Pieptöne

// Ein Ton: Beginn in Sekunden, Höhe in Hertz, Länge in Sekunden
export const tone = (at, freq = 990, dur = 0.22) => ({ at, freq, dur });

// Erzeugt eine WAV-Datei: Stille für `seconds` und Pieptöne an den angegebenen Zeitpunkten
function toneUrl(seconds, tones) {
  const samples = new Uint8Array(Math.max(1, Math.round(seconds * RATE))).fill(128); // 128 = Stille
  for (const { at, freq, dur } of tones) {
    const start = Math.round(at * RATE);
    const length = Math.round(dur * RATE);
    for (let i = 0; i < length && start + i < samples.length; i++) {
      const fade = Math.min(1, i / 80, (length - i) / 80); // ohne Knacken ein- und ausblenden
      samples[start + i] = 128 + Math.round(90 * fade * Math.sin((2 * Math.PI * freq * i) / RATE));
    }
  }
  return URL.createObjectURL(wavBlob(samples, RATE, 8));
}

// Pausen- und Haltetimer als Audio: Pieptöne zu festen Zeiten, in der Pause nur einer am Ende.
// Läuft weiter, wenn das iPhone gesperrt ist.
export function startRestAudio(seconds, tones) {
  if (mixMusic() || !timerPlayer) return;
  const length = Math.max(1, seconds);
  const oldUrl = timerPlayer.src;
  timerPlayer.src = toneUrl(length + 0.6, tones || [tone(length)]);
  play(timerPlayer);
  if (oldUrl.startsWith('blob:')) URL.revokeObjectURL(oldUrl);
}
// Hält den Ton der Pause oder des Haltetimers an
export const stopRestAudio = () => timerPlayer?.pause();

// Kurzer Piepton (Pausenende). Im Musik-Modus über den Stimmen-Player, damit Spotify weiterläuft.
let beepUntil = 0;
// Einzelner Piepton. freq: Tonhöhe in Hertz, dur: Länge in Sekunden
export function beep(freq, dur) {
  if (tts.isMuted()) return;
  const player = mixMusic() || !timerPlayer ? voicePlayer : timerPlayer;
  if (!player || (player === voicePlayer && !voicePlayer.paused)) return; // nicht in eine laufende Ansage piepen
  const url = toneUrl(0.5, [tone(0.02, freq, dur)]);
  if (player === voicePlayer) loadVoice(url);
  else player.src = url;
  beepUntil = Date.now() + 400;
  play(player);
}
// Zwei kurze, tiefere Töne: Satz per Siri angekommen (klingt anders als das Pausenende)
export function confirmTone() {
  if (tts.isMuted() || !voicePlayer?.paused) return;
  loadVoice(toneUrl(0.35, [tone(0.02, 520, 0.09), tone(0.16, 780, 0.12)]));
  play(voicePlayer);
}

// ---------------------------------------------------------------- Sperrbildschirm und Display
// Titel auf dem Sperrbildschirm
export function setNowPlaying(title, subtitle) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title,
    artist: subtitle,
    album: 'Trainingsplan',
    artwork: [{ src: 'icons/ruecken-512.png', sizes: '512x512', type: 'image/png' }],
  });
}

let wakeLock = null;
// Hält den Bildschirm im Training an, wenn die Einstellung es erlaubt
export async function keepAwake(on) {
  try {
    if (!on) {
      await wakeLock?.release();
      wakeLock = null;
    } else if (get().settings.wakeLock && 'wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch {
    // nicht unterstützt oder abgelehnt
  }
}

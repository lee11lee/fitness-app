// Findet automatisch ein passendes YouTube-Anleitungsvideo für Übungen ohne Video
// (eigene Übungen, Coach-Übungen). Nutzt Gemini mit Google-Suche (kostenloser AI-Studio-Schlüssel)
// und prüft jeden Treffer über das Vorschaubild, damit keine erfundenen Links gespeichert werden.
import { get, update } from './store.js';
import { geminiRequest } from './chat.js';

const MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
const running = new Map(); // exId -> Promise

export const canSearch = () => !!get().settings.geminiKey;

export function ytId(url) {
  const m = String(url || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
  return m ? m[1] : null;
}

// Gibt es das Video? YouTube liefert für unbekannte IDs ein 120 px breites Platzhalterbild.
function exists(id) {
  return new Promise(resolve => {
    const img = new Image();
    const t = setTimeout(() => resolve(false), 8000);
    img.onload = () => { clearTimeout(t); resolve(img.naturalWidth > 120); };
    img.onerror = () => { clearTimeout(t); resolve(false); };
    img.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  });
}

function prompt(ex, exclude) {
  const name = ex.en ? `${ex.name} (englisch: ${ex.en})` : ex.name;
  return `Suche mit der Google-Suche auf YouTube ein gutes Anleitungsvideo zur Kraftübung "${name}"` +
    (ex.equipment ? `, Ausrüstung: ${ex.equipment}` : '') + '.\n' +
    'Anforderungen: zeigt genau diese Übung mit sauberer Technik und erklärt die Ausführung, ' +
    'am liebsten von einem dieser Kanäle: Squat University (@squatuniversity), MTMT (@mtmtgym), gravitycoach (@gravitycoachTV); ' +
    'wenn dort nichts Passendes ist, von anderen bekannten Trainern oder Physiotherapeuten. Deutsch oder Englisch, eher kurz (unter 10 Minuten), ' +
    'kein Short, kein komplettes Workout.\n' +
    (exclude.length ? `Nicht diese Videos: ${exclude.map(id => 'https://www.youtube.com/watch?v=' + id).join(', ')}\n` : '') +
    'Antworte nur mit bis zu drei vollständigen YouTube-Links (https://www.youtube.com/watch?v=...), der beste zuerst, ein Link pro Zeile.';
}

async function search(ex, exclude) {
  const key = get().settings.geminiKey;
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt(ex, exclude) }] }],
    tools: [{ google_search: {} }],
  });
  let text = '';
  await geminiRequest(key, MODELS, body, t => { text += t; }, () => {});
  const ids = [...text.matchAll(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/g)].map(m => m[1]);
  for (const id of [...new Set(ids)]) {
    if (exclude.includes(id)) continue;
    if (await exists(id)) return id;
  }
  return null;
}

// Sucht ein Video und speichert es. Liefert den Link oder null. Mehrfachaufrufe teilen sich eine Suche.
export function findVideo(ex, { replace = false } = {}) {
  if (running.has(ex.id)) return running.get(ex.id);
  const current = ytId(get().videos[ex.id] || ex.video);
  const tried = get().videoTried?.[ex.id] || [];
  const exclude = replace ? [...new Set([...tried, current].filter(Boolean))] : [];
  const p = search(ex, exclude).then(id => {
    if (!id) return null;
    const url = 'https://www.youtube.com/watch?v=' + id;
    update(s => {
      s.videos[ex.id] = url;
      s.videoTried = s.videoTried || {};
      s.videoTried[ex.id] = [...new Set([...(s.videoTried[ex.id] || []), id, ...exclude])].slice(-10);
    });
    return url;
  }).finally(() => running.delete(ex.id));
  running.set(ex.id, p);
  return p;
}

export const isSearching = id => running.has(id);

// ---------------------------------------------------------------- Player mit 2x Geschwindigkeit
// Über die YouTube-IFrame-API, damit das Video standardmäßig doppelt so schnell läuft.
// Klappt die API nicht (offline, Blocker), gibt es den normalen Player ohne Tempo-Vorgabe.
export const DEFAULT_RATE = 2;
let apiPromise = null;
function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { apiPromise = null; reject(new Error('YouTube-API nicht erreichbar')); };
    document.head.appendChild(s);
    setTimeout(() => reject(new Error('YouTube-API Zeitüberschreitung')), 10000);
  });
  return apiPromise;
}

function plainIframe(el, id) {
  el.outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
}

// Ersetzt alle <div data-yt="ID"> im Container durch einen Player.
export function mountPlayers(root) {
  for (const el of root.querySelectorAll('[data-yt]')) {
    const id = el.dataset.yt;
    el.removeAttribute('data-yt');
    loadApi().then(YT => {
      if (!el.isConnected) return;
      let rateSet = false;
      const setRate = p => { try { p.setPlaybackRate(DEFAULT_RATE); } catch { } };
      new YT.Player(el, {
        videoId: id,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
        events: {
          onReady: e => setRate(e.target),
          // Beim ersten Abspielen nochmal setzen (manche Player setzen es beim Start zurück). Danach entscheidet der Nutzer.
          onStateChange: e => { if (e.data === YT.PlayerState.PLAYING && !rateSet) { rateSet = true; setRate(e.target); } },
        },
      });
    }).catch(() => { if (el.isConnected) plainIframe(el, id); });
  }
}

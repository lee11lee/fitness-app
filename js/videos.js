// Findet automatisch ein passendes YouTube-Anleitungsvideo für Übungen ohne Video
// (eigene Übungen, Coach-Übungen). Nutzt Gemini mit Google-Suche (kostenloser AI-Studio-Schlüssel)
// und prüft jeden Treffer über das Vorschaubild, damit keine erfundenen Links gespeichert werden.
import { get, update, allExercises } from './store.js';
import { CLIPS } from './clips.js';
import { channelText } from './channels.js';
import { geminiRequest, quotaPaused } from './chat.js';

const MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
const running = new Map(); // exId -> Promise

export const canSearch = () => !!get().settings.geminiKey;
export { quotaPaused };
export const autoAllowed = () => canSearch() && !quotaPaused() && navigator.onLine !== false;

export function ytId(url) {
  const m = String(url || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
  return m ? m[1] : null;
}

// Gibt es das Video? YouTube liefert für unbekannte IDs ein 120 px breites Platzhalterbild.
// true / false, oder null, wenn es sich gerade nicht prüfen lässt (offline, Zeitüberschreitung).
export function videoExists(id) {
  return new Promise(resolve => {
    const img = new Image();
    const t = setTimeout(() => resolve(null), 8000);
    img.onload = () => { clearTimeout(t); resolve(img.naturalWidth > 120); };
    img.onerror = () => { clearTimeout(t); resolve(null); };
    img.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  });
}

function prompt(ex, exclude) {
  const name = ex.en ? `${ex.name} (englisch: ${ex.en})` : ex.name;
  return `Suche mit der Google-Suche auf YouTube ein gutes Anleitungsvideo zur Kraftübung "${name}"` +
    (ex.equipment ? `, Ausrüstung: ${ex.equipment}` : '') + '.\n' +
    'Anforderungen: zeigt genau diese Übung mit sauberer Technik und erklärt die Ausführung, ' +
    `Suche zuerst auf diesen Kanälen und nimm ein Video von dort, wenn es passt: ${channelText}. ` +
    'Nur wenn dort nichts Passendes ist, von anderen bekannten Trainern oder Physiotherapeuten. Deutsch oder Englisch, eher kurz (unter 10 Minuten), ' +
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
    if (await videoExists(id)) return id;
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

// ---------------------------------------------------------------- Bewegungs-Ausschnitt
// Gemini schaut sich das YouTube-Video an (YouTube-Link als Eingabe) und nennt die paar Sekunden,
// in denen die Übung am saubersten vorgeführt wird. Das Ergebnis wird je Übung gespeichert;
// der Ausschnitt läuft dann stumm in Schleife im eingebetteten Player. Nichts wird heruntergeladen.
const clipRunning = new Map();

const MIN_CLIP = 8, MAX_CLIP = 25; // Sekunden: mehrere Wiederholungen statt eines kurzen Moments (Lees Wunsch)
const valid = (c, vId) => !!c && c.v === vId && c.e > c.s;

// Reihenfolge: selbst neu gesuchter Ausschnitt, fest hinterlegter (js/clips.js), von Gemini gefundener.
export function clipFor(exId, vId) {
  const c = get().clips?.[exId], own = valid(c, vId) ? c : null;
  if (own?.own) return own;
  if (CLIPS[vId]) return { v: vId, s: CLIPS[vId][0], e: CLIPS[vId][1], fixed: true };
  return own && { ...own, e: Math.max(own.e, own.s + MIN_CLIP) }; // bis v1.37.0 waren viele nur 3 Sekunden lang
}
// Fehlversuche nicht ständig wiederholen (kostet Kontingent): frühestens nach 12 Stunden erneut.
function recentlyFailed(exId, vId) {
  const c = get().clips?.[exId];
  return c && c.v === vId && c.fail && c.why && Date.now() - c.fail < (c.quota ? 15 * 60e3 : 12 * 3600e3); // alte Einträge ohne Grund (v1.18.0) neu versuchen
}
export function clipFailure(exId, vId) { const c = get().clips?.[exId]; return c && c.v === vId && c.fail && c.why ? c.why : null; }
export const canFindClip = (exId, vId) => autoAllowed() && !clipFor(exId, vId) && !recentlyFailed(exId, vId) && !clipRunning.has(exId);

function clipPrompt(ex, avoid) {
  const name = ex.en ? `${ex.name} (englisch: ${ex.en})` : ex.name;
  return `Das Video ist eine Anleitung zur Übung "${name}". Finde den Abschnitt, in dem die Übung selbst am deutlichsten vorgeführt wird: ` +
    'eine Person macht mindestens 2 bis 4 vollständige Wiederholungen am Stück, gut sichtbar, möglichst ohne Texttafeln, Schnitte, Zeitlupe oder Nahaufnahmen von Gesicht oder Händen. ' +
    'Bei Halteübungen und Dehnungen: vom Einnehmen der Position bis zum ruhigen Halten. ' +
    'Der Abschnitt soll 10 bis 20 Sekunden lang sein, nie kürzer als 8, und genau am Anfang einer Wiederholung beginnen. ' +
    'Antworte NUR mit Start und Ende ab Videobeginn im Format MM:SS-MM:SS, zum Beispiel 01:42-01:56. ' +
    'Wenn das Video die Übung gar nicht vorführt, antworte nur mit KEINE.' +
    (avoid ? ` Der Abschnitt ${mmss(avoid.s)}-${mmss(avoid.e)} war nicht gut, nimm einen anderen.` : '');
}
const mmss = t => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.round(t % 60)).padStart(2, '0')}`;

// Liest „01:42-01:56“, auch Sekunden wie „102-116“.
export function parseRange(text) {
  const T = '(?:(\\d+):)?(\\d+(?:[.,]\\d+)?)';
  const m = text.match(new RegExp(`${T}\\s*(?:[-–—]|bis)\\s*${T}`));
  if (!m) return null;
  const sec = (min, x) => (Number(min) || 0) * 60 + parseFloat(x.replace(',', '.'));
  const s = Math.max(0, Math.floor(sec(m[1], m[2]))), e = Math.ceil(sec(m[3], m[4]));
  if (!(e > s) || e - s > 90) return null;
  return { s, e: Math.min(Math.max(e, s + MIN_CLIP), s + MAX_CLIP) };
}

export function findClip(ex, vId, avoid = null) {
  if (clipRunning.has(ex.id)) return clipRunning.get(ex.id);
  const key = get().settings.geminiKey;
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ file_data: { file_uri: 'https://www.youtube.com/watch?v=' + vId } }, { text: clipPrompt(ex, avoid) }] }],
    generationConfig: { temperature: avoid ? 0.7 : 0 },
  });
  let text = '';
  // Ein vorhandener Ausschnitt bleibt bei Fehlern erhalten. final: Gemini hat das Video gesehen, nochmal fragen bringt nichts.
  const fail = f => update(st => { st.clips = st.clips || {}; const c = st.clips[ex.id]; st.clips[ex.id] = valid(c, vId) ? { ...c, ...(f.final && { q: 2 }) } : { v: vId, fail: Date.now(), ...f }; });
  const p = geminiRequest(key, MODELS, body, t => { text += t; }, () => {}).then(() => {
    const r = parseRange(text);
    if (!r) {
      const none = /KEINE/i.test(text);
      fail({ final: none, why: none ? 'Gemini findet im Video keine Vorführung der Übung.' : 'Gemini hat keine Zeitangabe geliefert' + (text.trim() ? ` („${text.trim().slice(0, 60)}“).` : '.') });
      return null;
    }
    const clip = { v: vId, ...r, q: 2, ...(avoid && { own: true }) }; // q 2: mit der Vorgabe „mehrere Wiederholungen“ gesucht
    update(st => { st.clips = st.clips || {}; st.clips[ex.id] = clip; });
    return clip;
  }).catch(err => { fail({ why: String(err?.message || err).slice(0, 160), quota: !!err?.quota }); throw err; })
    .finally(() => clipRunning.delete(ex.id));
  clipRunning.set(ex.id, p);
  return p;
}
export const isFindingClip = id => clipRunning.has(id);

// Alle fehlenden Ausschnitte nacheinander suchen, damit beim Öffnen einer Übung niemand warten muss.
// Fertige bleiben gespeichert: Nach einem Abbruch (Kontingent, App geschlossen) geht es dort weiter.
let batch = null; // { done, total }
const videoOf = ex => ytId(get().videos[ex.id] || ex.video);
export const clipsMissing = () => allExercises().filter(ex => {
  const v = videoOf(ex), c = get().clips?.[ex.id];
  return v && !CLIPS[v] && !(c?.v === v && (c.q || c.own || c.final));
});
export const clipsReady = () => allExercises().filter(ex => clipFor(ex.id, videoOf(ex))).length;
export const batchState = () => batch;
export function stopBatch() { if (batch) batch.stop = true; }
export async function findAllClips(onProgress) {
  if (batch) return null;
  const queue = clipsMissing();
  const run = batch = { done: 0, total: queue.length, stop: false };
  let error = null, lock = null, failed = 0;
  try { lock = await navigator.wakeLock?.request('screen'); } catch { }
  onProgress();
  const worker = async () => {
    for (let ex; !run.stop && (ex = queue.shift());) {
      try { await findClip(ex, videoOf(ex)); failed = 0; }
      catch (err) { error = err; if (err?.quota || ++failed >= 4) run.stop = true; }
      run.done++;
      onProgress();
    }
  };
  await Promise.all([worker(), worker()]);
  lock?.release().catch(() => { });
  batch = null;
  onProgress();
  return { error, left: clipsMissing().length };
}
// Gefundene und korrigierte Stellen je Video, die noch nicht fest in js/clips.js stehen.
export function clipsText(appVersion) {
  const clips = {};
  for (const ex of allExercises()) { const v = videoOf(ex), c = get().clips?.[ex.id]; if (valid(c, v) && (CLIPS[v] ? c.own && (c.s !== CLIPS[v][0] || c.e !== CLIPS[v][1]) : c.q || c.own)) clips[v] = [c.s, c.e]; }
  return Object.keys(clips).length ? JSON.stringify({ type: 'fitnessapp-ausschnitte', appVersion, clips }) : '';
}

// Ersetzt <div data-clip="ID" data-s data-e> durch einen stummen Player ohne Bedienelemente, der den
// Ausschnitt endlos wiederholt. Bis er läuft (oder offline) bleiben die Fotos darunter sichtbar.
export function mountClips(root) {
  for (const box of root.querySelectorAll('[data-clip]')) {
    const id = box.dataset.clip, s = +box.dataset.s, e = +box.dataset.e;
    box.removeAttribute('data-clip');
    const slot = box.querySelector('.clip-slot');
    loadApi().then(YT => {
      if (!slot?.isConnected) return;
      let timer = null;
      const player = new YT.Player(slot, {
        videoId: id,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { playsinline: 1, mute: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, modestbranding: 1, iv_load_policy: 3, start: s, end: e, autoplay: 1 },
        events: {
          onReady: ev => {
            ev.target.mute(); ev.target.seekTo(s, true); ev.target.playVideo();
            // iOS startet eingebettete Videos manchmal nicht von selbst: dann den YouTube-Startknopf antippbar machen.
            setTimeout(() => { if (box.isConnected && !box.classList.contains('playing')) { box.classList.add('tap-to-start'); const n = box.nextElementSibling; if (n?.classList.contains('note')) n.insertAdjacentHTML('afterbegin', '<b>Zum Starten aufs Video tippen.</b> '); } }, 2500);
          },
          onStateChange: ev => {
            if (ev.data === YT.PlayerState.PLAYING) {
              box.classList.add('playing'); box.classList.remove('tap-to-start');
              clearInterval(timer);
              // Eigene Schleife: am Ende zurück zum Start, ohne dass YouTube Vorschläge einblendet.
              timer = setInterval(() => {
                if (!box.isConnected) return clearInterval(timer);
                try { if (player.getCurrentTime() >= e - 0.15) player.seekTo(s, true); } catch { }
              }, 100);
            }
            if (ev.data === YT.PlayerState.ENDED) { player.seekTo(s, true); player.playVideo(); }
          },
        },
      });
      box.addEventListener('click', () => {
        if (!box.classList.contains('playing')) return;
        const paused = box.classList.toggle('paused');
        try { paused ? player.pauseVideo() : player.playVideo(); } catch { }
        const b = box.querySelector('.badge'); if (b) b.textContent = paused ? 'Angehalten' : 'Video';
      });
    }).catch(() => { });
  }
}

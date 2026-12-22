// Findet automatisch ein passendes YouTube-Anleitungsvideo für Übungen ohne Video
// (eigene Übungen, Coach-Übungen). Nutzt Gemini mit Google-Suche (kostenloser AI-Studio-Schlüssel)
// und prüft jeden Treffer über das Vorschaubild, damit keine erfundenen Links gespeichert werden.
import { get, update } from './store.js';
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

export function clipFor(exId, vId) {
  const c = get().clips?.[exId];
  return c && c.v === vId && c.e > c.s ? c : null;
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
    'eine Person macht 1 bis 3 saubere Wiederholungen, gut sichtbar, möglichst ohne Texttafeln, Schnitte, Zeitlupe oder Nahaufnahmen von Gesicht oder Händen. ' +
    'Der Abschnitt soll 3 bis 8 Sekunden lang sein und genau am Anfang einer Wiederholung beginnen. ' +
    'Antworte NUR mit Start und Ende in Sekunden ab Videobeginn, als ganze Zahlen im Format START-ENDE, zum Beispiel 42-48. ' +
    'Wenn das Video die Übung gar nicht vorführt, antworte nur mit KEINE.' +
    (avoid ? ` Der Abschnitt ${avoid.s}-${avoid.e} war nicht gut, nimm einen anderen.` : '');
}

export function findClip(ex, vId, avoid = null) {
  if (clipRunning.has(ex.id)) return clipRunning.get(ex.id);
  const key = get().settings.geminiKey;
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ file_data: { file_uri: 'https://www.youtube.com/watch?v=' + vId } }, { text: clipPrompt(ex, avoid) }] }],
    generationConfig: { temperature: avoid ? 0.7 : 0 },
  });
  let text = '';
  const p = geminiRequest(key, MODELS, body, t => { text += t; }, () => {}).then(() => {
    const m = text.match(/(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)/);
    let s = m ? parseFloat(m[1].replace(',', '.')) : NaN, e = m ? parseFloat(m[2].replace(',', '.')) : NaN;
    if (!(e > s) || e - s > 15) {
      const why = /KEINE/i.test(text) ? 'Gemini findet im Video keine Vorführung der Übung.' : 'Gemini hat keine Zeitangabe geliefert' + (text.trim() ? ` („${text.trim().slice(0, 60)}“).` : '.');
      update(st => { st.clips = st.clips || {}; st.clips[ex.id] = { v: vId, fail: Date.now(), why }; });
      return null;
    }
    if (e - s < 2) e = s + 3;
    const clip = { v: vId, s: Math.max(0, Math.round(s)), e: Math.round(e) };
    update(st => { st.clips = st.clips || {}; st.clips[ex.id] = clip; });
    return clip;
  }).catch(err => { update(st => { st.clips = st.clips || {}; st.clips[ex.id] = { v: vId, fail: Date.now(), why: String(err?.message || err).slice(0, 160), quota: !!err?.quota }; }); throw err; })
    .finally(() => clipRunning.delete(ex.id));
  clipRunning.set(ex.id, p);
  return p;
}
export const isFindingClip = id => clipRunning.has(id);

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

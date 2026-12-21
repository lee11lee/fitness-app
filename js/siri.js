// „Hey Siri, Satz fertig“: Ein iOS-Kurzbefehl ruft eine Adresse bei ntfy.sh auf, die offene App hört dort mit.
// Umweg nötig, weil Kurzbefehle Home-Screen-Apps nicht mit einem Befehl öffnen können (eine URL landet in Safari,
// das einen eigenen Speicher hat). Übertragen wird nur ein leeres Signal auf einem zufälligen, geheimen Kanal.
import { get, update } from './store.js';

const HOST = 'https://ntfy.sh';
const SILENCE_MS = 120000; // ntfy meldet sich etwa alle 45 s; bleibt es länger still, ist die Verbindung tot

let es = null;
let want = null;   // { since: () => ms, onSignal: (ms) => void }
let lastSeen = 0;
let retry = 0;
let connected = false;
const handled = new Set();
const listeners = new Set();

export const isOn = () => !!get().settings.siriOn;
export const isConnected = () => connected;
export function onStatus(fn) { listeners.add(fn); }
function setConnected(on) { if (on !== connected) { connected = on; listeners.forEach(fn => fn(on)); } }

export function topic() {
  if (!get().settings.siriTopic) {
    const id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    update(s => { s.settings.siriTopic = 'satz-' + id; });
  }
  return get().settings.siriTopic;
}
export const triggerUrl = () => `${HOST}/${topic()}/trigger`;

// Hört mit, bis stop() kommt. since: ab wann verpasste Signale nachgeholt werden (z. B. nach gesperrtem Bildschirm).
export function listen(since, onSignal) {
  const running = !!want;
  want = { since, onSignal };
  if (!running) connect();
}
export function stop() { want = null; disconnect(); }

function disconnect() {
  clearTimeout(retry);
  es?.close(); es = null;
  setConnected(false);
}
function connect() {
  disconnect();
  if (!want) return;
  const src = es = new EventSource(`${HOST}/${topic()}/sse?since=${Math.floor(want.since() / 1000)}`);
  lastSeen = Date.now();
  const alive = () => { if (src === es) { lastSeen = Date.now(); setConnected(true); } };
  src.addEventListener('open', alive);
  src.addEventListener('keepalive', alive);
  src.onmessage = e => {
    if (src !== es) return;
    alive();
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.event !== 'message' || handled.has(m.id)) return;
    handled.add(m.id);
    want?.onSignal(m.time * 1000);
  };
  src.onerror = () => {
    if (src !== es) return;
    disconnect();
    retry = setTimeout(connect, 5000);
  };
}
// iOS kappt Verbindungen im Hintergrund, ohne dass die Seite es merkt.
document.addEventListener('visibilitychange', () => { if (want && document.visibilityState === 'visible') connect(); });
window.addEventListener('online', () => { if (want) connect(); });
setInterval(() => { if (want && es && Date.now() - lastSeen > SILENCE_MS) connect(); }, 15000);

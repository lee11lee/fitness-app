// „Hey Siri, Satz fertig“ und „Hey Siri, Anleitung“: Ein iOS-Kurzbefehl ruft eine Adresse bei ntfy.sh auf, die offene App hört dort mit.
// Umweg nötig, weil Kurzbefehle Home-Screen-Apps nicht mit einem Befehl öffnen können (eine URL landet in Safari,
// das einen eigenen Speicher hat). Übertragen wird nur, welcher der beiden Befehle es war, auf einem zufälligen, geheimen Kanal.
import { get, update } from './store.js';

const HOST = 'https://ntfy.sh';
const SILENCE_MS = 120000; // ntfy meldet sich etwa alle 45 s; bleibt es länger still, ist die Verbindung tot
const RETRY_MS = 5000;

// Ist „Satz per Siri“ eingeschaltet?
export const isOn = () => !!get().settings.siriOn;

// Name des geheimen Kanals, beim ersten Mal erzeugt
function topic() {
  if (!get().settings.siriTopic) {
    const secret = [...crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('');
    update(s => { s.settings.siriTopic = 'satz-' + secret; });
  }
  return get().settings.siriTopic;
}
const GUIDE_MESSAGE = 'anleitung';
// Adresse, die der Kurzbefehl aufruft. command: 'done' = Satz fertig, 'guide' = Anleitung
export const triggerUrl = (command = 'done') => `${HOST}/${topic()}/trigger${command === 'guide' ? `?message=${GUIDE_MESSAGE}` : ''}`;

// Hört auf dem Kanal mit und verbindet sich nach Unterbrechungen von selbst neu
class SiriListener {
  connected = false;
  #wanted = null; // { since: () => ms, onSignal: (ms, command) => void }, null = nicht mithören
  #source = null;
  #lastSeen = 0;
  #retry = 0;
  #handled = new Set(); // schon bearbeitete Nachrichten
  #statusListeners = new Set();

  constructor() {
    // iOS kappt Verbindungen im Hintergrund, ohne dass die Seite es merkt.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.#connect();
    });
    window.addEventListener('online', () => this.#connect());
    setInterval(() => {
      if (this.#source && Date.now() - this.#lastSeen > SILENCE_MS) this.#connect();
    }, 15000);
  }

  // listener bei jeder Änderung der Verbindung
  onStatus(listener) {
    this.#statusListeners.add(listener);
  }

  // since: ab wann verpasste Signale nachgeholt werden (z. B. nach gesperrtem Bildschirm)
  start(since, onSignal) {
    const running = !!this.#wanted;
    this.#wanted = { since, onSignal };
    if (!running) this.#connect();
  }
  // Hört nicht mehr zu
  stop() {
    this.#wanted = null;
    this.#disconnect();
  }

  // Merkt sich den Stand und meldet ihn
  #setConnected(on) {
    if (on === this.connected) return;
    this.connected = on;
    this.#statusListeners.forEach(listener => listener());
  }

  // Trennt die Verbindung
  #disconnect() {
    clearTimeout(this.#retry);
    this.#source?.close();
    this.#source = null;
    this.#setConnected(false);
  }

  // Verbindet neu und holt verpasste Signale nach
  #connect() {
    if (!this.#wanted) return;
    this.#disconnect();
    const since = Math.floor(this.#wanted.since() / 1000);
    const source = (this.#source = new EventSource(`${HOST}/${topic()}/sse?since=${since}`));
    this.#lastSeen = Date.now();
    // Ereignisse einer schon ersetzten Verbindung zählen nicht
    const ifCurrent = handler => event => {
      if (source === this.#source) handler(event);
    };
    const alive = ifCurrent(() => {
      this.#lastSeen = Date.now();
      this.#setConnected(true);
    });
    source.addEventListener('open', alive);
    source.addEventListener('keepalive', alive);
    source.onmessage = ifCurrent(event => {
      alive();
      this.#receive(event.data);
    });
    source.onerror = ifCurrent(() => {
      this.#disconnect();
      this.#retry = setTimeout(() => this.#connect(), RETRY_MS);
    });
  }

  // Wertet eine Nachricht des Dienstes aus
  #receive(data) {
    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }
    if (message.event !== 'message' || this.#handled.has(message.id)) return;
    this.#handled.add(message.id);
    this.#wanted?.onSignal(message.time * 1000, message.message === GUIDE_MESSAGE ? 'guide' : 'done');
  }
}

export const siri = new SiriListener();

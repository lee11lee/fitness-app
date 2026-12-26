// Wettlauf der Gemini-Modelle: Das bevorzugte Modell ist zu Stoßzeiten oft lange stumm. Dann fragt die App das nächste
// zusätzlich und nimmt, wer zuerst etwas liefert. Das kostet nur dann eine zweite Anfrage, wenn das erste zu langsam ist.
import { geminiRequest } from './gemini-api.js';

const PATIENCE_MS = 10000; // so lange hat das erste Modell für ein Lebenszeichen
const REMEMBER_MS = 10 * 60e3; // so lange fängt die App danach mit dem schnelleren Modell an

let quicker = { model: '', until: 0 }; // Gewinner gegen ein stummes Modell
// Reihenfolge der Modelle, das zuletzt schnellere vorn
const inOrder = models => (Date.now() < quicker.until && models.includes(quicker.model) ? [...new Set([quicker.model, ...models])] : models);

// Wie geminiRequest, aber mit Wettlauf. handlers: onText, onModel, onRestart, onData (Lebenszeichen), signal
export function fastestRequest(models, body, handlers) {
  return new Race(inOrder(models), body, handlers).run();
}

// Ein Wettlauf zwischen dem ersten Modell und den übrigen
class Race {
  #leader = null; // die Bahn, die zuerst etwas geliefert hat
  #lanes = new Set(); // laufende Bahnen: AbortController
  #othersFailed = false;
  #othersRunning = false;
  #timer = 0;

  constructor(models, body, handlers) {
    [this.first, ...this.others] = models;
    this.body = body;
    this.handlers = handlers;
  }

  // Startet das erste Modell und liefert die Antwortteile des Gewinners
  run() {
    const { signal } = this.handlers;
    const cancel = () => this.#lanes.forEach(lane => lane.abort());
    signal?.addEventListener('abort', cancel);
    return new Promise((resolve, reject) => {
      this.resolve = resolve;
      this.reject = reject;
      this.#start([this.first]);
      this.#wait();
    }).finally(() => {
      clearTimeout(this.#timer);
      signal?.removeEventListener('abort', cancel);
      cancel();
    });
  }

  // Schickt die übrigen Modelle ins Rennen, wenn bis zum Ablauf der Geduld nichts kommt
  #wait() {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#leader || this.#startOthers(), PATIENCE_MS);
  }
  // Startet die übrigen Modelle, falls sie nicht schon laufen oder gescheitert sind. Liefert, ob sie laufen
  #startOthers() {
    if (!this.others.length || this.#othersFailed) return false;
    if (!this.#othersRunning) this.#start(this.others);
    return true;
  }

  // Eine Bahn: fragt ihre Modelle nacheinander. Nur die führende darf Text zeigen
  async #start(models) {
    const lane = new AbortController();
    const isOther = models === this.others;
    const { onText, onModel, onRestart, onData } = this.handlers;
    this.#lanes.add(lane);
    if (isOther) this.#othersRunning = true;
    try {
      const parts = await geminiRequest(models, this.body, {
        signal: lane.signal,
        onData: () => {
          this.#lead(lane);
          onData();
        },
        onText,
        onModel: (model, stats) => {
          if (isOther) quicker = { model, until: Date.now() + REMEMBER_MS };
          onModel(model, stats);
        },
        // Die Antwort war unbrauchbar, die Führung ist wieder offen
        onRestart: () => {
          if (this.#leader !== lane) return;
          this.#leader = null;
          onRestart();
          this.#wait();
        },
      });
      this.resolve(parts);
    } catch (e) {
      this.#lanes.delete(lane);
      if (isOther) this.#othersRunning = false;
      this.#failed(e, lane, isOther);
    }
  }
  // Wer zuerst etwas liefert, führt. Die anderen brechen ab
  #lead(lane) {
    if (this.#leader) return;
    this.#leader = lane;
    this.#lanes.forEach(other => other === lane || other.abort());
  }
  // Eine Bahn ist gescheitert: die übrigen Modelle starten, auf die andere Bahn warten oder aufgeben
  #failed(error, lane, isOther) {
    if (this.handlers.signal?.aborted) return this.reject(error);
    if (lane.signal.aborted) return; // von der führenden Bahn abgelöst
    if (error.fatal) return this.reject(error);
    if (isOther) this.#othersFailed = true;
    if (this.#leader === lane) {
      this.#leader = null;
      this.handlers.onRestart();
    }
    if (!this.#startOthers() && !this.#lanes.size) this.reject(error);
  }
}

// Steuert den geführten Teil: Eine sanfte Stimme leitet durch das Aufwärmen oder durch die Yoga- und Dehnübungen des Tages,
// alles läuft von selbst weiter. Die Anzeige übernimmt views/guided-view.js, das Training selbst bleibt in workout.js.
import { get, exById } from '../store.js';
import * as audio from '../audio.js';
import { workout } from './workout.js';
import { warmupSteps, flowSteps, isFlowItem } from './guided-plan.js';
import { scriptFor, SWITCH_TEXT, END_TEXTS } from './guided-script.js';

const FIRST_WAIT_MS = 20000; // so lange darf die erste Ansage auf sich warten lassen
const WAIT_MS = 8000; // spätere sind meist schon vorbereitet
const READ_CHARS = 14; // ohne Stimme: so viele Zeichen liest man je Sekunde
const SWITCH_SECS = 4; // Zeit für den Seitenwechsel, wenn keine Stimme zu hören ist
const GONG = [392, 0.45]; // sanfter Ton statt der Stimme: Höhe und Länge
const MIN_FLOW = 2; // ab so vielen Übungen lohnt sich ein fließender Teil
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Führt durch einen Ablauf. phase: 'prepare' Texte entstehen, 'talk' Ansage, 'move' Übung läuft, 'switch' Seitenwechsel, 'end' Schluss
class Guided {
  steps = [];
  texts = [];
  kind = ''; // 'warmup' oder 'flow', '' = läuft nicht
  index = 0;
  phase = '';
  side = 1;
  left = 0; // Sekunden, die von der Übung noch übrig sind
  isPaused = false;
  isSilent = false; // die letzte Ansage war nicht zu hören
  #run = 0; // zählt hoch, sobald etwas Neues beginnt: Was noch auf eine alte Ansage wartet, hört dann auf
  #lastTick = 0;
  #view = null;

  // view: { open(), update(), tick() }
  attach(view) {
    this.#view = view;
  }
  // Läuft gerade ein geführter Teil?
  get isActive() {
    return !!this.kind;
  }
  // Der Schritt, der gerade dran ist
  get step() {
    return this.steps[this.index];
  }
  // Was die Stimme zum aktuellen Schritt sagt
  get text() {
    return this.texts[this.index] || '';
  }

  // ------------------------------------------------------------ Angebot
  // Was sich im laufenden Training gerade führen lässt: { kind, steps } oder null
  offer() {
    const { session } = workout;
    if (!session || this.isActive) return null;
    if (session.prep) {
      const steps = warmupSteps(session.day, session.prep);
      return steps.length ? { kind: 'warmup', steps } : null;
    }
    if (session.isResting || session.hold || !session.item || !isFlowItem(session.item)) return null;
    const steps = flowSteps(session);
    return new Set(steps.map(step => step.uid)).size >= MIN_FLOW ? { kind: 'flow', steps } : null;
  }
  // Beginnt von selbst, wenn „Geführt“ eingeschaltet ist. true = läuft jetzt
  startIfWanted() {
    const offer = this.offer();
    if (!offer || !get().settings.guided || workout.session.unguided.includes(offer.kind)) return false;
    this.start(offer);
    return true;
  }

  // ------------------------------------------------------------ Ablauf
  // Beginnt den angebotenen Ablauf
  async start(offer = this.offer()) {
    if (!offer) return;
    audio.unlock();
    audio.stopSpeaking();
    audio.cancelPrefetch(); // die Ansagen fürs Krafttraining kommen danach wieder dran
    const run = ++this.#run;
    Object.assign(this, { ...offer, texts: [], index: 0, side: 1, phase: 'prepare', isPaused: false, isSilent: false, left: offer.steps[0].secs });
    this.#lastTick = Date.now();
    this.#view.open();
    const texts = await scriptFor(offer.kind, offer.steps);
    if (run !== this.#run) return;
    this.texts = texts;
    this.#begin(this.index, FIRST_WAIT_MS);
  }
  // Geht zum Schritt an dieser Stelle und spricht ihn an
  async #begin(index, wait = WAIT_MS) {
    const run = ++this.#run;
    const { secs } = this.steps[index];
    Object.assign(this, { index, side: 1, left: secs, phase: 'talk', isPaused: false });
    this.#view.update();
    await this.#say(this.text, wait, run);
    if (run !== this.#run) return;
    this.phase = 'move';
    this.#view.update();
  }
  // Spricht und bereitet dabei die nächste Ansage vor. Ist nichts zu hören, bleibt Zeit zum Lesen
  async #say(text, wait, run, silentSecs = text.length / READ_CHARS) {
    const started = Date.now();
    const speaking = audio.speak(text, true);
    let hasBegun = false;
    const stopListening = audio.onSpeakingChange(on => { hasBegun ||= on; });
    this.#prepareNext(text);
    const giveUp = sleep(wait).then(() => (hasBegun ? speaking : false));
    const wasHeard = await Promise.race([speaking, giveUp]);
    stopListening();
    if (run !== this.#run) return;
    this.isSilent = !wasHeard;
    if (wasHeard) return;
    audio.stopSpeaking(); // sonst platzt eine verspätete Ansage in die Übung
    audio.beep(...GONG);
    this.#view.update();
    await sleep(Math.max(0, silentSecs * 1000 - (Date.now() - started)));
  }
  // Holt die nächste Ansage im Voraus, dazu Seitenwechsel und Schluss. Nur eine Übung weit, das schont das Kontingent
  // current: was gerade gesprochen wird, das hat Vorrang
  #prepareNext(current) {
    const sides = this.steps.slice(this.index, this.index + 2).some(step => step.sides > 1);
    const upcoming = [sides && SWITCH_TEXT, this.texts[this.index + 1] || END_TEXTS[this.kind]];
    audio.cancelPrefetch();
    audio.prefetchSpeech([current, ...upcoming], true);
  }

  // Läuft vier Mal je Sekunde mit dem Takt des Trainings
  tick() {
    const now = Date.now();
    const seconds = Math.min(1, (now - this.#lastTick) / 1000); // im Hintergrund steht der Ablauf still
    this.#lastTick = now;
    if (this.phase === 'move' && !this.isPaused) {
      this.left = Math.max(0, this.left - seconds);
      if (!this.left) this.#sideDone();
    }
    this.#view.tick();
  }
  // Zeit um: andere Seite oder nächste Übung
  #sideDone() {
    if (this.side < this.step.sides) this.#switchSide();
    else {
      this.#complete();
      this.#goOn();
    }
  }
  // Sagt den Seitenwechsel an, dann läuft die Zeit für die zweite Seite
  async #switchSide() {
    const run = ++this.#run;
    Object.assign(this, { side: 2, left: this.step.secs, phase: 'switch' });
    this.#view.update();
    await this.#say(SWITCH_TEXT, WAIT_MS / 2, run, SWITCH_SECS);
    if (run !== this.#run) return;
    this.phase = 'move';
    this.#view.update();
  }
  // Hakt den Schritt ab: beim Aufwärmen auf der Liste, sonst als Satz im Verlauf
  #complete() {
    const { exId, uid, isHold, secs } = this.step;
    if (this.kind === 'warmup') {
      if (!workout.session.prep.includes(exId)) workout.togglePrep(exId);
    } else workout.logGuidedSet(uid, isHold ? String(secs) : null);
  }
  // Nächster Schritt oder Schluss
  #goOn() {
    if (this.index + 1 < this.steps.length) this.#begin(this.index + 1);
    else this.#finish();
  }
  // Schlusswort, dann geht das Training normal weiter
  async #finish() {
    const run = ++this.#run;
    this.phase = 'end';
    this.#view.update();
    await this.#say(END_TEXTS[this.kind], WAIT_MS / 2, run, 3);
    if (run === this.#run) this.#leave(true);
  }
  // Beendet die Führung. isDone: alle Schritte sind geschafft
  #leave(isDone) {
    const { kind } = this;
    this.reset();
    if (kind === 'flow') workout.resumeAfterGuide();
    else if (isDone) workout.endPrep();
    else workout.show();
  }
  // Vergisst den Ablauf, ohne am Training etwas zu ändern
  reset() {
    this.#run++;
    Object.assign(this, { kind: '', steps: [], texts: [], phase: '', isPaused: false });
  }

  // ------------------------------------------------------------ Bedienung
  // Hält an oder macht weiter. Eine unterbrochene Ansage beginnt von vorn
  togglePause() {
    if (!['talk', 'move', 'switch'].includes(this.phase)) return;
    if (this.isPaused) {
      this.isPaused = false;
      if (this.phase === 'talk') this.#begin(this.index);
      if (this.phase === 'switch') this.#switchSide();
    } else {
      this.#run++;
      this.isPaused = true;
      audio.stopSpeaking();
    }
    this.#view.update();
  }
  // Schritt fertig und weiter. Was noch nicht begonnen hat, wird übersprungen, ohne es abzuhaken
  next() {
    if (this.phase === 'prepare' || this.phase === 'end') return;
    if (this.phase !== 'talk') this.#complete();
    audio.stopSpeaking();
    this.#goOn();
  }
  // Zurück an den Anfang der Übung, oder zur vorigen, wenn sie gerade erst beginnt
  back() {
    if (this.phase === 'prepare' || this.phase === 'end') return;
    audio.stopSpeaking();
    this.#begin(this.phase === 'talk' ? Math.max(0, this.index - 1) : this.index);
  }
  // Ohne Führung weiter. Die App bietet es in diesem Training nicht mehr von selbst an
  stop() {
    audio.stopSpeaking();
    const { session } = workout;
    session.unguided = [...session.unguided, this.kind];
    this.#leave(false);
  }
  // Der Plan hat sich geändert oder das Training ist vorbei: Gibt es die Übung nicht mehr, endet die Führung
  check() {
    if (!this.isActive) return;
    const { session } = workout;
    const isValid = session && (this.kind === 'warmup' ? !!session.prep : session.items.some(it => it.uid === this.step.uid && it.exId === this.step.exId));
    if (isValid && exById(this.step.exId)) return;
    audio.stopSpeaking();
    this.reset();
  }
}

export const guided = new Guided();
workout.useGuide(guided);

// Steuert den geführten Teil: Eine sanfte Stimme leitet durch das Aufwärmen oder durch die Yoga- und Dehnübungen des Tages,
// alles läuft von selbst weiter. Die Anzeige übernimmt views/guided-view.js, das Training selbst bleibt in workout.js.
import { get, exById } from '../store.js';
import * as audio from '../audio.js';
import { workout } from './workout.js';
import { WorkoutSession } from './session.js';
import { warmupSteps, flowSteps, isFlowItem } from './guided-plan.js';
import { scriptFor, END_TEXTS } from './guided-script.js';
import { switchText } from './guided-cues.js';

const READY_FIRST = 2; // so viele Ansagen liegen bereit, bevor es losgeht
const READY_MS = 45000; // länger wartet der Anfang nicht
const STAY_MS = 25000; // so lange bleibt man in der Haltung, wenn die nächste Ansage noch fehlt
const WAIT_MS = 8000; // danach geht es ohne die Stimme weiter
const READ_CHARS = 14; // ohne Stimme: so viele Zeichen liest man je Sekunde
const SWITCH_SECS = 4; // Zeit für den Seitenwechsel, wenn keine Stimme zu hören ist
const GONG = [392, 0.45]; // Ton beim Wechsel, wenn ohne Gemini-Schlüssel nie eine Stimme kommt: Höhe und Länge
const MIN_FLOW = 2; // ab so vielen Übungen lohnt sich ein fließender Teil
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Führt durch einen Ablauf. phase: 'prepare' Texte entstehen, 'talk' Ansage, 'move' Übung läuft,
// 'switch' Seitenwechsel, 'stay' in der Haltung bleiben, bis die nächste Ansage da ist, 'end' Schluss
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
    const run = ++this.#run;
    Object.assign(this, { ...offer, texts: [], index: 0, side: 1, phase: 'prepare', isPaused: false, isSilent: false, left: offer.steps[0].secs });
    this.#lastTick = Date.now();
    this.#view.open();
    const texts = await scriptFor(offer.kind, offer.steps);
    if (run !== this.#run) return;
    this.texts = texts;
    this.#loadAll();
    const first = texts.slice(0, READY_FIRST).map(text => audio.prepareSpeech(text, 'guide'));
    await Promise.race([Promise.all(first), sleep(READY_MS)]);
    if (run === this.#run) this.#begin(this.index);
  }
  // Holt alle Ansagen des Ablaufs in der Reihenfolge, in der sie gebraucht werden, danach die fürs übrige Training
  async #loadAll() {
    audio.cancelPrefetch();
    if (await audio.prefetchSpeech(allTexts(this.kind, this.steps, this.texts), 'guide') && workout.session) this.preloadRest(workout.announcements());
  }
  // Bereitet einen Tag vor, bevor er beginnt, damit es ohne Warten losgeht
  async preloadDay(dayKey) {
    const session = WorkoutSession.begin(dayKey, false);
    if (!session) return;
    const kind = session.prep ? 'warmup' : 'flow';
    const steps = session.prep ? warmupSteps(dayKey) : flowSteps(session);
    if (steps.length) await audio.prefetchSpeech(allTexts(kind, steps, await scriptFor(kind, steps, true)), 'guide');
  }
  // Bereitet vor, was im laufenden Training noch kommt: Ansagen der Kraftübungen, dann Yoga und Dehnen
  async preloadRest(announcements) {
    if (!(await audio.prefetchSpeech(announcements))) return;
    if (!workout.session || this.kind === 'flow') return;
    const steps = flowSteps(workout.session).filter(step => this.covers(step));
    if (steps.length) audio.prefetchSpeech(allTexts('flow', steps, await scriptFor('flow', steps, true)), 'guide');
  }
  // Übernimmt der geführte Teil diese Übung? Dann braucht sie keine eigenen Ansagen
  covers(it) {
    return !!get().settings.guided && !workout.session?.unguided.includes('flow') && isFlowItem(it);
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
  // Spricht. Ist nichts zu hören, bleibt Zeit zum Lesen
  async #say(text, wait, run, silentSecs = text.length / READ_CHARS) {
    const started = Date.now();
    const speaking = audio.speak(text, 'guide');
    let hasBegun = false;
    const stopListening = audio.onSpeakingChange(on => { hasBegun ||= on; });
    const giveUp = sleep(wait).then(() => (hasBegun ? speaking : false));
    const wasHeard = await Promise.race([speaking, giveUp]);
    stopListening();
    if (run !== this.#run) return;
    this.isSilent = !wasHeard;
    if (wasHeard) return;
    audio.stopSpeaking(); // sonst platzt eine verspätete Ansage in die Übung
    if (!get().settings.geminiKey) audio.beep(...GONG);
    this.#view.update();
    await sleep(Math.max(0, silentSecs * 1000 - (Date.now() - started)));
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
    const text = switchText(this.step.exId);
    await this.#say(text, WAIT_MS, run, Math.max(SWITCH_SECS, text.length / READ_CHARS));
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
  // Nächster Schritt oder Schluss. Ist die nächste Ansage noch nicht da, bleibt man so lange in der Haltung
  async #goOn(isImpatient = false) {
    const next = this.index + 1;
    if (next >= this.steps.length) return this.#finish();
    if (!isImpatient) {
      const run = ++this.#run;
      this.phase = 'stay';
      const slow = setTimeout(() => { if (run === this.#run) this.#view.update(); }, 700); // liegt sie bereit, merkt man nichts
      await Promise.race([audio.prepareSpeech(this.texts[next], 'guide'), sleep(STAY_MS)]);
      clearTimeout(slow);
      if (run !== this.#run) return;
    }
    this.#begin(next);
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
    if (!['talk', 'move', 'switch', 'stay'].includes(this.phase)) return;
    if (this.isPaused) {
      this.isPaused = false;
      if (this.phase === 'talk') this.#begin(this.index);
      if (this.phase === 'switch') this.#switchSide();
      if (this.phase === 'stay') this.#goOn();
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
    if (this.phase === 'move' || this.phase === 'switch') this.#complete();
    audio.stopSpeaking();
    this.#goOn(true);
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

// Alle Ansagen eines Ablaufs in der Reihenfolge, in der sie kommen
const allTexts = (kind, steps, texts) => [...steps.flatMap((step, i) => [texts[i], step.sides > 1 && switchText(step.exId)]), END_TEXTS[kind]];

export const guided = new Guided();
workout.useGuide(guided);

// Steuert das Training: Sätze abhaken, Pausen, Haltetimer, Ansagen. Der Stand steckt in session (WorkoutSession, null = kein
// Training), die Anzeige übernimmt die angemeldete Ansicht (views/workout-view.js).
import { get, update, exById, freeSpace } from '../store.js';
import { storageKey } from '../test-mode.js';
import { uid } from '../validate.js';
import { today, todayKey } from '../dates.js';
import { setsToday } from '../log.js';
import { dayProgress } from '../today.js';
import { decimal, repsUnit } from '../format.js';
import * as audio from '../audio.js';
import { toast } from '../ui/notify.js';
import { sideFields, tracksSides } from '../sides.js';
import { WorkoutSession } from './session.js';
import { holdFor, heldSides, holdState, holdEnd, holdTones, holdLength, dueTone, startHoldTimer } from './hold-timer.js';
import * as say from './announcements.js';

// localStorage, weil iOS sessionStorage beim Schließen der App löscht
const STORAGE_KEY = storageKey('wo');
const MAX_AGE = 3 * 3600e3; // älter: Einstieg über die gespeicherten Sätze
const TICK_MS = 250;
const LATEST_MS = 25e3; // eine spätere Ansage passt nicht mehr zu dem, was gerade dran ist

// Erste Zahl einer Wiederholungsangabe („8-10“ -> „8“)
export const firstNumber = reps => String(reps).match(/\d+/)?.[0] || '';

// Steuert das Training: Sätze, Pausen, Haltetimer und Ansagen
class Workout {
  session = null;
  finished = null; // eben beendetes Training, falls der letzte Satz ein Versehen war
  #view = null;
  #guide = { isActive: false, startIfWanted: () => false, covers: () => false, preloadRest() {}, soundOn() {}, repeat() {} }; // geführter Teil, meldet sich über useGuide() an
  #ticker = 0;
  #saveListeners = new Set();
  #beepedUntil = 0; // bis hierhin hat der Haltetimer gepiept (nur ohne Audiodatei nötig)

  // view: { show(), bringToFront(), render(), tick(), typed(): eingetragene Werte { reps, weight, right: { reps, weight } } }
  attach(view) {
    this.#view = view;
  }
  // guide: { isActive, startIfWanted(), covers(), preloadRest(texts), soundOn(), next(), repeat(), tick(), check() }
  useGuide(guide) {
    this.#guide = guide;
    this.onSave(() => guide.check());
  }
  // listener nach jeder Änderung am Training
  onSave(listener) {
    this.#saveListeners.add(listener);
  }

  // ------------------------------------------------------------ Beginnen, speichern, beenden
  // Setzt beim nächsten offenen Satz von heute fort. restart = bewusst von vorne
  start(dayKey, restart = false) {
    this.finished = null;
    audio.unlock(); // im Tap-Handler, damit iOS Audio erlaubt
    if (restart || this.session?.day !== dayKey) {
      this.session = WorkoutSession.begin(dayKey, restart);
      if (!this.session) return toast('Hier ist keine Übung, die du starten kannst');
    }
    this.save();
    audio.keepAwake(true);
    this.#view.show();
    if (!this.session || this.#guide.isActive || (this.session.prep && this.#guide.startIfWanted())) return;
    const texts = this.announcements(); // vor der Ansage, die die Anleitung schon als gehört vermerkt
    if (!this.session.restEnd && !this.session.prep) this.#announceExercise();
    if (!this.#guide.isActive) this.#guide.preloadRest(texts); // restliche Ansagen im Hintergrund vorbereiten, ohne das Ende der ersten abzuwarten
  }

  // Speichert das laufende Training, damit es Schließen und Neuladen übersteht
  save() {
    const write = () => localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...this.session, at: Date.now() }));
    if (!this.session) localStorage.removeItem(STORAGE_KEY);
    else {
      try {
        write();
      } catch {
        freeSpace();
        try {
          write();
        } catch {} // Speicher voll: Das Training läuft trotzdem weiter
      }
    }
    this.#runTicker();
    this.#saveListeners.forEach(listener => listener());
  }

  // Lief beim Schließen der App noch ein Training?
  get hasSaved() {
    return !!localStorage.getItem(STORAGE_KEY);
  }
  // Laufendes Training nach dem Neuladen wiederherstellen
  restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!get().days[saved?.day]?.items.length || Date.now() - saved.at >= MAX_AGE) return;
      this.session = new WorkoutSession(saved);
      this.sync();
      this.#runTicker();
    } catch {}
  }

  // Beendet das Training vorzeitig
  end() {
    this.session = null;
    this.save();
    audio.stopRestAudio();
    audio.stopSpeaking();
    audio.cancelPrefetch();
    audio.keepAwake(false);
  }

  // Alles geschafft
  #finish() {
    this.#view.bringToFront();
    this.finished = this.session;
    this.session = null;
    this.save();
    audio.stopRestAudio();
    audio.keepAwake(false);
    audio.speak(say.DONE_TEXT);
    this.#view.render();
  }

  // Hält das Training am Plan fest, falls der sich geändert hat. false = kein Training (mehr)
  sync() {
    const { session } = this;
    if (!session) return false;
    if (session.follow()) return true;
    audio.stopRestAudio();
    session.restEnd = 0;
    const next = session.replacementIndex();
    if (next < 0) {
      this.end();
      return false;
    }
    this.#open(next);
    this.save();
    return true;
  }
  // Der Plan eines Tages wurde geändert. Ist es der laufende, zieht das Training mit
  planChanged(dayKey, { skipWarmup = false } = {}) {
    if (this.session?.day !== dayKey) return;
    if (skipWarmup) this.session.warm = 0;
    this.sync();
    this.save();
  }

  // ------------------------------------------------------------ Übungen
  // Wechselt zur Übung an dieser Stelle
  #open(idx) {
    this.#stopHold();
    this.session.open(idx);
  }
  #openAndAnnounce(idx, readyAt = Date.now()) {
    this.#open(idx);
    this.session.readyAt = readyAt;
    this.save();
    this.#view.render();
    this.#announceExercise();
  }

  // Zur nächsten (1) oder vorigen (-1) Übung. Für heute gestrichene werden übersprungen
  step(direction) {
    if (!this.sync()) return this.#view.render();
    const { session } = this;
    const count = session.items.length;
    if (direction > 0) session.skip();
    let idx = session.idx + direction;
    while (idx >= 0 && idx < count && !session.canPlay(idx)) idx += direction;
    if (idx >= count) idx = session.upcoming()[0] ?? count; // am Ende des Plans fehlt noch, was verschoben oder übersprungen wurde
    this.#stopTimers();
    if (idx >= 0 && idx < count) this.#openAndAnnounce(idx);
    else if (direction > 0) this.#finish();
    else this.#view.render();
  }

  // Direkt zu einer Übung aus der Liste. Die offenen Sätze der laufenden kommen danach wieder dran
  goTo(itemUid) {
    if (!this.sync()) return this.#view.render();
    const idx = this.session.items.findIndex(it => it.uid === itemUid);
    if (idx === this.session.idx || !this.session.canPlay(idx)) return;
    this.session.recall(idx);
    this.#stopTimers();
    this.#openAndAnnounce(idx);
  }
  // Schiebt die offenen Sätze der laufenden Übung ans Ende und macht gleich mit der nächsten weiter. false = es ist nichts anderes offen
  postpone() {
    if (!this.sync()) {
      this.#view.render();
      return false;
    }
    const next = this.session.otherThanNow();
    if (next < 0) return false;
    this.session.postpone();
    this.#stopTimers();
    this.#openAndAnnounce(next);
    return true;
  }
  // Heute im Wechsel (true) oder nacheinander (false) weitermachen. Die laufende Übung bleibt dran, der Plan ändert sich nicht
  setMix(on) {
    if (!this.sync()) return this.#view.render();
    this.session.mix = on;
    this.save();
    this.#view.render();
  }
  // Beendet Haltetimer und Pause samt Ton
  #stopTimers() {
    this.#stopHold();
    audio.stopRestAudio();
    this.session.restEnd = 0;
  }

  // Vollbild ein- oder ausschalten. Ein schon eingetragenes Gewicht bleibt erhalten
  setFull(on) {
    if (!this.sync()) return this.#view.render();
    const { session } = this;
    this.#takeTypedWeights();
    session.full = on;
    this.save();
    this.#view.render(true);
  }

  // Übung heute getauscht oder zurückgetauscht: neu beginnen, wenn sie gerade dran ist. false = war nicht dran
  itemSwapped(itemUid) {
    if (this.session?.uid !== itemUid) return false;
    this.session.forget(itemUid);
    audio.stopSpeaking();
    this.#openAndAnnounce(this.session.idx);
    return true;
  }

  // ------------------------------------------------------------ Sätze
  // Hakt ab, was gerade dran ist, und überspringt eine laufende Pause. at: wann es fertig war (per Siri evtl. etwas früher als jetzt)
  setDone(at = Date.now()) {
    if (!this.sync()) return this.#view.render();
    const { session } = this;
    if (this.#guide.isActive) return this.#guide.next();
    if (session.isResting) return this.skipRest(at);
    if (session.prep) return this.#tickNextPrep();
    if (session.warm) return this.warmupSetDone(session.warm >= session.item.warm);
    const bothHeld = session.hold && heldSides(session.hold, at);
    const held = session.hold && this.#endHold(at);
    if (held === 0) return; // vor dem Start gibt es nichts zu zählen
    this.#logSet(held, bothHeld);
    const next = session.nextStep();
    if (next < 0) return this.#finish();
    this.#startRest(at, session.restBefore(next));
  }
  // Merkt sich die eingetragenen Gewichte. Ohne sichtbare Felder bleibt alles, wie es ist
  #takeTypedWeights() {
    const { weight, right } = this.#view.typed();
    if (weight !== undefined) this.session.setWeights(this.session.uid, decimal(weight), decimal(right?.weight ?? weight));
  }
  // Schreibt den Satz in den Verlauf. held: gehaltene Sekunden beim Haltetimer, bothHeld: die beider Seiten.
  // Links und rechts stehen nur getrennt da, wenn beide Werte bekannt sind, also eingetragen oder gestoppt
  #logSet(held, bothHeld) {
    const { session } = this;
    const it = session.item;
    const typed = held ? {} : this.#view.typed();
    if (!held) this.#takeTypedWeights();
    const weight = Number(session.weightOf(it));
    const left = { reps: held ? String(held) : (typed.reps ?? firstNumber(it.reps)), weight };
    const right = { reps: typed.right?.reps, weight: Number(session.rightWeightOf(it)) };
    let values = left;
    if (bothHeld && tracksSides(exById(it.exId))) values = sideFields({ reps: String(bothHeld[0]), weight }, { ...right, reps: String(bothHeld[1]) });
    else if (typed.right) values = sideFields(left, right);
    session.setWeights(it.uid, weight, right.weight);
    this.#addSet(it, { set: session.set, ...values });
  }
  // Neuer Eintrag im Verlauf. values: { set, reps, weight, sides }
  #addSet(it, values) {
    const { session } = this;
    const unit = repsUnit(it.reps);
    session.counts[it.uid] = (session.counts[it.uid] || 0) + 1;
    const entry = { id: uid(), date: today(), day: session.day, uid: it.uid, exId: it.exId, ...values, ...(unit !== 'Wdh.' && { unit }) };
    update(s => s.log.push(entry));
  }

  // Zuletzt abgehakter Satz dieses (oder des eben beendeten) Trainings, zum Korrigieren oder Zurücknehmen
  lastSet() {
    const current = this.session || this.finished;
    const last = get().log.at(-1);
    return current && last && last.day === current.day && setsToday().includes(last) ? last : null;
  }
  // Ein gespeicherter Satz wurde geändert: Der nächste startet mit dem richtigen Gewicht
  setEdited(entry) {
    if (!this.session) return;
    if (this.lastSet() === entry) this.session.takeWeights(entry.uid, entry);
    this.save();
  }
  // Nimmt einen Satz zurück. War es der letzte im laufenden (oder eben beendeten) Training, geht es genau dort weiter.
  undoSet(entry) {
    const wasLast = this.lastSet() === entry;
    update(s => { s.log = s.log.filter(x => x.id !== entry.id); });
    if (wasLast && !this.session) {
      this.session = this.finished;
      this.finished = null;
      audio.keepAwake(true);
    }
    const { session } = this;
    if (session?.counts[entry.uid]) session.counts[entry.uid]--;
    if (session?.day !== entry.day) return;
    const idx = session.items.findIndex(it => it.uid === entry.uid && it.exId === entry.exId);
    if (idx < 0 || (!wasLast && (idx !== session.idx || session.repeat))) return;
    audio.stopRestAudio();
    audio.stopSpeaking();
    session.restEnd = 0;
    this.#open(idx);
    session.warm = 0; // die Aufwärmsätze sind da längst vorbei
    if (wasLast) session.set = Math.min(entry.set, Number(session.item.sets));
    this.save();
  }

  // Steigerung übernehmen, im Training und im Plan. raise: { weight } oder { reps }
  raise(raise) {
    if (!this.sync()) return false;
    const { session } = this;
    update(s => Object.assign(s.days[session.day].items[session.idx], raise));
    if (raise.weight) session.setWeights(session.uid, raise.weight);
    this.save();
    return true;
  }

  // ------------------------------------------------------------ Pause
  // Beginnt die Pause. from: Zeitpunkt, zu dem der Satz fertig war
  #startRest(from, seconds) {
    const { session } = this;
    session.restTotal = seconds;
    session.restEnd = from + seconds * 1000;
    audio.prefetchSpeech([say.upcomingText(session)]);
    if (!session.isResting) return this.#endRest(); // im Supersatz geht es sofort weiter
    this.#playRest();
    this.save();
    this.#view.render();
  }
  // Startet den Ton für die restliche Pause
  #playRest() {
    audio.startRestAudio(Math.ceil((this.session.restEnd - Date.now()) / 1000));
  }
  // Verlängert die laufende Pause
  extendRest(seconds) {
    const { session } = this;
    if (!session?.restEnd) return;
    session.restEnd += seconds * 1000;
    session.restTotal += seconds;
    this.#playRest();
    this.save();
    this.#view.tick();
  }
  // Überspringt die Pause. at: wann das gewünscht war (per Siri evtl. etwas früher als jetzt)
  skipRest(at = Date.now()) {
    if (this.session?.restEnd) this.#endRest(at);
  }
  // Pause vorbei: weiter mit dem nächsten Satz oder der nächsten Übung. skippedAt: wann sie übersprungen wurde, 0 = abgelaufen
  #endRest(skippedAt = 0) {
    // Läuft der Pausen-Timer als Audio, hat er am Ende schon selbst gepiept; sonst (oder beim Überspringen) hier piepen.
    if (skippedAt || audio.mixMusic()) {
      audio.stopRestAudio();
      audio.beep();
    } else setTimeout(audio.stopRestAudio, 500);
    const { session } = this;
    const readyAt = skippedAt || session.restEnd;
    session.restEnd = 0;
    if (!this.sync()) return this.#view.render();
    const next = session.nextStep();
    if (next < 0) return this.#finish();
    if (next !== session.idx) return this.#openAndAnnounce(next, readyAt);
    session.set++;
    session.readyAt = readyAt;
    this.save();
    this.#view.render();
    this.#announceSet();
  }

  // ------------------------------------------------------------ Aufwärmen
  // Übung auf der Aufwärmseite an- oder abhaken
  togglePrep(exId) {
    const { prep } = this.session;
    if (prep.includes(exId)) prep.splice(prep.indexOf(exId), 1);
    else prep.push(exId);
    this.save();
  }
  // Die nächste Aufwärmübung ohne Haken, undefined = alle erledigt
  #nextPrep() {
    const { day, prep } = this.session;
    return get().days[day].warmup.find(id => exById(id) && !prep.includes(id));
  }
  // Per Siri: die nächste Aufwärmübung abhaken
  #tickNextPrep() {
    const { session } = this;
    const next = this.#nextPrep();
    if (!next) return this.endPrep();
    session.readyAt = Date.now();
    this.togglePrep(next);
    this.#view.render();
  }
  // Aufwärmseite fertig, die erste Übung beginnt
  endPrep() {
    this.session.prep = null;
    this.session.readyAt = Date.now();
    this.save();
    this.#view.render(true);
    const texts = this.announcements();
    this.#announceExercise();
    if (!this.#guide.isActive) this.#guide.preloadRest(texts);
  }

  // ------------------------------------------------------------ Geführter Teil
  // Holt das laufende Training wieder auf den Bildschirm
  show() {
    this.#view.show();
  }
  // Schreibt einen Satz aus dem geführten Teil in den Verlauf. held: gehaltene Sekunden, null = Wiederholungen laut Plan
  logGuidedSet(itemUid, held) {
    const { session } = this;
    const idx = session.items.findIndex(it => it.uid === itemUid);
    if (idx < 0) return;
    this.#addSet(session.items[idx], { set: session.doneSets(idx) + 1, reps: held ?? firstNumber(session.items[idx].reps), weight: 0 });
    this.save();
  }
  // Nach dem geführten Teil dort weiter, wo noch Sätze offen sind
  resumeAfterGuide() {
    if (!this.sync()) return this.#view.render();
    const { session } = this;
    const [next = -1] = session.upcoming(true);
    if (next < 0) return this.#finish();
    const texts = this.announcements();
    this.#openAndAnnounce(next);
    if (!this.#guide.isActive) this.#guide.preloadRest(texts);
  }
  // Ein Aufwärmsatz ist fertig. all: Danach kommen die Arbeitssätze
  warmupSetDone(all) {
    const { session } = this;
    if (all) {
      session.warm = 0;
      session.warmed[session.uid] = true;
    } else session.warm++;
    session.readyAt = Date.now();
    this.save();
    this.#view.render();
    if (all) this.#announceSet();
  }

  // ------------------------------------------------------------ Haltetimer
  // Startet den Haltetimer der aktuellen Übung
  startHold() {
    if (!this.sync()) return this.#view.render();
    const { session } = this;
    const it = session.item;
    const timer = holdFor(it);
    if (!timer || session.hold || session.restEnd) return;
    this.#takeTypedWeights();
    session.hold = startHoldTimer(timer);
    audio.unlock();
    audio.stopSpeaking();
    this.#playHold();
    this.save();
    this.#view.render();
  }
  // Startet die Pieptöne des Haltetimers, mittendrin nur die restlichen
  #playHold() {
    const { hold } = this.session;
    const left = (holdEnd(hold) - Date.now()) / 1000;
    const elapsed = holdLength(hold) - left;
    const tones = holdTones(hold).map(tone => ({ ...tone, at: tone.at - elapsed }));
    audio.startRestAudio(left, tones.filter(({ at }) => at >= 0));
  }
  // Bricht den Haltetimer ab, es wird nichts gezählt
  cancelHold() {
    this.#stopHold();
    this.save();
    this.#view.render();
  }
  // Hält Timer und Ton an
  #stopHold() {
    if (!this.session?.hold) return;
    this.session.hold = null;
    audio.stopRestAudio();
  }
  // Beendet den Timer und liefert die gehaltenen Sekunden, 0 = noch nicht begonnen (dann läuft er weiter)
  #endHold(at) {
    const { hold } = this.session;
    const held = Math.round(holdState(hold, at).held);
    if (!held) return 0;
    if (at >= holdEnd(hold)) this.session.hold = null; // der Schlusston darf ausklingen
    else this.#stopHold();
    return held;
  }

  // ------------------------------------------------------------ Uhr
  // Läuft auch in anderen Reitern, sonst fehlen Piepton und Ansage am Pausenende. Ohne Training steht sie still.
  #runTicker() {
    if (this.session) this.#ticker ||= setInterval(() => this.tick(), TICK_MS);
    else {
      clearInterval(this.#ticker);
      this.#ticker = 0;
    }
  }
  // Läuft vier Mal je Sekunde
  tick() {
    if (!this.session) return;
    if (this.#guide.isActive) this.#guide.tick();
    if (this.session.hold) this.#tickHold();
    this.#view.tick();
    if (this.session?.restEnd && !this.session.isResting) this.#endRest();
  }
  // Pieptöne des Haltetimers und sein Ende
  #tickHold() {
    const { hold } = this.session;
    const now = Date.now();
    if (audio.mixMusic()) {
      const due = dueTone(hold, Math.max(this.#beepedUntil, now - 1000), now);
      if (due) {
        audio.stopSpeaking(); // sonst ginge der Ton in einer wiederholten Anleitung unter
        audio.beep(due.freq, due.dur);
      }
      this.#beepedUntil = now;
    }
    if (now > holdEnd(hold) + 500) this.setDone(holdEnd(hold)); // der Schlusston darf ausklingen
  }
  // Zurück aus dem Hintergrund
  resume() {
    if (!this.session) return;
    audio.keepAwake(true);
    this.tick();
  }

  // ------------------------------------------------------------ Ton
  // Schaltet Ansagen und Pieptöne ein oder aus, auch mitten im Satz oder in der Pause. Beim Einschalten in einem Tap-Handler aufrufen
  setSound(on) {
    update(({ settings }) => { settings.sound = on; });
    audio.applyAudioSession();
    if (!on) {
      audio.stopSpeaking();
      audio.stopRestAudio();
      audio.cancelPrefetch();
      return;
    }
    if (!this.session) return;
    audio.unlock();
    if (this.session.hold) this.#playHold();
    else if (this.session.isResting) this.#playRest();
    this.#guide.soundOn();
  }

  // ------------------------------------------------------------ Ansagen
  // Ansage zu einer neuen Übung
  #announceExercise() {
    if (this.#guide.startIfWanted()) return;
    this.#announce(session => {
      const text = say.openingText(session);
      const ex = exById(session.exId);
      if (!audio.isMuted() && !say.isReturn(session, session.idx) && say.isGuideDue(ex)) {
        session.guideTexts[ex.id] = text;
        say.markGuideHeard(ex);
      }
      return text;
    });
  }
  // Spricht die Anleitung noch einmal: zur laufenden Übung, in der Pause zu der, die als Nächstes kommt.
  // Am Stand des Trainings ändert sich nichts. Liefert, ob etwas zu hören war
  async repeatGuide() {
    if (!this.sync()) return false;
    if (this.#guide.isActive) return this.#guide.repeat();
    const { session } = this;
    const prepId = session.prep && this.#nextPrep();
    if (prepId) return audio.speak(say.introText(exById(prepId)));
    const next = session.isResting ? session.nextStep() : session.idx;
    return audio.speak(say.repeatText(session, next < 0 ? session.idx : next), 'training', LATEST_MS);
  }
  // Ansage zum nächsten Satz derselben Übung
  #announceSet() {
    this.#announce(session => say.setText(session.set, session.item));
  }
  // Spricht den Text aus makeText(session) und zeigt die Übung auf dem Sperrbildschirm
  #announce(makeText) {
    if (!this.sync()) return;
    const { session } = this;
    const { reps, sets, exId } = session.item;
    audio.setNowPlaying(exById(exId).name, `Satz ${session.set}/${sets} · ${reps}${/\d$/.test(reps) ? ' Wdh.' : ''}`);
    audio.speak(makeText(session), 'training', LATEST_MS);
  }
  // Alle Ansagen dieses Trainings, um sie vorab zu erzeugen
  announcements() {
    return say.allTexts(this.session, it => !this.#guide.covers(it));
  }
  // Erste Ansage von heute schon beim Öffnen des Trainings-Reiters holen, bevor auf den Tag getippt wird
  prefetchFirst() {
    if (dayProgress(todayKey()).sets) return;
    if (get().settings.guided) return this.#guide.preloadDay(todayKey());
    const text = say.firstText(todayKey());
    if (text) audio.prefetchSpeech([text]);
  }
}

export const workout = new Workout();

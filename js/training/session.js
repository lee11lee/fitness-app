// Ein laufendes Training: an welcher Übung und welchem Satz man gerade ist und was als Nächstes kommt.
// Kennt weder Ton noch Anzeige, das macht workout.js. Alle Felder landen über JSON in localStorage.
import { get, exById } from '../store.js';
import { setsToday } from '../log.js';
import { todayItems, dayProgress, partner } from '../today.js';

// Sätze einer Übung als Zahl
const setCount = it => Number(it.sets) || 0;
const isPlayable = it => !!it && !!exById(it.exId) && setCount(it) > 0; // für heute gestrichene Übungen haben 0 Sätze

// Stand eines laufenden Trainings, ohne Ton und Anzeige. Wird für „Training fortsetzen“ gespeichert
export class WorkoutSession {
  day = ''; // Tag im Plan (mo … so)
  idx = 0; // Position der Übung im Tag, dazu ihre uid und exId, falls sich der Plan ändert
  uid = '';
  exId = '';
  set = 1; // aktueller Satz
  warm = 0; // aktueller Aufwärmsatz, 0 = Arbeitssätze
  warmed = {}; // uid -> Aufwärmsätze sind erledigt
  prep = null; // Aufwärmseite am Anfang: Liste der abgehakten Übungen, null = vorbei
  hold = null; // laufender Haltetimer, siehe hold-timer.js
  restEnd = 0; // Ende der Pause als Zeitpunkt, 0 = keine Pause
  restTotal = 0; // Länge der Pause in Sekunden
  weights = {}; // uid -> zuletzt benutztes Gewicht
  counts = {}; // uid -> Sätze in diesem Durchgang
  repeat = false; // Tag war schon fertig oder wird von vorne begonnen: Dann zählt nur dieser Durchgang
  guideTexts = {}; // exId -> Ansage mit Anleitung, wie sie in diesem Training kam, zum Wiederholen
  full = false; // Vollbild mit großer Figur ist an
  startedAt = Date.now(); // Beginn, für die Trainingszeit im Vollbild
  unguided = []; // geführte Teile, die in diesem Training ohne Führung weitergehen sollen: 'warmup', 'flow'
  readyAt = Date.now(); // ab wann der nächste Satz per Siri zählt
  siriAt = 0; // letztes Siri-Signal, das etwas bewirkt hat

  constructor(fields) {
    Object.assign(this, fields);
  }

  // Beginnt einen Tag beim nächsten offenen Satz von heute. null, wenn er keine Übung hat, die sich starten lässt.
  static begin(dayKey, restart) {
    const progress = dayProgress(dayKey);
    const session = new WorkoutSession({ day: dayKey, repeat: restart || progress.sets >= progress.total });
    const isFresh = !progress.sets || session.repeat;
    if (isFresh && get().days[dayKey].warmup.some(exById)) session.prep = [];
    if (!session.repeat) session.#takeWeightsFromToday();
    const first = session.nextOpen(-1);
    if (first < 0) return null;
    session.open(first);
    return session;
  }

  // Übernimmt die Gewichte der heute schon gemachten Sätze
  #takeWeightsFromToday() {
    for (const entry of setsToday()) {
      for (const it of this.items) {
        if (it.exId === entry.exId && (!entry.uid || entry.uid === it.uid)) this.weights[it.uid] = entry.weight;
      }
    }
  }

  // Übungen des Tages, wie sie heute dran sind
  get items() {
    return get().days[this.day] ? todayItems(this.day) : [];
  }
  // Die Übung, die gerade dran ist
  get item() {
    return this.items[this.idx];
  }
  // Beginn der laufenden Pause als Zeitpunkt
  get restStart() {
    return this.restEnd - this.restTotal * 1000;
  }
  // Läuft gerade eine Pause?
  get isResting() {
    return this.restEnd > Date.now();
  }
  // Zuletzt benutztes Gewicht, sonst das aus dem Plan
  weightOf(it) {
    return this.weights[it.uid] ?? it.weight;
  }
  // Lässt sich die Übung an dieser Stelle starten?
  canPlay(idx) {
    return isPlayable(this.items[idx]);
  }

  // Heute (beim Wiederholen: in diesem Durchgang) erledigte Sätze einer Übung
  doneSets(idx) {
    return this.repeat ? this.counts[this.items[idx].uid] || 0 : dayProgress(this.day).done[idx];
  }
  // Partner im Supersatz, der heute auch dran ist, sonst -1
  mateOf(idx) {
    const mate = partner(this.items, idx);
    return this.canPlay(mate) ? mate : -1;
  }
  // Nächste Übung nach idx, die noch offene Sätze hat (-1 = keine mehr)
  nextOpen(idx) {
    const { items } = this;
    const { done } = dayProgress(this.day);
    return items.findIndex((it, i) => i > idx && isPlayable(it) && (this.repeat || done[i] < setCount(it)));
  }
  // Was nach einem Satz der laufenden Übung kommt: gleiche Übung, Partner im Supersatz, nächste offene Übung oder -1
  nextStep() {
    const { items, idx } = this;
    const mate = partner(items, idx);
    if (mate >= 0 && exById(items[mate].exId)) {
      const open = [idx, mate].filter(i => this.doneSets(i) < Number(items[i].sets));
      if (open.length) return open.sort((a, b) => this.doneSets(a) - this.doneSets(b) || a - b)[0]; // wer weniger hat
    }
    return this.set < Number(items[idx].sets) ? idx : this.nextOpen(Math.max(idx, mate));
  }
  // Im Supersatz geht es ohne Pause zum Partner, solange der in dieser Runde noch dran ist
  isSameRound(next) {
    return next !== this.idx && next === partner(this.items, this.idx) && this.doneSets(next) < this.doneSets(this.idx);
  }

  // Zur Übung wechseln, beim ersten offenen Satz (ist sie schon fertig: Satz 1)
  open(idx) {
    const it = this.items[idx];
    if (this.repeat && this.doneSets(idx) >= Number(it.sets)) this.counts[it.uid] = 0;
    const done = this.doneSets(idx);
    Object.assign(this, {
      idx,
      uid: it.uid,
      exId: it.exId,
      hold: null,
      warm: !done && it.warm && !this.warmed[it.uid] ? 1 : 0,
      set: done < Number(it.sets) ? done + 1 : 1,
      readyAt: Date.now(),
    });
  }

  // Der Plan kann sich während des Trainings ändern (bearbeitet, vom Coach ersetzt, zurückgesetzt).
  // Hält an der richtigen Übung fest. false = sie ist nicht mehr da
  follow() {
    const { items } = this;
    const idx = this.uid ? items.findIndex(it => it.uid === this.uid) : this.idx;
    const it = items[idx];
    if (!isPlayable(it) || (this.exId && this.exId !== it.exId)) return false;
    Object.assign(this, { idx, uid: it.uid, exId: it.exId, set: Math.min(this.set, setCount(it)) });
    return true;
  }
  // Übung entfernt, getauscht oder für heute gestrichen: dort weiter, wo noch etwas offen ist (-1 = nirgends)
  replacementIndex() {
    const idx = this.items.findIndex(it => it.uid === this.uid);
    return this.canPlay(idx) ? idx : this.nextOpen(-1);
  }
  // Übung heute getauscht: von vorn, ohne Gewicht und Zähler der alten
  forget(itemUid) {
    for (const map of [this.weights, this.warmed, this.counts]) delete map[itemUid];
  }
}

// Ein laufendes Training: an welcher Übung und welchem Satz man gerade ist und was als Nächstes kommt.
// Kennt weder Ton noch Anzeige, das macht workout.js. Alle Felder landen über JSON in localStorage.
import { get, exById } from '../store.js';
import { setsToday } from '../log.js';
import { todayItems, dayProgress, partner } from '../today.js';
import { mixStage, mixRest } from '../goals.js';
import { sidesOf } from '../sides.js';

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
  weights = {}; // uid -> zuletzt benutztes Gewicht, bei einseitigen Übungen das der linken Seite
  rightWeights = {}; // uid -> Gewicht der rechten Seite, nur wenn es ein anderes ist
  counts = {}; // uid -> Sätze in diesem Durchgang
  repeat = false; // Tag war schon fertig oder wird von vorne begonnen: Dann zählt nur dieser Durchgang
  later = []; // uids der auf später geschobenen Übungen, in dieser Reihenfolge kommen sie am Ende dran
  skipped = {}; // uid -> mit › ausgelassen, kommt in diesem Training nicht von selbst wieder
  mix = null; // heute im Wechsel (true) oder nacheinander (false), null = wie im Plan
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
    const first = session.upcoming()[0] ?? -1;
    if (first < 0) return null;
    session.open(first);
    return session;
  }

  // Übernimmt die Gewichte der heute schon gemachten Sätze
  #takeWeightsFromToday() {
    for (const entry of setsToday()) {
      for (const it of this.items) {
        if (it.exId === entry.exId && (!entry.uid || entry.uid === it.uid)) this.takeWeights(it.uid, entry);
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
  // Gewicht der rechten Seite, ohne eigenes das der linken
  rightWeightOf(it) {
    return this.rightWeights[it.uid] ?? this.weightOf(it);
  }
  // Merkt sich das Gewicht für die nächsten Sätze. right: rechte Seite, falls es dort ein anderes ist
  setWeights(itemUid, left, right = left) {
    this.weights[itemUid] = left;
    if (right === left) delete this.rightWeights[itemUid];
    else this.rightWeights[itemUid] = right;
  }
  // Übernimmt das Gewicht aus einem Satz im Verlauf
  takeWeights(itemUid, entry) {
    const { L, R } = sidesOf(entry);
    this.setWeights(itemUid, L.weight, R.weight);
  }
  // Wieder das Gewicht aus dem Plan nehmen
  clearWeights(itemUid) {
    delete this.weights[itemUid];
    delete this.rightWeights[itemUid];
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
  // Hat die Übung an dieser Stelle noch offene Sätze?
  isOpen(idx) {
    return this.canPlay(idx) && this.doneSets(idx) < setCount(this.items[idx]);
  }

  // ------------------------------------------------------------ Reihenfolge
  // Wird heute im Wechsel trainiert?
  get isMixed() {
    return this.mix ?? !!get().days[this.day]?.mix;
  }
  // Kommt die Übung reihum mit je einem Satz dran?
  rotates(idx) {
    return this.isMixed && !this.later.includes(this.uidAt(idx)) && mixStage(this.items, idx) === 1;
  }
  // uid der Übung an dieser Stelle
  uidAt(idx) {
    return this.items[idx]?.uid;
  }
  // Die Übung und ihr Partner im Supersatz, als Positionen. Beide werden immer zusammen verschoben
  blockOf(idx) {
    const mate = this.mateOf(idx);
    return mate < 0 ? [idx] : [idx, mate];
  }
  // Alle Übungen mit offenen Sätzen (als Positionen), wie sie dran sind: nach dem Plan, im Wechsel zuerst die mit den wenigsten
  // Sätzen, Verschobenes ganz am Ende. Mit › Ausgelassene fehlen, außer mit withSkipped
  upcoming(withSkipped = false) {
    const { items } = this;
    // Vergleichswerte einer Übung, der erste Unterschied entscheidet
    const rankOf = i => {
      const late = this.later.indexOf(items[i].uid);
      if (late >= 0) return [3, late, i];
      if (!this.isMixed) return [1, 0, i];
      const stage = mixStage(items, i);
      return [stage, stage === 1 ? this.doneSets(i) : 0, i];
    };
    return items.map((it, i) => i)
      .filter(i => this.isOpen(i) && (withSkipped || !this.skipped[items[i].uid]))
      .map(i => ({ i, rank: rankOf(i) }))
      .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1] || a.rank[2] - b.rank[2])
      .map(({ i }) => i);
  }
  // Nächste andere Übung, wenn die laufende (samt Partner) jetzt verschoben würde, -1 = es ist nichts anderes mehr offen
  otherThanNow() {
    const block = this.blockOf(this.idx);
    return this.upcoming().find(i => !block.includes(i)) ?? -1;
  }
  // Schiebt die offenen Sätze der laufenden Übung ans Ende, im Supersatz beide
  postpone() {
    const block = this.blockOf(this.idx).sort((a, b) => this.doneSets(a) - this.doneSets(b) || a - b).map(i => this.uidAt(i));
    this.later = [...this.later.filter(id => !block.includes(id)), ...block];
  }
  // Holt eine verschobene Übung wieder nach vorn
  recall(idx) {
    const block = this.blockOf(idx).map(i => this.uidAt(i));
    this.later = this.later.filter(id => !block.includes(id));
  }
  // Lässt die laufende Übung aus, wenn sie noch offen ist
  skip() {
    if (this.isOpen(this.idx)) this.skipped[this.uid] = true;
  }

  // Was nach einem Satz der laufenden Übung kommt: gleiche Übung, Partner im Supersatz, nächste offene Übung oder -1
  nextStep() {
    const { items, idx } = this;
    const mate = partner(items, idx);
    const isLastSet = this.set >= setCount(items[idx]);
    if (this.rotates(idx)) {
      if (this.isOpen(mate) && this.doneSets(mate) < this.doneSets(idx)) return mate;
      return this.upcoming()[0] ?? (isLastSet ? -1 : idx);
    }
    if (mate >= 0 && exById(items[mate].exId)) {
      const open = [idx, mate].filter(i => this.doneSets(i) < Number(items[i].sets));
      if (open.length) return open.sort((a, b) => this.doneSets(a) - this.doneSets(b) || a - b)[0]; // wer weniger hat
    }
    return isLastSet ? this.upcoming().find(i => i !== idx) ?? -1 : idx;
  }
  // Pause in Sekunden vor der Übung next
  restBefore(next) {
    if (this.isSameRound(next)) return 0;
    const isRound = next !== this.idx && this.rotates(this.idx) && this.rotates(next);
    return isRound ? mixRest(this.item, this.items[next]) : Number(this.item.rest) || 0;
  }
  // Im Supersatz geht es ohne Pause zum Partner, solange der in dieser Runde noch dran ist
  isSameRound(next) {
    return next !== this.idx && next === partner(this.items, this.idx) && this.doneSets(next) < this.doneSets(this.idx);
  }

  // Zur Übung wechseln, beim ersten offenen Satz (ist sie schon fertig: Satz 1)
  open(idx) {
    const it = this.items[idx];
    if (this.repeat && this.doneSets(idx) >= Number(it.sets)) this.counts[it.uid] = 0;
    delete this.skipped[it.uid];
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
    return this.canPlay(idx) ? idx : this.upcoming(true)[0] ?? -1;
  }
  // Übung heute getauscht: von vorn, ohne Gewicht und Zähler der alten
  forget(itemUid) {
    this.clearWeights(itemUid);
    for (const map of [this.warmed, this.counts]) delete map[itemUid];
  }
}

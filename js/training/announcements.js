// Was die Stimme im Training sagt. Gesprochen wird nur bei einer neuen Übung: erst was jetzt kommt, dann (einmal am Tag)
// die Anleitung. Ein neuer Satz derselben Übung: kurzer Piepton, dann nur „Satz 3, 15 Wiederholungen.“
import { get, update, exById } from '../store.js';
import { partner, todayItems } from '../today.js';
import { today } from '../dates.js';
import { safetyFor } from '../safety.js';
import { fmt } from '../format.js';

export const DONE_TEXT = 'Training geschafft. Stark!';
// „Satz 2, 8 Wiederholungen.“
export const setText = (n, it) => `Satz ${n}, ${spokenReps(it.reps)}.`;

// „8-10“ -> „8 bis 10 Wiederholungen“, „30 s“ -> „30 Sekunden“
function spokenReps(reps) {
  const text = String(reps)
    .replace(/(\d+)\s*[-–]\s*(\d+)/, '$1 bis $2')
    .replace(/(\d)\s*(?:sek\.?|s)(?![a-zäöü])/i, '$1 Sekunden')
    .replace(/(\d)\s*m(?![a-zäöü])/, '$1 Meter')
    .replace(/Wdh\.?/, '');
  return text + (/\d$/.test(String(reps)) ? ' Wiederholungen' : '');
}

// ---------------------------------------------------------------- Anleitung
// Gesprochen nur der jeweils erste Satz, damit die Ansage kurz bleibt
const firstSentence = text => (/^.*?[.!?](?=\s|$)/.exec(text) || [text])[0];
// Anspannen und Rückenhaltung in Kurzform
function safetyText(ex) {
  const { tense, back } = safetyFor(ex);
  return `${firstSentence(tense)} ${firstSentence(back)}`;
}
// Eigene Ansagetexte beginnen oft mit dem Namen: den nicht doppelt sagen
function withoutName(ex) {
  const [start, name] = /^([^.!?]{1,40})[.!?]\s+/.exec(ex.audio) || [];
  return name && ex.name.toLowerCase().includes(name.trim().toLowerCase()) ? ex.audio.slice(start.length) : ex.audio;
}
// Anleitung zum Vorlesen, eigener Text zuerst
function guideText(ex) {
  if (ex.audio) return `${withoutName(ex)} ${safetyText(ex)}`;
  const cues = ex.cues?.length ? 'Achte darauf: ' + ex.cues.slice(0, 2).join(' ') : '';
  return `${ex.setup || ''} ${cues} ${safetyText(ex)}`.trim();
}
// Knopf „Anleitung anhören“
export const introText = ex => `${ex.name}. ${guideText(ex)}`;

// Die Anleitung kommt je Übung nur einmal am Tag
const heardToday = () => get().spoken[today()] || [];
// Soll die Anleitung heute noch kommen?
export const isGuideDue = ex => get().settings.audioIntro && !heardToday().includes(ex.id);
// Merkt sich, dass die Anleitung heute schon kam
export function markGuideHeard(ex) {
  if (isGuideDue(ex)) update(s => { s.spoken = { [today()]: [...heardToday(), ex.id] }; });
}

// ---------------------------------------------------------------- Ansagen
// Neue Übung. weight: Gewicht, das gerade eingetragen ist
function newExerciseText(it, weight = it.weight) {
  const ex = exById(it.exId);
  const load = Number(weight) ? ` mit ${fmt(Number(weight)).replace(',', ' Komma ')} Kilo` : '';
  const head = `Jetzt: ${ex.name}. ${it.sets} ${Number(it.sets) === 1 ? 'Satz' : 'Sätze'} à ${spokenReps(it.reps)}${load}.`;
  return isGuideDue(ex) ? `${head} ${guideText(ex)}`.trim() : head;
}
// Alles zu einer Übung samt Anleitung, auch wenn die heute schon kam. Kam sie in diesem Training, dann derselbe Text:
// Seine Aufnahme liegt bereit und kostet kein Kontingent
export function repeatText(session, idx) {
  const it = session.items[idx];
  const ex = exById(it.exId);
  return session.guideTexts[ex.id] || (isGuideDue(ex) ? newExerciseText(it, session.weightOf(it)) : introText(ex));
}
// Wechsel im Supersatz, nachdem die Übung heute schon dran war
const isSupersetSwitch = (session, idx) => partner(session.items, idx) >= 0 && session.doneSets(idx) > 0;
// Zurück zu einer angefangenen Übung: im Supersatz, im Wechsel oder nach „Später“
export const isReturn = (session, idx) => isSupersetSwitch(session, idx) || (session.counts[session.uidAt(idx)] > 0 && session.isOpen(idx));
// „Rudern. Satz 2, 10 Wiederholungen.“
const returnText = (it, n) => `${exById(it.exId).name}. ${setText(n, it)}`;
// Ansage beim Öffnen einer Übung. Beim Wechsel im Supersatz nur der Name, bei einer angefangenen Übung dazu der Satz
export function openingText(session, idx = session.idx) {
  const it = session.items[idx];
  if (isSupersetSwitch(session, idx)) return `${exById(it.exId).name}.`;
  return isReturn(session, idx) ? returnText(it, session.doneSets(idx) + 1) : newExerciseText(it, session.weightOf(it));
}
// Die Ansage nach der Pause: wird während der Pause erzeugt und kommt dann sofort
export function upcomingText(session) {
  const next = session.nextStep();
  if (next < 0) return DONE_TEXT;
  return next === session.idx ? setText(session.set + 1, session.item) : openingText(session, next);
}
// Alle Ansagen eines Trainings, um sie vorab zu erzeugen. Nur die Fassungen, die heute auch drankommen: spart Kontingent.
// isWanted(it): braucht die Übung Ansagen?
export function allTexts(session, isWanted = () => true) {
  const { items } = session;
  const texts = [];
  for (const [i, it] of items.entries()) {
    const ex = exById(it.exId);
    if (!ex || !isWanted(it)) continue;
    texts.push(newExerciseText(it, session.weightOf(it)));
    if (partner(items, i) >= 0) {
      texts.push(`${ex.name}.`);
      if (it.warm) texts.push(setText(1, it));
      continue;
    }
    const isRound = session.rotates(i);
    if (isRound && it.warm) texts.push(setText(1, it));
    for (let n = it.warm && !isRound ? 1 : 2; n <= Number(it.sets); n++) texts.push(isRound ? returnText(it, n) : setText(n, it));
  }
  return [...texts, DONE_TEXT];
}
// Erste Ansage eines Tages, null = keine Übung
export function firstText(dayKey) {
  const it = todayItems(dayKey).find(x => exById(x.exId) && Number(x.sets));
  return it ? newExerciseText(it) : null;
}

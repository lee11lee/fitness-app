// Der Zustand der App: Plan, Verlauf, eigene Übungen, Einstellungen, Chats. Liegt in localStorage und bleibt auf dem Gerät.
// Alle Änderungen laufen über update(). Wochen stehen in weeks.js, der heutige Tag in today.js, der Verlauf in log.js.
import { EXERCISES, MERGED } from './exercises.js';
import { cleanState, emptyWeek, uid } from './validate.js';
import { storageKey } from './test-mode.js';

export const STATE_KEY = 'fitnessapp.v1';
const KEY = storageKey(STATE_KEY); // im Testplan eine eigene Ablage, siehe test-mode.js

// Zustand einer neuen App
const defaultState = () => ({
  days: emptyWeek(), // Plan der laufenden Woche. Training, Siri und Verlauf kennen nur diese
  weekOf: '', // Montag, zu dem days gehört
  weeks: {}, // frühere und schon geplante nächste Wochen: Montag -> Tage
  folded: {}, // zugeklappte Tage: Datum des Tages -> Datum des Zuklappens, mit + davor des Aufklappens
  custom: [], // eigene Übungen
  sports: [], // eigene Sportarten { id, name, muscles }
  sportLog: [], // erledigter Sport { date, uid, id, min, level }
  freeWeeks: [], // kommende Programmwochen, die leer bleiben sollen (Montage), siehe settleWeek() in weeks.js
  program: null, // laufendes Programm { name, start: Montag, weeks: 8, ease: sanfter Einstieg }, siehe weeks.js
  favs: [], // Favoriten (Übungs-IDs)
  favSports: [], // Lieblingssportarten (IDs aus js/sports.js oder sports)
  videos: {}, // exId -> eigener YouTube-Link
  log: [], // { date, day, uid, exId, set, reps, weight } (day/uid erst ab v1.22.0)
  spoken: {}, // Datum -> [exId], deren Anleitung schon vorgelesen wurde
  // Auswahl in js/profile.js
  profile: {
    goal: 'Muskeln aufbauen; Fit und gesund bleiben',
    level: 'Einsteiger bis Mittel',
    equipment: 'Fitnessstudio',
    target: '', days: '', minutes: '', age: '', sex: '', height: '', weight: '', work: '', pains: '', limits: '',
  },
  settings: {
    provider: 'gemini',
    apiKey: '',
    geminiKey: '',
    geminiModel: 'gemini-flash-latest',
    geminiVoice: 'Kore',
    speechRate: 1,
    sound: true, // false = im Training weder Ansagen noch Pieptöne
    guided: false, // Aufwärmen, Yoga und Dehnen mit sanfter Stimme führen
    audioIntro: true,
    bgTimer: true,
    wakeLock: true,
    welcomed: false,
    expert: false, // Expertenmodus: zeigt auch Fachwerte wie Trainingsziele und Hebel
  },
  proposals: [], // Planvorschläge vom Coach { start, days, summary, once, date, status, at }, siehe coach/proposals.js
  chat: [], // Verlauf mit Claude
  gchat: [], // Verlauf mit Gemini
});

// ---------------------------------------------------------------- Laden
let state; // geladen wird ganz unten, wenn alles hier bekannt ist

// Lädt den Zustand aus localStorage
function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    return raw ? merge(JSON.parse(raw)) : defaultState();
  } catch (e) {
    console.error(e);
    // Nicht lesbar: beiseitelegen statt beim nächsten Speichern zu überschreiben.
    try {
      if (raw) localStorage.setItem(KEY + '.defekt', raw);
    } catch {}
    return defaultState();
  }
}

// Der alte Beispielplan (bis v1.2) wird entfernt, solange er unverändert ist. Ein leerer Plan zählt auch als unverändert.
const OLD_SAMPLE = {
  mo: 'goblet_squat,db_bench,db_row,rdl,plank',
  mi: 'bulgarian,db_ohp,lat_pulldown,hip_thrust,pallof',
  fr: 'leg_press,incline_db,cable_row,leg_curl,face_pull,dead_bug',
};
// Sind die Tage noch genau der alte Beispielplan?
const isOldSample = days => Object.entries(days).every(([key, day]) => day.items.map(it => it.exId).join() === (OLD_SAMPLE[key] || ''));

// Prüft gespeicherte Daten und füllt fehlende Felder mit Standardwerten auf (auch für ältere Sicherungen).
function merge(raw) {
  const saved = cleanState(raw);
  const defaults = defaultState();
  return adoptMerged({
    ...defaults,
    ...saved,
    days: isOldSample(saved.days) ? defaults.days : { ...defaults.days, ...saved.days },
    profile: { ...defaults.profile, ...saved.profile },
    settings: { ...defaults.settings, welcomed: true, expert: true, ...saved.settings }, // wer schon Daten hat, braucht keine Begrüßung und behält alle Anzeigen
  });
}

// Eigene Übungen, die es jetzt eingebaut gibt, zusammenführen: alle Verweise auf die eingebaute umschreiben.
function adoptMerged(s) {
  if (!s.custom.some(ex => MERGED[ex.id])) return s;
  const newId = id => MERGED[id] || id;
  const newIds = ids => [...new Set(ids.map(newId))];
  for (const day of [...allWeeks(s), s.undoPlan?.days || {}, ...(s.undoPlan?.others || []).map(week => week.days)].flatMap(Object.values)) {
    for (const it of day.items) {
      it.exId = newId(it.exId);
      if (it.plain) it.plain.exId = newId(it.plain.exId);
    }
    day.warmup = day.warmup.map(newId);
  }
  for (const entry of s.log) entry.exId = newId(entry.exId);
  s.favs = newIds(s.favs);
  for (const date in s.spoken) s.spoken[date] = newIds(s.spoken[date]);
  // Selbst gewähltes Video und Ausschnitt mitnehmen, wenn die eingebaute Übung noch keins hat.
  for (const map of [s.videos, s.clips]) {
    for (const id in map) {
      if (!MERGED[id]) continue;
      map[newId(id)] ??= map[id];
      delete map[id];
    }
  }
  s.custom = s.custom.filter(ex => !MERGED[ex.id]);
  return s;
}

// ---------------------------------------------------------------- Lesen und Speichern
// Der aktuelle Zustand, nur zum Lesen
export const get = () => state;

// Speichert. Ist der Speicher voll, wird Platz gemacht
export function save() {
  try {
    write();
  } catch (e) {
    console.error(e);
    freeSpace();
  }
}
// Schreibt den Zustand nach localStorage
const write = () => localStorage.setItem(KEY, JSON.stringify(state));

// Ändert den Zustand und speichert ihn: update(s => { s.favs = []; })
export function update(change) {
  change(state);
  save();
}
// Ist der Expertenmodus an? Der Modus ändert nur, was zu sehen ist, nie den Plan oder den Ablauf
export const isExpert = () => state.settings.expert;
// Löscht alles
export function reset() {
  state = defaultState();
  save();
}
// Ersetzt alles, etwa durch eine Sicherung
export function replace(newState) {
  state = merge(newState);
  save();
}

// Speicher voll (iOS gibt nur wenige MB): zuerst alte Chat-Nachrichten kürzen. Reicht das nicht, warnt die App,
// statt mitten im Training stehen zu bleiben.
let onFull = () => {};
// callback, wenn trotz Kürzen kein Platz mehr ist
export function onStorageFull(callback) {
  onFull = callback;
}
// Kürzt die Chats und speichert erneut
export function freeSpace() {
  state.chat = recentChat(state.chat, 10);
  state.gchat = recentChat(state.gchat, 10);
  try {
    write();
  } catch {
    onFull();
  }
}
// Die letzten Nachrichten eines Chats, beginnend mit einer echten Frage (nie mitten in einem Werkzeugaufruf).
export function recentChat(chat, max) {
  const isToolResult = part => part.functionResponse || part.type === 'tool_result';
  const isQuestion = m => m.role === 'user' && !(m.parts || m.content).some(isToolResult);
  let from = Math.max(0, chat.length - max);
  while (from > 0 && !isQuestion(chat[from])) from--;
  return chat.slice(from);
}

// Alle gespeicherten Wochen, für Änderungen, die überall gelten (z. B. eine Übung ganz löschen)
export const allWeeks = (s = state) => [s.days, ...Object.values(s.weeks)];

// ---------------------------------------------------------------- Übungen
const BUILT_IN = new Map(EXERCISES.map(ex => [ex.id, ex])); // schneller als jedes Mal die ganze Liste zu durchsuchen

// Eingebaute und eigene Übungen
export const allExercises = () => [...EXERCISES, ...state.custom];
// Übung zu einer ID, undefined = gibt es nicht (mehr)
export function exById(id) {
  const wanted = MERGED[id] || id;
  return BUILT_IN.get(wanted) || state.custom.find(ex => ex.id === wanted);
}
// Neuer Eintrag für den Plan mit den üblichen Werten der Übung
export function newItem(exId) {
  return { uid: uid(), exId, sets: 3, reps: '10', weight: 0, rest: 90, ...exById(exId)?.defaults, note: '' };
}

// ---------------------------------------------------------------- Favoriten
// Liste mit oder ohne id, je nachdem, ob sie schon drin ist
const toggled = (ids, id) => (ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]);

// Ist die Übung ein Favorit?
export const isFav = id => state.favs.includes(id);
// Stern bei einer Übung an oder aus
export const toggleFav = id => update(s => { s.favs = toggled(s.favs, id); });
// Ist die Sportart ein Favorit?
export const isFavSport = id => state.favSports.includes(id);
// Stern bei einer Sportart an oder aus
export const toggleFavSport = id => update(s => { s.favSports = toggled(s.favSports, id); });

state = load();

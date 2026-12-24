// Zustand in localStorage. Alles bleibt auf dem Gerät.
import { EXERCISES, MERGED, MUSCLES, PATTERNS, GROUPS } from './exercises.js';

const KEY = 'fitnessapp.v1';

export const DAYS = [
  { key: 'mo', name: 'Montag', short: 'Mo' },
  { key: 'di', name: 'Dienstag', short: 'Di' },
  { key: 'mi', name: 'Mittwoch', short: 'Mi' },
  { key: 'do', name: 'Donnerstag', short: 'Do' },
  { key: 'fr', name: 'Freitag', short: 'Fr' },
  { key: 'sa', name: 'Samstag', short: 'Sa' },
  { key: 'so', name: 'Sonntag', short: 'So' },
];

export const uid = () => Math.random().toString(36).slice(2, 10);

const emptyWeek = () => Object.fromEntries(DAYS.map(d => [d.key, { title: 'Ruhetag', items: [], sport: [], warmup: [] }]));
function defaultState() {
  return {
    days: emptyWeek(),     // Plan der laufenden Woche. Training, Siri und Verlauf kennen nur diese
    weekOf: '',            // Montag, zu dem days gehört
    weeks: {},             // frühere und schon geplante nächste Wochen: Montag -> Tage
    folded: {},            // zugeklappte Tage im Wochenplan: Datum des Tages -> Datum des Zuklappens, mit + davor des Aufklappens
    custom: [],            // eigene Übungen
    sports: [],            // eigene Sportarten { id, name, muscles }
    sportLog: [],          // erledigter Sport { date, uid, id, min, level }
    program: null,         // laufendes Programm { name, start: Montag, weeks: 8, ease: sanfter Einstieg }, siehe Abschnitt Programm
    favs: [],              // Favoriten (Übungs-IDs)
    favSports: [],         // Lieblingssportarten (IDs aus js/sports.js oder sports)
    videos: {},            // exId -> eigener YouTube-Link
    log: [],               // { date, day, uid, exId, set, reps, weight } (day/uid erst ab v1.22.0)
    spoken: {},            // 'YYYY-MM-DD' -> [exId] (Audio-Intro schon gehört)
    profile: { goal: 'Muskeln aufbauen; Fit und gesund bleiben', level: 'Einsteiger bis Mittel', equipment: 'Fitnessstudio', target: '', days: '', minutes: '', age: '', sex: '', height: '', weight: '', work: '', pains: '', limits: '' }, // Auswahl in js/profile.js
    settings: { provider: 'gemini', apiKey: '', geminiKey: '', geminiModel: 'gemini-flash-latest', geminiVoice: 'Kore', speechRate: 1, audioIntro: true, bgTimer: true, wakeLock: true, welcomed: false },
    chat: [],
    gchat: [],
  };
}

// ---------------------------------------------------------------- Prüfung
// Alles, was von außen kommt (Sicherungsdatei, Antworten von Gemini, alte Versionen), wird beim Laden in Form gebracht:
// richtige Typen, sinnvolle Grenzen, keine Links mit Code. So kann eine kaputte Datei die App nicht lahmlegen.
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const obj = v => (isObj(v) ? v : {});
const list = v => (Array.isArray(v) ? v : []);
const str = (v, max = 4000) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').slice(0, max);
const lines = v => list(v).map(x => str(x)).filter(Boolean);
const okId = v => typeof v === 'string' && /^[\w-]{1,64}$/.test(v);
export function num(v, def, min, max) {
  const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v;
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
}
// Sätze, Wiederholungen, Gewicht und Pause einer Übung
export const cleanSets = d => ({
  sets: Math.round(num(d?.sets, 3, 1, 30)), reps: str(d?.reps, 40) || '10', weight: num(d?.weight, 0, 0, 1000), rest: Math.round(num(d?.rest, 90, 0, 3600)),
});
export function ytId(url) {
  const m = String(url || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/);
  return m ? m[1] : null;
}
// Nur echte Webadressen, sonst ''. „youtu.be/…“ ohne https:// wird ergänzt.
export function cleanUrl(v) {
  let s = str(v, 2000).trim();
  if (s && !/^[a-z][a-z\d+.-]*:/i.test(s) && ytId(s)) s = 'https://' + s;
  try { return /^https?:$/.test(new URL(s).protocol) ? s : ''; } catch { return ''; }
}
export function cleanExercise(ex) {
  const muscles = v => list(v).filter(m => Object.hasOwn(MUSCLES, m));
  return {
    ...ex, custom: true, name: str(ex.name, 120) || 'Ohne Namen', en: str(ex.en, 120), equipment: str(ex.equipment, 200), level: str(ex.level, 40),
    pattern: typeof ex.pattern === 'string' && Object.hasOwn(PATTERNS, ex.pattern) ? ex.pattern : null, primary: muscles(ex.primary), secondary: muscles(ex.secondary),
    groups: list(ex.groups).filter(g => Object.hasOwn(GROUPS, g)), tense: str(ex.tense), back: str(ex.back), why: str(ex.why), setup: str(ex.setup), audio: str(ex.audio),
    steps: lines(ex.steps), cues: lines(ex.cues), mistakes: lines(ex.mistakes),
    imageUrl: cleanUrl(ex.imageUrl), video: cleanUrl(ex.video), photo: typeof ex.photo === 'string' && /^[\w-]+$/.test(ex.photo) ? ex.photo : null, defaults: cleanSets(ex.defaults),
  };
}
// Sporteintrag im Plan: uid, Sportart, Minuten, Intensität 1 bis 3
export const cleanSport = a => ({ uid: okId(a.uid) ? a.uid : uid(), id: a.id, min: Math.round(num(a.min, 60, 5, 600)), level: Math.round(num(a.level, 2, 1, 3)) });
// Nur für heute getauscht: swap merkt sich Datum und die Übung, die eigentlich im Plan steht
const cleanSwap = w => (okId(w?.exId) && /^\d{4}-\d\d-\d\d$/.test(w.date) ? { date: w.date, n: w.n === undefined ? undefined : Math.round(num(w.n, 1, 1, 30)), exId: w.exId, ...cleanSets(w), note: str(w.note, 500), warm: Math.round(num(w.warm, 0, 0, 4)) } : undefined);
// Wenig Zeit: so viele Sätze je Übung (uid) nur an diesem Datum, 0 = Übung fällt aus
const cleanShort = x => (isObj(x?.sets) && /^\d{4}-\d\d-\d\d$/.test(x.date) ? { date: x.date, sets: Object.fromEntries(Object.entries(x.sets).filter(([k]) => okId(k)).map(([k, n]) => [k, Math.round(num(n, 0, 0, 30))])) } : undefined);
// Trainingsziel eines Tages und die gemerkten Werte je Ziel (js/goals.js)
const GOAL_KEYS = ['hyp', 'max', 'end', 'pow'];
export const cleanGoal = g => (GOAL_KEYS.includes(g) ? g : undefined);
const cleanVals = v => (isObj(v) ? Object.fromEntries(Object.entries(v).filter(([g, m]) => (g === 'own' || cleanGoal(g)) && isObj(m)).map(([g, m]) => [g, Object.fromEntries(Object.entries(m).filter(([id, x]) => okId(id) && isObj(x)).map(([id, x]) => [id, { ...cleanSets(x), warm: Math.round(num(x.warm, 0, 0, 4)), ease: x.ease ? 1 : undefined }]))])) : undefined);
const cleanProgram = p => (isObj(p) && /^\d{4}-\d\d-\d\d$/.test(p.start) ? { name: str(p.name, 80) || 'Mein Plan', start: p.start, weeks: Math.round(num(p.weeks, 8, 8, 52)), ease: !!p.ease } : null);
// Ein Tag im Wochenplan. warmup: Übungs-IDs zum Aufwärmen, warm: Aufwärmsätze, ss: gleicher Wert bei zwei Nachbarn = Supersatz
export const cleanDay = d => ({
  title: str(d.title, 80) || 'Ruhetag',
  sport: list(d.sport).filter(a => okId(a?.id)).map(cleanSport),
  warmup: [...new Set(list(d.warmup).filter(okId))].slice(0, 12),
  short: cleanShort(d.short),
  goal: cleanGoal(d.goal), vals: cleanVals(d.vals), askW: d.askW ? true : undefined,
  items: list(d.items).filter(it => okId(it?.exId)).map(it => ({ ...it, uid: okId(it.uid) ? it.uid : uid(), ...cleanSets(it), note: str(it.note, 500), warm: Math.round(num(it.warm, 0, 0, 4)), ss: okId(it.ss) ? it.ss : undefined, swap: cleanSwap(it.swap), ease: it.ease ? 1 : undefined, plain: okId(it.plain?.exId) ? { exId: it.plain.exId, weight: num(it.plain.weight, 0, 0, 1000) } : undefined })),
});
// Seit v1.46.0 sind mehrere Angaben wählbar: alte Sammeltexte in einzelne Häkchen übersetzen
const OLD_PROFILE = Object.assign(Object.create(null), {
  'Muskelaufbau und allgemeine Fitness': 'Muskeln aufbauen; Fit und gesund bleiben',
  'Zu Hause: Kurzhanteln und Bank': 'Kurzhanteln; Hantelbank',
  'Zu Hause: Kurzhanteln, Bänder und Klimmzugstange': 'Kurzhanteln; Klimmzugstange; Widerstandsbänder',
  'Zu Hause: nur Widerstandsband': 'Widerstandsbänder',
  'Draußen: Klimmzugstange und Barren': 'Klimmzugstange; Barren',
});
function clean(s) {
  s = { ...obj(s) };
  const isDate = v => /^\d{4}-\d\d-\d\d$/.test(v), wholeWeek = w => ({ ...emptyWeek(), ...Object.fromEntries(DAYS.filter(d => isObj(w[d.key])).map(({ key }) => [key, cleanDay(w[key])])) });
  s.weekOf = isDate(s.weekOf) ? s.weekOf : '';
  s.weeks = Object.fromEntries(Object.entries(obj(s.weeks)).filter(([k, w]) => isDate(k) && isObj(w)).map(([k, w]) => [k, wholeWeek(w)]));
  const days = obj(s.days);
  s.days = Object.fromEntries(DAYS.filter(d => isObj(days[d.key])).map(({ key }) => [key, cleanDay(days[key])]));
  const old = obj(s.undoPlan);
  s.undoPlan = isObj(old.days) ? { label: str(old.label, 60), at: num(old.at, 0, 0, 1e14), of: isDate(old.of) ? old.of : '', ...('program' in old && { program: cleanProgram(old.program) }), days: Object.fromEntries(DAYS.map(({ key }) => [key, cleanDay(obj(old.days[key]))])) } : null;
  s.program = cleanProgram(s.program);
  s.folded = Object.fromEntries(Object.entries(obj(s.folded)).filter(([k, v]) => isDate(k) && isDate(String(v).replace('+', ''))));
  s.custom = list(s.custom).filter(ex => okId(ex?.id)).map(cleanExercise);
  s.sports = list(s.sports).filter(x => okId(x?.id)).map(x => ({ id: x.id, name: str(x.name, 60) || 'Sport', muscles: list(x.muscles).filter(m => Object.hasOwn(MUSCLES, m)) }));
  s.sportLog = list(s.sportLog).filter(a => okId(a?.id) && /^\d{4}-\d\d-\d\d$/.test(a.date)).map(a => ({ ...cleanSport(a), date: a.date }));
  s.favs = [...new Set(list(s.favs).filter(okId))];
  s.favSports = [...new Set(list(s.favSports).filter(okId))];
  s.log = list(s.log).filter(l => okId(l?.exId) && /^\d{4}-\d\d-\d\d$/.test(l.date)).map(l => ({ ...l, id: okId(l.id) ? l.id : uid(), reps: str(l.reps, 40), weight: num(l.weight, 0, 0, 1000), feel: [1, 2, 3].includes(l.feel) ? l.feel : undefined }));
  s.videos = Object.fromEntries(Object.entries(obj(s.videos)).map(([id, u]) => [id, cleanUrl(u)]).filter(([id, u]) => okId(id) && u));
  if (s.clips) s.clips = Object.fromEntries(Object.entries(obj(s.clips)).filter(([id, c]) => okId(id) && /^[\w-]{11}$/.test(c?.v) && (c.fail || (Number.isFinite(c.s) && Number.isFinite(c.e)))));
  s.spoken = Object.fromEntries(Object.entries(obj(s.spoken)).map(([d, ids]) => [d, list(ids).filter(okId)]));
  s.profile = Object.fromEntries(Object.entries(obj(s.profile)).map(([k, v]) => [k, OLD_PROFILE[v] || str(v, 2000)]));
  s.settings = { ...obj(s.settings) };
  for (const k of ['apiKey', 'geminiKey', 'geminiModel', 'geminiVoice', 'provider']) if (k in s.settings) s.settings[k] = str(s.settings[k], 300);
  if ('speechRate' in s.settings) s.settings.speechRate = num(s.settings.speechRate, 1, 1, 2);
  if (s.settings.siriTopic && !okId(s.settings.siriTopic)) delete s.settings.siriTopic;
  s.chat = list(s.chat).filter(m => m?.role && Array.isArray(m.content));
  s.gchat = list(s.gchat).filter(m => m?.role && Array.isArray(m.parts));
  return s;
}

let state = load();
const listeners = new Set();

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    return merge(JSON.parse(raw));
  } catch (e) {
    console.error(e);
    // Nicht lesbar: beiseitelegen statt beim nächsten Speichern zu überschreiben.
    try { if (raw) localStorage.setItem(KEY + '.defekt', raw); } catch { }
    return defaultState();
  }
}

// Fehlende Felder mit Standardwerten auffüllen (auch für ältere Sicherungen).
function merge(s) {
  s = clean(s);
  const d = defaultState();
  // Alter Beispielplan (bis v1.2) wird entfernt, solange er unverändert ist.
  const sample = { mo: 'goblet_squat,db_bench,db_row,rdl,plank', mi: 'bulgarian,db_ohp,lat_pulldown,hip_thrust,pallof', fr: 'leg_press,incline_db,cable_row,leg_curl,face_pull,dead_bug' };
  if (Object.entries(s.days).every(([k, v]) => (v.items || []).map(i => i.exId).join(',') === (sample[k] || ''))) s.days = d.days;
  return adopt({ ...d, ...s, days: { ...d.days, ...s.days }, profile: { ...d.profile, ...s.profile }, settings: { ...d.settings, welcomed: true, ...s.settings } }); // wer schon Daten hat, braucht keine Begrüßung
}
// Eigene Übungen, die es jetzt eingebaut gibt, zusammenführen: alle Verweise auf die eingebaute umschreiben.
function adopt(s) {
  if (!s.custom.some(ex => MERGED[ex.id])) return s;
  const to = id => MERGED[id] || id;
  for (const day of [...allWeeks(s), s.undoPlan?.days || {}].flatMap(Object.values)) { for (const it of day.items) { it.exId = to(it.exId); if (it.plain) it.plain.exId = to(it.plain.exId); } day.warmup = day.warmup.map(to); }
  for (const l of s.log) l.exId = to(l.exId);
  s.favs = [...new Set(s.favs.map(to))];
  for (const d in s.spoken) s.spoken[d] = [...new Set(s.spoken[d].map(to))];
  // Selbst gewähltes Video und Ausschnitt mitnehmen, wenn die eingebaute noch keins hat.
  for (const map of [s.videos, s.clips]) for (const id in map) if (MERGED[id]) { map[to(id)] ??= map[id]; delete map[id]; }
  s.custom = s.custom.filter(ex => !MERGED[ex.id]);
  return s;
}

// Alle gespeicherten Wochen, für Änderungen, die überall gelten (z. B. eine Übung ganz löschen)
export const allWeeks = (s = state) => [s.days, ...Object.values(s.weeks)];
export function get() { return state; }
// Speicher voll (iOS gibt nur wenige MB): zuerst alte Chat-Nachrichten kürzen. Reicht das nicht, warnt die App,
// statt mitten im Training stehen zu bleiben.
let onFull = () => { };
export function onStorageFull(fn) { onFull = fn; }
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) {
    console.error(e);
    freeSpace();
  }
  listeners.forEach(fn => fn(state));
}
export function freeSpace() {
  state.chat = recentChat(state.chat, 10); state.gchat = recentChat(state.gchat, 10);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { onFull(); }
}
// Die letzten n Nachrichten eines Chats, beginnend mit einer echten Frage (nie mitten in einem Werkzeugaufruf).
export function recentChat(chat, n) {
  const isQuestion = m => m.role === 'user' && !(m.parts || m.content).some(p => p.functionResponse || p.type === 'tool_result');
  let from = Math.max(0, chat.length - n);
  while (from > 0 && !isQuestion(chat[from])) from--;
  return chat.slice(from);
}
export function update(fn) { fn(state); save(); }
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
// ---------------------------------------------------------------- Wochen
// Jede Woche hat ihren eigenen Plan. Beim Planen gilt die gerade angesehene Woche (0 = diese), sonst immer die laufende.
export const WEEKS_AHEAD = 7; // mit der laufenden acht, so lang wie ein Programm
let view = 0;
export const week = () => view;
export function setWeek(n) { view = Math.min(WEEKS_AHEAD, Math.max(firstWeek(), Number(n) || 0)); }
export function addDays(iso, n) { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return isoDate(d); }
const monday = iso => addDays(iso, -((new Date(iso + 'T12:00').getDay() + 6) % 7));
export const weekStart = (n = view) => addDays(state.weekOf || monday(trainDay()), 7 * n);
export const dayDate = (key, start = weekStart()) => addDays(start, DAYS.findIndex(d => d.key === key));
export const weekDays = (start = weekStart()) => (start === weekStart(0) ? state.days : (state.weeks[start] ||= emptyWeek()));
export const hasPlan = days => Object.values(days).some(d => d.items.length || d.sport.length);
const savedWeeks = () => Object.keys(state.weeks).filter(k => hasPlan(state.weeks[k])).sort();
// So weit geht es zurück: 0 oder negativ
export const firstWeek = () => { const k = savedWeeks()[0], now = weekStart(0); return k && k < now ? -Math.round((Date.parse(now) - Date.parse(k)) / (7 * 864e5)) : 0; };
// Neue Woche: der vorbereitete Plan rückt nach, die alte wandert zu den früheren und wird nie gelöscht. Nicht während eines Trainings aufrufen.
export function rollWeek() {
  const now = monday(trainDay()), s = state;
  if (s.weekOf === now) return false;
  if (!s.weekOf || s.weekOf > now) { s.weekOf = now; save(); return false; } // erster Start mit Wochen, oder die Uhr ging vor
  if (hasPlan(s.days)) s.weeks[s.weekOf] = s.days;
  s.days = s.weeks[now] || emptyWeek();
  delete s.weeks[now];
  s.folded = Object.fromEntries(Object.entries(s.folded).filter(([k]) => k >= now));
  if (s.undoPlan && (s.undoPlan.of || '') < now) s.undoPlan = null;
  s.weekOf = now; view = 0;
  if (programWeek(now)) continueProgram(now);
  save();
  return true;
}
// ---------------------------------------------------------------- Programm
// Ein Plan läuft über mindestens 8 Wochen. Jede neue Woche entsteht montags aus der letzten geplanten: mit allen Änderungen und den zuletzt
// benutzten Gewichten. Selbst geplante Wochen bleiben, wie sie sind. Nach Woche 8 läuft es weiter, bis man etwas anderes wählt.
export const PROGRAM_WEEKS = 8, EASE_WEEKS = 2;
export const programWeek = (start = weekStart()) => { const p = state.program; return p && start >= p.start ? Math.round((Date.parse(start) - Date.parse(p.start)) / (7 * 864e5)) + 1 : 0; };
export const easyWeek = (start = weekStart()) => { const n = programWeek(start); return !!state.program?.ease && n > 0 && n <= EASE_WEEKS; };
export function startProgram(name, ease = false, start = weekStart()) { update(s => { s.program = { name, start, weeks: PROGRAM_WEEKS, ease }; }); }
export function endProgram() { update(s => { s.program = null; }); }
// Trainingstage, mit denen das Programm eine Woche ohne Übungen füllt, aus der letzten geplanten. null, wenn es nichts zu füllen gibt.
function programDays(start) {
  const src = allPlanned().filter(w => w.of < start).at(-1), out = {};
  if (!src || Object.values(weekDays(start)).some(d => d.items.length)) return null;
  const grow = !easyWeek(start), more = x => { if (grow && x.ease) { x.sets = Math.min(30, Number(x.sets) + 1); delete x.ease; } return x; };
  for (const { key } of DAYS) {
    const d = JSON.parse(JSON.stringify(src.days[key])), ids = {};
    if (!d.items.length) continue;
    const items = d.items.map(old => {
      const it = more({ ...planned(old), uid: uid() }), used = state.log.findLast(l => l.uid === old.uid && l.exId === it.exId);
      ids[old.uid] = it.uid;
      return used && Number(used.weight) ? { ...it, weight: used.weight } : it;
    });
    const vals = d.vals && Object.fromEntries(Object.entries(d.vals).map(([g, m]) => [g, Object.fromEntries(Object.entries(m).filter(([id]) => ids[id]).map(([id, x]) => [ids[id], more(x)]))]));
    out[key] = { title: d.title, warmup: d.warmup, items, goal: d.goal, vals, askW: undefined, short: undefined };
  }
  return out;
}
// Legt eine Woche des Programms an. Gibt zurück, ob etwas dazukam.
export function continueProgram(start) {
  const days = programDays(start), to = weekDays(start);
  for (const key in days) Object.assign(to[key], days[key]);
  return !!days;
}
// Kommende Programmwoche, die noch nicht angelegt ist: so sähe sie nach heutigem Stand aus. Sonst null. Speichert nichts.
export function previewWeek(start = weekStart()) {
  const days = start > weekStart(0) && programWeek(start) ? programDays(start) : null;
  return days && Object.fromEntries(Object.entries(weekDays(start)).map(([key, d]) => [key, { ...d, ...days[key] }]));
}
export const shownDays = (start = weekStart()) => previewWeek(start) || weekDays(start);
// Vor der ersten Änderung an einer Vorschau die ganze Woche anlegen, sonst bliebe sie am Montag bis auf diese Änderung leer
export function keepPreview(start = weekStart()) { if (previewWeek(start)) { continueProgram(start); save(); } }
// Alle Wochen mit Übungen, älteste zuerst
const allPlanned = () => [...Object.entries(state.weeks).map(([of, days]) => ({ of, days })), { of: weekStart(0), days: state.days }].filter(w => Object.values(w.days).some(d => d.items.length)).sort((a, b) => (a.of < b.of ? -1 : 1));
// Jüngste Woche mit Inhalt vor start: { of, days } oder null
export function weekBefore(start = weekStart()) {
  const all = savedWeeks().map(of => ({ of, days: state.weeks[of] }));
  if (hasPlan(state.days)) all.push({ of: weekStart(0), days: state.days });
  return all.filter(w => w.of < start).sort((a, b) => (a.of < b.of ? -1 : 1)).at(-1) || null;
}
export function copyWeek(start = weekStart()) {
  if (programWeek(start) && continueProgram(start)) return save(); // im Programm: ohne Sport, mit den letzten Gewichten
  const src = weekBefore(start);
  if (!src || hasPlan(weekDays(start))) return; // nie etwas Geplantes überschreiben
  const to = weekDays(start), copy = JSON.parse(JSON.stringify(src.days));
  update(() => { for (const { key } of DAYS) { const d = copy[key]; to[key] = { title: d.title, warmup: d.warmup, goal: d.goal, sport: d.sport.map(a => ({ ...a, uid: uid() })), items: d.items.map(it => ({ ...planned(it), uid: uid() })) }; } });
}

// Zwei Tage tauschen ihren ganzen Inhalt, auch über Wochen hinweg. Ist einer leer, ist das ein Verschieben. a, b: { start, key }
export function swapDays(a, b) {
  keepPreview(a.start); keepPreview(b.start);
  const da = weekDays(a.start), db = weekDays(b.start), clear = d => ({ ...d, short: undefined, items: d.items.map(planned) }); // „nur heute“-Änderungen ziehen nicht mit
  update(() => { [da[a.key], db[b.key]] = [clear(db[b.key]), clear(da[a.key])]; });
}

// Ersetzt den Plan einer Woche (Startplan, Link, Coach, leeren). Sport bleibt stehen, der alte Plan lässt sich zurückholen.
// program: undefined = laufendes Programm bleibt, null = endet, sonst { name, ease } = beginnt in dieser Woche
export function setPlan(days, label, start = weekStart(), program) {
  // Beginnt ein neues Programm erst später, bleiben die Wochen des alten bis dahin stehen
  if (program) for (let n = 1; weekStart(n) < start; n++) keepPreview(weekStart(n));
  const to = weekDays(start);
  update(s => {
    if (Object.values(to).some(d => d.items.length)) s.undoPlan = { label, at: Date.now(), of: start, days: JSON.parse(JSON.stringify(to)), ...(program !== undefined && { program: s.program }) };
    if (program !== undefined) s.program = program && { name: program.name, start, weeks: PROGRAM_WEEKS, ease: !!program.ease };
    for (const { key } of DAYS) Object.assign(to[key], { title: 'Ruhetag', items: [], short: undefined, goal: undefined, vals: undefined, askW: undefined }, days[key]);
  });
}
export function undoPlan() {
  const to = weekDays(state.undoPlan.of || weekStart(0));
  update(s => { for (const { key } of DAYS) { const { title, items, warmup, goal, vals } = s.undoPlan.days[key]; Object.assign(to[key], { title, items, warmup, goal, vals, askW: undefined, short: undefined }); }
    if ('program' in s.undoPlan) s.program = s.undoPlan.program; s.undoPlan = null; });
}
// Übung nur für heute ersetzen. Schon geschaffte Sätze zählen mit: Von der neuen kommt nur noch der Rest.
// keep: Wiederholungen und Pause des Ziels für gleichwertigen Ersatz
export function swapToday(dayKey, itemUid, exId, weight, keep) {
  const items = state.days[dayKey].items, i = items.findIndex(x => x.uid === itemUid), it = items[i];
  if (!it) return;
  const now = shortSets(dayKey), n = now?.[itemUid], done = dayProgress(dayKey).done[i];
  const left = Math.max(1, Number(it.sets) - done), { swap, uid: _, ss, ...plan } = it, neu = newItem(exId);
  update(() => { Object.assign(it, neu, { uid: itemUid, sets: left, weight, warm: 0, ease: undefined, plain: undefined, ...keep, swap: swap || { ...plan, date: trainDay(), n } }); if (n) now[itemUid] = Math.max(1, n - done); });
}
// So steht die Übung wirklich im Plan, auch wenn sie heute getauscht ist
export const planned = it => { if (!it.swap) return it; const { date, n, ...old } = it.swap; return { ...it, ...old, swap: undefined }; };
// Getauschte Übungen zurücksetzen: eine bestimmte oder alle von früheren Tagen
export function unswap(itemUid) {
  const old = it => it.swap && (itemUid ? it.uid === itemUid : it.swap.date !== trainDay());
  let count = 0;
  for (const d of Object.values(state.days)) for (const it of d.items) if (old(it)) {
    if (d.short && it.swap.n) d.short.sets[it.uid] = it.swap.n;
    Object.assign(it, planned(it)); count++;
  }
  if (count) save();
  return count;
}
// Partner einer Übung im Supersatz (Position) oder -1. Nur direkte Nachbarn zählen, nach dem Umsortieren löst sich das Paar.
export function partner(items, i) {
  const g = items[i]?.ss;
  return !g ? -1 : items[i + 1]?.ss === g ? i + 1 : items[i - 1]?.ss === g ? i - 1 : -1;
}
export function reset() { state = defaultState(); save(); }
export function replace(s) { state = merge(s); save(); }

// ---------------------------------------------------------------- Sicherung
const BACKUP_TAG = 'fitnessapp-backup';
const KEYS = ['apiKey', 'geminiKey'];

// Alle Daten als Sicherungsobjekt. Schlüssel nur auf Wunsch.
export function makeBackup(appVersion, withKeys) {
  const data = JSON.parse(JSON.stringify(state));
  if (!withKeys) for (const k of KEYS) data.settings[k] = '';
  return { type: BACKUP_TAG, appVersion, createdAt: new Date().toISOString(), data };
}

// Liest eine Sicherung (neues Format oder alter direkter Export). Wirft bei ungültiger Datei.
export function parseBackup(text) {
  const raw = JSON.parse(text);
  const data = raw?.type === BACKUP_TAG ? raw.data : raw;
  if (!isObj(data) || !isObj(data.days)) throw new Error('Keine Sicherung dieser App');
  const items = Object.values(data.days).reduce((n, d) => n + (d?.items?.length || 0), 0);
  return {
    data, createdAt: raw?.createdAt || null, appVersion: raw?.appVersion || null,
    summary: { items, favs: (data.favs || []).length + (data.favSports || []).length, custom: (data.custom || []).length, log: (data.log || []).length, keys: KEYS.some(k => data.settings?.[k]) },
  };
}

// Sicherung einspielen. Schlüssel, die in der Datei fehlen, bleiben vom Gerät erhalten.
export function restoreBackup(data) {
  const keep = {};
  for (const k of KEYS) keep[k] = data.settings?.[k] || state.settings[k] || '';
  // Der Siri-Kanal steckt fest im Kurzbefehl auf diesem iPhone, also den vorhandenen behalten.
  if (state.settings.siriTopic) Object.assign(keep, { siriTopic: state.settings.siriTopic, siriOn: !!state.settings.siriOn });
  replace({ ...data, settings: { ...data.settings, ...keep, lastBackup: state.settings.lastBackup } });
}

export function markBackup() { update(s => { s.settings.lastBackup = new Date().toISOString(); }); }

export const isFav = id => state.favs.includes(id);
export function toggleFav(id) { update(s => { s.favs = s.favs.includes(id) ? s.favs.filter(x => x !== id) : [...s.favs, id]; }); }
export const isFavSport = id => state.favSports.includes(id);
export function toggleFavSport(id) { update(s => { s.favSports = s.favSports.includes(id) ? s.favSports.filter(x => x !== id) : [...s.favSports, id]; }); }
export function allExercises() { return [...EXERCISES, ...state.custom]; }
export function exById(id) { return allExercises().find(e => e.id === (MERGED[id] || id)); }
export function newItem(exId) {
  const ex = exById(exId);
  return { uid: uid(), exId, sets: 3, reps: '10', weight: 0, rest: 90, ...(ex?.defaults || {}), note: '' };
}

export const today = () => isoDate(new Date());
// Zugeklappte Tage bleiben zu. Der heutige geht von selbst auf, außer er wurde heute zugeklappt. Vergangene klappen zu, bis man sie öffnet.
export const isPast = date => date < trainDay();
export const isFolded = key => { const d = dayDate(key), at = state.folded[d]; return isPast(d) ? at !== '+' + today() : !!at && (d !== today() || at === today()); };
export const fold = (keys, on) => update(s => { for (const d of keys.map(k => dayDate(k))) if (on) s.folded[d] = today(); else if (isPast(d)) s.folded[d] = '+' + today(); else delete s.folded[d]; });
export function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function todayKey() {
  return DAYS[(new Date().getDay() + 6) % 7].key; // JS: 0 = Sonntag
}
// Sätze seit Beginn des Trainingstags. Der endet erst um 4 Uhr früh, damit ein Training über Mitternacht zusammenbleibt.
export const trainDay = () => isoDate(new Date(Date.now() - 4 * 3600e3));
export function setsToday() {
  const from = trainDay();
  return state.log.filter(l => l.date >= from);
}
// Heute gekürzt? Dann die Sätze je Übung (uid), sonst null
export const shortSets = dayKey => { const x = state.days[dayKey]?.short; return x?.date === trainDay() ? x.sets : null; };
// Übungen eines Tages, wie sie heute dran sind. Gekürzte Tage behalten alle Positionen, ausgelassene Übungen haben 0 Sätze.
export function todayItems(dayKey) {
  const { items } = state.days[dayKey], sets = shortSets(dayKey);
  return sets ? items.map(it => ({ ...it, sets: Math.min(Number(it.sets), sets[it.uid] ?? Number(it.sets)) })) : items;
}
export function setShort(dayKey, sets) { update(s => { s.days[dayKey].short = sets ? { date: trainDay(), sets } : undefined; }); }
// Heute erledigte Sätze je Übung eines Plantags: { done: [Anzahl je Übung], sets, total }
export function dayProgress(dayKey) {
  const items = todayItems(dayKey);
  const done = items.map(() => 0);
  const max = i => Number(items[i].sets) || 0;
  const rest = [];
  for (const l of setsToday()) {
    if (l.day && l.day !== dayKey) continue;
    const i = items.findIndex(it => it.uid === l.uid && it.exId === l.exId);
    if (i >= 0) { if (done[i] < max(i)) done[i]++; } else rest.push(l);
  }
  // Einträge ohne passende uid (ältere Version, Plan inzwischen geändert) über die Übung zuordnen.
  for (const l of rest) {
    const i = items.findIndex((it, j) => it.exId === l.exId && done[j] < max(j));
    if (i >= 0) done[i]++;
  }
  return { done, sets: done.reduce((a, b) => a + b, 0), total: items.reduce((n, _, i) => n + max(i), 0) };
}
// Heutige Sätze eines Plantags löschen. Alte Einträge ohne Tagesangabe gehören dazu, wenn die Übung im Plan steht.
export function resetToday(dayKey) {
  const ids = new Set(state.days[dayKey].items.map(it => it.exId));
  const gone = new Set(setsToday().filter(l => (l.day ? l.day === dayKey : ids.has(l.exId))));
  update(s => { s.log = s.log.filter(l => !gone.has(l)); });
}
// Verlauf einer Übung, neueste zuerst: [{ date, sets: [Einträge] }]
export function history(exId) {
  const days = new Map();
  for (const l of state.log) if (l.exId === exId) days.set(l.date, [...(days.get(l.date) || []), l]);
  return [...days].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([date, sets]) => ({ date, sets }));
}
// Das letzte Training dieser Übung vor heute
export function lastTime(exId) {
  const now = new Set(setsToday().map(l => l.date));
  now.add(today());
  return history(exId).find(d => !now.has(d.date)) || null;
}
// Eine Sicherung ist fällig, wenn es etwas zu verlieren gibt und die letzte über 14 Tage her ist (oder fehlt).
const DAY = 24 * 3600e3;
export function backupDue() {
  const s = state.settings;
  if (Date.now() < (s.backupLater || 0)) return false;
  if (!state.log.length && !state.custom.length && !state.favs.length && !state.favSports.length && !Object.values(state.days).some(d => d.items.length || d.sport.length)) return false;
  return !(Date.now() - Date.parse(s.lastBackup) < 14 * DAY);
}
// Heute erledigten Sport abhaken oder den Haken zurücknehmen
export const sportDone = a => state.sportLog.some(l => l.uid === a.uid && l.date === today());
export function toggleSportDone(a) {
  const on = sportDone(a);
  update(s => { if (on) s.sportLog = s.sportLog.filter(l => !(l.uid === a.uid && l.date === today())); else s.sportLog.push({ ...a, date: today() }); });
}
export function backupLater() { update(s => { s.settings.backupLater = Date.now() + 3 * DAY; }); }
export function lastLog(exId) {
  for (let i = state.log.length - 1; i >= 0; i--) if (state.log[i].exId === exId) return state.log[i];
  return null;
}

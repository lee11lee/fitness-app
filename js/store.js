// Zustand in localStorage. Alles bleibt auf dem Gerät.
import { EXERCISES, MERGED } from './exercises.js';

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

function defaultState() {
  const days = {};
  for (const d of DAYS) days[d.key] = { title: 'Ruhetag', items: [] };
  return {
    days,
    custom: [],            // eigene Übungen
    favs: [],              // Favoriten (Übungs-IDs)
    videos: {},            // exId -> eigener YouTube-Link
    log: [],               // { date, day, uid, exId, set, reps, weight } (day/uid erst ab v1.22.0)
    spoken: {},            // 'YYYY-MM-DD' -> [exId] (Audio-Intro schon gehört)
    profile: { goal: 'Muskelaufbau und allgemeine Fitness', level: 'Einsteiger bis Mittel', equipment: 'Fitnessstudio', limits: '' },
    settings: { provider: 'gemini', apiKey: '', geminiKey: '', geminiModel: 'gemini-flash-latest', geminiVoice: 'Kore', audioIntro: true, bgTimer: true, wakeLock: true },
    chat: [],
    gchat: [],
  };
}

let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    return merge(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

// Fehlende Felder mit Standardwerten auffüllen (auch für ältere Sicherungen).
function merge(s) {
  const d = defaultState();
  // Alter Beispielplan (bis v1.2) wird entfernt, solange er unverändert ist.
  const sample = { mo: 'goblet_squat,db_bench,db_row,rdl,plank', mi: 'bulgarian,db_ohp,lat_pulldown,hip_thrust,pallof', fr: 'leg_press,incline_db,cable_row,leg_curl,face_pull,dead_bug' };
  if (s.days && Object.entries(s.days).every(([k, v]) => (v.items || []).map(i => i.exId).join(',') === (sample[k] || ''))) s.days = d.days;
  return adopt({ ...d, ...s, days: { ...d.days, ...s.days }, profile: { ...d.profile, ...s.profile }, settings: { ...d.settings, ...s.settings } });
}
// Eigene Übungen, die es jetzt eingebaut gibt, zusammenführen: alle Verweise auf die eingebaute umschreiben.
function adopt(s) {
  if (!s.custom.some(ex => MERGED[ex.id])) return s;
  const to = id => MERGED[id] || id;
  for (const day of Object.values(s.days)) for (const it of day.items || []) it.exId = to(it.exId);
  for (const l of s.log) l.exId = to(l.exId);
  s.favs = [...new Set(s.favs.map(to))];
  for (const d in s.spoken) s.spoken[d] = [...new Set(s.spoken[d].map(to))];
  // Selbst gewähltes Video und Ausschnitt mitnehmen, wenn die eingebaute noch keins hat.
  for (const map of [s.videos, s.clips]) for (const id in map) if (MERGED[id]) { map[to(id)] ??= map[id]; delete map[id]; }
  s.custom = s.custom.filter(ex => !MERGED[ex.id]);
  return s;
}

export function get() { return state; }
export function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach(fn => fn(state));
}
export function update(fn) { fn(state); save(); }
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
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
  if (!data || typeof data !== 'object' || !data.days || typeof data.days !== 'object') throw new Error('Keine Sicherung dieser App');
  const items = Object.values(data.days).reduce((n, d) => n + (d?.items?.length || 0), 0);
  return {
    data, createdAt: raw?.createdAt || null, appVersion: raw?.appVersion || null,
    summary: { items, favs: (data.favs || []).length, custom: (data.custom || []).length, log: (data.log || []).length, keys: KEYS.some(k => data.settings?.[k]) },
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
export function allExercises() { return [...EXERCISES, ...state.custom]; }
export function exById(id) { return allExercises().find(e => e.id === (MERGED[id] || id)); }
export function newItem(exId) {
  const ex = exById(exId);
  return { uid: uid(), exId, sets: 3, reps: '10', weight: 0, rest: 90, ...(ex?.defaults || {}), note: '' };
}

export const today = () => isoDate(new Date());
function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function todayKey() {
  return DAYS[(new Date().getDay() + 6) % 7].key; // JS: 0 = Sonntag
}
// Sätze seit Beginn des Trainingstags. Der endet erst um 4 Uhr früh, damit ein Training über Mitternacht zusammenbleibt.
export function setsToday() {
  const from = isoDate(new Date(Date.now() - 4 * 3600e3));
  return state.log.filter(l => l.date >= from);
}
// Heute erledigte Sätze je Übung eines Plantags: { done: [Anzahl je Übung], sets, total }
export function dayProgress(dayKey) {
  const items = state.days[dayKey].items;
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
export function lastLog(exId) {
  for (let i = state.log.length - 1; i >= 0; i--) if (state.log[i].exId === exId) return state.log[i];
  return null;
}

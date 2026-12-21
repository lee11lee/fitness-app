// Zustand in localStorage. Alles bleibt auf dem Gerät.
import { EXERCISES } from './exercises.js';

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
    log: [],               // { date, exId, set, reps, weight }
    spoken: {},            // 'YYYY-MM-DD' -> [exId] (Audio-Intro schon gehört)
    profile: { goal: 'Muskelaufbau und allgemeine Fitness', level: 'Einsteiger bis Mittel', equipment: 'Fitnessstudio', limits: '' },
    settings: { provider: 'gemini', apiKey: '', geminiKey: '', geminiModel: 'gemini-flash-latest', voice: '', rate: 1.0, ttsEngine: 'gemini', geminiVoice: 'Kore', audioIntro: true, bgTimer: true, wakeLock: true },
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
    const s = JSON.parse(raw);
    const d = defaultState();
    // Alter Beispielplan (bis v1.2) wird entfernt, solange er unverändert ist.
    const sample = { mo: 'goblet_squat,db_bench,db_row,rdl,plank', mi: 'bulgarian,db_ohp,lat_pulldown,hip_thrust,pallof', fr: 'leg_press,incline_db,cable_row,leg_curl,face_pull,dead_bug' };
    if (s.days && Object.entries(s.days).every(([k, v]) => (v.items || []).map(i => i.exId).join(',') === (sample[k] || ''))) s.days = d.days;
    return { ...d, ...s, profile: { ...d.profile, ...s.profile }, settings: { ...d.settings, ...s.settings } };
  } catch {
    return defaultState();
  }
}

export function get() { return state; }
export function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach(fn => fn(state));
}
export function update(fn) { fn(state); save(); }
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function reset() { state = defaultState(); save(); }
export function replace(s) { state = { ...defaultState(), ...s }; save(); }

export const isFav = id => state.favs.includes(id);
export function toggleFav(id) { update(s => { s.favs = s.favs.includes(id) ? s.favs.filter(x => x !== id) : [...s.favs, id]; }); }
export function allExercises() { return [...EXERCISES, ...state.custom]; }
export function exById(id) { return allExercises().find(e => e.id === id); }
export function newItem(exId) {
  const ex = exById(exId);
  return { uid: uid(), exId, sets: 3, reps: '10', weight: 0, rest: 90, ...(ex?.defaults || {}), note: '' };
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function todayKey() {
  return DAYS[(new Date().getDay() + 6) % 7].key; // JS: 0 = Sonntag
}
export function lastLog(exId) {
  for (let i = state.log.length - 1; i >= 0; i--) if (state.log[i].exId === exId) return state.log[i];
  return null;
}

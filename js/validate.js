// Prüft alles, was von außen in den Speicher kommt: Sicherungsdateien, Plan-Links, Antworten vom Coach und Daten
// alter App-Versionen. Richtige Typen, sinnvolle Grenzen, keine Links mit Code. So kann eine kaputte Datei die App
// nicht lahmlegen. Neue Felder im Zustand hier eintragen.
import { MUSCLES, PATTERNS, GROUPS } from './exercises.js';
import { DAYS, isIsoDate } from './dates.js';

// ---------------------------------------------------------------- Bausteine
// Neue zufällige ID
export const uid = () => Math.random().toString(36).slice(2, 10);
// Einfaches Objekt, keine Liste und nicht null
export const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
// Objekt oder leeres Objekt
const object = value => (isObject(value) ? value : {});
// Liste oder leere Liste
const list = value => (Array.isArray(value) ? value : []);
// Gültige ID: nur Buchstaben, Ziffern, _ und -
const isId = value => typeof value === 'string' && /^[\w-]{1,64}$/.test(value);
// Gültige ID oder eine neue
const idOrNew = value => (isId(value) ? value : uid());
// Gültige IDs ohne Doppelte
const uniqueIds = value => [...new Set(list(value).filter(isId))];

// Text mit höchstens max Zeichen, sonst leer
function text(value, max = 4000) {
  if (typeof value === 'number') return String(value);
  return typeof value === 'string' ? value.slice(0, max) : '';
}
// Liste von Texten ohne leere Zeilen
const textLines = value => list(value).map(x => text(x)).filter(Boolean);

// Zahl zwischen min und max. Unlesbares wird zu fallback.
function number(value, fallback, min, max) {
  const n = typeof value === 'string' ? parseFloat(value.replace(',', '.')) : value;
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
// Wie number, auf ganze Zahlen gerundet
const integer = (...args) => Math.round(number(...args));

// Behält nur passende Einträge eines Objekts und wandelt ihre Werte um
const mapEntries = (value, keep, convert) => Object.fromEntries(
  Object.entries(object(value)).filter(([key, x]) => keep(key, x)).map(([key, x]) => [key, convert(x)]),
);

// ---------------------------------------------------------------- Links
// Video-ID aus einem YouTube-Link, sonst null
export function ytId(url) {
  return String(url || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/)?.[1] || null;
}
// Vollständiger Link zu einem YouTube-Video
export const ytUrl = id => 'https://www.youtube.com/watch?v=' + id;
// Nur echte Webadressen, sonst ''. „youtu.be/…“ ohne https:// wird ergänzt.
export function cleanUrl(value) {
  let url = text(value, 2000).trim();
  if (url && !/^[a-z][a-z\d+.-]*:/i.test(url) && ytId(url)) url = 'https://' + url;
  try {
    return /^https?:$/.test(new URL(url).protocol) ? url : '';
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------- Übungen
// Nur bekannte Muskelgruppen
const cleanMuscles = value => list(value).filter(m => Object.hasOwn(MUSCLES, m));

// Sätze, Wiederholungen, Gewicht und Pause einer Übung
export const cleanSets = d => ({
  sets: integer(d?.sets, 3, 1, 30),
  reps: text(d?.reps, 40) || '10',
  weight: number(d?.weight, 0, 0, 1000),
  rest: integer(d?.rest, 90, 0, 3600),
});

// Eigene Übung, von Hand oder vom Coach angelegt
export function cleanExercise(ex) {
  return {
    ...ex,
    custom: true,
    name: text(ex.name, 120) || 'Ohne Namen',
    en: text(ex.en, 120),
    equipment: text(ex.equipment, 200),
    level: text(ex.level, 40),
    pattern: typeof ex.pattern === 'string' && Object.hasOwn(PATTERNS, ex.pattern) ? ex.pattern : null,
    primary: cleanMuscles(ex.primary),
    secondary: cleanMuscles(ex.secondary),
    groups: list(ex.groups).filter(g => Object.hasOwn(GROUPS, g)),
    tense: text(ex.tense),
    back: text(ex.back),
    why: text(ex.why),
    setup: text(ex.setup),
    audio: text(ex.audio),
    steps: textLines(ex.steps),
    cues: textLines(ex.cues),
    mistakes: textLines(ex.mistakes),
    imageUrl: cleanUrl(ex.imageUrl),
    video: cleanUrl(ex.video),
    photo: typeof ex.photo === 'string' && /^[\w-]+$/.test(ex.photo) ? ex.photo : null,
    defaults: cleanSets(ex.defaults),
  };
}

// ---------------------------------------------------------------- Plan
// Sporteintrag im Plan: uid, Sportart, Minuten, Intensität 1 bis 3
export const cleanSport = a => ({ uid: idOrNew(a.uid), id: a.id, min: integer(a.min, 60, 5, 600), level: integer(a.level, 2, 1, 3) });

const cleanWarm = value => integer(value, 0, 0, 4); // Zahl der Aufwärmsätze

// Nur für heute getauscht: swap merkt sich Datum und die Übung, die eigentlich im Plan steht
function cleanSwap(swap) {
  if (!isId(swap?.exId) || !isIsoDate(swap.date)) return undefined;
  const n = swap.n === undefined ? undefined : integer(swap.n, 1, 1, 30);
  return { date: swap.date, n, exId: swap.exId, ...cleanSets(swap), note: text(swap.note, 500), warm: cleanWarm(swap.warm) };
}

// Wenig Zeit: so viele Sätze je Übung (uid) nur an diesem Datum, 0 = Übung fällt aus
function cleanShort(short) {
  if (!isObject(short?.sets) || !isIsoDate(short.date)) return undefined;
  return { date: short.date, sets: mapEntries(short.sets, isId, n => integer(n, 0, 0, 30)) };
}

// Trainingsziel eines Tages (js/goals.js)
const GOAL_KEYS = ['hyp', 'max', 'end', 'pow'];
// Bekanntes Trainingsziel oder keins
const cleanGoal = goal => (GOAL_KEYS.includes(goal) ? goal : undefined);
// Gemerkte Werte je Ziel: Ziel -> uid -> Sätze, 'own' = eigene Werte vor der ersten Auswahl
function cleanGoalValues(values) {
  if (!isObject(values)) return undefined;
  const cleanValues = x => ({ ...cleanSets(x), warm: cleanWarm(x.warm), ease: x.ease ? 1 : undefined });
  return mapEntries(
    values,
    (goal, items) => (goal === 'own' || cleanGoal(goal)) && isObject(items),
    items => mapEntries(items, (id, x) => isId(id) && isObject(x), cleanValues),
  );
}

// Übung im Plan. ss: gleicher Wert bei zwei Nachbarn = Supersatz, ease: Einstiegswochen, extra: kurzer Ausgleich, was: von der App eingesetzt statt dieser Übung, plain: vor der explosiven Variante
function cleanItem(it) {
  return {
    ...it,
    uid: idOrNew(it.uid),
    ...cleanSets(it),
    note: text(it.note, 500),
    warm: cleanWarm(it.warm),
    ss: isId(it.ss) ? it.ss : undefined,
    swap: cleanSwap(it.swap),
    ease: it.ease ? 1 : undefined,
    extra: it.extra ? 1 : undefined,
    was: isId(it.was) ? it.was : undefined,
    plain: isId(it.plain?.exId) ? { exId: it.plain.exId, weight: number(it.plain.weight, 0, 0, 1000) } : undefined,
  };
}

// Übungen eines Tages
const cleanItems = items => list(items).filter(it => isId(it?.exId)).map(cleanItem);
// Tag für dieses Datum umgestellt (js/adapt.js): full = eigentlicher Plan, fit = Wahl { bare: ohne Geräte, min: Minuten, 0 = alles }
function cleanFit({ full, fit }) {
  if (!isObject(fit) || !Array.isArray(full)) return {};
  return { full: cleanItems(full), fit: { bare: !!fit.bare, min: integer(fit.min, 0, 0, 240) } };
}

// Ein Tag im Wochenplan. warmup: Übungs-IDs zum Aufwärmen, mix: im Wechsel, also reihum je ein Satz
export const cleanDay = d => ({
  title: text(d.title, 80) || 'Ruhetag',
  sport: list(d.sport).filter(a => isId(a?.id)).map(cleanSport),
  warmup: uniqueIds(d.warmup).slice(0, 12),
  short: cleanShort(d.short),
  goal: cleanGoal(d.goal),
  vals: cleanGoalValues(d.vals),
  mix: d.mix ? true : undefined,
  items: cleanItems(d.items),
  ...cleanFit(d),
});

// Leerer Tag
const emptyDay = () => ({ title: 'Ruhetag', items: [], sport: [], warmup: [] });
// Leere Woche
export const emptyWeek = () => Object.fromEntries(DAYS.map(d => [d.key, emptyDay()]));

// Nur die Tage, die in den Daten stehen
function cleanDays(week) {
  const known = DAYS.filter(d => isObject(week[d.key]));
  return Object.fromEntries(known.map(({ key }) => [key, cleanDay(week[key])]));
}

// Laufendes Programm oder null
function cleanProgram(p) {
  if (!isObject(p) || !isIsoDate(p.start)) return null;
  return { name: text(p.name, 80) || 'Mein Plan', start: p.start, weeks: integer(p.weeks, 8, 8, 52), ease: !!p.ease };
}

// Planvorschlag vom Coach. Er enthält nur geänderte Tage, ohne Sport und Aufwärmen: Die bleiben beim Übernehmen stehen
function cleanProposal(p) {
  const days = Object.entries(cleanDays(object(p.days))).map(([key, { title, goal, items }]) => [key, { title, goal, items, add: p.days[key].add ? true : undefined }]);
  return {
    start: p.start,
    days: Object.fromEntries(days),
    summary: text(p.summary, 1000),
    once: !!p.once,
    date: isIsoDate(p.date) ? p.date : p.start,
    at: number(p.at, 0, 0, 1e14), // übernommen: undoPlan.at, darüber findet „Rückgängig“ ihn
    status: ['taken', 'discarded', 'undone'].includes(p.status) ? p.status : 'open',
  };
}

// Der vorherige Plan für „Zurückholen“
function cleanUndoPlan(value) {
  const undo = object(value);
  if (!isObject(undo.days)) return null;
  const cleanWeek = days => Object.fromEntries(DAYS.map(({ key }) => [key, cleanDay(object(object(days)[key]))]));
  return {
    label: text(undo.label, 60),
    at: number(undo.at, 0, 0, 1e14),
    of: isIsoDate(undo.of) ? undo.of : '',
    ...('program' in undo && { program: cleanProgram(undo.program) }),
    days: cleanWeek(undo.days),
    others: list(undo.others).filter(week => isIsoDate(week?.of)).map(week => ({ of: week.of, days: cleanWeek(week.days) })), // weitere Wochen derselben Änderung
  };
}

// ---------------------------------------------------------------- Verlauf, Profil, Einstellungen
// Eine Seite eines einseitigen Satzes
const cleanSide = side => ({ reps: text(side?.reps, 40), weight: number(side?.weight, 0, 0, 1000) });
// Ein Satz im Verlauf
const cleanLogEntry = l => ({
  ...l,
  id: idOrNew(l.id),
  reps: text(l.reps, 40),
  weight: number(l.weight, 0, 0, 1000),
  sides: l.sides?.L && l.sides.R ? { L: cleanSide(l.sides.L), R: cleanSide(l.sides.R) } : undefined, // links und rechts getrennt, siehe sides.js
  feel: [1, 2, 3].includes(l.feel) ? l.feel : undefined, // bis v1.96.0
  rpe: Number.isInteger(l.rpe) && l.rpe >= 1 && l.rpe <= 10 ? l.rpe : undefined,
});

// Videoausschnitt: Start und Ende in Sekunden oder ein gemerkter Fehlversuch
const isClip = c => /^[\w-]{11}$/.test(c?.v) && (c.fail || (Number.isFinite(c.s) && Number.isFinite(c.e)));

// Seit v1.46.0 sind mehrere Angaben wählbar: alte Sammeltexte in einzelne Häkchen übersetzen
const OLD_PROFILE = new Map([
  ['Muskelaufbau und allgemeine Fitness', 'Muskeln aufbauen; Fit und gesund bleiben'],
  ['Zu Hause: Kurzhanteln und Bank', 'Kurzhanteln; Hantelbank'],
  ['Zu Hause: Kurzhanteln, Bänder und Klimmzugstange', 'Kurzhanteln; Klimmzugstange; Widerstandsbänder'],
  ['Zu Hause: nur Widerstandsband', 'Widerstandsbänder'],
  ['Draußen: Klimmzugstange und Barren', 'Klimmzugstange; Barren'],
]);

const TEXT_SETTINGS = ['apiKey', 'geminiKey', 'geminiModel', 'geminiVoice', 'provider'];
// Einstellungen
function cleanSettings(value) {
  const settings = { ...object(value) };
  for (const key of TEXT_SETTINGS) if (key in settings) settings[key] = text(settings[key], 300);
  if ('expert' in settings) settings.expert = !!settings.expert;
  if ('sound' in settings) settings.sound = settings.sound !== false;
  if ('guided' in settings) settings.guided = !!settings.guided;
  if ('counterGear' in settings) settings.counterGear = !!settings.counterGear;
  if ('speechRate' in settings) settings.speechRate = number(settings.speechRate, 1, 1, 2);
  if (settings.siriTopic && !isId(settings.siriTopic)) delete settings.siriTopic;
  return settings;
}

// ---------------------------------------------------------------- Ganzer Zustand
// Prüft den ganzen Zustand, Unbekanntes und Kaputtes fällt weg
export function cleanState(value) {
  const s = { ...object(value) };
  const always = () => true;
  s.weekOf = isIsoDate(s.weekOf) ? s.weekOf : '';
  s.weeks = mapEntries(s.weeks, (start, week) => isIsoDate(start) && isObject(week), week => ({ ...emptyWeek(), ...cleanDays(week) }));
  s.days = cleanDays(object(s.days));
  s.undoPlan = cleanUndoPlan(s.undoPlan);
  s.program = cleanProgram(s.program);
  s.freeWeeks = list(s.freeWeeks).filter(isIsoDate);
  s.folded = mapEntries(s.folded, (date, mark) => isIsoDate(date) && isIsoDate(String(mark).replace('+', '')), mark => mark);
  s.custom = list(s.custom).filter(ex => isId(ex?.id)).map(cleanExercise);
  s.sports = list(s.sports).filter(x => isId(x?.id)).map(x => ({ id: x.id, name: text(x.name, 60) || 'Sport', muscles: cleanMuscles(x.muscles) }));
  s.sportLog = list(s.sportLog).filter(a => isId(a?.id) && isIsoDate(a.date)).map(a => ({ ...cleanSport(a), date: a.date }));
  s.favs = uniqueIds(s.favs);
  s.favSports = uniqueIds(s.favSports);
  s.log = list(s.log).filter(l => isId(l?.exId) && isIsoDate(l.date)).map(cleanLogEntry);
  s.videos = mapEntries(s.videos, (id, url) => isId(id) && cleanUrl(url), cleanUrl);
  if (s.clips) s.clips = mapEntries(s.clips, (id, clip) => isId(id) && isClip(clip), clip => clip);
  s.spoken = mapEntries(s.spoken, always, ids => list(ids).filter(isId));
  s.profile = mapEntries(s.profile, always, v => OLD_PROFILE.get(v) || text(v, 2000));
  s.settings = cleanSettings(s.settings);
  s.proposals = list(s.proposals).filter(p => isIsoDate(p?.start)).map(cleanProposal).filter(p => Object.keys(p.days).length);
  s.chat = list(s.chat).filter(m => m?.role && Array.isArray(m.content));
  s.gchat = list(s.gchat).filter(m => m?.role && Array.isArray(m.parts));
  return s;
}

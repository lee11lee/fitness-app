// Wochenplan als Link teilen. Der ganze Plan steckt hinter dem # und geht damit an keinen Server.
// Beim Öffnen gilt er als fremde Eingabe: alles läuft durch dieselbe Prüfung wie eine Sicherung.
import { get, exById, allExercises } from './store.js';
import { DAYS } from './dates.js';
import { weekDays } from './weeks.js';
import { fullItems, mainItems, planned } from './today.js';
import { uid, cleanDay, cleanExercise, ytId } from './validate.js';
import { startWeight } from './plans.js';

const MAX_LENGTH = 400000; // Zeichen nach dem Entpacken, gegen absichtlich riesige Links
const MAX_EXERCISES = 40; // je Tag
const MAX_CUSTOM = 60;

// ---------------------------------------------------------------- Packen und Entpacken
// Base64 in der Schreibweise, die in einem Link stehen darf
function toBase64(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// Gegenstück zu toBase64
const fromBase64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));

// Schickt Bytes durch einen Strom zum Packen oder Entpacken
async function pipe(bytes, stream) {
  const chunks = [];
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > MAX_LENGTH) {
      reader.cancel();
      throw new Error('zu groß');
    }
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

// ---------------------------------------------------------------- Teilen
// Kurze Schlüssel halten den Link kurz. Je Tag: t Titel, z Ziel, m im Wechsel, w Aufwärmen, i Übungen.
// Je Übung: x ID, s Sätze, r Wiederholungen, p Pause, a Aufwärmsätze, g Supersatz, k Gewicht, n Notiz
function packItem(it, personal) {
  const packed = { x: it.exId, s: it.sets, r: it.reps, p: it.rest, a: it.warm || undefined, g: it.ss };
  return personal ? { ...packed, k: it.weight, n: it.note || undefined } : packed;
}
// Link zur gezeigten Woche. personal: eigene Gewichte und Notizen mitschicken
export async function planUrl(personal) {
  const { custom, videos } = get();
  const week = weekDays();
  const used = new Set();
  const days = {};
  for (const { key } of DAYS) {
    const day = week[key];
    const items = mainItems({ items: fullItems(day) }).map(planned);
    if (!items.length) continue;
    days[key] = { t: day.title, z: day.goal, m: day.mix, w: day.warmup, i: items.map(it => packItem(it, personal)) };
    for (const id of [...items.map(it => it.exId), ...day.warmup]) used.add(id);
  }
  // Eigene Übungen reisen mit, sonst fehlten sie beim Empfänger
  const own = custom.filter(ex => used.has(ex.id)).map(ex => ({ ...ex, imageUrl: undefined, byCoach: undefined, video: videos[ex.id] || ex.video }));
  const raw = new TextEncoder().encode(JSON.stringify({ d: days, c: own.length ? own : undefined }));
  const code = 'CompressionStream' in window ? 'z' + toBase64(await pipe(raw, new CompressionStream('deflate-raw'))) : 'j' + toBase64(raw);
  return `${location.origin}${location.pathname}#plan=${code}`;
}

// ---------------------------------------------------------------- Öffnen
// Der Plan-Teil aus einem Link, null = keiner dabei
export const planCode = text => /#plan=([zj][\w-]+)/.exec(String(text || ''))?.[1] || null;

// Liest einen Plan: { days, custom, missing }. missing: Zahl unbekannter Übungen. Wirft, wenn der Link kaputt ist.
export async function readPlan(code) {
  if (code.length > MAX_LENGTH) throw new Error('zu groß');
  let bytes = fromBase64(code.slice(1));
  if (code[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  const data = JSON.parse(new TextDecoder().decode(bytes));
  const custom = readCustom(data.c);
  const find = id => exById(id) || custom.find(ex => ex.id === id);
  const days = {};
  let missing = 0;
  for (const { key } of DAYS) {
    const source = data.d?.[key];
    const items = (Array.isArray(source?.i) ? source.i : []).slice(0, MAX_EXERCISES);
    const known = items.filter(it => find(it?.x));
    missing += items.length - known.length;
    days[key] = readDay(source, known, find);
  }
  if (!Object.values(days).some(day => day.items.length)) throw new Error('leer');
  return { days, custom, missing };
}
// Mitgeschickte eigene Übungen, die hier noch fehlen
function readCustom(list) {
  const have = new Set(allExercises().map(ex => ex.id));
  return (Array.isArray(list) ? list : []).slice(0, MAX_CUSTOM)
    .filter(ex => typeof ex?.id === 'string' && /^c_\w{1,40}$/.test(ex.id) && !have.has(ex.id))
    .map(ex => {
      const clean = cleanExercise({ ...ex, imageUrl: '' });
      return { ...clean, video: ytId(clean.video) ? clean.video : '' };
    });
}
// Baut einen geprüften Tag aus den gepackten Übungen
function readDay(source, packedItems, find) {
  const unpack = it => ({ uid: uid(), exId: it.x, sets: it.s, reps: it.r, rest: it.p, warm: it.a, ss: it.g, weight: it.k ?? startWeight(find(it.x)), note: it.n });
  const { title, goal, mix, warmup, items } = cleanDay({ title: source?.t, goal: source?.z, mix: source?.m, warmup: source?.w, items: packedItems.map(unpack) });
  const hasItems = items.length > 0;
  return { title: hasItems ? title : 'Ruhetag', items, goal: hasItems ? goal : undefined, mix: hasItems ? mix : undefined, warmup: warmup.filter(find) };
}

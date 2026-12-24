// Wochenplan als Link teilen. Der ganze Plan steckt hinter dem # und geht damit an keinen Server.
// Beim Öffnen gilt er als fremde Eingabe: alles läuft durch dieselbe Prüfung wie eine Sicherung.
import { planned, get, weekDays, exById, allExercises, DAYS, uid, cleanDay, cleanExercise, ytId } from './store.js';
import { startWeight } from './plans.js';

const MAX = 400000; // Zeichen nach dem Entpacken, gegen absichtlich riesige Links
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pipe(bytes, stream) {
  const out = [], reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length; if (n > MAX) { reader.cancel(); throw new Error('zu groß'); }
    out.push(value);
  }
  return new Uint8Array(await new Blob(out).arrayBuffer());
}

// personal: eigene Gewichte und Notizen mitschicken
export async function planUrl(personal) {
  const s = get(), used = new Set(), days = {};
  for (const { key } of DAYS) {
    const d = weekDays()[key];
    if (!d.items.length) continue;
    days[key] = { t: d.title, z: d.goal, w: d.warmup, i: d.items.map(planned).map(it => { used.add(it.exId); return { x: it.exId, s: it.sets, r: it.reps, p: it.rest, a: it.warm || undefined, g: it.ss, ...(personal && { k: it.weight, n: it.note || undefined }) }; }) };
    d.warmup.forEach(id => used.add(id));
  }
  // Eigene Übungen reisen mit, sonst fehlten sie beim Empfänger
  const own = s.custom.filter(ex => used.has(ex.id)).map(({ imageUrl, byCoach, ...ex }) => ({ ...ex, video: s.videos[ex.id] || ex.video }));
  const raw = new TextEncoder().encode(JSON.stringify({ d: days, c: own.length ? own : undefined }));
  const code = 'CompressionStream' in window ? 'z' + b64(await pipe(raw, new CompressionStream('deflate-raw'))) : 'j' + b64(raw);
  return `${location.origin}${location.pathname}#plan=${code}`;
}
export const planCode = text => /#plan=([zj][\w-]+)/.exec(String(text || ''))?.[1] || null;

// Liest einen Plan: { days, custom, missing }. Wirft, wenn der Link kaputt ist.
export async function readPlan(code) {
  if (code.length > MAX) throw new Error('zu groß');
  let bytes = unb64(code.slice(1));
  if (code[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  const data = JSON.parse(new TextDecoder().decode(bytes));
  const have = new Set(allExercises().map(e => e.id));
  const custom = (Array.isArray(data.c) ? data.c : []).slice(0, 60).filter(ex => typeof ex?.id === 'string' && /^c_\w{1,40}$/.test(ex.id) && !have.has(ex.id))
    .map(ex => { const c = cleanExercise({ ...ex, id: ex.id, imageUrl: '' }); return { ...c, video: ytId(c.video) ? c.video : '' }; });
  const find = id => exById(id) || custom.find(ex => ex.id === id);
  const days = {};
  let missing = 0;
  for (const { key } of DAYS) {
    const src = data.d?.[key], items = (Array.isArray(src?.i) ? src.i : []).slice(0, 40);
    const known = items.filter(it => find(it?.x));
    missing += items.length - known.length;
    const day = cleanDay({ title: src?.t, goal: src?.z, warmup: src?.w, items: known.map(it => ({ uid: uid(), exId: it.x, sets: it.s, reps: it.r, rest: it.p, warm: it.a, ss: it.g, weight: it.k ?? startWeight(find(it.x)), note: it.n })) });
    days[key] = { title: day.items.length ? day.title : 'Ruhetag', items: day.items, goal: day.items.length ? day.goal : undefined, warmup: day.warmup.filter(find) };
  }
  if (!Object.values(days).some(d => d.items.length)) throw new Error('leer');
  return { days, custom, missing };
}

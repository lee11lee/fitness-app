// Lädt alle Bilder und das 3D-Modell im Hintergrund auf das Gerät, damit im Studio alles ohne Netz geht (rund 9 MB).
// Die Liste samt Prüfsummen kommt von GitHub: Es werden nur neue und geänderte Dateien geladen, und beim Hinzufügen
// von Bildern muss niemand eine Liste pflegen. Der Speicher bleibt über App-Versionen hinweg erhalten (siehe sw.js).
import { get } from './store.js';
import { imgUrls } from './exercises.js';

const TREE = 'https://api.github.com/repos/lee11lee/fitness-app/git/trees/main?recursive=1';
const CACHE = 'training-media';
const INDEX = 'media-index.json'; // { Pfad: Prüfsumme }, liegt im selben Speicher
const DONE = 'fitnessapp.offline'; // App-Version, für die zuletzt alles geladen war
const supported = 'caches' in window && 'serviceWorker' in navigator;

let run = null; // { done, total }
let failed = false;
const listeners = new Set();
export const onProgress = fn => listeners.add(fn);
const notify = () => listeners.forEach(fn => fn());
export const state = version => !supported ? 'none' : run ? 'run' : localStorage.getItem(DONE) === version ? 'done' : failed ? 'failed' : 'open';
export const progress = () => run;

export async function preload(version) {
  if (!supported || run || navigator.onLine === false) return;
  run = { done: 0, total: 0 }; failed = false; notify();
  try {
    const cache = await caches.open(CACHE);
    const abs = p => new URL(p, location.href.split(/[?#]/)[0]).href;
    const res = await fetch(TREE, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error('GitHub ' + res.status);
    const tree = await res.json();
    const want = Object.fromEntries(tree.tree.filter(f => f.type === 'blob' && /^(img|models)\/.*\.(jpe?g|png|webp|svg|json|bin)$/.test(f.path)).map(f => [f.path, f.sha.slice(0, 12)]));
    if (tree.truncated || !Object.keys(want).length) throw new Error('Dateiliste unvollständig');
    const index = await cache.match(abs(INDEX)).then(r => r?.json()).catch(() => null) || {};
    const have = new Set((await cache.keys()).map(r => r.url));
    for (const p of Object.keys(index)) if (!want[p]) { delete index[p]; await cache.delete(abs(p)); }
    const jobs = Object.keys(want).filter(p => index[p] !== want[p] || !have.has(abs(p)))
      .sort((a, b) => b.startsWith('models/') - a.startsWith('models/')) // Modell zuerst, es muss zum Code passen
      .map(p => ({ key: abs(p), url: `${abs(p)}?h=${want[p]}`, ok: () => { index[p] = want[p]; } })); // ?h= geht an sw.js und Browser-Speicher vorbei
    // Fotos eigener Übungen aus der freien Sammlung
    for (const ex of get().custom) if (ex.photo && !ex.imageUrl) for (const u of imgUrls(ex)) if (!have.has(u)) jobs.push({ key: u, url: u, optional: true });
    run.total = jobs.length; notify();
    const saveIndex = () => cache.put(abs(INDEX), new Response(JSON.stringify(index)));
    let bad = 0;
    const worker = async () => {
      for (let j; bad < 5 && (j = jobs.shift());) {
        try {
          const r = await fetch(j.url, { signal: AbortSignal.timeout(60000) });
          if (!r.ok) throw new Error(`${j.key}: ${r.status}`);
          await cache.put(j.key, r); j.ok?.();
        } catch (e) { if (!j.optional) { bad++; console.warn('Offline-Laden:', e); } }
        if (++run.done % 20 === 0) await saveIndex(); // nach einem Abbruch geht es hier weiter
        notify();
      }
    };
    await Promise.all([1, 2, 3, 4].map(worker));
    await saveIndex();
    if (bad) throw new Error('nicht alles geladen');
    localStorage.setItem(DONE, version);
  } catch (e) { failed = true; console.warn('Offline-Laden:', e); }
  run = null; notify();
}

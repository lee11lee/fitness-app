// Lädt alle Bilder und das 3D-Modell im Hintergrund auf das Gerät, damit im Studio alles ohne Netz geht (rund 9 MB).
// Die Liste samt Prüfsummen kommt von GitHub: Es werden nur neue und geänderte Dateien geladen, und beim Hinzufügen
// von Bildern muss niemand eine Liste pflegen. Der Speicher bleibt über App-Versionen hinweg erhalten (siehe sw.js).
import { get } from '../store.js';
import { imgUrls } from '../exercises.js';

const FILE_LIST = 'https://api.github.com/repos/lee11lee/fitness-app/git/trees/main?recursive=1';
const CACHE = 'training-media';
const INDEX = 'media-index.json'; // { Pfad: Prüfsumme }, liegt im selben Speicher
const DONE_KEY = 'fitnessapp.offline'; // App-Version, für die zuletzt alles geladen war
const PARALLEL = 4;
const MAX_FAILURES = 5; // danach abbrechen, dann stimmt etwas mit dem Netz nicht
const IS_SUPPORTED = 'caches' in window && 'serviceWorker' in navigator;

// Vollständige Adresse zu einem Pfad der App
const absolute = path => new URL(path, location.href.split(/[?#]/)[0]).href;

// Lädt die Dateien und meldet den Fortschritt an die Einstellungen
class OfflineLoader {
  #running = null; // { done, total }, solange geladen wird
  #failed = false;
  #listeners = new Set();

  // Ruft listener bei jedem Fortschritt auf
  onProgress(listener) {
    this.#listeners.add(listener);
  }
  // Meldet Fortschritt an alle Zuhörer
  #notify() {
    this.#listeners.forEach(listener => listener());
  }

  // { done, total } oder null, wenn gerade nichts lädt
  get progress() {
    return this.#running;
  }
  // 'none' (geht hier nicht), 'run', 'done', 'failed' oder 'open'
  state(version) {
    if (!IS_SUPPORTED) return 'none';
    if (this.#running) return 'run';
    if (localStorage.getItem(DONE_KEY) === version) return 'done';
    return this.#failed ? 'failed' : 'open';
  }

  // Lädt alles, was fehlt oder sich geändert hat
  async preload(version) {
    if (!IS_SUPPORTED || this.#running || navigator.onLine === false) return;
    this.#running = { done: 0, total: 0 };
    this.#failed = false;
    this.#notify();
    try {
      await this.#loadAll();
      localStorage.setItem(DONE_KEY, version);
    } catch (e) {
      this.#failed = true;
      console.warn('Offline-Laden:', e);
    }
    this.#running = null;
    this.#notify();
  }

  // Gleicht den Speicher mit der Liste von GitHub ab
  async #loadAll() {
    const cache = await caches.open(CACHE);
    const wanted = await fetchFileList();
    const index = await cache.match(absolute(INDEX)).then(response => response?.json()).catch(() => null) || {};
    const saveIndex = () => cache.put(absolute(INDEX), new Response(JSON.stringify(index)));
    for (const path of Object.keys(index)) {
      if (wanted[path]) continue;
      delete index[path];
      await cache.delete(absolute(path));
    }
    const jobs = await this.#missingFiles(cache, wanted, index);
    this.#running.total = jobs.length;
    this.#notify();

    let failures = 0;
    const worker = async () => {
      while (jobs.length && failures < MAX_FAILURES) {
        const job = jobs.shift();
        try {
          const response = await fetch(job.url, { signal: AbortSignal.timeout(60000) });
          if (!response.ok) throw new Error(`${job.key}: ${response.status}`);
          await cache.put(job.key, response);
          if (job.path) index[job.path] = wanted[job.path];
        } catch (e) {
          if (job.path) { // Fotos eigener Übungen dürfen fehlen
            failures++;
            console.warn('Offline-Laden:', e);
          }
        }
        if (++this.#running.done % 20 === 0) await saveIndex(); // nach einem Abbruch geht es hier weiter
        this.#notify();
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    await saveIndex();
    if (failures) throw new Error('nicht alles geladen');
  }

  // Was noch zu laden ist: [{ key: Adresse im Speicher, url: Adresse zum Laden, path: nur bei Dateien der App }]
  async #missingFiles(cache, wanted, index) {
    const have = new Set((await cache.keys()).map(request => request.url));
    const appFiles = Object.keys(wanted)
      .filter(path => index[path] !== wanted[path] || !have.has(absolute(path)))
      .sort((a, b) => b.startsWith('models/') - a.startsWith('models/')) // Modell zuerst, es muss zum Code passen
      .map(path => ({ path, key: absolute(path), url: `${absolute(path)}?h=${wanted[path]}` })); // ?h= geht an sw.js und Browser-Speicher vorbei
    const ownPhotos = get().custom.filter(ex => ex.photo && !ex.imageUrl).flatMap(imgUrls)
      .filter(url => !have.has(url)).map(url => ({ key: url, url }));
    return [...appFiles, ...ownPhotos];
  }
}

// { Pfad: Prüfsumme } aller Bilder und Modelle aus dem Repo
async function fetchFileList() {
  const response = await fetch(FILE_LIST, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error('GitHub ' + response.status);
  const { tree, truncated } = await response.json();
  const isMedia = file => file.type === 'blob' && /^(img|models)\/.*\.(jpe?g|png|webp|svg|json|bin)$/.test(file.path);
  const files = tree.filter(isMedia).map(file => [file.path, file.sha.slice(0, 12)]);
  if (truncated || !files.length) throw new Error('Dateiliste unvollständig');
  return Object.fromEntries(files);
}

export const offline = new OfflineLoader();

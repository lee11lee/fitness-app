// Versionen: nachsehen, ob es auf GitHub eine neuere gibt, und die App damit neu laden
import { APP_VERSION } from '../version.js';
import { toast } from '../ui/notify.js';
import { actions } from '../ui/actions.js';

const CHECK_EVERY = 3600e3; // beim Zurückkommen höchstens stündlich nachsehen
const TRY_KEY = 'updTry'; // letzter Versuch: { v: Version, t: Zeitpunkt, told: Hinweis gezeigt }
const TRY_PAUSE = 10 * 60e3;

// Knopf „Aktualisieren“ in der Kopfzeile
const refreshButton = () => document.querySelector('.gear.refresh');

// Prüft auf neue Versionen und lädt die App frisch
class AppUpdater {
  #checkedAt = 0;

  // Version auf GitHub, null = nicht erreichbar
  async remoteVersion() {
    try {
      const response = await fetch('version.json?t=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      return (await response.json()).version;
    } catch {
      return null;
    }
  }

  // Zeigt einen Hinweis, wenn es eine neuere Version gibt. Schutz gegen Schleifen: Hat ein Neuladen für dieselbe Version
  // schon nichts gebracht, kommt der Hinweis höchstens alle 10 Minuten wieder (dann ist GitHub sicher fertig).
  async check() {
    this.#checkedAt = Date.now();
    const version = await this.remoteVersion();
    if (document.querySelector('.toast.upd')) return;
    if (!version || version === APP_VERSION) return localStorage.removeItem(TRY_KEY);
    refreshButton()?.classList.add('has-update');
    const last = this.#lastTry();
    const isRecent = last?.v === version && Date.now() - last.t < TRY_PAUSE;
    if (!isRecent) return this.#offerUpdate(version);
    if (last.told) return;
    toast('Update wird noch bereitgestellt – in ein paar Minuten nochmal öffnen');
    localStorage.setItem(TRY_KEY, JSON.stringify({ ...last, told: true }));
  }
  // Prüft beim Zurückkehren in die App, aber nicht ständig
  checkIfDue() {
    if (Date.now() - this.#checkedAt > CHECK_EVERY) this.check();
  }
  // Letzter Versuch { v: Version, t: Zeitpunkt, told } oder null
  #lastTry() {
    try {
      return JSON.parse(localStorage.getItem(TRY_KEY) || 'null');
    } catch {
      return null;
    }
  }
  // Hinweis zum Antippen
  #offerUpdate(version) {
    const bar = document.createElement('div');
    bar.className = 'toast upd';
    bar.style.cursor = 'pointer';
    bar.textContent = `Neue Version ${version} verfügbar – tippen zum Aktualisieren`;
    bar.onclick = () => {
      localStorage.setItem(TRY_KEY, JSON.stringify({ v: version, t: Date.now() }));
      this.reload();
    };
    document.body.appendChild(bar);
  }

  // Lädt die App frisch. GitHub Pages schickt max-age=600: ohne cache:'reload' kämen JS-Dateien bis zu 10 Minuten aus dem
  // Browser-Cache, die alte Version bliebe aktiv und der Hinweis käme endlos wieder.
  async reload() {
    refreshButton()?.classList.add('spin');
    // Ohne Netz nichts löschen: Der Offline-Speicher wäre weg und die App bliebe bis zum nächsten Empfang leer.
    if (!(await this.remoteVersion())) {
      refreshButton()?.classList.remove('spin');
      return toast('Kein Internet. Die App läuft weiter mit der gespeicherten Version.');
    }
    toast('Lade neu…');
    try {
      await this.#clearCaches();
      await Promise.all(this.#appFiles().map(url => fetch(url, { cache: 'reload' }).catch(() => {})));
    } catch {}
    location.replace(location.pathname + '?v=' + Date.now() + location.hash);
  }
  // Unter lee11lee.github.io liegen auch andere Apps: nur die eigenen Speicher löschen, und die Bilder behalten
  async #clearCaches() {
    if ('serviceWorker' in navigator) await (await navigator.serviceWorker.getRegistration())?.unregister();
    if (!('caches' in window)) return;
    const own = (await caches.keys()).filter(key => key.startsWith('training-') && key !== 'training-media');
    await Promise.all(own.map(key => caches.delete(key)));
  }
  // Alle Dateien der App, die der Browser bisher geladen hat
  #appFiles() {
    const modules = [...document.querySelectorAll('script[type=module][src]')].map(script => script.getAttribute('src'));
    const loaded = performance.getEntriesByType('resource').map(entry => entry.name);
    const isOwnCode = url => url.startsWith(location.origin) && /\.(js|css)(\?|$)/.test(url);
    return [...new Set(['./', 'index.html', 'css/style.css', 'manifest.webmanifest', ...modules, ...loaded.filter(isOwnCode)])];
  }
}

export const updater = new AppUpdater();
actions.register({ 'force-reload': () => updater.reload() });

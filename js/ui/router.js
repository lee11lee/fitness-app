// Die fünf Reiter der App. Jeder Reiter ist eine Ansicht (View), der Router zeigt immer genau eine davon.
import { $title, $meta, $scroll } from './dom.js';
import { actions } from './actions.js';

// Grundgerüst einer Ansicht
export class View {
  title = '';

  // Kurze Angabe rechts in der Kopfzeile
  meta() {
    return '';
  }

  // Zeichnet den Inhalt nach #view
  render() {}

  // Nach dem Wechsel auf diesen Reiter
  onShow() {
    $scroll.scrollTo(0, 0);
  }
}

class Router {
  tab = 'plan';
  beforeRender = () => {}; // läuft vor jedem Zeichnen (app.js)
  #views = new Map();
  #goListeners = new Set();

  add(tab, view) {
    this.#views.set(tab, view);
  }

  // Reiter aus der Adresse (#chat) übernehmen, sonst bleibt es beim Plan
  startAt(tab) {
    if (this.#views.has(tab)) this.tab = tab;
  }

  // listener(neuer Reiter, bisheriger Reiter) läuft vor jedem Wechsel
  onGo(listener) {
    this.#goListeners.add(listener);
  }

  go(tab) {
    this.#goListeners.forEach(listener => listener(tab, this.tab));
    this.tab = tab;
    history.replaceState(null, '', '#' + tab);
    this.render();
    this.view.onShow();
  }

  get view() {
    return this.#views.get(this.tab);
  }

  render() {
    this.beforeRender();
    document.body.classList.toggle('tab-chat', this.tab === 'chat');
    $title.textContent = this.view.title;
    this.refreshMeta();
    document.querySelectorAll('nav.tabs button').forEach(button => {
      const active = button.dataset.tab === this.tab;
      button.classList.toggle('active', active);
      button.ariaCurrent = active ? 'page' : null;
    });
    this.view.render();
  }

  // Zeichnet neu, ohne dass die Seite springt
  renderInPlace() {
    const y = $scroll.scrollTop;
    this.render();
    $scroll.scrollTo(0, y);
  }

  refreshMeta() {
    $meta.textContent = this.view.meta();
  }
}

export const router = new Router();
actions.register({ go: data => router.go(data.tab) });

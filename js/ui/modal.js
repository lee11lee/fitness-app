// Das eine Fenster der App. Auf dem Handy ist es eine normale Seite im Dokument (body.modal-open), auf dem
// Computer liegt es über der Ansicht. Ein neues Fenster ersetzt das alte.
import { $modal, $scroll } from './dom.js';
import { esc } from '../format.js';
import { actions } from './actions.js';
import { design } from './design.js';

// Schmaler Bildschirm?
const isPhone = () => !matchMedia('(min-width: 800px)').matches;

// Design 2: Jede Überschrift bildet mit allem, was bis zur nächsten folgt, eine Farbfläche
function groupSections(box) {
  for (const heading of box.querySelectorAll(':scope > h3')) {
    const section = document.createElement('section');
    heading.before(section);
    section.append(heading);
    while (section.nextSibling && !['H3', 'SECTION'].includes(section.nextSibling.nodeName) && !section.nextSibling.classList?.contains('more')) section.append(section.nextSibling);
  }
}

// Öffnet, ersetzt und schließt das Fenster
class ModalWindow {
  #backWatcher = null; // Zurück-Taste unter Android
  #returnY = 0; // Scrollposition der Ansicht darunter
  #closeListeners = new Set();

  // Öffnet ein Fenster. title: reiner Text, html: Inhalt
  open(title, html) {
    $modal.innerHTML = `<div class="modal-bg" data-action="modal-bg"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="mh"><h2>${esc(title)}</h2><button data-action="close" aria-label="Schließen">✕</button></div>${html}</div></div>`;
    if (design() === 2) groupSections(this.find('.modal'));
    // Acht Wochen passen nicht nebeneinander: die gewählte in die Mitte holen
    this.find('.week-pick .on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    this.#watchBackButton();
    if (!isPhone()) {
      $scroll.style.overflow = 'hidden';
      return;
    }
    if (!document.body.classList.contains('modal-open')) {
      this.#returnY = $scroll.scrollTop;
      document.body.classList.add('modal-open');
    }
    $scroll.scrollTo(0, 0);
  }

  // Schließt es, auf dem Handy geht es an die alte Stelle zurück
  close() {
    this.#backWatcher?.destroy();
    this.#backWatcher = null;
    const wasPage = document.body.classList.contains('modal-open');
    $modal.innerHTML = '';
    $scroll.style.overflow = '';
    document.body.classList.remove('modal-open');
    this.#closeListeners.forEach(listener => listener());
    if (wasPage && isPhone()) $scroll.scrollTo(0, this.#returnY);
  }

  // listener nach jedem Schließen
  onClose(listener) {
    this.#closeListeners.add(listener);
  }

  // Ist gerade ein Fenster offen?
  get isOpen() {
    return !!$modal.firstChild;
  }

  // Erstes passendes Element im Fenster
  find(selector) {
    return $modal.querySelector(selector);
  }

  // Baut das offene Fenster neu auf und bleibt an derselben Stelle
  redraw(build) {
    const box = () => (isPhone() ? $scroll : this.find('.modal'));
    const y = box()?.scrollTop || 0;
    build();
    box()?.scrollTo(0, y);
  }

  // Android: Die Zurück-Taste schließt das Fenster statt die App (CloseWatcher kennt nur Chrome, iOS braucht es nicht)
  #watchBackButton() {
    if (!('CloseWatcher' in window) || this.#backWatcher) return;
    this.#backWatcher = new CloseWatcher();
    this.#backWatcher.onclose = () => {
      this.#backWatcher = null;
      this.close();
    };
  }
}

export const modal = new ModalWindow();

actions.register({
  close: () => modal.close(),
  'modal-bg': (data, element, event) => {
    if (event.target === element) modal.close(); // nur der Rand, nicht das Fenster selbst
  },
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modal.isOpen) modal.close();
});

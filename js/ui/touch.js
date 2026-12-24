// Alles rund ums Tippen: Klicks an die Aktionen verteilen, Drück-Feedback, Leistenhöhen und iOS-Tastatur
import { $scroll, isTyping } from './dom.js';
import { actions } from './actions.js';
import { router } from './router.js';

// Meldet alle Empfänger an, einmal beim Start
export function installTouch() {
  document.addEventListener('click', onClick);
  document.addEventListener('pointerdown', showPressed, { passive: true });
  document.addEventListener('touchstart', () => {}, { passive: true }); // aktiviert :active in iOS Safari
  document.addEventListener('focusout', () => setTimeout(resetDocumentScroll, 120));
  measureBars();
}

// Der eine Klick-Empfänger der App
function onClick(event) {
  const element = event.target.closest('[data-action],[data-tab]');
  if (!element) return;
  if (element.dataset.action) actions.run(element, event);
  else router.go(element.dataset.tab);
}

// Sichtbares Drück-Feedback: Element kurz einfärben, auch nach dem Loslassen noch einen Moment
function showPressed(event) {
  const element = event.target.closest?.('button, .btn, .lib-item, .ex-row');
  if (!element) return;
  const clear = () => element.classList.remove('pressed');
  element.classList.add('pressed');
  element.addEventListener('pointerup', () => setTimeout(clear, 160), { once: true });
  element.addEventListener('pointercancel', clear, { once: true });
  element.addEventListener('pointerleave', clear, { once: true });
}

// iOS schiebt für die Tastatur das ganze Dokument hoch und manchmal nicht zurück. Es scrollt sonst nie, also zurück auf 0.
function resetDocumentScroll() {
  if (!isTyping() && $scroll !== document.scrollingElement && window.scrollY) window.scrollTo(0, 0);
}

// Höhe der fixierten Leisten messen, damit der Inhalt direkt darunter beginnt.
// Höhe 0 = gerade ausgeblendet (Fenster offen): alten Wert behalten.
function measureBars() {
  const bars = { '--hdr-h': document.querySelector('header.top'), '--nav-h': document.querySelector('nav.tabs') };
  const measure = () => {
    for (const [name, bar] of Object.entries(bars)) {
      if (bar.offsetHeight) document.body.style.setProperty(name, bar.offsetHeight + 'px');
    }
  };
  measure();
  const observer = new ResizeObserver(measure);
  Object.values(bars).forEach(bar => observer.observe(bar));
}

// Zeilen mit data-swipe nach links wegwischen.
// Senkrecht scrollt der Browser weiter (touch-action: pan-y), der Sortiergriff bleibt unberührt.
import { followPointer } from './pointer.js';

const FAR = 0.4; // Anteil der Zeilenbreite, ab dem gelöscht wird
const FAST = 0.6; // Pixel je Millisekunde, ab da reicht auch ein kurzer Wisch
const SETTLE_MS = 170; // so lange gleitet die Zeile zurück oder hinaus (wie in style.css)

// onRemove(Zeile) wird erst gerufen, wenn weit genug gewischt und losgelassen wurde
export function installSwipe(root, onRemove) {
  root.addEventListener('pointerdown', start => {
    const row = start.target.closest?.('[data-swipe]');
    if (!row || start.button || !start.isPrimary || start.target.closest('.grip')) return;
    const startedAt = performance.now();
    const width = row.offsetWidth;
    let offset = 0; // immer 0 oder negativ
    let swiping = false;

    const stop = followPointer(start, {
      onMove(e) {
        const dx = e.clientX - start.clientX;
        const dy = Math.abs(e.clientY - start.clientY);
        if (!swiping) {
          if (dy > 12) return stop(); // der Finger will scrollen
          if (dx > -10 || -dx < dy * 1.5) return;
          swiping = true;
          row.classList.remove('pressed');
          row.classList.add('swiping');
          try {
            row.setPointerCapture(e.pointerId);
          } catch {} // der Finger ist schon wieder weg
        }
        offset = Math.min(0, dx);
        row.style.transform = `translateX(${offset}px)`;
        row.classList.toggle('armed', offset < -width * FAR);
      },
      onEnd(e) {
        if (!swiping) return;
        swallowNextClick();
        const isFast = offset < -70 && -offset / (performance.now() - startedAt) > FAST;
        const isRemoved = e.type === 'pointerup' && (offset < -width * FAR || isFast);
        row.classList.add('settle');
        row.style.transform = isRemoved ? 'translateX(-100%)' : '';
        setTimeout(() => {
          if (isRemoved) onRemove(row);
          else row.classList.remove('swiping', 'settle', 'armed');
        }, SETTLE_MS);
      },
    });
  });
}

// Der Tipp, der nach dem Wischen ankommt, soll die Übung nicht öffnen
function swallowNextClick() {
  const swallow = click => {
    click.stopPropagation();
    click.preventDefault();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', swallow, true), 80);
}

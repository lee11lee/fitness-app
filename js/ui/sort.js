// Übungen eines Tages am Griff (.grip) ziehen oder mit den Pfeiltasten verschieben.
// Zeiger-Ereignisse statt HTML-Drag-and-drop, das es auf dem Handy nicht gibt.
import { followPointer } from './pointer.js';

const EDGE = 110; // Abstand zum Rand in Pixeln, ab dem mitgescrollt wird
const OVERSHOOT = 8; // so weit darf eine Zeile über das Ende der Liste hinaus

// onMove(Tag, von, nach) wird erst beim Loslassen gerufen
export function installSort(root, onMove) {
  root.addEventListener('pointerdown', e => {
    const grip = e.target.closest?.('.grip');
    if (!grip || e.button) return;
    e.preventDefault();
    new DragSession(grip, e, onMove);
  });
  // Mit Tastatur oder Schalter: Griff anwählen, dann Pfeil hoch oder runter
  root.addEventListener('keydown', e => {
    const grip = e.target.closest?.('.grip');
    const direction = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!grip || !direction) return;
    e.preventDefault();
    const { day, i } = grip.dataset;
    const to = Number(i) + direction;
    const gripAt = index => root.querySelector(`.grip[data-day="${day}"][data-i="${index}"]`);
    if (!gripAt(to)) return;
    onMove(day, Number(i), to);
    gripAt(to)?.focus(); // die Liste ist neu gezeichnet
  });
}

// Eine Zeile wird gerade gezogen, vom Anfassen bis zum Loslassen
class DragSession {
  #scroller = document.getElementById('scroll') || document.scrollingElement; // der scrollende Bereich
  #onMove;
  #day;
  #row;
  #rows; // alle verschiebbaren Zeilen des Tages
  #boxes; // ihre Lage beim Anfassen: { top, height }
  #from;
  #to;
  #step; // Zeilenhöhe samt Abstand
  #startY;
  #startScroll;
  #y; // aktuelle Höhe des Fingers im Fenster
  #frame = 0;

  constructor(grip, event, onMove) {
    this.#onMove = onMove;
    this.#day = grip.dataset.day;
    this.#row = grip.closest('.ex-row');
    this.#rows = [...this.#row.parentElement.querySelectorAll('.ex-row[data-uid]')].filter(row => row.querySelector('.grip'));
    this.#boxes = this.#rows.map(row => {
      const { top, height } = row.getBoundingClientRect();
      return { top: top + this.#scroller.scrollTop, height };
    });
    this.#from = this.#to = this.#rows.indexOf(this.#row);
    this.#step = this.#boxes[this.#from].height + (parseFloat(getComputedStyle(this.#row).marginTop) || 0);
    this.#startY = this.#y = event.clientY;
    this.#startScroll = this.#scroller.scrollTop;
    try {
      grip.setPointerCapture(event.pointerId);
    } catch {} // der Finger ist schon wieder weg
    this.#row.classList.add('drag');
    document.body.classList.add('sorting');
    this.#frame = requestAnimationFrame(this.#autoScroll);
    followPointer(event, {
      onMove: ({ clientY }) => {
        this.#y = clientY;
        this.#place();
      },
      onEnd: ({ type }) => this.#finish(type === 'pointerup'),
    });
  }

  // Verschiebt die gezogene Zeile und lässt die anderen Platz machen
  #place() {
    const box = this.#boxes[this.#from];
    const first = this.#boxes[0];
    const last = this.#boxes.at(-1);
    const highest = first.top - box.top - OVERSHOOT;
    const lowest = last.top + last.height - box.top - box.height + OVERSHOOT;
    const moved = this.#y + this.#scroller.scrollTop - this.#startY - this.#startScroll;
    const offset = Math.min(lowest, Math.max(highest, moved));
    this.#to = this.#targetFor(box.top + box.height / 2 + offset);
    this.#rows.forEach((row, i) => {
      let shift = 0;
      if (i === this.#from) shift = offset;
      else if (i > this.#from && i <= this.#to) shift = -this.#step;
      else if (i < this.#from && i >= this.#to) shift = this.#step;
      row.style.transform = shift || i === this.#from ? `translateY(${shift}px)` : '';
    });
  }
  // Ziel: so viele Nachbarn weiter, wie die Mitte der gezogenen Zeile überquert hat
  #targetFor(middle) {
    const middleOf = i => this.#boxes[i].top + this.#boxes[i].height / 2;
    let to = this.#from;
    while (to < this.#rows.length - 1 && middle > middleOf(to + 1)) to++;
    if (to > this.#from) return to;
    while (to > 0 && middle < middleOf(to - 1)) to--;
    return to;
  }
  // Am Rand mitscrollen, solange der Finger dort bleibt. Nur in die Richtung, in die gezogen wurde:
  // Eine Zeile nah am Rand soll nicht schon beim Anfassen losrollen.
  #autoScroll = () => {
    const moved = this.#y - this.#startY;
    const bottom = innerHeight - EDGE;
    let speed = 0;
    if (this.#y < EDGE && moved < -20) speed = this.#y - EDGE;
    else if (this.#y > bottom && moved > 20) speed = this.#y - bottom;
    if (speed) {
      this.#scroller.scrollBy(0, speed / 8);
      this.#place();
    }
    this.#frame = requestAnimationFrame(this.#autoScroll);
  };

  // Losgelassen (isDropped) oder abgebrochen
  #finish(isDropped) {
    cancelAnimationFrame(this.#frame);
    this.#row.classList.remove('drag');
    document.body.classList.remove('sorting');
    this.#rows.forEach(row => {
      row.style.transform = '';
    });
    if (isDropped && this.#to !== this.#from) this.#onMove(this.#day, this.#from, this.#to);
  }
}

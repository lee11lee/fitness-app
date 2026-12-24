// Übungen eines Tages am Griff (.grip) ziehen. onMove(Tag, von, nach) wird erst beim Loslassen gerufen.
// Zeiger-Ereignisse statt HTML-Drag-and-drop, das es auf dem Handy nicht gibt.
export function installSort(root, onMove) {
  const scroller = document.getElementById('scroll') || document.scrollingElement; // der scrollende Bereich
  root.addEventListener('pointerdown', e => {
    const grip = e.target.closest?.('.grip');
    if (!grip || e.button) return;
    e.preventDefault();
    const row = grip.closest('.ex-row'), rows = [...row.parentElement.querySelectorAll('.ex-row[data-uid]')].filter(r => r.querySelector('.grip'));
    const from = rows.indexOf(row), box = rows.map(r => { const b = r.getBoundingClientRect(); return { top: b.top + scroller.scrollTop, h: b.height }; });
    const step = box[from].h + (parseFloat(getComputedStyle(row).marginTop) || 0); // Zeilenhöhe samt Abstand
    const startY = e.clientY + scroller.scrollTop;
    let to = from, y = e.clientY, frame = 0;
    try { grip.setPointerCapture(e.pointerId); } catch { }
    row.classList.add('drag'); document.body.classList.add('sorting');
    const place = () => {
      const dy = Math.min(box.at(-1).top + box.at(-1).h - box[from].top - box[from].h + 8, Math.max(box[0].top - box[from].top - 8, y + scroller.scrollTop - startY));
      const mid = box[from].top + box[from].h / 2 + dy;
      // Ziel: so viele Nachbarn, wie die Mitte der gezogenen Zeile überquert hat
      to = from;
      while (to < rows.length - 1 && mid > box[to + 1].top + box[to + 1].h / 2) to++;
      while (to > 0 && to <= from && mid < box[to - 1].top + box[to - 1].h / 2) to--;
      rows.forEach((r, i) => { r.style.transform = i === from ? `translateY(${dy}px)` : i > from && i <= to ? `translateY(${-step}px)` : i < from && i >= to ? `translateY(${step}px)` : ''; });
    };
    // Am Rand mitscrollen, solange der Finger dort bleibt. Nur in die Richtung, in die gezogen wurde:
    // Eine Zeile nah am Rand soll nicht schon beim Anfassen losrollen.
    const loop = () => {
      const edge = 110, moved = y - e.clientY, v = y < edge && moved < -20 ? y - edge : y > innerHeight - edge && moved > 20 ? y - innerHeight + edge : 0;
      if (v) { scroller.scrollBy(0, v / 8); place(); }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const move = ev => { if (ev.pointerId === e.pointerId) { y = ev.clientY; place(); } };
    const end = ev => {
      if (ev.pointerId !== e.pointerId) return;
      cancelAnimationFrame(frame);
      for (const [t, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) window.removeEventListener(t, f);
      row.classList.remove('drag'); document.body.classList.remove('sorting');
      rows.forEach(r => { r.style.transform = ''; });
      if (ev.type === 'pointerup' && to !== from) onMove(grip.dataset.day, from, to);
    };
    for (const [t, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) window.addEventListener(t, f);
  });
  // Mit Tastatur oder Schalter: Griff anwählen, dann Pfeil hoch oder runter
  root.addEventListener('keydown', e => {
    const grip = e.target.closest?.('.grip'), dir = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!grip || !dir) return;
    e.preventDefault();
    const { day, i } = grip.dataset, to = +i + dir;
    if (!root.querySelector(`.grip[data-day="${day}"][data-i="${to}"]`)) return;
    onMove(day, +i, to);
    root.querySelector(`.grip[data-day="${day}"][data-i="${to}"]`)?.focus();
  });
}

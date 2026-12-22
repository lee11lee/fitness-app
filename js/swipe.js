// Zeilen mit data-swipe nach links wegwischen. onRemove(Zeile) wird erst gerufen, wenn weit genug gewischt und losgelassen wurde.
// Senkrecht scrollt der Browser weiter (touch-action: pan-y), der Sortiergriff bleibt unberührt.
export function installSwipe(root, onRemove) {
  root.addEventListener('pointerdown', e => {
    const row = e.target.closest?.('[data-swipe]');
    if (!row || e.button || !e.isPrimary || e.target.closest('.grip')) return;
    const x0 = e.clientX, y0 = e.clientY, t0 = performance.now(), width = row.offsetWidth;
    let dx = 0, on = false;
    const armed = () => dx < -width * 0.4 || (dx < -70 && -dx / (performance.now() - t0) > 0.6); // weit oder schnell
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return;
      dx = ev.clientX - x0;
      if (!on) {
        if (Math.abs(ev.clientY - y0) > 12) return stop();
        if (dx > -10 || -dx < Math.abs(ev.clientY - y0) * 1.5) return;
        on = true;
        row.classList.remove('pressed'); row.classList.add('swiping');
        try { row.setPointerCapture(e.pointerId); } catch { }
      }
      dx = Math.min(0, dx);
      row.style.transform = `translateX(${dx}px)`;
      row.classList.toggle('armed', dx < -width * 0.4);
    };
    const stop = () => { for (const [t, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) window.removeEventListener(t, f); };
    const end = ev => {
      if (ev.pointerId !== e.pointerId) return;
      stop();
      if (!on) return;
      // Der Tipp, der nach dem Wischen ankommt, soll die Übung nicht öffnen
      const eat = c => { c.stopPropagation(); c.preventDefault(); };
      window.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', eat, true), 80);
      const go = ev.type === 'pointerup' && armed();
      row.classList.add('settle');
      row.style.transform = go ? 'translateX(-100%)' : '';
      setTimeout(() => { if (go) onRemove(row); else row.classList.remove('swiping', 'settle', 'armed'); }, 170);
    };
    for (const [t, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) window.addEventListener(t, f);
  });
}

// Verfolgt einen Finger oder die Maus vom Antippen bis zum Loslassen, auch außerhalb des Elements

// start: das pointerdown-Ereignis. onEnd bekommt pointerup oder pointercancel. Liefert eine Funktion, die vorzeitig aufhört
export function followPointer(start, { onMove, onEnd }) {
  const isSame = e => e.pointerId === start.pointerId;
  const move = e => {
    if (isSame(e)) onMove(e);
  };
  const end = e => {
    if (!isSame(e)) return;
    stop();
    onEnd(e);
  };
  const events = { pointermove: move, pointerup: end, pointercancel: end };
  const stop = () => {
    for (const [type, handler] of Object.entries(events)) window.removeEventListener(type, handler);
  };
  for (const [type, handler] of Object.entries(events)) window.addEventListener(type, handler);
  return stop;
}

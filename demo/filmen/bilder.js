// Macht aus der Kamera oder einem Video eine Reihe kleiner Einzelbilder: [{ t: Sekunden, url: 'data:image/jpeg…' }].
// Gemini sähe von einem Video nur ein Bild pro Sekunde. So bestimmen wir die Bildrate selbst, das Format des iPhones
// (HEVC, MOV) spielt keine Rolle, und das Video verlässt das Handy nicht.
export const MAX_S = 20;
const MAX_FRAMES = 60, FPS = 5, SIDE = 768;

function grabber(video) {
  const k = Math.min(1, SIDE / Math.max(video.videoWidth, video.videoHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(video.videoWidth * k); c.height = Math.round(video.videoHeight * k);
  const g = c.getContext('2d');
  return () => { g.drawImage(video, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.7); };
}
const rate = seconds => Math.min(FPS, MAX_FRAMES / seconds);
const once = (el, ev, ms, msg) => new Promise((ok, no) => {
  const end = f => { clearTimeout(t); el.removeEventListener(ev, good); el.removeEventListener('error', bad); f(); };
  const good = () => end(ok), bad = () => end(() => no(new Error('Dieses Video lässt sich hier nicht öffnen.')));
  const t = setTimeout(() => end(() => no(new Error(msg))), ms);
  el.addEventListener(ev, good); el.addEventListener('error', bad);
});

export async function openCamera(facingMode) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Dieser Browser gibt die Kamera nicht frei. Öffne die Seite in Safari.');
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch (e) {
    throw new Error(e.name === 'NotAllowedError' ? 'Die Kamera ist nicht erlaubt. Tippe nochmal auf „Jetzt filmen“ und wähle „Allow“.'
      : e.name === 'NotFoundError' ? 'Keine Kamera gefunden.' : `Die Kamera startet nicht (${e.message || e.name}).`);
  }
}

// Nimmt aus dem laufenden Kamerabild auf, bis die Zeit um ist oder signal.stop gesetzt wird.
export function filmLive(video, seconds, signal, onTime) {
  return new Promise((ok, no) => {
    const grab = grabber(video), gap = 1000 / rate(seconds), t0 = performance.now(), out = [];
    const timer = setInterval(() => {
      const ms = performance.now() - t0;
      if (signal.cancel) { clearInterval(timer); return ok([]); }
      if (signal.stop || ms >= seconds * 1000) { clearInterval(timer); return ok(out); }
      if (!video.srcObject?.active || document.hidden) { clearInterval(timer); return no(new Error('Die Aufnahme wurde unterbrochen. Lass die Seite beim Filmen offen.')); }
      onTime(seconds - ms / 1000);
      if (ms >= out.length * gap) out.push({ t: ms / 1000, url: grab() });
    }, 40);
  });
}

// Holt Einzelbilder aus einer Videodatei, höchstens MAX_S Sekunden ab start.
export async function fromVideo(video, start, onProgress) {
  video.pause();
  if (!video.videoWidth || !Number.isFinite(video.duration)) throw new Error('Dieses Video lässt sich hier nicht auswerten.');
  const len = Math.min(MAX_S, video.duration - start), fps = rate(len), n = Math.max(1, Math.floor(len * fps));
  const grab = grabber(video), out = [];
  for (let i = 0; i < n; i++) {
    const t = i / fps, seeked = once(video, 'seeked', 8000, 'Das Video lädt nicht weiter. Versuch es mit einem kürzeren Clip.');
    video.currentTime = start + t + 0.01; // nie genau die aktuelle Stelle, sonst meldet Safari kein „seeked“
    await seeked;
    out.push({ t, url: grab() });
    onProgress((i + 1) / n);
  }
  return out;
}

// Safari zeigt und liefert Videobilder erst, nachdem das Video einmal gespielt hat.
export async function loadVideo(video, file) {
  const ready = once(video, 'loadeddata', 20000, 'Das Video lädt nicht. Versuch es mit einem kürzeren Clip.');
  video.src = URL.createObjectURL(file);
  video.load();
  video.play().then(() => video.pause()).catch(() => { });
  await ready;
}

// Animation im Stil der Körperkarte: Das Muskelbild (img/anatomy, js-rich-body-highlighter, MIT) wird in
// Teile geschnitten (Rumpf, Oberarme, Unterarme, Oberschenkel, Unterschenkel) und wie eine Gliederpuppe bewegt.
// Gelenke werden per Zwei-Gelenk-IK direkt im Bild gelöst, damit Hände und Füße genau an Stange und Boden bleiben.
import { PATHS, VIEWBOX } from './bodypaths.js';
import { bodyMapFor } from './anatomy.js';

const IMG_W = 1365, IMG_H = 2048, MID = 683;
const VB = VIEWBOX.split(' ').map(Number), K = IMG_W / VB[2];
const mirror = pts => pts.map(([x, y]) => [2 * MID - x, y]);

// Gelenke und Schnittlinien (Bildpixel, Bild-links = Index 0). Vorder- und Rückbild sind deckungsgleich.
const J = {
  sh: [440, 505], el: [395, 738], palm: [330, 1060],
  hip: [585, 1000], kn: [540, 1390], an: [552, 1890],
};
const POLY = {
  ua: [[345, 450], [398, 390], [447, 388], [457, 432], [472, 520], [482, 600], [480, 700], [455, 752], [318, 752], [330, 560]],
  fa: [[318, 722], [452, 728], [458, 800], [415, 990], [400, 1210], [230, 1215], [150, 1060], [270, 975], [300, 760]],
  th: [[452, 880], [600, 930], [683, 990], [683, 1060], [640, 1300], [620, 1420], [470, 1420], [440, 1200], [440, 980]],
  sh: [[466, 1380], [624, 1380], [630, 1600], [600, 1830], [640, 1990], [470, 1995], [490, 1830], [455, 1600]],
};
const SIDES = [0, 1].map(i => {
  const f = i ? mirror : p => p;
  return { J: Object.fromEntries(Object.entries(J).map(([k, v]) => [k, f([v])[0]])), POLY: Object.fromEntries(Object.entries(POLY).map(([k, v]) => [k, f(v)])) };
});

function loadImg(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
}
const canvas = (w = IMG_W, h = IMG_H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); };

// Bild mit eingefärbten Muskeln (Hauptmuskel kräftig, Hilfsmuskel schwächer)
function tinted(im, view, level, accent) {
  const c = canvas(), x = c.getContext('2d');
  x.drawImage(im, 0, 0);
  x.save(); x.globalCompositeOperation = 'source-atop';
  for (const [id, { t, d }] of Object.entries(PATHS[view])) {
    const l = level[id]; if (!l) continue;
    x.save(); x.scale(K, K); x.translate(t[0], t[1]);
    x.globalAlpha = l === 2 ? 0.85 : 0.45; x.fillStyle = accent;
    x.globalCompositeOperation = 'color';
    x.fill(new Path2D(d));
    x.globalCompositeOperation = 'soft-light'; x.globalAlpha = l === 2 ? 0.5 : 0.25;
    x.fill(new Path2D(d));
    x.restore();
  }
  x.restore();
  return c;
}

function cutPieces(src) {
  const pieces = { body: canvas() };
  const b = pieces.body.getContext('2d');
  b.drawImage(src, 0, 0);
  b.globalCompositeOperation = 'destination-out';
  SIDES.forEach((S, i) => {
    for (const k of ['ua', 'fa', 'th', 'sh']) {
      const c = canvas(), x = c.getContext('2d');
      poly(x, S.POLY[k]); x.clip(); x.drawImage(src, 0, 0);
      pieces[k + i] = c;
      poly(b, S.POLY[k]); b.fill(); if (k === 'ua' || k === 'fa') { b.lineWidth = 18; b.lineJoin = 'round'; b.stroke(); }
    }
  });
  return pieces;
}

function ik2(a, t, l1, l2, poleSign) {
  const dx = t[0] - a[0], dy = t[1] - a[1];
  const d = Math.max(Math.abs(l1 - l2) + 1, Math.min(l1 + l2 - 0.5, Math.hypot(dx, dy)));
  const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  return [a[0] + ux * x - uy * h * poleSign, a[1] + uy * x + ux * h * poleSign];
}
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// Teil so zeichnen, dass seine Ruhe-Strecke (p0→p1) auf die neue Strecke (q0→q1) fällt
function drawPiece(ctx, img, p0, p1, q0, q1, stretch = false) {
  const r = ang(q0, q1) - ang(p0, p1);
  const s = stretch ? dist(q0, q1) / dist(p0, p1) : 1;
  ctx.save();
  ctx.translate(q0[0], q0[1]); ctx.rotate(ang(q0, q1));
  ctx.scale(s, 1);
  ctx.rotate(-ang(p0, p1));
  ctx.translate(-p0[0], -p0[1]);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
  void r;
}

// Szenen: liefern pro Zeitpunkt die Bildpositionen von Schultern, Händen, Hüften, Füßen (+ Stange)
const PX = 1100; // Bildpixel pro Meter
export const SCENES = {
  pullup: { view: 'back', motion: 'pullup', bar: true },
};

export async function mountCutout(el, ex, M, scene) {
  const { level } = bodyMapFor(ex);
  const accent = '#F07A22';
  const im = await loadImg(`img/anatomy/${scene.view}.webp`);
  const base = cutPieces(im), hot = cutPieces(tinted(im, scene.view, level, accent));
  const stage = el.querySelector('.m3d-stage');
  const cv = document.createElement('canvas');
  stage.prepend(cv);
  const ctx = cv.getContext('2d');
  const label = el.querySelector('.m3d-phase');
  const st = { t: 0, speed: 0.5, playing: true, last: performance.now(), raf: 0 };

  // Bezugsgrößen
  const L = SIDES.map(S => ({ ua: dist(S.J.sh, S.J.el), fa: dist(S.J.el, S.J.palm) }));
  const P0 = M.pose(0.0);
  const barY = 120, gripX = [290, 2 * MID - 290];
  let riseM = 1e-6; for (let i = 0; i <= 40; i++) riseM = Math.max(riseM, M.pose(i / 40).N[1] - P0.N[1]);

  function layout(P) {
    // Körper verschiebt sich mit dem Halsansatz (relativ zum toten Hang); Hände bleiben an der Stange
    // Hubhöhe im Bild: oben bleiben die Schultern ~110 px unter der Stange
    const dy = -(P.N[1] - P0.N[1]) / riseM * (L[0].ua + L[0].fa - 25 - 110);
    const shLift = (P.sh[0][1] - P.N[1]) - (P0.sh[0][1] - P0.N[1]); // Schulterblätter heben/senken
    const hangTop = barY + L[0].ua + L[0].fa - 25 - SIDES[0].J.sh[1]; // Verschiebung im toten Hang
    const off = hangTop + dy;
    const sh = SIDES.map(S => [S.J.sh[0], S.J.sh[1] + off - shLift * PX]);
    const hand = [0, 1].map(i => [gripX[i], barY]);
    const el = [0, 1].map(i => ik2(sh[i], hand[i], L[i].ua, L[i].fa, i ? 1 : -1));
    return { off, sh, el, hand };
  }

  let hangOff = 0, topOff = 0;
  function draw(P, effort) {
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    const lay = layout(P);
    // Bildausschnitt: ganze Figur im höchsten Punkt + Stange
    const top = Math.min(barY - 60, 20 + topOff), bottom = IMG_H + hangOff;
    const scale = Math.min(W / (IMG_W * 0.92), H / (bottom - top));
    ctx.save();
    ctx.translate(W / 2 - MID * scale, -top * scale);
    ctx.scale(scale, scale);
    // Stange
    ctx.fillStyle = '#d6d0c6'; ctx.fillRect(40, barY - 14, IMG_W - 80, 28);
    const layer = (pcs, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.save(); ctx.translate(0, lay.off); ctx.drawImage(pcs.body, 0, 0);
      for (const i of [0, 1]) { const S = SIDES[i]; drawPiece(ctx, pcs['th' + i], S.J.hip, S.J.kn, S.J.hip, S.J.kn); drawPiece(ctx, pcs['sh' + i], S.J.kn, S.J.an, S.J.kn, S.J.an); }
      ctx.restore();
      for (const i of [0, 1]) {
        const S = SIDES[i];
        drawPiece(ctx, pcs['ua' + i], S.J.sh, S.J.el, lay.sh[i], lay.el[i]);
        drawPiece(ctx, pcs['fa' + i], S.J.el, S.J.palm, lay.el[i], lay.hand[i]);
      }
      ctx.globalAlpha = 1;
    };
    layer(base, 1);
    layer(hot, 0.45 + 0.55 * effort);
    ctx.restore();
  }

  let lastLabel = '';
  function size() { const r = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round((stage.clientWidth || 300) * r); cv.height = Math.round((stage.clientHeight || 300) * r); }
  function frame(now) {
    st.raf = 0;
    if (!el.isConnected) return;
    const dt = Math.min(0.1, (now - st.last) / 1000); st.last = now;
    if (st.playing) st.t = (st.t + dt * st.speed / M.duration) % 1;
    const P = M.pose(st.t);
    draw(P, P.effort ?? 0.5);
    if (P.label !== lastLabel && label) { label.textContent = P.label || ''; lastLabel = P.label; }
    if (!document.hidden) st.raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!st.raf) { st.last = performance.now(); st.raf = requestAnimationFrame(frame); } };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.m3dSpeed) { st.speed = Number(b.dataset.m3dSpeed); el.querySelectorAll('[data-m3d-speed]').forEach(x => x.classList.toggle('on', x === b)); if (!st.playing) toggle(); }
    else if (b.hasAttribute('data-m3d-play')) toggle();
    kick();
  });
  function toggle() { st.playing = !st.playing; const b = el.querySelector('[data-m3d-play]'); if (b) b.textContent = st.playing ? 'Pause' : 'Weiter'; }
  new ResizeObserver(() => { size(); kick(); }).observe(stage);
  hangOff = layout(P0).off; topOff = Math.min(...Array.from({ length: 21 }, (_, i) => layout(M.pose(i / 20)).off));
  size(); kick();
  return { st, seek(t) { st.t = t; st.playing = false; frame(performance.now()); } };
}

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
  ua: [[345, 450], [398, 390], [447, 388], [457, 432], [466, 520], [470, 600], [468, 700], [450, 752], [318, 752], [330, 560]],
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

function ik2(a, t, l1, l2, poleSign) {
  const dx = t[0] - a[0], dy = t[1] - a[1];
  const d = Math.max(Math.abs(l1 - l2) + 1, Math.min(l1 + l2 - 0.5, Math.hypot(dx, dy)));
  const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  return [a[0] + ux * x - uy * h * poleSign, a[1] + uy * x + ux * h * poleSign];
}
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// Szenen
export const SCENES = {
  pullup: { view: 'back', motion: 'pullup', bar: true },
};

// ---------------------------------------------------------------- Weiches Verformen (2D-Skinning)
// Ein Gitter liegt über dem Bild. Jeder Gitterpunkt hängt an Rumpf, Oberarm oder Unterarm, an Schulter und
// Ellbogen fließend gemischt. So biegt sich das Bild wie Haut, statt dass Teile übereinanderliegen.
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function inPoly(p, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function buildMesh(step = 22) {
  const nx = Math.ceil(IMG_W / step) + 1, ny = Math.ceil(IMG_H / step) + 1;
  const rest = new Float32Array(nx * ny * 2), uv = new Float32Array(nx * ny * 2);
  const W = new Float32Array(nx * ny * 3); const side = new Int8Array(nx * ny); // Gewichte: Rumpf, Oberarm, Unterarm
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = Math.min(IMG_W, i * step), y = Math.min(IMG_H, j * step);
    rest[k * 2] = x; rest[k * 2 + 1] = y; uv[k * 2] = x / IMG_W; uv[k * 2 + 1] = y / IMG_H;
    W[k * 3] = 1; side[k] = -1;
    for (const sd of [0, 1]) {
      const S = SIDES[sd];
      const arm = [...S.POLY.ua, ...[]];
      if (!near(x, y, S)) continue;
      const ax = S.J.el[0] - S.J.sh[0], ay = S.J.el[1] - S.J.sh[1], L2 = ax * ax + ay * ay;
      const sPar = ((x - S.J.sh[0]) * ax + (y - S.J.sh[1]) * ay) / L2;
      const wT = 1 - smooth(-0.42, 0.12, sPar), wF = smooth(0.8, 1.12, sPar);
      W[k * 3] = wT; W[k * 3 + 1] = Math.max(0, 1 - wT - wF); W[k * 3 + 2] = wF; side[k] = sd;
      void arm;
    }
  }
  const idx = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  return { rest, uv, W, side, idx, n: nx * ny };
}
// Gitterpunkt nahe am Arm (bis 45 px außerhalb des Umrisses)? Dann bewegt er sich mit dem Arm.
function near(x, y, S) {
  if (inPoly([x, y], S.POLY.ua) || inPoly([x, y], S.POLY.fa)) return true;
  const segs = [S.POLY.ua, S.POLY.fa].flatMap(P => P.map((p, i) => [p, P[(i + 1) % P.length]]));
  return segs.some(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) < 45; });
}
// Etwas Rand um die Arm-Umrisse, damit die Konturlinie mitwandert
function grow(S, sd) {
  if (!S._grow) {
    const c = S.POLY.ua.concat(S.POLY.fa);
    const cx = c.reduce((a, p) => a + p[0], 0) / c.length;
    S._grow = [...S.POLY.ua, ...S.POLY.fa].map(([x, y]) => [x + Math.sign(x - cx) * 45, y]);
  }
  void sd;
  return S._grow;
}

const VS = `attribute vec2 aPos; attribute vec2 aUv; uniform vec4 uView; varying vec2 vUv;
void main(){ vUv = aUv; gl_Position = vec4(aPos.x * uView.x + uView.z, aPos.y * uView.y + uView.w, 0.0, 1.0); }`;
const FS = `precision mediump float; varying vec2 vUv; uniform sampler2D uBase; uniform sampler2D uHot; uniform float uMix; uniform vec4 uSolid;
void main(){ if (uSolid.a > 0.0) { gl_FragColor = uSolid; return; } vec4 b = texture2D(uBase, vUv), h = texture2D(uHot, vUv); gl_FragColor = mix(b, h, uMix); }`;

function glSetup(cv) {
  const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) throw new Error('WebGL fehlt');
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return { gl, pr, u: n => gl.getUniformLocation(pr, n), a: n => gl.getAttribLocation(pr, n) };
}
function texture(gl, unit, src) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}

export async function mountCutout(el, ex, M, scene) {
  const { level } = bodyMapFor(ex);
  const im = await loadImg(`img/anatomy/${scene.view}.webp`);
  const stage = el.querySelector('.m3d-stage');
  const cv = document.createElement('canvas');
  stage.prepend(cv);
  const G = glSetup(cv), gl = G.gl;
  const hotIm = tinted(im, scene.view, level, '#F07A22');
  // Arm-Ebene und Körper-Ebene teilen sich exakt dieselbe (etwas erweiterte) Grenze, damit kein Loch entsteht
  const mask = canvas(), mk = mask.getContext('2d');
  mk.beginPath(); for (const S of SIDES) for (const P of [S.POLY.ua, S.POLY.fa]) { P.forEach(([px, py], i) => i ? mk.lineTo(px, py) : mk.moveTo(px, py)); mk.closePath(); }
  mk.fill('nonzero'); mk.lineWidth = 22; mk.lineJoin = 'round'; mk.stroke();
  const split = (src, armOnly) => {
    const c = canvas(), x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = armOnly ? 'destination-in' : 'destination-out';
    x.drawImage(mask, 0, 0);
    return c;
  };
  const TX = { body: [texture(gl, 0, split(im, false)), texture(gl, 1, split(hotIm, false))], arm: [texture(gl, 0, split(im, true)), texture(gl, 1, split(hotIm, true))] };
  const bindTex = k => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TX[k][0]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, TX[k][1]); };
  gl.uniform1i(G.u('uBase'), 0); gl.uniform1i(G.u('uHot'), 1);
  const mesh = buildMesh();
  const pos = new Float32Array(mesh.n * 2), bodyPos = new Float32Array(mesh.n * 2);
  const idx = new Uint16Array(mesh.idx);
  const bPos = gl.createBuffer(), bUv = gl.createBuffer(), bIdx = gl.createBuffer(), bBar = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bUv); gl.bufferData(gl.ARRAY_BUFFER, mesh.uv, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const aPos = G.a('aPos'), aUv = G.a('aUv');
  const label = el.querySelector('.m3d-phase');
  const st = { t: 0, speed: 0.5, playing: true, last: performance.now(), raf: 0 };

  const L = SIDES.map(S => ({ ua: dist(S.J.sh, S.J.el), fa: dist(S.J.el, S.J.palm) }));
  const P0 = M.pose(0.0);
  const barY = 120, gripX = [290, 2 * MID - 290];
  let riseM = 1e-6; for (let i = 0; i <= 40; i++) riseM = Math.max(riseM, M.pose(i / 40).N[1] - P0.N[1]);
  function layout(P) {
    const shLift = (P.sh[0][1] - P.N[1]) - (P0.sh[0][1] - P0.N[1]); // Schulterblätter heben/senken
    const hang = L[0].ua + L[0].fa - 25;
    const off = barY + hang - SIDES[0].J.sh[1] - (P.N[1] - P0.N[1]) / riseM * (hang - 110);
    const sh = SIDES.map(S => [S.J.sh[0], S.J.sh[1] + off - shLift * 1100]);
    const hand = [0, 1].map(i => [gripX[i], barY]);
    const elb = [0, 1].map(i => ik2(sh[i], hand[i], L[i].ua, L[i].fa, i ? 1 : -1));
    return { off, sh, el: elb, hand };
  }
  let topOff = 0, hangOff = 0;
  hangOff = layout(P0).off; topOff = Math.min(...Array.from({ length: 21 }, (_, i) => layout(M.pose(i / 20)).off));

  // Affine Abbildung eines Knochens: Ruhe-Strecke (p0→p1) auf neue Strecke (q0→q1), ohne Längenänderung
  const xf = (p0, p1, q0, q1) => { const r = ang(q0, q1) - ang(p0, p1), c = Math.cos(r), s = Math.sin(r); return [c, s, q0[0] - (c * p0[0] - s * p0[1]), q0[1] - (s * p0[0] + c * p0[1])]; };
  function deform(lay) {
    const T = [[1, 0, 0, lay.off]];
    const B = SIDES.map((S, i) => [xf(S.J.sh, S.J.el, lay.sh[i], lay.el[i]), xf(S.J.el, S.J.palm, lay.el[i], lay.hand[i])]);
    for (let k = 0; k < mesh.n; k++) {
      const x = mesh.rest[k * 2], y = mesh.rest[k * 2 + 1];
      const sd = mesh.side[k];
      let ox = x, oy = y + lay.off;
      if (sd >= 0) {
        const w0 = mesh.W[k * 3], w1 = mesh.W[k * 3 + 1], w2 = mesh.W[k * 3 + 2];
        const [a, b] = B[sd];
        const ux = a[0] * x - a[1] * y + a[2], uy = a[1] * x + a[0] * y + a[3];
        const fx = b[0] * x - b[1] * y + b[2], fy = b[1] * x + b[0] * y + b[3];
        ox = w0 * x + w1 * ux + w2 * fx; oy = w0 * (y + lay.off) + w1 * uy + w2 * fy;
      }
      pos[k * 2] = ox; pos[k * 2 + 1] = oy;
      bodyPos[k * 2] = x; bodyPos[k * 2 + 1] = y + lay.off;
    }
    void T;
  }

  function draw(P, effort) {
    const Wd = cv.width, Hd = cv.height;
    gl.viewport(0, 0, Wd, Hd); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const lay = layout(P);
    deform(lay);
    const top = Math.min(barY - 60, 20 + topOff), bottom = IMG_H + hangOff;
    const sc = Math.min(Wd / (IMG_W * 0.92), Hd / (bottom - top));
    // Bildpixel → Clip-Raum
    const sx = 2 * sc / Wd, sy = -2 * sc / Hd;
    const ox = -MID * sx, oy = 1 - (-top) * sy * -1;
    gl.uniform4f(G.u('uView'), sx, sy, ox, 1 + top * 2 * sc / Hd);
    void oy;
    // Stange
    if (scene.bar) {
      const r = [40, barY - 14, IMG_W - 40, barY + 14];
      gl.bindBuffer(gl.ARRAY_BUFFER, bBar);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([r[0], r[1], r[2], r[1], r[0], r[3], r[2], r[1], r[2], r[3], r[0], r[3]]), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(aUv);
      gl.uniform4f(G.u('uSolid'), 0.84, 0.82, 0.78, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.uniform4f(G.u('uSolid'), 0, 0, 0, 0);
    gl.uniform1f(G.u('uMix'), 0.45 + 0.55 * effort);
    // Erst der Körper ohne Arme (starr), dann die Arme (weich verformt) darüber
    for (const [k, data] of [['body', bodyPos], ['arm', pos]]) {
      bindTex(k);
      gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bUv); gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    }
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
  size(); kick();
  return { st, seek(t) { st.t = t; st.playing = false; frame(performance.now()); } };
}

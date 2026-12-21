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

// ---------------------------------------------------------------- Anatomisches Verformen (2D-Skinning)
// Ein Gitter liegt über dem Bild. Jeder Gitterpunkt hängt anteilig an vier Knochen: Rumpf, Schulterblatt,
// Oberarm, Unterarm. Die Anteile folgen den Muskelansätzen: Trapezius zieht vom Rumpf zum Schulterblatt,
// Deltamuskel vom Schulterblatt zum Oberarm, Latissimus vom Rumpf bis zum Oberarm (Achsel). Dadurch dehnen
// und stauchen sich die Muskeln zwischen Ursprung und Ansatz, und das Schulterblatt dreht beim Armheben mit
// (skapulohumeraler Rhythmus: ein Drittel der Armhebung kommt aus dem Schulterblatt).
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function inPoly(p, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const segDist = (x, y, P) => {
  let m = 1e9;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    m = Math.min(m, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy));
  }
  return m;
};
// Ruhelage der linken Bildseite (rechte wird gespiegelt; alle Übungen hier sind symmetrisch)
const R = {
  sh: J.sh, el: J.el, kn: [282, 1095],          // Schultergelenk, Ellbogen, Fingerknöchel
  scap: [585, 445],                              // Drehpunkt Schulterblatt (Wurzel der Spina)
  pit: [478, 548],                               // Achsel: Ansatz des Latissimus am Oberarm
};
R.grip = (() => { const d = dist(R.el, R.kn), u = [(R.kn[0] - R.el[0]) / d, (R.kn[1] - R.el[1]) / d]; return [R.kn[0] + u[0] * 30, R.kn[1] + u[1] * 30]; })();
const STEP = 18;

// Arm-Ebene: Oberarm/Unterarm, oberer Deltarand am Schulterblatt. Rückgabe [Rumpf, Schulterblatt, Oberarm, Unterarm]
function rawArm(x, y) {
  {
    const ax = R.el[0] - R.sh[0], ay = R.el[1] - R.sh[1], L2 = ax * ax + ay * ay;
    const s = ((x - R.sh[0]) * ax + (y - R.sh[1]) * ay) / L2;
    const wF = smooth(0.82, 1.1, s);
    // t: 0 am oberen Deltarand (dort genau wie die Körper-Ebene, damit keine Naht entsteht), 1 = reiner Arm
    return [0, 0, 1 - wF, wF, smooth(-0.6, -0.05, s)];
  }
}
// Körper-Ebene ohne Arme
function rawBody(x, y) {
  // Schulterblatt mit Infraspinatus/Teres und dem seitlichen Trapezius (Ansatz an Spina und Akromion)
  const e = Math.hypot((x - 540) / 95, (y - 485) / 100);
  let wS = 1 - smooth(0.75, 1.35, e);
  wS = Math.max(wS, smooth(655, 545, x) * smooth(300, 410, y) * (1 - smooth(560, 640, y)));
  // Latissimus: Achsel-Ende geht mit dem Oberarm, Ursprung an Wirbelsäule/Becken bleibt am Rumpf
  let wH = 0;
  if (y > 470) wH = 0.95 * (1 - smooth(30, 260, dist([x, y], R.pit))) * smooth(470, 520, y) * smooth(650, 560, x);
  // Schulterhöhe (Akromion) wird vom Deltamuskel überdeckt und rollt mit dem Oberarm ein Stück mit
  wH = Math.max(wH, 0.7 * smooth(505, 445, x) * smooth(480, 410, y));
  wS *= 1 - wH;
  return [Math.max(0, 1 - wS - wH), wS, wH, 0];
}

function buildMesh() {
  const nx = Math.ceil(IMG_W / STEP) + 1, ny = Math.ceil(IMG_H / STEP) + 1, n = nx * ny;
  const rest = new Float32Array(n * 2), uv = new Float32Array(n * 2), right = new Uint8Array(n);
  const W = { body: new Float32Array(n * 4), arm: new Float32Array(n * 4) }, armT = new Float32Array(n);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = Math.min(IMG_W, i * STEP), y = Math.min(IMG_H, j * STEP);
    rest[k * 2] = x; rest[k * 2 + 1] = y; uv[k * 2] = x / IMG_W; uv[k * 2 + 1] = y / IMG_H;
    right[k] = x > MID ? 1 : 0;
    const lx = x > MID ? 2 * MID - x : x;
    W.body.set(y > 1000 ? [1, 0, 0, 0] : rawBody(lx, y), k * 4);
    const a = rawArm(lx, y); W.arm.set(a.slice(0, 4), k * 4); armT[k] = a[4];
  }
  // Körpergewichte glätten, damit die Haut stetig mitgeht
  const Wb = W.body;
  for (let it = 0; it < 6; it++) {
    const Wn = Wb.slice();
    for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i, lx = rest[k * 2] > MID ? 2 * MID - rest[k * 2] : rest[k * 2];
      if (MID - lx < STEP) continue;
      for (let c = 0; c < 4; c++) Wn[k * 4 + c] = (Wb[k * 4 + c] * 4 + Wb[(k - 1) * 4 + c] + Wb[(k + 1) * 4 + c] + Wb[(k - nx) * 4 + c] + Wb[(k + nx) * 4 + c]) / 8;
    }
    Wb.set(Wn);
  }
  for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) W.arm[k * 4 + c] = Wb[k * 4 + c] * (1 - armT[k]) + W.arm[k * 4 + c] * armT[k];
  const idx = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  return { rest, uv, W, right, idx, n };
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
  // Arm-Ebene und Körper-Ebene teilen sich exakt dieselbe (etwas erweiterte) Grenze, damit kein Loch entsteht.
  // Die Finger enden hinter der Stange: Beim Obergriff greifen sie von hinten gesehen über die Stange.
  const mask = canvas(), mk = mask.getContext('2d');
  mk.beginPath(); for (const S of SIDES) for (const P of [S.POLY.ua, S.POLY.fa]) { P.forEach(([px, py], i) => i ? mk.lineTo(px, py) : mk.moveTo(px, py)); mk.closePath(); }
  mk.fill('nonzero'); mk.lineWidth = 22; mk.lineJoin = 'round'; mk.stroke();
  const fingerCut = c => {
    if (!scene.bar) return c;
    const x = c.getContext('2d');
    for (const f of [p => p, p => [2 * MID - p[0], p[1]]]) {
      const e = f(R.el), g = f(R.grip), a = ang(e, g);
      x.save(); x.translate(g[0], g[1]); x.rotate(a); x.globalCompositeOperation = 'destination-out';
      // runde Kante wie gekrümmte Finger
      x.beginPath(); x.moveTo(26, -200); x.lineTo(400, -200); x.lineTo(400, 200); x.lineTo(26, 200); x.lineTo(26, 70);
      x.quadraticCurveTo(8, 0, 26, -70); x.closePath(); x.fill();
      // gekrümmte Fingerkuppen andeuten: dunkle Kante an der Schnittlinie
      x.globalCompositeOperation = 'source-atop'; x.strokeStyle = '#2b2b2d'; x.lineWidth = 9;
      x.beginPath(); x.moveTo(26, 70); x.quadraticCurveTo(8, 0, 26, -70); x.stroke();
      x.restore();
    }
    return c;
  };
  const split = (src, armOnly) => {
    const c = canvas(), x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = armOnly ? 'destination-in' : 'destination-out';
    x.drawImage(mask, 0, 0);
    if (armOnly) return fingerCut(c);
    // Schnittkante am Körper wie die übrigen Umrisse dunkel nachziehen (sichtbar, sobald sich der Arm wegbewegt)
    x.globalCompositeOperation = 'source-atop'; x.strokeStyle = '#2b2b2d'; x.lineWidth = 32; x.lineJoin = 'round';
    x.filter = 'blur(1.5px)';
    // nur an der Innenseite des Oberarms (Achsel, Latissimus), nicht oben an der Schulter
    for (const S of SIDES) { x.beginPath(); S.POLY.ua.slice(4, 8).forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.stroke(); }
    x.filter = 'none';
    return c;
  };
  const TX = { body: [texture(gl, 0, split(im, false)), texture(gl, 1, split(hotIm, false))], arm: [texture(gl, 0, split(im, true)), texture(gl, 1, split(hotIm, true))] };
  const bindTex = k => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TX[k][0]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, TX[k][1]); };
  gl.uniform1i(G.u('uBase'), 0); gl.uniform1i(G.u('uHot'), 1);
  const mesh = buildMesh();
  const POS = { body: new Float32Array(mesh.n * 2), arm: new Float32Array(mesh.n * 2) };
  const idx = new Uint16Array(mesh.idx);
  const bPos = gl.createBuffer(), bUv = gl.createBuffer(), bIdx = gl.createBuffer(), bBar = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bUv); gl.bufferData(gl.ARRAY_BUFFER, mesh.uv, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const aPos = G.a('aPos'), aUv = G.a('aUv');
  const label = el.querySelector('.m3d-phase');
  const st = { t: 0, speed: 0.5, playing: true, last: performance.now(), raf: 0 };

  const Lua = dist(R.sh, R.el), Lfa = dist(R.el, R.grip);
  const restUa = ang(R.sh, R.el);
  const P0 = M.pose(0.0);
  const barY = 120, gripX = 300;
  let riseM = 1e-6; for (let i = 0; i <= 40; i++) riseM = Math.max(riseM, M.pose(i / 40).N[1] - P0.N[1]);
  const rot = (p, c, r) => { const cs = Math.cos(r), sn = Math.sin(r), dx = p[0] - c[0], dy = p[1] - c[1]; return [c[0] + cs * dx - sn * dy, c[1] + sn * dx + cs * dy]; };
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  // Linke Körperseite lösen: Rumpfhöhe, Schulterblatt (Drehung, Heben/Senken, Zurückziehen), Arm per IK
  let HANG = null;
  function layout(P) {
    const f = HANG ? (P.N[1] - P0.N[1]) / riseM : 0;           // 0 = Hang, 1 = oben (Schultern knapp unter der Stange)
    const hand = [gripX, barY];
    let off = HANG ? HANG.off - f * (HANG.sh[1] - barY - 120) : barY + 500 - R.sh[1], rS = 0.9, sc = { r: 0, t: [0, 0] }, sh, elb;
    for (let it = 0; it < 12; it++) {
      const u = Math.max(0, Math.min(1, rS / 1.0));
      // Hang: Schulterblatt gehoben und nach oben gedreht; oben: gesenkt und zur Wirbelsäule gezogen
      sc = { r: rS, t: [(1 - u) * 34, -u * 46 + (1 - u) * 22] };
      sh = rot(R.sh, R.scap, sc.r); sh = [sh[0] + sc.t[0], sh[1] + sc.t[1] + off];
      const d = dist(sh, hand), maxD = Lua + Lfa - 4;
      if (!HANG) off -= (d - maxD) * 0.95;                       // im Hang Arme gestreckt
      elb = ik2(sh, hand, Lua, Lfa, -1);
      const elev = wrapA(ang(sh, elb) - restUa);                  // Armhebung gegenüber Ruhelage
      rS = Math.max(0, Math.min(0.85, elev / 3));                   // ein Drittel aus dem Schulterblatt
    }
    return { off, sc, sh, el: elb, hand };
  }
  let topOff = 0, hangOff = 0;
  HANG = layout(P0); hangOff = HANG.off; topOff = Math.min(...Array.from({ length: 21 }, (_, i) => layout(M.pose(i / 20)).off));

  // Starre Abbildung: Ruhe-Strecke (p0→p1) auf neue Strecke (q0→q1)
  const xf = (p0, p1, q0, q1) => { const r = ang(q0, q1) - ang(p0, p1), c = Math.cos(r), s = Math.sin(r); return [c, s, q0[0] - (c * p0[0] - s * p0[1]), q0[1] - (s * p0[0] + c * p0[1])]; };
  function deform(lay) {
    const c = Math.cos(lay.sc.r), s = Math.sin(lay.sc.r);
    const Bs = [c, s, R.scap[0] - (c * R.scap[0] - s * R.scap[1]) + lay.sc.t[0], R.scap[1] - (s * R.scap[0] + c * R.scap[1]) + lay.sc.t[1] + lay.off];
    const B = [[1, 0, 0, lay.off], Bs, xf(R.sh, R.el, lay.sh, lay.el), xf(R.el, R.grip, lay.el, lay.hand)];
    for (const layer of ['body', 'arm']) for (let k = 0, Wl = mesh.W[layer], pos = POS[layer]; k < mesh.n; k++) {
      const rgt = mesh.right[k];
      const x = rgt ? 2 * MID - mesh.rest[k * 2] : mesh.rest[k * 2], y = mesh.rest[k * 2 + 1];
      let ox = 0, oy = 0;
      for (let b = 0; b < 4; b++) {
        const w = Wl[k * 4 + b]; if (!w) continue;
        const m = B[b];
        ox += w * (m[0] * x - m[1] * y + m[2]); oy += w * (m[1] * x + m[0] * y + m[3]);
      }
      pos[k * 2] = rgt ? 2 * MID - ox : ox; pos[k * 2 + 1] = oy;
    }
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
    // Stange hinter Kopf und Händen (Blick von hinten); die Finger greifen darüber auf die Vorderseite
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
    // Erst der Körper ohne Arme, dann die Arme darüber (gleiches Gitter, daher nahtlos)
    for (const [k, data] of [['body', POS.body], ['arm', POS.arm]]) {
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

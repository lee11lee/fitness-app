// Haltung, Geräte und Blick für jede Sportart in js/sports.js. Maße wie in js/motions3d.js: mm, x = links, −y = vorn, z = oben, Boden −14.
// view: [Blickwinkel, Höhe, Ausschnitt] (0 = von hinten, 90 = von links, 180 = von vorn), roll: Kamera kippen, gear: wie viel Gerät neben dem Körper im Bild bleibt.
import { MOTIONS3D, HIP, place, onBall, FOOT } from '../../js/motions3d.js';
import '../../js/motions3d-flow.js';

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], N = 'thorax';
const hip = (x, y, z, r = [0, 0, 0]) => place(r, HIP, [x, y, z]);
const hold = (t, pole, grip = X, o = {}) => ({ t, pole, grip, fist: 1, loose: 1, ...o });
const loose = (t, pole, grip = Y, o = {}) => ({ t, pole, grip, ...o });
const foot = (x, y, z = 54, r = [0, 0, 0], pole = [0, -1, 0]) => ({ t: [x, y, z], foot: r, pole });
const tip = (x, y, z, th, rz = 0, pole = [0, -1, 0]) => ({ ...onBall([x, y, z], th, rz), pole });
const std = MOTIONS3D.surf_stance.keys[1].pose;
export const S = {};

// ---------- Klettern ----------
const wall = (tilt, y0) => z => y0 + (z - 900) * Math.tan(tilt * Math.PI / 180);
const holds = (k, w, list, tilt) => { for (const [x, z, r, c] of list) k.ell([x, w(z) + r * 0.25, z], [r * 1.25, r * 0.75, r * 0.8], c || 'gear', { rot: [tilt, 0, x % 40], box: 0.85 }); };
const bw = wall(16, -400);
S.boulder = {
  view: [14, 2], gear: 0.3,
  pose: { root: hip(0, -40, 900, [-20, 0, 6]), spine: [6, 4, -6], neck: [-14, 14, 0],
    arm: { L: hold([360, bw(1830) + 65, 1830], [1, 0.4, -0.4]), R: hold([-300, bw(1500) + 65, 1500], [-1, 0.6, -0.8]) },
    leg: { L: foot(330, bw(620) + 190, 655, [10, 0, 25], [1, -0.5, 0.6]), R: foot(-230, bw(210) + 190, 250, [18, 0, -12], [-0.5, -1, 0]) } },
  props(k) { k.box([0, bw(1050) - 45, 1050], [1700, 90, 2300], 'pad', { rot: [-16, 0, 0], loose: true }); holds(k, bw, [[360, 1830, 62], [-300, 1500, 62], [330, 590, 60], [-230, 180, 60], [-60, 1150, 50, 'grip'], [520, 1300, 55, 'grip'], [-560, 900, 58, 'grip'], [90, 1980, 48, 'grip'], [-600, 1850, 55]], -16); },
};
const cw = wall(0, -400);
S.climb = {
  view: [26, 0], gear: 0.3,
  pose: { root: hip(0, -115, 900, [0, 0, 0]), spine: [-4, 0, 8], neck: [-26, 0, 0],
    arm: { R: hold([-230, cw(1950) + 60, 1950], [-1, 0.5, -0.3]), L: hold([240, -60, 830], [0.7, 1, 0.2], X) },
    leg: { R: foot(-250, cw(700) + 180, 640, [8, 0, -25], [-1, -0.6, 0.5]), L: foot(190, cw(200) + 180, 200, [15, 0, 12], [0.4, -1, 0]) } },
  props(k) { k.box([0, -445, 1050], [1700, 90, 2500], 'pad', { loose: true }); holds(k, cw, [[-230, 1950, 60], [-250, 590, 60], [190, 140, 60], [300, 1500, 50, 'grip'], [-560, 1300, 55, 'grip'], [480, 800, 55, 'grip'], [60, 1720, 44, 'grip']], 0);
    const c = k.on('pelvis', [0, -235, 850]); k.tube([[120, -385, 2500], [110, -370, 2000], [90, -340, 1500], [40, -330, 1150], c], 9, 'gear', { loose: true });
    k.ring(k.on('pelvis', [0, -92, 880]), [0, 0, 1], 178, 17, 'gear', { oval: 0.86 }); for (const s of [1, -1]) k.tube([k.on('pelvis', [s * 40, -238, 860]), k.on(s > 0 ? 'femur_L' : 'femur_R', [s * 175, -80, 760]), k.on(s > 0 ? 'femur_L' : 'femur_R', [s * 90, 40, 745])], 13, 'gear'); },
};

// ---------- Wasser ----------
S.swim = {
  view: [62, 13], gear: 0.1,
  pose: { root: hip(0, 0, 60, [90, 14, 0]), spine: [-6, -10, 0], neck: [-4, -38, 0],
    arm: { L: loose([170, -1130, 60], [1, 0, 0.3], X, { open: 1, shrug: 25 }), R: loose([-420, -830, 250], [-0.5, 0.35, 1], X, { open: 0.6 }) },
    leg: { L: { t: [75, 760, 95], foot: [150, 0, 0], pole: [0, 0, -1] }, R: { t: [-75, 745, -30], foot: [150, 0, 0], pole: [0, 0, -1] } } },
  props(k) { k.water(75, 2300, 0.8, [0, -150]); },
};
const surfShape = p => Math.max(0, 1 - Math.abs(p) ** 2.6) ** 0.62;
S.surf = {
  view: [74, 10], roll: 8, gear: 0.4,
  pose: { ...std },
  props(k) { k.board({ len: 2150, width: 540, thick: 62, shape: surfShape, bend: p => (p < 0 ? 190 * p ** 4 : 50 * p ** 4), m: k.at([0, 0, -14]) });
    k.water(-70, 2600, 0.85); k.wave((u, v) => { const y = -2300 + u * 4600, a = v * 1.9; return [-900 - 700 * Math.sin(a) * 0.9 + (a > 1.2 ? (a - 1.2) * 500 : 0), y, -75 + (1 - Math.cos(a)) * 1000 * (0.55 + 0.45 * u)]; }, 0.8); },
};
S.sup = {
  view: [32, 11], gear: 0.26,
  pose: { root: hip(0, 60, 770, [16, 0, -10]), spine: [8, 12, 6], neck: [-14, 0, 0],
    arm: { L: hold([170, -420, 1370], [1, 0.3, 0.2], X), R: hold([-330, -470, 850], [-0.8, 0.6, -0.4], X) },
    leg: { L: foot(130, -60, 54, [0, 0, 8], [0.25, -1, 0]), R: foot(-130, -30, 54, [0, 0, -8], [-0.25, -1, 0]) } },
  props(k) { k.board({ len: 3100, width: 760, thick: 110, shape: p => Math.max(0, 1 - Math.abs(p) ** 3) ** 0.6, bend: p => (p < 0 ? 200 * p ** 4 : 40 * p ** 4), m: k.at([0, -150, -14]) }); paddle(k, k.sol.hands.L, k.sol.hands.R, 0, 620, true); k.water(-80, 2700, 0.85); },
};
function paddle(k, a, b, up, down, tee) {
  a = k.V(a); b = k.V(b); const d = b.clone().sub(a).normalize(), top = a.clone().addScaledVector(d, -up), end = b.clone().addScaledVector(d, down);
  k.rod(top, end, 15, 'grip'); if (tee) k.rod(top.clone().add(k.V([-55, 0, 0])), top.clone().add(k.V([55, 0, 0])), 18, 'grip');
  const blade = (p, q) => k.tube([p, p.clone().lerp(q, 0.3), p.clone().lerp(q, 0.75), q], [20, 80, 98, 62], 'gear', { flat: 0.16, up: [0, 1, 0.1] });
  blade(end.clone().addScaledVector(d, -30), end.clone().addScaledVector(d, 400)); if (up) blade(top.clone().addScaledVector(d, 30), top.clone().addScaledVector(d, -400));
}
S.kayak = {
  view: [36, 17], gear: 0.5,
  pose: { root: hip(0, 60, 80, [6, 0, 0]), spine: [6, -20, 0], neck: [0, 12, 0],
    arm: { L: hold([350, -390, 500], [1, 0.3, -0.7], X), R: hold([-230, -330, 790], [-1, 0.2, -0.5], X) },
    leg: { L: { t: [110, -680, 20], foot: [-60, 0, 10], pole: [1, 0, 0.1] }, R: { t: [-110, -680, 20], foot: [-60, 0, -10], pole: [-1, 0, 0.1] } } },
  props(k) { const w = p => Math.max(0.015, 1 - Math.abs(p) ** 2.2);
    k.grid((u, v) => { const y = -1 + 2 * u, a = v * Math.PI, W = 330 * w(y); return [W * Math.cos(a), y * 1750 - 150, 150 - 230 * Math.sin(a) * w(y) ** 0.5 + 90 * y ** 4]; }, 50, 24, 'gear', { loose: true });
    // Deck mit Sitzluke
    k.grid((u, v) => { const a = u * Math.PI * 2, cy = 40, hole = [250 * Math.cos(a), cy + 400 * Math.sin(a) - 80]; const y = Math.sin(a), out = [330 * Math.cos(a) ** 1 * 1, y * 1750 - 150]; const f = v, yy = hole[1] + (out[1] - hole[1]) * f, W = 330 * w((yy + 150) / 1750), sx = Math.cos(a) * (250 + (330 - 250) * Math.min(1, f * 4)), x = Math.sign(sx) * Math.min(Math.abs(sx), W); return [x, yy, 150 + 45 * (1 - (x / Math.max(W, 1)) ** 2) * w((yy + 150) / 1750) + 90 * ((yy + 150) / 1750) ** 4]; }, 80, 30, 'gear', { loose: true });
    k.ring([0, -40, 190], [0, 0, 1], 250, 16, 'grip', { oval: 1.6, loose: true });
    k.grid((u, v) => { const a = v * Math.PI * 2; return [245 * u * Math.cos(a), -40 + 392 * u * Math.sin(a), 192 + 30 * (1 - u * u)]; }, 12, 60, 'pad', { loose: true }); // Spritzdecke
    paddle(k, k.sol.hands.L, k.sol.hands.R, 430, 430); k.water(70, 2700, 0.85); },
};
S.rowing = {
  view: [68, 11], gear: 0.5,
  pose: { root: hip(0, 250, 440, [-14, 0, 0]), spine: [2, 0, 0], neck: [4, 0, 0],
    arm: { L: hold([105, 5, 760], [1, 0.8, -0.3], X), R: hold([-105, 5, 760], [-1, 0.8, -0.3], X) },
    leg: { L: { t: [100, -490, 330], foot: [-38, 0, 4], pole: [0, -0.2, 1] }, R: { t: [-100, -490, 330], foot: [-38, 0, -4], pole: [0, -0.2, 1] } } },
  props(k) { k.box([0, 0, 255], [80, 1900, 60], 'steel', { rot: [-2, 0, 0] }); k.ell([0, 255, 318], [165, 135, 28], 'gear', { box: 0.6 });
    k.rod([-260, 900, 0], [260, 900, 0], 24, 'pad'); k.rod([0, 900, 0], [0, 900, 230], 24, 'steel'); k.rod([-300, -1000, 0], [300, -1000, 0], 24, 'pad');
    k.rod([-62, -1000, 420], [62, -1000, 420], 290, 'pad', { seg: 48 }); k.ring([64, -1000, 420], X, 285, 14, 'steel'); k.ring([64, -1000, 420], X, 120, 10, 'steel');
    k.box([0, -590, 268], [330, 40, 330], 'pad', { rot: [-52, 0, 0] }); k.rod([-240, 5, 760], [240, 5, 760], 15, 'grip'); k.rod([0, 5, 760], [0, -960, 640], 5, 'steel'); k.shadow([0, -1000, 0], [0, 900, 0], 60); },
};

// ---------- Laufen, Gehen, Rad ----------
S.run = {
  view: [118, 5], gear: 0.1,
  pose: { root: hip(0, 0, 850, [12, 0, 0]), spine: [0, 10, 0], neck: [-8, -8, 0],
    arm: { L: loose([190, -330, 1210], [0.6, 0.8, -1], Y), R: loose([-270, 190, 940], [-0.5, 1, 0.2], Y) },
    leg: { L: tip(85, 540, 140, 78, 0, [0.05, -1, 0]), R: foot(-85, -180, 430, [16, 0, 0], [0, -1, 0.5]) } },
  props(k) { },
};
S.walk = {
  view: [70, 5], gear: 0.1,
  pose: { root: hip(0, 0, 792, [2, 0, 0]), spine: [0, 5, 0], neck: [-2, -4, 0],
    arm: { L: loose([235, -270, 800], [0.6, 1, 0], Y), R: loose([-255, 70, 755], [-0.5, 1, 0], Y) },
    leg: { L: tip(80, 330, -14, 34, 3, [0, -1, 0]), R: foot(-80, -330, 72, [-16, 0, -4], [0, -1, 0]) } },
  props(k) { },
};
S.hike = {
  view: [68, 7], gear: 0.4,
  pose: { root: hip(0, 0, 850, [16, 0, 0]), spine: [6, 0, 0], neck: [-14, 0, 0],
    arm: { L: hold([290, -390, 1130], [0.7, 0.8, -0.8], X), R: hold([-290, -80, 1000], [-0.7, 1, -0.4], X) },
    leg: { L: foot(90, -330, 370, [0, 0, 4], [0.1, -1, 0.2]), R: tip(-90, 300, -14, 30, -4) } },
  props(k) { const m = k.sol.M.thorax; 
    k.ell([0, 145, 1190], [175, 115, 260], 'gear', { m, box: 0.55 }); k.ell([0, 245, 1130], [120, 50, 130], 'grip', { m, box: 0.6 }); k.rod(k.on(N, [-190, 140, 1485]), k.on(N, [190, 140, 1485]), 62, 'pad');
    for (const s of [1, -1]) k.tube([[s * 100, 90, 1400], [s * 100, -40, 1405], [s * 112, -125, 1330], [s * 140, -140, 1220], [s * 172, -50, 1110], [s * 150, 90, 1030]].map(p => k.on(N, p)), 17, 'gear', { flat: 0.45 });
    pole(k, 'L', [300, -560, 300]); pole(k, 'R', [-330, 190, -14]);
    k.ell([60, -470, 130], [420, 330, 175], 'pad', { box: 0.62 }); k.ell([-330, -560, 60], [230, 220, 130], 'pad', { box: 0.7 }); k.shadow([60, -450, 0], [60, -450, 0], 330); },
};
function pole(k, sd, end, basket) { const h = k.V(k.sol.hands[sd]), e = k.V(end), d = e.clone().sub(h).normalize(); k.rod(h.clone().addScaledVector(d, -75), h.clone().addScaledVector(d, 85), 18, 'gear'); k.rod(h, e, 9, 'grip'); if (basket) k.ring(e.clone().addScaledVector(d, -70), d, 42, 7, 'gear'); }
S.bike = {
  view: [72, 6], gear: 0.6,
  pose: { root: hip(0, 210, 975, [44, 0, 0]), spine: [16, 0, 0], neck: [-38, 0, 0],
    arm: { L: hold([215, -500, 965], [1, 0.5, -0.6], Y), R: hold([-215, -500, 965], [-1, 0.5, -0.6], Y) },
    leg: { L: tip(125, -60, 205, 12), R: tip(-125, 95, 420, 14) } },
  props(k) { const F = [0, -640, 330], R = [0, 470, 330], B = [0, 20, 312], H = [0, -480, 880], st = [0, 165, 760];
    for (const w of [F, R]) { k.ring(w, X, 325, 19, 'dark'); k.ring(w, X, 300, 9, 'steel'); k.rod([-40, w[1], w[2]], [40, w[1], w[2]], 22, 'steel'); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; k.rod(w, [0, w[1] + Math.cos(a) * 300, w[2] + Math.sin(a) * 300], 2.4, 'steel', { seg: 6 }); } k.shadow([0, w[1], -10], [0, w[1], -10], 30); }
    const r = (a, b, t = 19) => k.rod(a, b, t, 'gear'); r([0, -500, 790], B, 23); r([0, -488, 850], st, 20); r(B, [0, 175, 800], 20);
    for (const s of [16, -16]) { r([s, 20, 312], [s * 3, 470, 330], 11); r([s, 160, 745], [s * 3, 470, 330], 9); r([s * 1.5, -515, 750], [s * 3, -640, 330], 13); }
    r([0, -478, 900], [0, -515, 745], 24); k.rod([0, 172, 790], [0, 180, 860], 15, 'steel'); k.tube([[0, 60, 872], [0, 160, 878], [0, 290, 885]], [28, 52, 82], 'dark', { flat: 0.4 });
    k.rod([0, -470, 915], [0, -520, 940], 17, 'steel'); k.rod([-215, -520, 940], [215, -520, 940], 14, 'steel'); for (const s of [1, -1]) k.tube([[s * 205, -520, 940], [s * 215, -590, 945], [s * 215, -625, 890], [s * 215, -590, 815], [s * 215, -500, 805]], 16, 'dark');
    k.ring([48, 20, 312], X, 92, 8, 'steel'); k.rod([44, 20, 312], [56, 20, 312], 40, 'steel'); k.tube([[48, 20, 404], [48, 470, 372], [48, 470, 288], [48, 20, 220]], 4, 'steel', { n: 60 });
    const P = [[125, -60, 175], [-125, 95, 390]]; P.forEach(([x, y, z]) => { const q = [Math.sign(x) * 62, y, z]; k.rod([q[0], 20, 312], q, 13, 'steel'); k.box([x, y, z], [95, 80, 22], 'dark'); }); },
};

// ---------- Ballsport ----------
S.ball = {
  view: [148, 6], gear: 0.6,
  pose: { root: hip(20, 60, 800, [-10, 0, 12]), spine: [10, -16, 0], neck: [18, 0, 0],
    arm: { L: loose([660, -90, 1200], [0.3, 1, -0.6], X, { open: 0.7 }), R: loose([-480, 330, 1130], [-0.7, 0.6, -0.6], X, { open: 0.7 }) },
    leg: { L: foot(90, 80, 54, [0, 0, 8], [0.2, -1, 0]), R: { t: [-70, -470, 330], foot: [38, 0, 10], pole: [-0.2, -1, 0.6] } } },
  props(k) { k.ball([-70, -860, 330], 112, [0.86, 0.85, 0.82], 1); },
};
S.volley = {
  view: [142, 7], gear: 0.5,
  pose: { root: hip(0, 180, 600, [36, 0, 0]), spine: [6, 0, 0], neck: [-40, 0, 0],
    arm: { L: hold([28, -590, 800], [0.6, 0.2, -1], Y, { fist: 0.8 }), R: hold([-28, -590, 800], [-0.6, 0.2, -1], Y, { fist: 0.8 }) },
    leg: { L: foot(240, -110, 54, [0, 0, 14], [0.4, -1, 0]), R: tip(-230, 60, -14, 20, -14, [-0.4, -1, 0]) } },
  props(k) { k.ball([-40, -800, 1080], 106, 'gear', 4, { rot: [0.9, 0.5, 0.2] }); },
};
S.hoop = {
  view: [150, 4], gear: 0.6,
  pose: { root: hip(0, 20, 960, [4, 0, 0]), spine: [-6, 0, 0], neck: [-18, 0, 0],
    arm: { R: loose([-105, -300, 1950], [-0.5, -0.6, -1], X, { open: 1 }), L: loose([95, -290, 1920], [1, -0.2, -0.4], [0, 1, 0.3], { open: 1 }) },
    leg: { L: { t: [95, 180, 245], foot: [48, 0, 6], pole: [0.1, -1, 0] }, R: { t: [-95, 110, 215], foot: [44, 0, -6], pole: [-0.1, -1, 0] } } },
  props(k) { k.ball([-15, -330, 2065], 122, 'gear', 2); },
};
S.racket = {
  view: [168, 7], gear: 0.75,
  pose: { root: hip(-30, 0, 655, [14, 0, -34]), spine: [4, 24, 0], neck: [-8, 14, 0],
    arm: { R: hold([-640, -190, 1090], [-0.4, 0.8, -0.8], [-0.9, -0.3, 0.3]), L: loose([350, -430, 1230], [1, 0.3, -0.6], X, { open: 0.6 }) },
    leg: { L: foot(330, -130, 54, [0, 0, 10], [0.6, -1, 0]), R: foot(-370, 40, 54, [0, 0, -48], [-0.8, -0.8, 0]) } },
  props(k) { const h = k.V(k.sol.hands.R), d = k.V([-0.86, -0.32, 0.4]).normalize(), up = k.V([0.42, 0, 0.9]), n = k.V([0.25, -0.95, -0.2]); n.addScaledVector(d, -n.dot(d)).normalize(); up.crossVectors(d, n);
    k.rod(h.clone().addScaledVector(d, -70), h.clone().addScaledVector(d, 120), 19, 'dark'); const c = h.clone().addScaledVector(d, 440), at = (a, b) => c.clone().addScaledVector(d, a).addScaledVector(up, b);
    const ring = []; for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * Math.PI; ring.push(at(170 * Math.cos(a), 135 * Math.sin(a))); } k.tube(ring, 13, 'gear', { closed: true, n: 96, up: n }); k.rod(h.clone().addScaledVector(d, 110), at(-240, 0), 14, 'gear'); for (const s of [1, -1]) k.rod(at(-245, 0), at(-140, s * 78), 11, 'gear');
    for (let i = -5; i <= 5; i++) { const b = i * 24, a = 168 * Math.sqrt(1 - (b / 135) ** 2); k.rod(at(-a, b), at(a, b), 1.8, 'grip', { seg: 6 }); } for (let i = -6; i <= 6; i++) { const a = i * 25, b = 133 * Math.sqrt(1 - (a / 170) ** 2); k.rod(at(a, -b), at(a, b), 1.8, 'grip', { seg: 6 }); }
    k.ball([-760, -560, 1370], 44, [0.72, 0.8, 0.5], 3, { col2: 'grip' }); },
};
S.golf = {
  view: [172, 6], gear: 0.8,
  pose: { root: hip(-20, 80, 790, [24, 0, -22]), spine: [2, 48, 0], neck: [6, -52, 0],
    arm: { L: hold([-420, -240, 1500], [0.2, -0.6, -1], [-0.3, 0.6, 0.6]), R: hold([-455, -190, 1540], [-0.7, 0.5, -1], [-0.3, 0.6, 0.6]) },
    leg: { L: foot(200, -52, 54, [0, 0, 14], [0.0, -1, 0]), R: foot(-200, -52, 54, [0, 0, -10], [-0.2, -1, 0]) } },
  props(k) { const a = k.V(k.sol.hands.L), b = k.V(k.sol.hands.R), d = k.V([0.8, 0.45, 0.3]).normalize(), m = a.clone().lerp(b, 0.5); k.rod(m.clone().addScaledVector(d, -90), m.clone().addScaledVector(d, 170), 16, 'dark'); const e = m.clone().addScaledVector(d, 960); k.rod(m, e, 8, 'steel'); k.ell(e.clone().add(k.V([30, -20, -25])), [70, 55, 42], 'gear'); k.ball([80, -640, 12], 26, [0.9, 0.89, 0.86]); },
};

// ---------- Schnee und Rollen ----------
S.ski = {
  view: [148, 9], roll: -11, gear: 0.55,
  pose: { root: hip(-60, 110, 590, [32, 10, 0]), spine: [10, 0, -10], neck: [-26, 0, 0],
    arm: { L: hold([440, -330, 900], [0.9, 0.8, -0.4], X), R: hold([-440, -390, 780], [-0.9, 0.8, -0.4], X) },
    leg: { L: foot(170, -52, 60, [0, 14, 0], [0.1, -1, 0]), R: foot(-40, -110, 60, [0, 14, 0], [-0.1, -1, 0]) } },
  props(k) { k.snow(2500, 0.9); for (const s of [1, -1]) { const sd = s > 0 ? 'L' : 'R', m = k.sol.M[`foot_${sd}`]; k.boot(sd, 'pad', 260); k.board({ len: 1750, width: 84, thick: 20, shape: p => (p < -0.93 ? Math.sqrt(Math.max(0, 1 - ((p + 0.93) / 0.07) ** 2)) : 0.86 + 0.2 * p * p), bend: p => (p < -0.72 ? 190 * ((-p - 0.72) / 0.28) ** 2 : 0), m: k.at([s * 97, -160, -14], [0, 0, 0], m) }); }
    pole(k, 'L', [560, 420, 330], true); pole(k, 'R', [-600, 360, 200], true); k.shadow([170, -900, 0], [170, 700, 0], 30); k.shadow([-40, -900, 0], [-40, 700, 0], 30); },
};
S.snowboard = {
  view: [262, 5], roll: 9, gear: 0.45,
  pose: { root: hip(90, 20, 900, [48, 0, -78]), spine: [16, 10, 0], neck: [-30, -30, 0],
    arm: { L: loose([-120, -760, 1400], [0.2, 0, -1], Y, { open: 0.6 }), R: hold([-185, 70, 535], [0.2, 1, 0.3], Y) },
    leg: { L: { t: [0, -270, 605], foot: [0, 0, -62], pole: [-1, -0.4, 0.4] }, R: { t: [0, 270, 605], foot: [0, 0, -100], pole: [-1, 0.3, 0.4] } } },
  props(k) { k.snow(2300, 0.75); for (const s of 'LR') { k.boot(s, 'pad', 230); k.box([0, s === 'L' ? -270 : 270, 542], [250, 150, 24], 'dark', { rot: [0, 0, s === 'L' ? 28 : -10] }); }
    k.board({ len: 1560, width: 290, thick: 22, shape: p => { const q = Math.abs(p); return q > 0.8 ? Math.sqrt(Math.max(0, 1 - ((q - 0.8) / 0.2) ** 2)) : 0.88 + 0.12 * (q / 0.8) ** 2; }, bend: p => (Math.abs(p) > 0.72 ? 130 * ((Math.abs(p) - 0.72) / 0.28) ** 2 : 0), m: k.at([-20, 0, 532]) }); k.shadow([0, -700, 300], [0, 700, 300], 120); },
};
S.xcski = {
  view: [76, 7], gear: 0.7,
  pose: { root: hip(0, 0, 755, [30, 0, 0]), spine: [6, 8, 0], neck: [-24, -8, 0],
    arm: { L: hold([240, -590, 1190], [0.7, 0.6, -1], X), R: hold([-280, 330, 850], [-0.4, 0.6, 0.6], X) },
    leg: { L: tip(90, 430, -6, 34), R: foot(-90, -270, 64, [0, 0, 0], [0, -1, 0]) } },
  props(k) { k.snow(2500, 0.9); const ski = (x, y, rx) => k.board({ len: 1950, width: 50, thick: 20, shape: p => (p < -0.95 ? Math.sqrt(Math.max(0, 1 - ((p + 0.95) / 0.05) ** 2)) : 1), bend: p => (p < -0.78 ? 150 * ((-p - 0.78) / 0.22) ** 2 : 0), m: k.at([x, y, 2], [rx, 0, 0]) });
    for (const s of 'LR') k.boot(s, 'pad', 130); ski(-90, -380, 0); ski(90, 330, 0); pole(k, 'L', [270, -330, -14], true); pole(k, 'R', [-320, 1130, 230], true); k.shadow([-90, -1200, 0], [-90, 500, 0], 26); k.shadow([90, -500, 0], [90, 1200, 0], 26); },
};
S.skate = {
  view: [146, 7], gear: 0.35,
  pose: { root: hip(100, 90, 690, [38, 0, 0]), spine: [8, -8, 0], neck: [-30, 0, 0],
    arm: { L: loose([420, 330, 960], [0.5, 1, 0.3], Y), R: loose([-60, -520, 1010], [-1, 0, -0.6], X) },
    leg: { L: foot(130, -52, 150, [0, 0, 2], [0.1, -1, 0]), R: { t: [-500, 250, 210], foot: [14, 26, -28], pole: [-0.2, -1, 0.2] } } },
  props(k) { for (const s of 'LR') { const x = s === 'L' ? 94 : -94, m = k.sol.M[`foot_${s}`]; k.boot(s, 'pad', 260); k.box([x, -110, -36], [30, 290, 34], 'grip', { m }); for (const y of [-225, -148, -72, 5]) { const a = k.V([x - 13, y, -66]).applyMatrix4(m), b = k.V([x + 13, y, -66]).applyMatrix4(m); k.rod(a, b, 39, 'gear', { seg: 32 }); } } k.shadow([130, -270, 0], [130, 30, 0], 40); },
};

// ---------- Kampfsport, Tanz, Zirkel ----------
S.fight = {
  view: [92, 5], gear: 0.35,
  pose: { root: hip(0, 20, 735, [10, 0, -34]), spine: [6, 26, 0], neck: [2, -8, 0],
    arm: { L: hold([60, -640, 1300], [0.8, 0, -0.8], X), R: hold([-130, -275, 1300], [-0.7, 0.4, -1], Y) },
    leg: { L: foot(130, -260, 54, [0, 0, -8], [0.2, -1, 0]), R: tip(-170, 200, -14, 26, -42, [-0.6, -1, 0]) } },
  props(k) { for (const s of 'LR') { const h = k.V(k.sol.hands[s]), w = k.on(`fore2_${s}`, s === 'L' ? [252, -111, 824] : [-253, -111, 824]), d = h.clone().sub(w).normalize(); const up = k.V([0, 0, 1]), sd = new k.T.Vector3().crossVectors(d, up).normalize(), m = new k.T.Matrix4().makeBasis(d, sd, new k.T.Vector3().crossVectors(d, sd).negate()).setPosition(h.x, h.y, h.z); k.ell([14, 0, 4], [118, 84, 88], 'gear', { m, box: 0.86 }); k.ell([-8, s === 'L' ? 62 : -62, 26], [72, 36, 38], 'gear', { m }); k.tube([w.clone().addScaledVector(d, -85), w, w.clone().addScaledVector(d, 35)], [58, 54, 60], 'grip', { n: 16, seg: 32 }); } },
};
S.dance = {
  view: [98, 5], gear: 0.1,
  pose: { root: hip(0, 0, 905, [34, 0, 0]), spine: [-34, 0, 0], neck: [-10, 0, 0],
    arm: { L: loose([330, -500, 1560], [0.8, 0.2, -0.6], X, { open: 0.8 }), R: loose([-560, 60, 1370], [-0.3, 0.7, -0.7], X, { open: 0.8 }) },
    leg: { L: tip(50, -90, -14, 58, 6), R: { t: [-110, 690, 1120], foot: [172, 0, -6], pole: [-0.4, 0, -1] } } },
  props(k) { },
};
S.hiit = {
  view: [104, 8], gear: 0.75,
  pose: { root: hip(0, 190, 570, [34, 0, 0]), spine: [0, 0, 0], neck: [-22, 0, 0],
    arm: { L: hold([270, -470, 1030], [0.9, 0.5, -0.8], Y), R: hold([-250, -470, 700], [-0.9, 0.7, -0.4], Y) },
    leg: { L: foot(210, -52, 54, [0, 0, 16], [0.4, -1, 0]), R: foot(-210, -52, 54, [0, 0, -16], [-0.4, -1, 0]) } },
  props(k) { const rope = (sd, x, ph) => { const h = k.V(k.sol.hands[sd]), p = [h.clone().add(k.V([0, 75, 10])), h]; for (let i = 1; i <= 14; i++) { const f = i / 14, y = h.y - f * 2300, a = 330 * (1 - f) * Math.sin(ph + f * 13); p.push([h.x + (x - h.x) * f, y, Math.max(12, 20 + (h.z - 20) * (1 - f) ** 3 + a)]); } k.tube(p, 25, 'gear', { n: 160 }); }; rope('L', 130, 2.2); rope('R', -130, -0.8); },
};
S.rope = {
  view: [158, 5], gear: 0.7,
  pose: { root: hip(0, 0, 880, [3, 0, 0]), spine: [0, 0, 0], neck: [-2, 0, 0],
    arm: { L: hold([430, -190, 985], [0.4, 1, -0.2], X), R: hold([-430, -190, 985], [-0.4, 1, -0.2], X) },
    leg: { L: tip(75, -80, 70, 40, 4), R: tip(-75, -80, 70, 40, -4) } },
  props(k) { const a = k.V(k.sol.hands.L), b = k.V(k.sol.hands.R); for (const [h, s] of [[a, 1], [b, -1]]) k.rod(h.clone().add(k.V([-s * 60, 0, 0])), h.clone().add(k.V([s * 95, 0, 0])), 17, 'grip');
    const p = []; for (let i = 0; i <= 20; i++) { const t = i / 20 * Math.PI, c = Math.cos(t); p.push([525 * Math.sign(c) * Math.abs(c) ** 0.75 + 160 * Math.sin(2 * t) * 0.9, -190 + 160 * Math.sin(t), 985 + 960 * Math.sin(t) ** 0.8]); } k.tube(p, 9, 'gear', { n: 160 }); },
};
S.yogaclass = {
  view: [165, 8], gear: 0.35,
  pose: MOTIONS3D.yoga_warrior2.keys[1].pose,
  props(k) { k.box([30, -60, -18], [1750, 620, 10], 'gear'); },
};

// ---------- Reiten ----------
S.ride = {
  view: [66, 5], gear: 0.6,
  pose: { root: hip(0, 60, 1560, [6, 0, 0]), spine: [-2, 0, 0], neck: [-4, 0, 0],
    arm: { L: hold([95, -330, 1690], [0.7, 0.9, -0.5], X), R: hold([-95, -330, 1690], [-0.7, 0.9, -0.5], X) },
    leg: { L: foot(330, 0, 930, [-12, 0, 6], [0.6, -1, 0.2]), R: foot(-330, 0, 930, [-12, 0, -6], [-0.6, -1, 0.2]) } },
  props(k) { const h = [0.56, 0.5, 0.46], m = [0.27, 0.245, 0.235], t = (p, r, c = h, o) => k.tube(p, r, c, { n: 60, seg: 32, ...o });
    t([[0, 800, 1130], [0, 700, 1190], [0, 450, 1190], [0, 50, 1140], [0, -350, 1150], [0, -560, 1190], [0, -650, 1200]], [90, 215, 285, 290, 280, 215, 100]);
    t([[0, -430, 1230], [0, -640, 1430], [0, -830, 1700], [0, -930, 1860]], [225, 180, 130, 105]); t([[0, -880, 1890], [0, -1000, 1840], [0, -1180, 1690], [0, -1300, 1580], [0, -1340, 1545]], [85, 118, 88, 66, 40]);
    for (const s of [1, -1]) { t([[s * 45, -890, 1950], [s * 52, -895, 2020], [s * 48, -900, 2075]], [28, 24, 5]); k.ell([s * 88, -1035, 1835], [16, 20, 20], m); }
    t([[0, -905, 1985], [0, -790, 1905], [0, -650, 1700], [0, -500, 1500], [0, -400, 1440]], [35, 62, 66, 55, 20], m, { flat: 0.6 }); t([[0, 790, 1230], [0, 900, 1220], [0, 985, 1000], [0, 1000, 700], [0, 1010, 560]], [40, 55, 72, 60, 12], m);
    const leg = (x, p, r) => { t(p.map(([y, z]) => [x, y, z]), r); const [y, z] = p[p.length - 1]; k.rod([x, y - 8, z + 5], [x, y - 25, z - 62], 58, m); };
    leg(125, [[-470, 1120], [-560, 860], [-700, 660], [-640, 420], [-560, 300]], [120, 88, 60, 42, 46]); leg(-125, [[-470, 1120], [-450, 820], [-440, 560], [-430, 250], [-440, 60]], [120, 85, 58, 42, 46]);
    leg(135, [[540, 1215], [560, 860], [690, 610], [640, 280], [620, 60]], [125, 150, 72, 46, 48]); leg(-135, [[540, 1215], [480, 850], [560, 620], [400, 340], [330, 190]], [125, 150, 72, 46, 48]);
    k.grid((u, v) => { const a = (u - 0.5) * 2.5, y = -190 + v * 480, r = 303 + 12 * Math.sin(v * Math.PI); return [Math.sin(a) * r, y, 1145 + Math.cos(a) * r + 45 * (2 * v - 1) ** 4]; }, 30, 20, 'gear');
    for (const s of [1, -1]) { k.tube([[s * 295, 0, 1200], [s * 320, 0, 1020], [s * 330, -45, 930]], 9, 'dark'); k.ring([s * 330, -110, 890], [0, 1, 0], 70, 9, 'steel'); k.tube([[s * 95, -330, 1690], [s * 130, -650, 1620], [s * 100, -1000, 1660], [s * 80, -1205, 1640]], 8, 'gear'); k.tube([[s * 108, -905, 1935], [s * 104, -1060, 1760], [s * 84, -1205, 1640]], 9, 'gear'); }
    k.ring([0, -1205, 1655], [0, -0.75, -0.65], 88, 10, 'gear'); for (const s of 'LR') k.boot(s, 'dark', 330); k.shadow([0, -500, 300], [0, 650, 300], 170); },
};

// ---------- Unter und auf dem Wasser ----------
// Taucherflosse am Fuß, länge in mm
const fin = (k, sd, len) => { const s = sd === 'L' ? 1 : -1, m = k.sol.M[`foot_${sd}`]; k.ell([s * 97, -75, 30], [56, 130, 46], 'pad', { m, box: 0.75 }); k.board({ len, width: 210, thick: 16, shape: p => 0.95 - 0.42 * (p + 1) / 2, m: k.at([s * 97, -150 - len / 2, 2], [4, 0, 0], m) }); };
// Tauchmaske mit Band
const mask = k => { const m = k.sol.M.head; k.ell([0, -172, 1560], [74, 30, 44], 'gear', { m, box: 0.55 }); k.ell([0, -194, 1562], [60, 16, 31], 'dark', { m, box: 0.5 }); k.ring(k.on('head', [0, -82, 1566]), k.V([0, 0, 1]).transformDirection(m), 92, 9, 'pad', { oval: 1.12 }); };
S.snorkel = {
  view: [62, 15], gear: 0.3,
  pose: { root: hip(0, 0, 60, [90, 0, 0]), spine: [-4, 0, 0], neck: [-8, 0, 0],
    arm: { L: loose([300, -860, 20], [1, 0.3, 0.3], X, { open: 0.8 }), R: loose([-235, 120, 75], [-1, 0, 0.3], Y) },
    leg: { L: { t: [85, 740, 130], foot: [150, 0, 0], pole: [0, 0, -1] }, R: { t: [-85, 750, -50], foot: [150, 0, 0], pole: [0, 0, -1] } } },
  props(k) { for (const s of 'LR') fin(k, s, 430); mask(k); k.tube([[20, -180, 1500], [75, -185, 1495], [108, -130, 1530], [112, -60, 1640], [112, 10, 1790]].map(p => k.on('head', p)), 13, 'gear'); k.water(70, 2400, 0.75, [0, -50]); },
};
S.dive = {
  view: [66, -6], roll: 6, gear: 0.35,
  pose: { root: hip(0, 0, 700, [78, 0, 0]), spine: [-6, 0, 0], neck: [-34, 0, 0],
    arm: { L: loose([130, -560, 560], [1, 0.3, -0.3], X, { open: 0.5 }), R: loose([-130, -540, 560], [-1, 0.3, -0.3], X, { open: 0.5 }) },
    leg: { L: { t: [85, 700, 690], foot: [140, 0, 0], pole: [0, -0.3, -1] }, R: { t: [-85, 640, 430], foot: [135, 0, 0], pole: [0, -0.3, -1] } } },
  props(k) { const m = k.sol.M.thorax, at = p => k.on(N, p); for (const s of 'LR') fin(k, s, 480); mask(k);
    k.rod(at([0, 150, 870]), at([0, 150, 1380]), 88, 'gear'); k.ell([0, 150, 1390], [86, 86, 50], 'gear', { m }); k.rod(at([0, 150, 1430]), at([0, 150, 1475]), 24, 'steel'); k.ell([0, 62, 1170], [150, 34, 230], 'pad', { m, box: 0.5 });
    for (const s of [1, -1]) k.tube([[s * 100, 80, 1400], [s * 100, -40, 1405], [s * 112, -125, 1330], [s * 140, -140, 1220], [s * 172, -50, 1110], [s * 150, 70, 1030]].map(at), 17, 'pad', { flat: 0.45 });
    k.tube([at([0, 150, 1460]), at([190, 90, 1480]), k.on('head', [150, -90, 1480]), k.on('head', [30, -195, 1490])], 11, 'dark'); k.ell([0, -205, 1490], [38, 28, 30], 'dark', { m: k.sol.M.head });
    const h = k.on('head', [30, -230, 1480]); for (const [x, y, z, r] of [[20, 0, 70, 20], [60, 30, 170, 28], [0, 50, 260, 22], [50, 90, 350, 34], [-10, 120, 440, 26]]) k.ball([h.x + x, h.y + y, h.z + z], r, [0.72, 0.84, 0.86]); k.water(1330, 3000, 0.7); },
};
S.aqua = {
  view: [150, 12], gear: 0.2,
  pose: { root: hip(0, 0, 790), spine: [0, 0, 0], neck: [0, 0, 0],
    arm: { L: hold([520, -230, 1130], [0.6, 0.8, -0.8], Y), R: hold([-520, -230, 1130], [-0.6, 0.8, -0.8], Y) },
    leg: { L: foot(200, -52, 54, [0, 0, 14], [0.3, -1, 0]), R: { t: [-120, -330, 470], foot: [20, 0, 0], pole: [-0.2, -1, 0.5] } } },
  props(k) { for (const s of 'LR') { const h = k.V(k.sol.hands[s]); k.rod(h.clone().add(k.V([0, -80, 0])), h.clone().add(k.V([0, 80, 0])), 15, 'grip'); for (const q of [-1, 1]) k.rod(h.clone().add(k.V([0, q * 75, 0])), h.clone().add(k.V([0, q * 140, 0])), 62, 'gear'); } k.water(1010, 2000, 0.72); },
};
S.wind = {
  view: [40, 7], gear: 0.55,
  pose: { root: hip(210, 40, 730, [-12, 0, -90]), spine: [4, 0, 0], neck: [6, -30, 0],
    arm: { L: hold([-235, -230, 1290], [0.4, -0.3, -1], Y), R: hold([-235, 260, 1270], [0.4, 0.3, -1], Y) },
    leg: { L: foot(60, -230, 54, [0, 0, -75], [-1, -0.3, 0.2]), R: foot(60, 330, 54, [0, 0, -100], [-1, 0.3, 0.2]) } },
  props(k) { k.board({ len: 2500, width: 620, thick: 90, shape: surfShape, bend: p => (p < 0 ? 170 * p ** 4 : 0), m: k.at([0, 0, -14]) });
    const B = k.V([-120, -520, 0]), T = k.V([-330, -250, 3000]), at = f => B.clone().lerp(T, f); k.rod(B, T, 20, 'dark', { loose: true });
    k.grid((u, v) => { const p = at(0.07 + 0.92 * v), w = (1250 * Math.sin(Math.PI * (0.2 + 0.72 * v)) ** 1.1 + 60) * u; return [p.x - 190 * Math.sin(u * Math.PI) * (1 - v * 0.6), p.y + w, p.z - 90 * u * (1 - v)]; }, 24, 40, 'gear', { loose: true });
    const c = at(0.43), e = k.V([-260, 950, 1230]); for (const s of [1, -1]) k.tube([c, k.V([-250 + s * 15 + (s > 0 ? 0 : -210), -150, 1290]), k.V([-250 + s * 15 + (s > 0 ? 0 : -210), 300, 1270]), e], 14, 'grip', { n: 40, loose: true }); k.water(-80, 2700, 0.85); },
};
S.wake = {
  view: [128, 8], roll: 5, gear: 0.5,
  pose: { root: hip(0, 130, 560, [-22, 0, -50]), spine: [18, 0, 0], neck: [6, 20, 0],
    arm: { L: hold([60, -560, 860], [1, 0.3, -0.6], X), R: hold([-60, -560, 860], [-1, 0.3, -0.6], X) },
    leg: { L: foot(240, -150, 125, [-10, 0, -50], [0.2, -1, 0.4]), R: foot(-240, -70, 125, [-10, 0, -50], [-0.4, -1, 0.4]) } },
  props(k) { for (const s of 'LR') k.boot(s, 'pad', 220, 78); k.board({ len: 1400, width: 430, thick: 34, shape: p => Math.max(0, 1 - Math.abs(p) ** 5) ** 0.5, bend: p => 110 * Math.abs(p) ** 3, m: k.at([20, -130, 42], [0, 0, 80]) });
    const h = k.V(k.sol.hands.L).lerp(k.V(k.sol.hands.R), 0.5), e = k.V(k.sol.hands.L).sub(h).normalize().multiplyScalar(170), a = h.clone().add(k.V([0, -290, 20])); k.rod(h.clone().sub(e), h.clone().add(e), 17, 'grip'); for (const s of [1, -1]) k.rod(h.clone().addScaledVector(e, s * 0.97), a, 7, 'steel'); k.rod(a, [a.x, -3200, 1000], 7, 'steel', { loose: true }); k.water(-50, 2600, 0.85); },
};

// ---------- Gehen, Steigen, Rollen ----------
S.nordic = {
  view: [70, 5], gear: 0.35,
  pose: { ...S.walk.pose, arm: { L: hold([235, -400, 1000], [0.6, 1, -0.6], X), R: hold([-255, 130, 800], [-0.5, 1, 0], X) } },
  props(k) { pole(k, 'L', [255, -120, -14]); pole(k, 'R', [-270, 760, -14]); },
};
S.snowshoe = {
  view: [68, 8], gear: 0.35,
  pose: { ...S.hike.pose, root: hip(0, 0, 800, [14, 0, 0]), leg: { L: foot(110, -330, 210, [-8, 0, 4], [0.1, -1, 0.2]), R: foot(-110, 210, 110, [22, 0, -4]) } },
  props(k) { k.snow(2500, 0.9); pole(k, 'L', [300, -560, -14], true); pole(k, 'R', [-330, 250, -14], true);
    for (const s of 'LR') { const x = s === 'L' ? 97 : -97, m = k.sol.M[`foot_${s}`]; k.boot(s, 'pad', 250, 78); k.board({ len: 640, width: 210, thick: 18, shape: p => Math.max(0, 1 - Math.abs(p) ** 4) ** 0.5 * (1 - 0.14 * p), bend: p => (p < -0.6 ? 70 * ((-p - 0.6) / 0.4) ** 2 : 0), m: k.at([x, -90, -22], [0, 0, 0], m) }); } k.shadow([110, -500, 0], [110, -150, 0], 60); },
};
S.skitour = {
  view: [74, 7], roll: -9, gear: 0.45,
  pose: { root: hip(0, 0, 770, [24, 0, 0]), spine: [6, 6, 0], neck: [-22, -6, 0],
    arm: { L: hold([260, -520, 1130], [0.7, 0.6, -1], X), R: hold([-270, 120, 870], [-0.6, 1, 0.1], X) },
    leg: { L: tip(97, 340, 2, 26), R: foot(-97, -300, 72, [0, 0, 0], [0, -1, 0]) } },
  props(k) { const m = k.sol.M.thorax; k.snow(2500, 0.9); const ski = (x, y) => k.board({ len: 1700, width: 92, thick: 20, shape: p => (p < -0.93 ? Math.sqrt(Math.max(0, 1 - ((p + 0.93) / 0.07) ** 2)) : 0.88 + 0.12 * p * p), bend: p => (p < -0.76 ? 160 * ((-p - 0.76) / 0.24) ** 2 : 0), m: k.at([x, y, 4]) });
    for (const s of 'LR') k.boot(s, 'pad', 270, 78); ski(-97, -400); ski(97, 220); k.ell([0, 150, 1210], [150, 95, 220], 'gear', { m, box: 0.55 }); for (const s of [1, -1]) k.tube([[s * 100, 90, 1400], [s * 100, -40, 1405], [s * 112, -125, 1330], [s * 140, -140, 1220], [s * 172, -50, 1110], [s * 150, 90, 1030]].map(p => k.on(N, p)), 17, 'gear', { flat: 0.45 });
    pole(k, 'L', [290, -470, -14], true); pole(k, 'R', [-300, 560, -14], true); k.shadow([-97, -1100, 0], [-97, 400, 0], 40); k.shadow([97, -500, 0], [97, 1000, 0], 40); },
};
S.mtb = {
  view: [64, 8], roll: -9, gear: 0.6,
  pose: { root: hip(0, 190, 985, [48, 0, 0]), spine: [8, 0, 0], neck: [-40, 0, 0],
    arm: { L: hold([330, -430, 1000], [1, 0.4, 0.1], X), R: hold([-330, -430, 1000], [-1, 0.4, 0.1], X) },
    leg: { L: foot(125, -195, 372, [6, 0, 0], [0.4, -1, 0.2]), R: foot(-125, 185, 372, [6, 0, 0], [-0.4, -1, 0.2]) } },
  props(k) { const F = [0, -720, 330], R = [0, 480, 330], B = [0, 20, 318];
    for (const w of [F, R]) { k.ring(w, X, 318, 34, 'dark'); k.ring(w, X, 286, 10, 'steel'); k.rod([-45, w[1], w[2]], [45, w[1], w[2]], 24, 'steel'); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; k.rod(w, [0, w[1] + Math.cos(a) * 284, w[2] + Math.sin(a) * 284], 2.6, 'steel', { seg: 6 }); } k.shadow([0, w[1], -10], [0, w[1], -10], 40); }
    const r = (a, b, t = 22) => k.rod(a, b, t, 'gear'); r([0, -470, 800], B, 27); r([0, -455, 850], [0, 130, 640], 24); r(B, [0, 150, 690], 23); k.rod([0, 145, 680], [0, 160, 760], 15, 'steel'); k.tube([[0, 50, 772], [0, 150, 778], [0, 280, 785]], [28, 50, 80], 'dark', { flat: 0.4 });
    for (const s of [20, -20]) { r([s, 20, 318], [s * 2.4, 480, 330], 13); r([s, 130, 630], [s * 2.4, 480, 330], 11); k.rod([s * 2.6, -500, 740], [s * 2.6, -610, 530], 19, 'steel'); r([s * 2.6, -585, 580], [s * 2.6, -720, 330], 24); } k.rod([-60, -495, 745], [60, -495, 745], 24, 'pad'); r([0, -445, 880], [0, -500, 740], 27);
    k.tube([[-390, -430, 1000], [-200, -445, 985], [0, -460, 950], [200, -445, 985], [390, -430, 1000]], 14, 'steel'); k.rod([0, -445, 890], [0, -460, 950], 20, 'steel'); for (const s of [1, -1]) k.rod([s * 265, -430, 1000], [s * 400, -430, 1000], 18, 'dark');
    k.ring([52, 20, 318], X, 82, 8, 'steel'); k.rod([48, 20, 318], [60, 20, 318], 38, 'steel'); for (const [x, y] of [[125, -165], [-125, 205]]) { k.rod([Math.sign(x) * 66, 20, 318], [Math.sign(x) * 66, y, 318], 14, 'steel'); k.box([x, y, 322], [105, 100, 24], 'dark'); } },
};
const step = (k, n, h, d, y0) => { for (let i = 0; i < n; i++) k.box([0, y0 - i * d - d * (n - i) / 2, -14 + h * (i + 0.5)], [1000, d * (n - i), h], i % 2 ? 'pad' : 'grip', { loose: true }); };
S.stairs = {
  view: [72, 8], gear: 0.35,
  pose: { root: hip(0, -40, 905, [14, 0, 0]), spine: [4, 4, 0], neck: [-10, 0, 0],
    arm: { L: loose([235, 90, 960], [0.6, 1, 0.1], Y), R: loose([-235, -340, 1130], [-0.6, 1, -0.6], Y) },
    leg: { L: foot(95, -330, 394, [0, 0, 4], [0.1, -1, 0.1]), R: tip(-95, 200, 156, 30, -4) } },
  props(k) { step(k, 5, 170, 290, 380); },
};
S.ellip = {
  view: [62, 7], gear: 0.6,
  pose: { root: hip(0, 60, 1010, [6, 0, 0]), spine: [2, 6, 0], neck: [-6, 0, 0],
    arm: { L: hold([250, -480, 1420], [0.8, 0.7, -0.8], Z), R: hold([-250, -230, 1360], [-0.8, 0.9, -0.6], Z) },
    leg: { L: foot(130, 250, 290, [18, 0, 0], [0.1, -1, 0]), R: foot(-130, -230, 330, [0, 0, 0], [-0.1, -1, 0.1]) } },
  props(k) { k.rod([-300, -800, 10], [300, -800, 10], 26, 'pad'); k.rod([-300, 860, 10], [300, 860, 10], 26, 'pad'); k.rod([0, -800, 20], [0, 860, 20], 28, 'steel'); k.rod([-60, 690, 330], [60, 690, 330], 270, 'pad', { seg: 48 }); k.ring([64, 690, 330], X, 262, 13, 'steel'); k.ring([-64, 690, 330], X, 262, 13, 'steel');
    k.tube([[0, -620, 20], [0, -600, 700], [0, -560, 1260]], [44, 36, 28], 'gear'); k.box([0, -560, 1330], [250, 50, 170], 'dark', { rot: [20, 0, 0] });
    for (const s of ['L', 'R']) { const q = s === 'L' ? 1 : -1, h = k.V(k.sol.hands[s]), f = s === 'L' ? [250, 236] : [-230, 276], foot = k.V([q * 130, f[0] - 50, f[1]]); k.box([q * 130, f[0] - 60, f[1] - 22], [150, 380, 36], 'dark', { rot: [s === 'L' ? 10 : 0, 0, 0] }); k.rod(k.V([q * 130, f[0] - 200, f[1] - 40]), k.V([q * 110, 690, s === 'L' ? 190 : 470]), 20, 'gear'); const low = k.V([q * 200, foot.y - 330, foot.z - 10]); k.tube([h.clone().add(k.V([0, 0, 110])), h, h.clone().add(k.V([0, -30, -260])), k.V([q * 200, -590, 720]), low], 18, 'gear'); k.rod(low, k.V([q * 130, f[0] - 200, f[1] - 40]), 18, 'gear'); } k.shadow([0, -800, 0], [0, 860, 0], 80); },
};
S.tramp = {
  view: [150, 9], gear: 0.3,
  pose: { root: hip(0, 30, 1290, [6, 0, 0]), spine: [0, 0, 0], neck: [-4, 0, 0],
    arm: { L: loose([560, -160, 1950], [0.6, 0.5, -0.8], X, { open: 1 }), R: loose([-560, -160, 1950], [-0.6, 0.5, -0.8], X, { open: 1 }) },
    leg: { L: { t: [230, 190, 640], foot: [44, 0, 12], pole: [0.4, -1, 0] }, R: { t: [-230, 190, 640], foot: [44, 0, -12], pole: [-0.4, -1, 0] } } },
  props(k) { k.ring([0, 0, 260], Z, 760, 26, 'gear'); k.grid((u, v) => { const a = v * Math.PI * 2; return [690 * u * Math.cos(a), 690 * u * Math.sin(a), 262]; }, 10, 60, 'dark'); for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); k.rod([690 * c, 690 * s, 262], [740 * c, 740 * s, 262], 6, 'steel', { seg: 8 }); } for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI * 2; k.rod([760 * Math.cos(a), 760 * Math.sin(a), 255], [760 * Math.cos(a), 760 * Math.sin(a), -8], 20, 'steel'); } k.shadow([0, 0, 0], [0, 0, 0], 600); },
};

// ---------- Kurse, Halle, Sauna ----------
const mat = (k, c = [0, 0], s = [620, 1800]) => k.box([c[0], c[1], -18], [s[0], s[1], 10], 'gear');
const last = id => { const { keys } = MOTIONS3D[id]; return keys[2].pose; };
S.pilates = { view: [96, 9], gear: 0.35, pose: last('yoga_boat'), props(k) { mat(k); } };
S.mobility = { view: [104, 12], gear: 0.35, pose: last('yoga_low_lunge'), props(k) { mat(k); } };
S.softyoga = { view: [104, 12], gear: 0.35, pose: last('yoga_child'), props(k) { mat(k); } };
S.bbp = { view: [150, 16], gear: 0.35, pose: MOTIONS3D.side_leg_raise.keys[1].pose, props(k) { mat(k, [0, -60], [1900, 700]); } };
S.stepclass = {
  view: [118, 9], gear: 0.5,
  pose: { root: hip(0, -40, 870, [6, 0, 0]), spine: [0, 0, 0], neck: [-4, 0, 0],
    arm: { L: loose([330, -330, 1330], [1, 0.4, -0.7], Y, { open: 0.3 }), R: loose([-330, -200, 1000], [-1, 0.6, -0.2], Y, { open: 0.3 }) },
    leg: { L: foot(110, -280, 214, [0, 0, 6], [0.1, -1, 0.1]), R: tip(-110, 180, -14, 32, -4) } },
  props(k) { k.box([0, -330, 128], [1000, 380, 36], 'gear'); k.box([0, -330, 148], [960, 340, 8], 'dark'); for (const s of [1, -1]) k.box([s * 360, -330, 48], [240, 420, 124], 'pad'); k.shadow([-400, -330, 0], [400, -330, 0], 170); },
};
S.taichi = {
  view: [146, 6], gear: 0.1,
  pose: { root: hip(70, 20, 640, [2, 0, 24]), spine: [0, 10, 0], neck: [0, 8, 0],
    arm: { L: loose([390, -470, 1250], [0.8, 0.4, -0.8], X, { open: 1 }), R: loose([-360, -210, 830], [-0.9, 0.6, 0], Y, { open: 1 }) },
    leg: { L: foot(330, -190, 54, [0, 0, 36], [0.6, -1, 0]), R: foot(-330, 90, 54, [0, 0, -24], [-0.5, -1, 0]) } },
  props(k) { },
};
S.tt = {
  view: [256, 9], gear: 0.5,
  pose: { root: hip(-20, 90, 690, [30, 0, -20]), spine: [6, 10, 0], neck: [-22, 8, 0],
    arm: { R: hold([-430, -400, 980], [-0.8, 0.8, -0.5], [-0.3, -1, 0.2]), L: loose([330, -330, 1010], [1, 0.5, -0.5], X, { open: 0.6 }) },
    leg: { L: foot(260, -60, 54, [0, 0, 14], [0.5, -1, 0]), R: foot(-300, 90, 54, [0, 0, -22], [-0.6, -1, 0]) } },
  props(k) { const h = k.V(k.sol.hands.R), d = k.V([-0.35, -0.75, 0.55]).normalize(), c = h.clone().addScaledVector(d, 165), n = k.V([0.75, -0.6, -0.3]); n.addScaledVector(d, -n.dot(d)).normalize(); k.rod(h.clone().addScaledVector(d, -55), h.clone().addScaledVector(d, 90), 15, 'grip'); k.rod(c.clone().addScaledVector(n, -7), c.clone().addScaledVector(n, 7), 82, 'gear', { seg: 48 });
    k.ball([-380, -860, 1080], 21, [0.92, 0.91, 0.88]); k.box([0, -1290, 745], [1525, 1200, 28], 'pad', { loose: true }); k.box([0, -700, 745], [1530, 14, 32], 'grip', { loose: true }); for (const s of [1, -1]) k.rod([s * 640, -850, 730], [s * 640, -850, -14], 24, 'steel', { loose: true }); },
};
S.calis = {
  view: [132, 7], gear: 0.3, pose: MOTIONS3D.dips.keys[0].pose,
  props(k) { for (const s of 'LR') { const h = k.V(k.sol.hands[s]); k.rod([h.x, -560, h.z], [h.x, 560, h.z], 21, 'gear'); for (const y of [-470, 470]) k.rod([h.x, y, h.z], [h.x, y, -14], 21, 'steel'); k.rod([h.x, -620, -2], [h.x, 620, -2], 24, 'pad'); k.shadow([h.x, -500, 0], [h.x, 500, 0], 40); } },
};
S.sauna = {
  view: [128, 9], gear: 0.5,
  pose: { root: hip(0, 60, 560, [-4, 0, 0]), spine: [10, 0, 0], neck: [6, 0, 0],
    arm: { L: loose([150, -330, 640], [1, 0.8, -0.2], Y), R: loose([-150, -330, 640], [-1, 0.8, -0.2], Y) },
    leg: { L: foot(150, -430, 54, [0, 0, 8], [0.15, -1, 0.5]), R: foot(-150, -430, 54, [0, 0, -8], [-0.15, -1, 0.5]) } },
  props(k) { const W = [0.62, 0.47, 0.33]; for (let i = 0; i < 5; i++) { k.box([0, -140 + i * 105, 425], [1900, 92, 34], W, { loose: true }); k.box([0, 300 + i * 105, 845], [1900, 92, 34], W, { loose: true }); } k.box([0, -185, 385], [1900, 30, 60], W, { loose: true }); k.box([0, 255, 805], [1900, 30, 60], W, { loose: true }); for (const s of [-850, 0, 850]) { k.box([s, 60, 190], [60, 420, 400], W, { loose: true }); k.box([s, 510, 400], [60, 420, 800], W, { loose: true }); }
    k.box([0, 20, 448], [460, 420, 14], 'grip'); k.rod([520, -330, -10], [520, -330, 210], 120, W); k.ring([520, -330, 60], Z, 121, 7, 'steel'); k.ring([520, -330, 170], Z, 121, 7, 'steel'); k.rod([520, -330, 190], [430, -450, 480], 13, W); k.shadow([-700, 0, 0], [700, 0, 0], 200); },
};

// Eigene Sportarten: neutrale Figur mit Ball
S.eigene = {
  view: [148, 5], gear: 0.4,
  pose: { root: hip(0, 0, 815), neck: [0, 0, 0], arm: { L: { f: 't', t: [215, -150, 930], pole: [1, 0.7, 0], grip: X } }, leg: { L: FOOT(150, -52, 14) } },
  props(k) { k.ball([430, -260, 106], 120, 'gear', 2); },
};

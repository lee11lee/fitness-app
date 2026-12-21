// Bewegungsabläufe für die 3D-Figur. Reine Mathematik ohne Three.js, damit app.js billig prüfen kann,
// ob es für eine Übung eine Animation gibt.
//
// Jede Bewegung liefert pro Zeitpunkt t (0..1 eines Durchgangs) die Gelenkpositionen in Metern
// (y nach oben, Figur schaut nach +z). Arme und Beine werden per Zwei-Gelenk-IK gelöst: Hände bleiben
// an der Stange, Füße am Boden. So stimmt die Technik geometrisch (z. B. Stange über der Fußmitte).

// ---------------------------------------------------------------- Vektoren
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => mul(a, 1 / (len(a) || 1));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k);
const clamp01 = k => Math.max(0, Math.min(1, k));

// Körpermaße (1,78 m), abgeglichen mit dem Muskelmann-Modell (MakeHuman), damit Hände und Füße genau sitzen
export const BODY = {
  thigh: 0.43, shin: 0.449, ankleH: 0.074, hipHalf: 0.11,
  lowSpine: 0.27, upSpine: 0.31, shoulderHalf: 0.19, shoulderDrop: 0.11,
  upperArm: 0.26, forearm: 0.275, hand: 0.075,
};
const ARM2 = BODY.forearm + BODY.hand; // Ellbogen bis Griffmitte

// Zwei-Gelenk-IK: Wurzel a, Ziel t, Längen l1/l2, pole = Richtung, in die das Mittelgelenk zeigt.
function ik(a, t, l1, l2, pole) {
  const v = sub(t, a);
  const d = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min(l1 + l2 - 1e-4, len(v)));
  const dir = norm(v);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = norm(sub(pole, mul(dir, dot(pole, dir))));
  const mid = add(add(a, mul(dir, x)), mul(p, h));
  return [mid, add(a, mul(dir, d))];
}

// Stückweise Zeitachse: [[bis, von, nach, label?], ...] → Wert und aktueller Abschnitt (weich interpoliert)
function track(t, keys) {
  let t0 = 0;
  for (const k of keys) {
    const [t1, v0, v1] = k;
    if (t <= t1) return [lerp(v0, v1, ease(clamp01((t - t0) / (t1 - t0 || 1)))), k];
    t0 = t1;
  }
  const k = keys[keys.length - 1];
  return [k[2], k];
}

// Rumpf aus Becken P, Brustwirbelpunkt S und Halsansatz N. R = rechte Körperseite (+x).
function torso(P, S, N, R = [1, 0, 0], shoulderLift = 0) {
  const up1 = norm(sub(S, P)), up2 = norm(sub(N, S));
  const fwd = norm(cross(R, up2));
  const sh = [-1, 1].map(s => add(add(N, mul(up2, -BODY.shoulderDrop + shoulderLift)), mul(R, s * BODY.shoulderHalf)));
  const hip = [-1, 1].map(s => add(P, mul(R, s * BODY.hipHalf)));
  return { P, S, N, R, up1, up2, fwd, sh, hip, head: add(add(N, mul(up2, 0.15)), mul(fwd, 0.03)) };
}

function arms(T, grips, poles) {
  const el = [], wr = [];
  [0, 1].forEach(i => {
    const [e, g] = ik(T.sh[i], grips[i], BODY.upperArm, ARM2, poles[i]);
    el[i] = e; wr[i] = add(g, mul(norm(sub(e, g)), BODY.hand));
  });
  return { el, wr, hand: grips, elPole: poles };
}

function legs(T, ankles, poles) {
  const kn = [], an = [];
  [0, 1].forEach(i => { [kn[i], an[i]] = ik(T.hip[i], ankles[i], BODY.thigh, BODY.shin, poles[i]); });
  return { kn, an, knPole: poles };
}

// Füße flach am Boden, Zehen um `out` Grad nach außen
function flatFeet(an, out) {
  const r = out * Math.PI / 180;
  return [0, 1].map(i => {
    const s = i ? 1 : -1;
    const d = [s * Math.sin(r), 0, Math.cos(r)];
    return { heel: add(an[i], [-d[0] * 0.06, -0.07, -d[2] * 0.06]), toe: add(an[i], [d[0] * 0.17, -0.06, d[2] * 0.17]) };
  });
}

const BAR = { len: 2.2, plateX: 0.82, plateR: 0.225 };

// ---------------------------------------------------------------- Kniebeuge mit Langhantel (High Bar)
function backSquat(t) {
  const [d, k] = track(t, [
    [0.08, 0, 0, 'Spannung aufbauen: einatmen, Bauch fest'],
    [0.50, 0, 1, 'Absenken (ca. 2 s): Hüfte und Knie gleichzeitig'],
    [0.56, 1, 1, 'Tiefster Punkt: Oberschenkel parallel, Rücken neutral'],
    [0.82, 1, 0, 'Hochdrücken: Brust und Hüfte steigen gleich schnell'],
    [1.00, 0, 0, 'Oben: Hüfte strecken, ausatmen'],
  ]);
  const hy = lerp(BODY.ankleH + BODY.thigh + BODY.shin - 0.015, 0.47, d);
  const hz = lerp(0.06, -0.21, d);
  // Oberkörperneigung so, dass die Stange (oben auf dem Trapez, 5 cm hinter der Wirbelsäule) über der Fußmitte bleibt
  const L = BODY.lowSpine + BODY.upSpine - 0.07, back = 0.07, midfoot = 0.045;
  const Rr = Math.hypot(L, back), phi = Math.atan2(back, L);
  const th = Math.asin(Math.max(-1, Math.min(1, (midfoot - hz) / Rr))) + phi;
  const up = [0, Math.cos(th), Math.sin(th)];
  const P = [0, hy, hz];
  const S = add(P, mul(up, BODY.lowSpine)), N = add(S, mul(up, BODY.upSpine));
  const T = torso(P, S, N);
  const bar = add(add(N, mul(up, -0.07)), mul(T.fwd, -back));
  const out = 22 * Math.PI / 180;
  const an = [-1, 1].map(s => [s * 0.17, BODY.ankleH, 0]);
  const L2 = legs(T, an, [-1, 1].map(s => [s * Math.sin(out), 0.05, Math.cos(out)]));
  const A = arms(T, [-1, 1].map(s => add(bar, [s * 0.27, 0, 0])), [-1, 1].map(s => [s * 0.35, -1, -0.55]));
  return {
    ...T, ...L2, ...A, feet: flatFeet(L2.an, 22),
    effort: k[1] === 1 && k[2] === 0 ? 1 : k[1] !== k[2] ? 0.55 : 0.35, label: k[3],
    bar: { c: bar, axis: [1, 0, 0] },
  };
}

// ---------------------------------------------------------------- Bankdrücken
const BENCH = { top: 0.44, z0: -0.72, z1: 0.48, w: 0.28 };
function benchPress(t) {
  const [d, k] = track(t, [
    [0.10, 0, 0, 'Ausgangslage: Schulterblätter hinten-unten, Füße fest'],
    [0.50, 0, 1, 'Absenken (ca. 2 s) zur unteren Brust, Ellbogen schräg'],
    [0.56, 1, 1, 'Brust kurz berühren, nicht abfedern'],
    [0.78, 1, 0, 'Hochdrücken: leicht Richtung Gesicht zurück'],
    [1.00, 0, 0, 'Oben: Stange über den Schultern'],
  ]);
  const P = [0, BENCH.top + 0.09, 0.22];
  const S = [0, BENCH.top + 0.13, -0.045];     // leichter Bogen im oberen Rücken
  const N = [0, BENCH.top + 0.09, -0.35];
  const T = torso(P, S, N);
  const shy = T.sh[0][1], shz = T.sh[0][2];
  const reach = BODY.upperArm + ARM2, gx = 0.33, dx = gx - BODY.shoulderHalf;
  const top = [0, shy + Math.sqrt(reach * reach - dx * dx) - 0.012, shz + 0.01];
  const bottom = [0, BENCH.top + 0.255, -0.09];
  const bar = [0, lerp(top[1], bottom[1], d), lerp(top[2], bottom[2], Math.pow(d, 0.7))]; // J-Bahn
  const A = arms(T, [-1, 1].map(s => add(bar, [s * gx, 0, 0])), [-1, 1].map(s => [s * 0.55, -1, 0.5]));
  const an = [-1, 1].map(s => [s * 0.3, BODY.ankleH, 0.62]);
  const L2 = legs(T, an, [-1, 1].map(s => [s * 0.25, 1, 0.3]));
  return {
    ...T, ...L2, ...A, feet: flatFeet(L2.an, 12),
    effort: k[1] === 1 && k[2] === 0 ? 1 : k[1] !== k[2] ? 0.55 : 0.35, label: k[3],
    bar: { c: bar, axis: [1, 0, 0] },
  };
}

// ---------------------------------------------------------------- Klimmzug
const PULL = { bar: 2.4, grip: 0.36, postX: 0.85 };
function pullUp(t) {
  const [e] = track(t, [[0.08, 1, 1], [0.18, 1, 0], [0.88, 0, 0], [0.96, 0, 1], [1, 1, 1]]); // Schultern oben (1) / runter (0)
  const [p, k] = track(t, [
    [0.08, 0, 0, 'Hängen: Arme gestreckt, Bauch leicht fest'],
    [0.18, 0, 0, 'Zuerst Schultern nach unten ziehen'],
    [0.44, 0, 1, 'Ziehen: Ellbogen Richtung Hosentaschen'],
    [0.50, 1, 1, 'Oben: Kinn über der Stange, Brust zur Stange'],
    [0.88, 1, 0, 'Kontrolliert ablassen (ca. 2 s)'],
    [1.00, 0, 0, 'Unten: Schultern lösen, kurz hängen'],
  ]);
  const lean = lerp(0.03, 0.15, p);
  const up = [0, Math.cos(lean), -Math.sin(lean)];
  const reach = BODY.upperArm + ARM2, dx = PULL.grip - BODY.shoulderHalf;
  const hang = PULL.bar - Math.sqrt(reach * reach - dx * dx) + 0.005;    // Schulterhöhe im toten Hang
  const ny = hang + BODY.shoulderDrop - 0.05 + 0.05 * (1 - e) + 0.47 * p;
  const N = [0, ny, lerp(0, -0.13, p)];
  const S = sub(N, mul(up, BODY.upSpine));
  const P = sub(S, mul(up, BODY.lowSpine));
  const T = torso(P, S, N, [1, 0, 0], 0.05 * e);
  const A = arms(T, [-1, 1].map(s => [s * PULL.grip, PULL.bar, 0]), [-1, 1].map(s => [s, -0.35, 0.3]));
  // Beine gestreckt, leicht vor dem Körper (Hohlkörper statt Hohlkreuz)
  const ld = norm(add(mul(up, -1), [0, 0, 0.1 + 0.03 * p]));
  const kn = [], an = [];
  [0, 1].forEach(i => {
    const dir = norm(add(ld, [i ? -0.04 : 0.04, 0, 0]));
    kn[i] = add(T.hip[i], mul(dir, BODY.thigh));
    an[i] = add(kn[i], mul(dir, BODY.shin));
  });
  const feet = an.map(a => ({ heel: add(a, mul(T.fwd, -0.05)), toe: add(add(a, mul(ld, 0.13)), mul(T.fwd, 0.08)) }));
  return {
    ...T, ...A, kn, an, knPole: [T.fwd, T.fwd], feet,
    effort: k[1] === 0 && k[2] === 1 ? 1 : k[1] !== k[2] ? 0.55 : (k[1] === 0 && e < 1 ? 0.5 : 0.3), label: k[3],
  };
}

// ---------------------------------------------------------------- Zuordnung
// duration = Sekunden pro Wiederholung bei 1×; target = Blickpunkt; views = Kamerawinkel (Azimut/Elevation in Grad)
export const MOTIONS = {
  back_squat: {
    duration: 5, pose: backSquat, target: [0, 0.9, 0.02], dist: 3.5,
    views: [['Schräg', 50, 8], ['Seite', 72, 10], ['Vorne', 0, 6]],
    props: { barbell: true, floor: true },
  },
  bench_press: {
    duration: 5, pose: benchPress, target: [0, 0.62, -0.05], dist: 2.6,
    views: [['Schräg', 55, 22], ['Seite', 75, 8], ['Oben', 150, 55]],
    props: { barbell: true, bench: BENCH, floor: true },
  },
  pullup: {
    duration: 5, pose: pullUp, target: [0, 1.5, 0], dist: 4.3,
    views: [['Schräg', 40, 6], ['Seite', 70, 6], ['Hinten', 180, 8]],
    props: { pullbar: PULL, floor: true },
  },
};
export { BAR };
export const hasMotion = id => !!MOTIONS[id];

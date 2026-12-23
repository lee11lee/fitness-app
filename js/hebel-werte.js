// Last- und Kraftarm: Rechnung. Die Anzeige dazu steht in hebel.js.
// Ruhend gerechnet, ohne Schwung. Maße in mm, Kräfte in N. Achsen: x = links, y = hinten, z = oben.
// Ablauf je Gelenk: äußere Kräfte auf eine Seite des Gelenks sammeln, zu einer Kraft zusammenfassen, deren Abstand vom Gelenk ist der Lastarm.
import * as T from './vendor/three.min.js';

const V = (x, y, z) => new T.Vector3(x, y, z), VA = a => V(a[0], a[1], a[2]);
const G = 9.81, X = V(1, 0, 0), Y = V(0, 1, 0), DOWN = V(0, 0, -1);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const deg = (a, b) => a.angleTo(b) * 180 / Math.PI;
const mix = (a, b, t) => a.clone().lerp(b, t);

// Muskeln. k: Kraftarm in mm je Gelenkwinkel [Grad, Wert], ohne k zählt die gerade Linie im Modell.
// org, ins: Ursprung und Ansatz links in Ruhehaltung, [Punkt, Knochen]. from: ab etwa 50° Beugung gilt die gerade Linie zu diesem Punkt
// Gemessen: Bizeps und Trizeps nach Murray u. a. 1995 und 2000 (Spitze 47 und 23 mm). Patellasehne nach PubMed 33088867 (0–60°).
// Schulter: Spitzenwerte aus der Übersicht PMC6284439 (seitlicher Delta 27–33, vorderer 29–40, hinterer 36, Latissimus 37–40, Außenrotatoren 24,5 mm).
// Rückenstrecker nach Jorgensen u. a. 2003 (64 mm aufrecht, 58 mm bei 45° Beugung).
// Geschätzt: die Verläufe dazwischen, Brust, Gesäß, Beinbeuger, Adduktoren, Hüftbeuger, Wade und Schienbein.
const MUSCLES = {
  biceps: { the: 'Der Bizeps', k: [[0, 18], [20, 24], [50, 36], [90, 47], [120, 41], [145, 32]], org: [[157, -82, 1348], 'scap'], ins: [[222, -82, 1010], 'fore'], from: 'gh' },
  triceps: { the: 'Der Trizeps', k: [[0, 20], [40, 23], [90, 20], [140, 16]], org: [[144, -56, 1306], 'scap'], ins: [[208, -41, 1050], 'fore'] },
  sideDelt: { the: 'Der seitliche Delta', k: [[0, 14], [30, 21], [60, 27], [90, 30], [120, 28]], org: [[173, -61, 1357], 'scap'], ins: [[202, -73, 1220], 'hum'] },
  frontDelt: { the: 'Der vordere Delta', k: [[0, 15], [40, 25], [90, 34], [130, 30], [170, 22]], org: [[129, -72, 1362], 'clav'], ins: [[200, -81, 1232], 'hum'] },
  rearDelt: { the: 'Der hintere Delta', k: [[0, 20], [45, 32], [90, 36], [120, 30]], org: [[130, -20, 1330], 'scap'], ins: [[207, -61, 1205], 'hum'] },
  chest: { the: 'Der große Brustmuskel', k: [[0, 25], [60, 40], [90, 42], [120, 36]], org: [[30, -150, 1290], 'thorax'], ins: [[188, -85, 1258], 'hum'] },
  lats: { the: 'Der Latissimus', k: [[0, 20], [45, 39], [90, 36], [135, 24], [170, 15]], org: [[20, -16, 1000], 'thorax'], ins: [[170, -76, 1278], 'hum'] },
  cuff: { the: 'Der Untergrätenmuskel (Außenrotator)', k: [[0, 24.5]], org: [[70, 3, 1284], 'scap'], ins: [[189, -69, 1331], 'hum'] },
  quads: { the: 'Der Quadrizeps', k: [[0, 42.6], [20, 39.9], [40, 37.7], [60, 36.2], [90, 34], [130, 31]], org: [[102, -108, 870], 'pelvis'], ins: [[79, -103, 355], 'tibia'] },
  glutes: { the: 'Der große Gesäßmuskel', k: [[0, 75], [45, 58], [90, 38], [130, 28]], org: [[67, -33, 924], 'pelvis'], ins: [[107, -70, 690], 'femur'] },
  hamsHip: { the: 'Der hintere Oberschenkel', k: [[0, 62], [45, 68], [90, 60]], org: [[50, -44, 773], 'pelvis'], ins: [[117, -51, 372], 'tibia'] },
  hamsKnee: { the: 'Der hintere Oberschenkel', k: [[0, 28], [40, 36], [80, 40], [120, 32]], org: [[50, -44, 773], 'pelvis'], ins: [[117, -51, 372], 'tibia'] },
  calves: { the: 'Die Wade', k: [[0, 50]], org: [[80, -65, 465], 'tibia'], ins: [[88, -4, 40], 'foot'] },
  shin: { the: 'Der vordere Schienbeinmuskel', k: [[0, 38]], org: [[103, -87, 379], 'tibia'], ins: [[76, -118, 45], 'foot'] },
  hipFlexors: { the: 'Der Hüftbeuger', k: [[0, 34], [60, 40], [100, 34]], org: [[45, -75, 980], 'lumbar'], ins: [[88, -72, 745], 'femur'] },
  adductors: { the: 'Die Adduktoren', k: [[0, 65]], org: [[19, -146, 800], 'pelvis'], ins: [[85, -100, 620], 'femur'] },
  spine: { the: 'Der Rückenstrecker', k: [[0, 60], [45, 55], [90, 52]], org: [[15, -12, 870], 'pelvis'], ins: [[35, -14, 1200], 'thorax'] },
  abs: { the: 'Der gerade Bauchmuskel', org: [[10, -147, 815], 'pelvis'], ins: [[47, -199, 1203], 'thorax'] },
  obliques: { the: 'Die seitlichen Bauchmuskeln', org: [[115, -100, 925], 'pelvis'], ins: [[121, -121, 1150], 'thorax'] },
};

// Gelenke. angle: Winkel für den Kraftarm
const bend = (a, o, b) => 180 - deg(a.clone().sub(o), b.clone().sub(o));
const JOINTS = {
  elbow: { joint: 'Ellbogen', at: 'el', angle: s => bend(s.gh, s.el, s.hand) },
  shoulder: { joint: 'Schulter', at: 'gh', angle: (s, c) => deg(s.el.clone().sub(s.gh), c.hipMid.clone().sub(c.neck)) },
  knee: { joint: 'Knie', at: 'kn', angle: s => bend(s.hip, s.kn, s.an) },
  hip: { joint: 'Hüfte', at: 'hip', angle: (s, c) => bend(c.neck.clone().setX(0), s.hip.clone().setX(0), s.kn.clone().setX(0)) },
  ankle: { joint: 'Sprunggelenk', at: 'an', angle: () => 0 },
  back: { joint: 'Unterer Rücken', at: 'back', angle: (s, c) => bend(c.neck, c.back, c.pelvisLow) },
};

// Punkte einer Haltung: c.L und c.R je Seite, dazu Kopf, Hals und Lendenwirbelsäule
function posture(J, sol) {
  const p = (k, b, o) => { const v = VA(J[k]); if (o) v.add(VA(o)); return v.applyMatrix4(sol.M[b]); }, c = { sol };
  for (const d of ['L', 'R']) {
    const x = d === 'L' ? 1 : -1;
    c[d] = { gh: p(`gh_${d}`, `hum_${d}`), el: p(`el_${d}`, `hum_${d}`), wr: p(`wr_${d}`, `hand_${d}`), hand: sol.hands[d].clone(), hip: p(`hip_${d}`, `femur_${d}`), kn: p(`kn_${d}`, `femur_${d}`), an: p(`an_${d}`, `tibia_${d}`),
      heel: p(`an_${d}`, `foot_${d}`, [0, 38, -67]), mid: p(`an_${d}`, `foot_${d}`, [5 * x, -55, -67]), ball: p(`an_${d}`, `foot_${d}`, [5 * x, -132, -67]) };
  }
  Object.assign(c, { neck: p('npiv', 'thorax'), head: p('hpiv', 'head'), back: p('lpiv', 'lumbar'), bar: c.L.hand.clone().add(c.R.hand).multiplyScalar(0.5), hipMid: mix(c.L.hip, c.R.hip, 0.5) });
  c.pelvisLow = VA(J.lpiv).setZ(J.pelvis[2] - 60).applyMatrix4(sol.M.pelvis);
  c.L.back = c.R.back = c.back;
  return c;
}
// Gewicht der Körperteile (Anteile nach Dempster/Winter): [Punkt, Anteil]
const limb = { arm: s => [[mix(s.gh, s.el, 0.44), 0.028], [mix(s.el, s.wr, 0.6), 0.022]], thigh: s => [[mix(s.hip, s.kn, 0.433), 0.1]], shank: s => [[mix(s.kn, s.an, 0.433), 0.0465], [s.mid, 0.0145]] };
const above = c => [[c.head, 0.081], [mix(c.hipMid, c.neck, 0.45), 0.497], ...limb.arm(c.L), ...limb.arm(c.R)];
const chest = c => [[c.head, 0.081], [mix(c.back, c.neck, 0.55), 0.33], ...limb.arm(c.L), ...limb.arm(c.R)]; // über der Lendenwirbelsäule
const legs = c => [...limb.thigh(c.L), ...limb.thigh(c.R), ...limb.shank(c.L), ...limb.shank(c.R)];
const weigh = (list, body, half = 1) => list.map(([p, f]) => ({ p, f: DOWN.clone().multiplyScalar(f * body * G * half) }));
const drop = (p, kg) => ({ p, f: DOWN.clone().multiplyScalar(kg * G) });
// main: Diese Stützkraft zeigt die Linie im Bild, das Körpergewicht dahinter ist im Drehmoment schon verrechnet
const push = (p, n) => ({ p, f: V(0, 0, n), main: true });
const total = f => f.reduce((a, x) => a - x.f.z, 0), centre = (f, ax) => f.reduce((a, x) => a - x.f.z * x.p[ax], 0) / total(f);
// Stützkraft am Punkt a, wenn der Körper zwischen a und b aufliegt (Hebelgesetz)
const share = (all, a, b, ax = 'y') => total(all) * clamp((centre(all, ax) - b[ax]) / (a[ax] - b[ax]), 0, 1);

// ---- Lasten. Jede Funktion gibt die Kräfte auf den Körperteil jenseits des Gelenks zurück; over: Teile darüber (Rumpf) ----
// c: Haltung, s: Seite, o: Gegenseite, kg, body, band(p, anker): Bandzug
const L = {
  each: c => [drop(c.s.hand, c.kg)], // je Hand eine Hantel
  half: c => [drop(c.s.hand, c.kg / 2)], // Langhantel
  over: (hold, part = 1) => c => [...weigh(above(c), c.body, part), ...hold(c).map(x => ({ p: x.p, f: x.f.clone().multiplyScalar(part) }))],
  overKnee: hold => c => [...weigh([...above(c), ...limb.thigh(c.L), ...limb.thigh(c.R)], c.body, 0.5), ...hold(c).map(x => ({ p: x.p, f: x.f.clone().multiplyScalar(0.5) }))],
  overBack: hold => c => [...weigh(chest(c), c.body), ...hold(c)],
  hang: c => [push(c.s.hand, (c.body + c.kg) * G / 2)], // Klimmzug, Dips
  cable: at => c => [{ p: c.s.hand, f: VA(at).sub(c.s.hand).setLength(c.kg * G) }], // je Hand ein Kabel
  shared: at => c => [{ p: c.s.hand, f: VA(at).sub(c.bar).setLength(c.kg * G / 2) }], // beide Hände an einer Stange: Zug entlang des Kabels
  rope: at => c => [{ p: c.s.hand, f: VA(at).sub(c.s.hand).setLength(c.kg * G / 2) }], // Seil: Hände gehen auseinander
  band: at => c => [{ p: c.s.hand, f: c.band(c.s.hand, at ? VA(at) : c.o.hand) }],
};
const none = () => [], barbell = c => [drop(c.bar, c.kg)], pair = c => [drop(c.L.hand, c.kg), drop(c.R.hand, c.kg)];
const whole = (c, hold = none) => [...weigh([...above(c), ...legs(c)], c.body), ...hold(c)];
// Hände (oder Unterarme) und Füße tragen: Kraft an einer Hand
const prone = (hand, foot) => c => { const h = hand(c.s), f = whole(c, c.kg ? k => [drop(mix(k.back, k.neck, 0.7), c.kg)] : none); return [push(h, share(f, h, foot(c.s)) / 2)]; };
// Beine: Kraft unter einem Fuß, abzüglich des Beingewichts bis zum Gelenk
const legLoad = (joint, foot) => c => [...foot(c), ...weigh([...limb.shank(c.s), ...(joint === 'hip' ? limb.thigh(c.s) : [])], c.body)];
const split = (hold, rear) => c => { const f = whole(c, hold), b = rear ? rear(c) : c.o.ball, d = Math.abs(c.s.mid.x - b.x) > Math.abs(c.s.mid.y - b.y) ? 'x' : 'y'; return [push(c.s.mid, share(f, c.s.mid, b, d))]; };
const bridge = hold => c => { const f = whole(c, hold), b = mix(c.L.gh, c.R.gh, 0.5); return [push(c.s.mid, share(f, c.s.mid, b) / 2)]; };
const sled = c => [{ p: c.s.mid, f: V(0, 1, -1).setLength(c.kg * G * Math.SQRT1_2 / 2) }];
// Beinstrecker und -beuger: Polster drückt quer zum Unterschenkel
const roller = dir => c => [{ p: c.s.an, f: X.clone().cross(c.s.an.clone().sub(c.s.kn)).normalize().multiplyScalar(dir * c.kg * G / 2) }];
// Wandsitz: Wand drückt nach vorn, der Fuß hält mit Reibung dagegen
const wall = c => { const f = whole(c), W = total(f), back = mix(c.back, c.neck, 0.5), N = W * (centre(f, 'y') - c.s.mid.y) / (back.z - c.s.mid.z); return [{ p: c.s.mid, f: V(0, N / 2, W / 2), main: true }]; };
// Zehenstand: Gewicht auf dem Fußballen. Ist der andere Fuß in der Luft, trägt dieser allein
const toes = hold => c => { const f = whole(c, hold); return [push(c.s.ball, total(f) * (0.5 + 0.5 * clamp((c.o.ball.z - c.s.ball.z) / 60, 0, 1)))]; };

// ---- Übungen (Schlüssel: levers in motions3d-flow.js). j: Gelenk, m: Muskel, f: Lasten
// s: Drehsinn des Muskels um die Achse ax (Standard: x). up: Die Lasten liegen auf der Rumpfseite des Gelenks. ax: 'hinge' = Ellbogenachse, 'load' = mittlere Achse des Lastmoments über die Bewegung
const elbow = (m, f) => ({ j: 'elbow', m, f, ax: 'hinge', s: m === 'biceps' ? 1 : -1 });
const shoulder = (m, f) => ({ j: 'shoulder', m, f, ax: 'load', s: -1 });
const knee = (f, up) => ({ j: 'knee', m: 'quads', f, s: -1, up });
const hip = (f, up, m = 'glutes') => ({ j: 'hip', m, f, s: 1, up });
const back = f => ({ j: 'back', m: 'spine', f, s: -1 });
const squat = hold => [knee(L.overKnee(hold), true), hip(L.over(hold, 0.5), true)];
const hinge = hold => [hip(L.over(hold, 0.5), true, 'hamsHip'), back(L.overBack(hold))];
const lunge = (hold, rear) => [knee(legLoad('knee', split(hold, rear))), hip(legLoad('hip', split(hold, rear)))];
const press = (f, m) => [shoulder(m, f), elbow('triceps', f)];
const pull = f => [shoulder('lats', f), elbow('biceps', f)];
const thrust = hold => [hip(legLoad('hip', bridge(hold)))];
const raise = [{ j: 'hip', m: 'hipFlexors', f: c => weigh([...limb.thigh(c.s), ...limb.shank(c.s)], c.body), s: -1 }];
const calf = hold => [{ j: 'ankle', m: 'calves', f: toes(hold), s: 1 }];
const plank = (hand, foot) => [{ j: 'back', m: 'abs', s: 1, f: c => { const f = whole(c); return [push(hand(c), share(f, hand(c), foot(c))), ...weigh(chest(c), c.body)]; } }];
const HAND = 'je Hantel', BAR = 'auf der Stange', CABLE = 'am Kabel', B = true; // B: Körpergewicht zählt mit
const EXTRA = 'Zusatzgewicht';

export const LEVERS = {
  // Arme und Schultern
  db_curl: { kg: 10, what: HAND, list: [elbow('biceps', L.each)] },
  hammer_curl: { kg: 10, what: HAND, list: [elbow('biceps', L.each)] },
  triceps_pushdown: { kg: 20, what: CABLE, list: [elbow('triceps', L.shared([0, -470, 2150]))] },
  oh_triceps: { kg: 15, what: CABLE, list: [elbow('triceps', L.rope([0, 1050, 120]))] },
  lateral_raise: { kg: 6, what: HAND, list: [shoulder('sideDelt', L.each)] },
  ohp: { kg: 30, what: BAR, list: press(L.half, 'frontDelt') },
  db_ohp: { kg: 14, what: HAND, list: press(L.each, 'frontDelt') },
  reverse_fly: { kg: 5, what: HAND, list: [shoulder('rearDelt', L.each)] },
  face_pull: { kg: 15, what: CABLE, list: [shoulder('rearDelt', L.rope([0, -1150, 1620]))] },
  band_face_pull: { band: 10, list: [shoulder('rearDelt', L.band([0, -1150, 1620]))] },
  band_pull_apart: { band: 8, list: [shoulder('rearDelt', L.band())] },
  surf_band_er: { band: 5, list: [{ j: 'shoulder', m: 'cuff', f: L.band(), ax: 'arm', s: -1 }] },
  // Drücken
  bench_press: { kg: 50, what: BAR, list: press(L.half, 'chest') },
  db_bench: { kg: 20, what: HAND, list: press(L.each, 'chest') },
  incline_db: { kg: 18, what: HAND, list: press(L.each, 'chest') },
  pushup: { b: B, what: EXTRA, list: press(prone(s => s.hand, s => s.ball), 'chest') },
  dips: { b: B, what: EXTRA, list: press(L.hang, 'chest') },
  cable_fly: { kg: 10, what: 'je Kabel', list: [shoulder('chest', L.cable([1050, 190, 1420]))] },
  // Ziehen
  pullup: { b: B, what: EXTRA, list: pull(L.hang) },
  chinup: { b: B, what: EXTRA, list: pull(L.hang) },
  lat_pulldown: { kg: 45, what: CABLE, list: [shoulder('lats', L.shared([0, -130, 2350]))] },
  band_pulldown: { band: 12, list: [shoulder('lats', L.band([60, -420, 2000]))] },
  bb_row: { kg: 40, what: BAR, list: [shoulder('rearDelt', L.half), back(L.overBack(barbell))], b: B },
  db_row: { kg: 20, what: HAND, side: 'R', list: [shoulder('rearDelt', L.each)] },
  cable_row: { kg: 40, what: CABLE, list: [shoulder('lats', L.shared([0, -1500, 830]))] },
  inverted_row: { b: B, what: EXTRA, list: [shoulder('rearDelt', prone(s => s.hand, s => s.heel))] },
  band_row: { band: 12, list: [shoulder('rearDelt', L.band([0, -1250, 1150]))] },
  seated_band_row: { band: 12, list: [shoulder('rearDelt', L.band([100, -815, 60]))] },
  surf_band_pull: { band: 10, list: [shoulder('lats', L.band([0, -1150, 1650]))] },
  // Beine und Hüfte
  back_squat: { kg: 60, what: BAR, b: B, list: squat(barbell) },
  front_squat: { kg: 40, what: BAR, b: B, list: squat(barbell) },
  goblet_squat: { kg: 16, what: 'Hantel', b: B, list: squat(barbell) },
  yoga_chair: { b: B, list: squat(none) },
  wall_sit: { b: B, list: [knee(legLoad('knee', wall))] },
  leg_press: { kg: 100, what: 'auf dem Schlitten', list: [knee(sled), hip(sled)] },
  bulgarian: { kg: 12, what: HAND, b: B, list: lunge(pair) },
  reverse_lunge: { kg: 10, what: HAND, b: B, list: lunge(pair) },
  step_up: { kg: 10, what: HAND, b: B, list: lunge(pair, () => V(0, -102, 0)) },
  rdl: { kg: 50, what: BAR, b: B, list: hinge(barbell) },
  deadlift: { kg: 80, what: BAR, b: B, list: [hip(L.over(barbell, 0.5), true), back(L.overBack(barbell)), knee(L.overKnee(barbell), true)] },
  single_leg_rdl: { kg: 8, what: HAND, b: B, list: [hip(c => [...weigh([...above(c), ...limb.thigh(c.o), ...limb.shank(c.o)], c.body), ...pair(c)], true, 'hamsHip'), back(L.overBack(pair))] },
  back_ext: { b: B, list: [back(L.overBack(none)), hip(L.over(none, 0.5), true)] },
  hip_thrust: { kg: 60, what: BAR, b: B, list: thrust(barbell) },
  glute_bridge: { b: B, list: thrust(none) },
  yoga_bridge: { b: B, list: thrust(none) },
  leg_ext: { kg: 30, what: 'am Gerät', list: [knee(roller(1))] },
  leg_curl: { kg: 30, what: 'am Gerät', list: [{ j: 'knee', m: 'hamsKnee', f: roller(-1), s: 1 }] },
  nordic_curl: { b: B, list: [{ j: 'knee', m: 'hamsKnee', f: L.overKnee(none), s: 1, up: true }] },
  copenhagen_plank: { b: B, side: 'R', list: [{ j: 'hip', m: 'adductors', ax: 'y', s: -1, f: c => { const f = whole(c); return [push(c.s.an, share(f, c.s.an, c.o.el, 'x')), ...weigh([...limb.thigh(c.s), ...limb.shank(c.s)], c.body)]; } }] },
  calf_raise: { kg: 20, what: HAND, b: B, list: calf(pair) },
  achilles_iso: { b: B, list: calf(none) },
  achilles_slow_straight: { b: B, list: calf(none) },
  achilles_slow_bent: { b: B, list: calf(none) },
  achilles_eccentric: { b: B, list: calf(none) },
  tibialis_raise: { b: B, list: [{ j: 'ankle', m: 'shin', s: -1, f: c => [push(c.s.heel, c.body * G / 2)] }] },
  // Rumpf
  plank: { b: B, list: plank(c => c.L.el, c => c.L.ball) },
  ab_wheel: { b: B, list: plank(c => c.bar, c => c.L.kn) },
  side_plank: { b: B, list: [{ j: 'back', m: 'obliques', ax: 'y', s: 1, f: c => { const f = whole(c); return [push(c.L.el, share(f, c.L.el, c.L.an, 'x')), ...weigh(chest(c), c.body)]; } }] },
  hanging_leg_raise: { b: B, list: raise },
  hollow_hold: { b: B, list: raise },
  yoga_boat: { b: B, list: raise },
  dead_bug: { b: B, list: raise },
};

// Einmal je Übung und Körpergewicht: Bandzug und feste Drehachsen aus der ganzen Bewegung
// Band: am weitesten Punkt entry.band kg, am lockersten rund ein Drittel davon
export function setup(entry, J, sols, kg, body) {
  const set = { kg, body, axes: [] };
  if (entry.band) {
    const len = []; set.band = (p, a) => { len.push(p.distanceTo(a)); return V(0, 0, 1); };
    for (const sol of sols) entry.list[0].f(context(entry, J, sol, set));
    const lo = Math.min(...len), hi = Math.max(...len);
    set.band = (p, a) => a.clone().sub(p).setLength(entry.band * G * (0.35 + 0.65 * clamp((p.distanceTo(a) - lo) / Math.max(hi - lo, 1), 0, 1)));
  }
  entry.list.forEach((d, i) => {
    if (d.ax !== 'load') return;
    const n = V(0, 0, 0);
    for (const sol of sols) { const c = context(entry, J, sol, set); n.add(moment(d.f(c), c.s[JOINTS[d.j].at])); }
    set.axes[i] = n.normalize();
  });
  return set;
}
const moment = (F, O) => F.reduce((M, { p, f }) => M.add(p.clone().sub(O).cross(f)), V(0, 0, 0));
function context(entry, J, sol, set) {
  const side = entry.side || 'L', c = posture(J, sol);
  return Object.assign(c, { side, s: c[side], o: c[side === 'L' ? 'R' : 'L'], kg: set.kg, body: set.body, band: set.band });
}
const curve = (c, x) => { if (x <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (x <= c[i][0]) { const [a, b] = [c[i - 1], c[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return c[c.length - 1][1]; };

export const names = d => ({ joint: JOINTS[d.j].joint, the: MUSCLES[d.m].the });
// Gelenk i der Übung in der Haltung sol. set: aus setup()
export function compute(entry, i, J, sol, set) {
  const d = entry.list[i], jt = JOINTS[d.j], mu = MUSCLES[d.m], c = context(entry, J, sol, set), s = c.s, O = s[jt.at];
  const F = d.f(c), M = moment(F, O), shown = F.some(x => x.main) ? F.filter(x => x.main) : F, R = V(0, 0, 0), app = V(0, 0, 0); let sum = 0;
  for (const { p, f } of shown) { const l = f.length(); R.add(f); app.addScaledVector(p, l); sum += l; }
  app.multiplyScalar(1 / (sum || 1));
  let n;
  if (d.ax === 'load') n = set.axes[i].clone();
  else if (d.ax === 'hinge') n = s.el.clone().sub(s.gh).cross(s.hand.clone().sub(s.el));
  else if (d.ax === 'arm') n = s.el.clone().sub(s.gh);
  else n = d.ax === 'y' ? Y.clone() : X.clone();
  if (n.lengthSq() < 1e-6) n = X.clone(); n.normalize();
  const m = M.dot(n), signed = (d.up ? 1 : -1) * d.s * m; // > 0: Die Last arbeitet gegen den Muskel
  R.addScaledVector(n, -R.dot(n)); // nur der Anteil in der Bewegungsebene dreht das Gelenk
  const r2 = R.lengthSq() || 1, foot = O.clone().add(R.clone().cross(n).multiplyScalar(moment(shown, O).dot(n) / r2)), dir = R.clone().normalize();
  const torque = Math.max(0, signed) / 1000;
  // Zuglinie: geht durch den Muskelansatz und läuft im Abstand k am Gelenk vorbei, und zwar in Richtung Ursprung
  const at = ([p, b]) => { const mid = /^(pelvis|lumbar|thorax)$/.test(b), v = VA(p); if (c.side === 'R') v.x *= -1; return v.applyMatrix4(sol.M[mid ? b : `${b}_${c.side}`]); };
  const A = at(mu.ins), U = at(mu.org), flat = v => v.addScaledVector(n, -v.dot(n));
  const v = flat(A.clone().sub(O)), r = v.length(), I = O.clone().add(v), to = flat(U.clone().sub(I)).normalize(), ang = jt.angle(s, c);
  let pullDir = to;
  if (mu.k) {
    const kt = Math.min(curve(mu.k, ang), r * 0.97), phi = Math.asin(kt / r), u = v.clone().normalize();
    pullDir = u.clone().applyAxisAngle(n, d.s * (Math.PI - phi)); // am Gelenk vorbei zum Ursprung
    if (mu.from) { const t = clamp((ang - 45) / 35, 0, 1); pullDir.lerp(flat(s[mu.from].clone().sub(I)).normalize(), t * t * (3 - 2 * t)).normalize(); }
  }
  const K = I.clone().addScaledVector(pullDir, -v.dot(pullDir)), k = K.distanceTo(O);
  return { O, app, dir, foot, n, lever: foot.distanceTo(O), signed, torque, A, U, k, F: K, I, E: I.clone().addScaledVector(pullDir, clamp(U.distanceTo(A) * 0.9, 110, 260)), force: torque / (k / 1000), angle: ang, support: shown !== F || F.every(x => x.main) };
}

// 3D-Bewegungen für Übungen, die der Coach oder der Nutzer selbst anlegt. Sie haben keine feste ID und werden am Namen erkannt.
// Aufbau und Maße wie in motions3d.js. Neue Bewegungen immer nachmessen (Auflage, Boden, Reichweite) und aus mehreren Winkeln ansehen.
import { MOTIONS3D, PEL, AN, GH, HIP, place, onBall, FOOT, STAND } from './motions3d.js';
import { EXTRA3D } from './motions3d-extra.js';

const X_ = [1, 0, 0], Y_ = [0, 1, 0], Z_ = [0, 0, 1];
const KN = [0, -66, 416]; // Knie im Stand
export const COACH3D = {};
const C = COACH3D;

// ---------- Seitenlage auf der rechten Seite (Kopf nach −x, Gesicht nach −y) ----------
const SIDE = [0, -90, 0];
const sideBody = { root: place(SIDE, HIP, [0, 0, 146]) };
const SIDE_UP = 13; // Rumpf leicht nach oben geneigt: die untere Schulter liegt auf, statt im Boden zu stecken
export const PILLOW = { k: 'box', box: [[-900, -190, -14], [-640, 130, 180]] };
const obLegs = {
  L: { t: [362, -400, 150], foot: SIDE, pole: [0, -1, 0] },
  R: { t: [362, -400, 45], foot: SIDE, pole: [0, -1, 0] },
};
const obLow = { t: [-500, -595, 32], pole: [0, 0, 1], pro: 20, grip: X_ };
// Offenes Buch: Brustkorb um tw Grad gedreht, obere Hand bei t
const obPose = (tw, t, pro, pole) => ({ ...sideBody, spine: [0, -tw, SIDE_UP], neck: [0, -tw * 0.5, 0], leg: obLegs, arm: { L: { f: 't', t, pole, pro, grip: Z_ }, R: obLow } });
C.open_book = {
  view: 215, el: 28, props: [PILLOW],
  keys: [
    { d: 1.0, label: 'Seitenlage, Knie 90° gebeugt, Hände aufeinander', pose: obPose(0, [-90, -640, 1326], 20, [1, 0, 0]) },
    { d: 1.0, label: 'Oberen Arm anheben, der Blick folgt der Hand', pose: obPose(25, [500, -500, 1330], 0, [0, 0, -1]) },
    { d: 1.0, label: 'Brust zur Decke aufdrehen, Knie bleiben aufeinander', pose: obPose(58, [690, 110, 1350], -22, [0, 0, -1]) },
    { d: 1.0, label: 'Ausatmen und den Arm Richtung Boden sinken lassen', pose: obPose(66, [660, 200, 1350], -24, [0, 0, -1]) },
    { d: 1.0, label: 'Langsam zurück', pose: obPose(25, [500, -500, 1330], 0, [0, 0, -1]) },
  ],
};

// Muschel: Beine, oberes Knie zu oder offen
const csLeg = open => ({
  L: { t: [530, -40, 130], foot: open ? [-90, -55, 90] : [-90, -89, 90], pole: open ? [0.35, -0.75, 1] : [0.6, -1, 0] },
  R: { t: [530, -40, 45], foot: [0, -90, 0], pole: [0.6, -1, 0] },
});
// Muschel: ganze Haltung
const csPose = open => ({ ...sideBody, spine: [0, 0, SIDE_UP], leg: csLeg(open), arm: { L: { f: 't', t: [180, -150, 900], pole: [0.8, 1, 0], grip: X_ }, R: { t: [-560, -330, 35], pole: [1, -0.3, 0], pro: 20, grip: X_ } } });
C.clamshell = {
  view: 200, el: 22, props: [PILLOW],
  keys: [
    { d: 0.5, label: 'Seitenlage, Hüfte leicht gebeugt, Füße aufeinander', pose: csPose(false) },
    { d: 1.1, label: 'Oberes Knie anheben, die Füße bleiben zusammen', pose: csPose(true) },
    { d: 0.7, label: 'Oben halten, das Becken kippt nicht nach hinten', pose: csPose(true) },
    { d: 1.3, label: 'Langsam schließen', pose: csPose(false) },
  ],
};

// ---------- Vierfüßler (Kopf nach −y) ----------
const kneeLeg = { t: [95, 362, 45], foot: [150, 0, 0], pole: [0, -0.7, -1] };
const Q_HAND = -490;
const quadArm = { t: [175, Q_HAND, 32], pole: [0.4, 1, 0], grip: Y_ };
C.cat_cow = {
  view: 90, el: 10, props: [],
  keys: [
    { d: 1.8, label: 'Kuh: Bauch sinken lassen, Brust und Blick nach vorn', pose: { root: place([99.5, 0, 0], HIP, [0, 0, 445]), spine: [-20, 0, 0], neck: [-34, 0, 0], arm: { L: { ...quadArm, pro: -12 } }, leg: { L: kneeLeg } } },
    { d: 0.6, label: 'Kurz halten und einatmen', pose: { root: place([99.5, 0, 0], HIP, [0, 0, 445]), spine: [-20, 0, 0], neck: [-34, 0, 0], arm: { L: { ...quadArm, pro: -12 } }, leg: { L: kneeLeg } } },
    { d: 1.8, label: 'Katze: Rücken rund nach oben, Kinn zur Brust', pose: { root: place([48, 0, 0], HIP, [0, 0, 440]), spine: [48, 0, 0], neck: [38, 0, 0], arm: { L: { ...quadArm, pro: 18 } }, leg: { L: kneeLeg } } },
    { d: 0.6, label: 'Kurz halten und ausatmen', pose: { root: place([48, 0, 0], HIP, [0, 0, 440]), spine: [48, 0, 0], neck: [38, 0, 0], arm: { L: { ...quadArm, pro: 18 } }, leg: { L: kneeLeg } } },
  ],
};
const bdBody = { root: place([83.8, 0, 0], HIP, [0, 0, 445]), neck: [-14, 0, 0] };
// Arm oder Bein auf die andere Seite spiegeln
const mirX = s => ({ ...s, t: [-s.t[0], s.t[1], s.t[2]], ...(s.pole ? { pole: [-s.pole[0], s.pole[1], s.pole[2]] } : {}) });
const bdArm = { t: [190, -1150, 640], pole: [0.3, 0, -1], shrug: 15, tuck: 130, grip: Y_ };
const bdLeg = { t: [95, 765, 500], foot: [100, 0, 0], pole: [0, 0, -1] };
const bdRest = { ...bdBody, arm: { L: quadArm, R: mirX(quadArm) }, leg: { L: kneeLeg, R: mirX(kneeLeg) } };
const bdA = { ...bdBody, arm: { L: quadArm, R: mirX(bdArm) }, leg: { L: bdLeg, R: mirX(kneeLeg) } };
const bdB = { ...bdBody, arm: { L: bdArm, R: mirX(quadArm) }, leg: { L: kneeLeg, R: mirX(bdLeg) } };
C.bird_dog = {
  view: 80, el: 12, props: [],
  keys: [
    { d: 1.2, label: 'Vierfüßler, Rücken gerade, Bauch leicht angespannt', pose: bdRest },
    { d: 1.2, label: 'Rechten Arm und linkes Bein lang ausstrecken', pose: bdA },
    { d: 1.2, label: 'Halten, das Becken bleibt waagrecht', pose: bdA },
    { d: 1.2, label: 'Seite wechseln', pose: bdRest },
    { d: 1.2, label: 'Linken Arm und rechtes Bein lang ausstrecken', pose: bdB },
    { d: 1.2, label: 'Zurück zur Mitte', pose: bdRest },
  ],
};

// ---------- Bauchlage (Kopf nach −y) ----------
const suLeg = { L: { t: [95, 762, 62], foot: [158, 0, 0], pole: [0, 0, -1] } };
// Superman: Bauchlage, Rücken um ext Grad gestreckt
const suPose = (ext, neck, arm) => ({ root: place([90, 0, 0], HIP, [0, 0, 118]), spine: [-ext, 0, 0], neck: [neck, 0, 0], leg: suLeg, arm: { L: { f: 't', grip: X_, ...arm } } });
const suLow = suPose(0, -12, { t: [190, -175, 1915], pole: [1, 0.2, 0], shrug: 20, pro: 0 });
const suLong = suPose(30, 4, { t: [200, -215, 1910], pole: [1, 0.2, 0], shrug: 15, pro: -8 });
const suPull = suPose(32, 4, { t: [400, -40, 1490], pole: [1, 0.4, -1], shrug: -15, pro: -24 });
C.superman = {
  view: 65, el: 12, props: [],
  keys: [
    { d: 0.8, label: 'Bauchlage, Beine lang, Po anspannen, Blick zur Matte', pose: suLow },
    { d: 1.0, label: 'Brustkorb und Arme kontrolliert vom Boden abheben', pose: suLong },
    { d: 1.0, label: 'Schulterblätter zusammenziehen, wie beim Paddeln', pose: suPull },
    { d: 2.0, label: '2 Sekunden halten, der Nacken bleibt lang', pose: suPull },
    { d: 1.4, label: 'Langsam wieder absenken', pose: suLow },
  ],
};

// ---------- Rückenlage (Kopf nach +y) ----------
export const gbLeg = { L: { t: [115, -335, 54], foot: [0, 0, 8], pole: [0.1, -0.3, 1] } };
const gbArm = { L: { t: [285, 0, 28], pole: [1, 0, 0.2], grip: X_ } };
// Brücke: Hüfte um th Grad angehoben
export const gbPose = th => ({ root: place([-90 - th, 0, 0], GH, [0, 506, 92]), neck: [th * 1.3, 0, 0], arm: gbArm, leg: gbLeg });
C.glute_bridge = {
  view: 75, el: 10, props: [],
  keys: [
    { d: 0.5, label: 'Rückenlage, Füße hüftbreit nah am Gesäß', pose: gbPose(0) },
    { d: 1.0, label: 'Hüfte hochdrücken, das Gewicht liegt auf den Fersen', pose: gbPose(27) },
    { d: 0.8, label: 'Oben: Schultern, Hüfte und Knie in einer Linie', pose: gbPose(27) },
    { d: 1.4, label: 'Langsam ablegen', pose: gbPose(0) },
  ],
};
// Hollow Hold: Rückenlage, Oberkörper um sp Grad eingerollt
const hhPose = (sp, arm, leg) => ({ root: place([-90, 0, 0], PEL, [0, 0, 104]), spine: [sp, 0, 0], neck: [sp * 0.8, 0, 0], arm: { L: { f: 't', grip: Y_, ...arm } }, leg: { L: { footFollow: true, ...leg } } });
const hhUp = hhPose(24, { t: [165, -160, 1960], pole: [1, 0, 0] }, { t: [80, -715, 330], pole: [0, 0, 1] });
const hhLow = hhPose(0, { t: [165, -90, 1960], pole: [1, 0, 0] }, { t: [80, -760, 60], pole: [0, 0, 1] });
C.hollow_hold = {
  view: 80, el: 10, props: [],
  keys: [
    { d: 1.2, label: 'Rückenlage, Arme und Beine lang', pose: hhLow },
    { d: 1.2, label: 'Schultern und Beine anheben, unterer Rücken bleibt am Boden', pose: hhUp },
    { d: 3.0, label: 'Spannung halten, ruhig weiteratmen', pose: hhUp },
    { d: 1.2, label: 'Langsam ablegen', pose: hhLow },
  ],
};

// ---------- Knien und Ausfallschritt ----------
const handsHip = { L: { f: 't', t: [185, -165, 915], pole: [1, 0.9, 0], grip: X_ } };
const hfLegs = { L: FOOT(110, -470, 6, [0.1, -1, 0.2]), R: { t: [-95, 420, 45], foot: [150, 0, 0], pole: [0, -0.7, -1] } };
C.hip_flexor_stretch = {
  view: 80, el: 8, props: [],
  keys: [
    { d: 1.2, label: 'Halbkniestand, Oberkörper aufrecht, Becken nach hinten kippen', pose: { root: place([-4, 0, 0], HIP, [0, 40, 443]), arm: handsHip, leg: hfLegs } },
    { d: 1.8, label: 'Hüfte nach vorn schieben, nicht ins Hohlkreuz', pose: { root: place([-6, 0, 0], HIP, [0, -165, 385]), spine: [3, 0, 0], arm: handsHip, leg: hfLegs } },
    { d: 3.0, label: 'Halten: Dehnung vorn an der Hüfte des hinteren Beins', pose: { root: place([-6, 0, 0], HIP, [0, -175, 380]), spine: [3, 0, 0], arm: handsHip, leg: hfLegs } },
    { d: 1.2, label: 'Langsam zurück', pose: { root: place([-4, 0, 0], HIP, [0, 40, 443]), arm: handsHip, leg: hfLegs } },
  ],
};
// Nordic Curl: Körper um th Grad nach vorn gesunken
const ncPose = (th, arm) => ({ root: place([th, 0, 0], KN, [0, 0, 42]), neck: [-th * 0.15, 0, 0], arm: { L: { f: 't', pole: [0.8, 0.6, -1], grip: X_, ...arm } }, leg: { L: { t: [95, 362, 45], foot: [150, 0, 0], pole: [0, -0.7, -1] } } });
C.nordic_curl = {
  view: 90, el: 8, props: [{ k: 'bar', a: [-260, 325, 125], b: [260, 325, 125], r: 40 }],
  keys: [
    { d: 0.6, label: 'Knien, Füße fest fixiert, Körper gerade', pose: ncPose(2, { t: [190, -330, 1160] }) },
    { d: 2.8, label: 'So langsam wie möglich nach vorn sinken, Hüfte gestreckt', pose: ncPose(60, { t: [190, -400, 1200] }) },
    { d: 0.5, label: 'Unten mit den Händen abfangen', pose: ncPose(68, { t: [200, -400, 1210] }) },
    { d: 1.2, label: 'Mit den Händen abstoßen und wieder hoch', pose: ncPose(2, { t: [190, -330, 1160] }) },
  ],
};
const kwLegs = { L: FOOT(100, -300, 0, [0, -1, 0]), R: { ...onBall([-100, 330, -14], 40), pole: [0, -1, -0.2] } };
const kwArm = { L: { t: [200, -562, 1120], pole: [0.8, 0.5, -1], grip: Z_ } };
C.knee_to_wall = {
  view: 80, el: 6, props: [{ k: 'box', box: [[-450, -650, -14], [450, -562, 1500]] }],
  keys: [
    { d: 0.6, label: 'Vorderer Fuß eine Handbreit vor der Wand, Ferse am Boden', pose: { root: { p: [0, 95, -180], r: [10, 0, 0] }, arm: kwArm, leg: kwLegs } },
    { d: 1.4, label: 'Knie gerade nach vorn zur Wand schieben', pose: { root: { p: [0, -115, -222], r: [4, 0, 0] }, arm: kwArm, leg: kwLegs } },
    { d: 0.8, label: 'Knie an der Wand, die Ferse bleibt fest am Boden', pose: { root: { p: [0, -115, -222], r: [4, 0, 0] }, arm: kwArm, leg: kwLegs } },
    { d: 1.2, label: 'Langsam zurück', pose: { root: { p: [0, 95, -180], r: [10, 0, 0] }, arm: kwArm, leg: kwLegs } },
  ],
};

// ---------- Stand und Wand ----------
const wsLeg = { L: FOOT(120, -500, 8, [0.1, -1, 0.3]) };
// Wandsitz: Becken um dz mm verschoben, negativ = tiefer
const wsPose = dz => ({ root: { p: [0, 0, dz] }, arm: { L: { f: 't', t: [140, -400, 900], pole: [0.8, 0.6, -0.5], grip: Y_ } }, leg: wsLeg });
// Wand, deren Vorderseite bei y steht
export const WALL = y => ({ k: 'box', box: [[-450, y, -14], [450, y + 80, 1900]] });
C.wall_sit = {
  view: 75, el: 8, props: [WALL(32)],
  keys: [
    { d: 0.8, label: 'Rücken flach an der Wand, Füße vor dem Körper', pose: wsPose(-250) },
    { d: 1.4, label: 'Hinunterrutschen, bis Hüfte und Knie 90° haben', pose: wsPose(-404) },
    { d: 4.0, label: 'Halten, ganze Füße am Boden, ruhig atmen', pose: wsPose(-404) },
    { d: 1.2, label: 'Wieder hochdrücken', pose: wsPose(-250) },
  ],
};
// Wandengel: Arme oben oder unten
const waPose = up => ({ root: { p: [0, 0, -40] }, arm: { L: { t: up ? [250, 58, 1840] : [420, 62, 1420], pole: up ? [1, 0, -0.4] : [0.6, 0, -1], shrug: up ? 15 : -10, pro: -14, grip: X_ } }, leg: { L: FOOT(110, -200, 8) } });
C.wall_angel = {
  view: 160, el: 8, props: [WALL(82)],
  keys: [
    { d: 0.6, label: 'Rücken, Kopf und Arme an der Wand, Ellbogen gebeugt', pose: waPose(false) },
    { d: 1.8, label: 'Arme an der Wand nach oben schieben', pose: waPose(true) },
    { d: 0.6, label: 'Oben: Rippen unten lassen, kein Hohlkreuz', pose: waPose(true) },
    { d: 1.8, label: 'Ellbogen wieder nach unten ziehen', pose: waPose(false) },
  ],
};
// Zehenheben an der Wand: Vorfuß oben oder unten
export const trPose = up => ({ root: place([-13, 0, 0], AN, [0, -330, up ? 62 : 50]), spine: [2, 0, 0], neck: [8, 0, 0], arm: { L: { hang: [50, 25], pole: [0.6, 1, 0], grip: Y_ } }, leg: { L: { t: [100, -330, up ? 66 : 54], foot: [up ? -28 : 0, 0, 6], pole: [0.1, -1, 0] } } });
C.tibialis_raise = {
  view: 80, el: 4, props: [WALL(36)],
  keys: [
    { d: 0.4, label: 'Mit dem Rücken an die Wand lehnen, Beine gestreckt', pose: trPose(false) },
    { d: 0.8, label: 'Zehen und Vorfuß hochziehen, Fersen bleiben am Boden', pose: trPose(true) },
    { d: 0.5, label: 'Oben kurz halten', pose: trPose(true) },
    { d: 1.3, label: 'Langsam absenken', pose: trPose(false) },
  ],
};
const csArm = { L: { t: [430, 20, 1560], pole: [0.5, 0.2, -1], grip: Y_ }, R: { hang: [-45, -10], pole: [-0.6, 1, 0], grip: Y_ } };
const chLegs = { L: FOOT(110, 95, 6), R: FOOT(-110, -260, -6) };
C.chest_stretch = {
  view: 130, el: 10, props: [{ k: 'bar', a: [440, -55, -14], b: [440, -55, 2000], r: 35 }],
  keys: [
    { d: 1.0, label: 'Unterarm an Türrahmen oder Rack, Ellbogen auf Schulterhöhe', pose: { root: { p: [0, 70, -45] }, arm: csArm, leg: chLegs } },
    { d: 1.8, label: 'Brust nach vorn schieben und leicht wegdrehen', pose: { root: { p: [30, -75, -55], r: [3, 0, -14] }, arm: csArm, leg: chLegs } },
    { d: 3.0, label: 'Halten: Dehnung vorn in der Brust, Schulter bleibt tief', pose: { root: { p: [30, -85, -55], r: [3, 0, -16] }, arm: csArm, leg: chLegs } },
    { d: 1.2, label: 'Langsam zurück', pose: { root: { p: [0, 70, -45] }, arm: csArm, leg: chLegs } },
  ],
};
const slArm = { L: { hang: [15, -10], pole: [0.6, 1, 0], grip: Y_ } };
const slLegs = { L: FOOT(60, -52, 4, [0.05, -1, 0]), R: { f: 'p', t: [-85, -45, 137], pole: [0, -1, 0], footFollow: true } };
const slTop = { root: { p: [-10, 0, -8], r: [3, 0, 0] }, arm: slArm, leg: slLegs };
const slBot = { root: { p: [-10, 205, -90], r: [76, 0, 0] }, spine: [-4, 0, 0], neck: [-22, 0, 0], arm: slArm, leg: { L: slLegs.L, R: { ...slLegs.R, t: [-85, -20, 58] } } };
C.single_leg_rdl = {
  view: 80, el: 8, props: [{ k: 'dumbbell' }],
  keys: [
    { d: 0.5, label: 'Auf einem Bein stehen, Knie leicht gebeugt', pose: slTop },
    { d: 1.6, label: 'Hüfte nach hinten, das freie Bein geht mit dem Rumpf hoch', pose: slBot },
    { d: 0.4, label: 'Unten: Becken waagrecht, Rücken gerade', pose: slBot },
    { d: 1.2, label: 'Gesäß anspannen und wieder aufrichten', pose: slTop },
  ],
};
const coLegs = { L: { t: [430, -52, 54], foot: [0, 0, 28], pole: [0.6, -1, 0] }, R: { t: [-430, -52, 54], foot: [0, 0, -28], pole: [-0.6, -1, 0] } };
const coArm = { L: { f: 't', t: [30, -330, 1190], pole: [0.8, 0.2, -1], grip: Z_ } };
// Cossack Squat: s = 0 Mitte, 1 und -1 die beiden Seiten
const coPose = s => ({ root: { p: [s * 290, s ? 130 : 0, s ? -400 : -130], r: [s ? 32 : 4, 0, 0] }, neck: [s ? -15 : 0, 0, 0], arm: coArm, leg: coLegs });
C.cossack_squat = {
  view: 165, el: 8, props: [],
  keys: [
    { d: 0.9, label: 'Sehr breiter Stand, Hände vor der Brust', pose: coPose(0) },
    { d: 1.4, label: 'Tief auf eine Seite, das andere Bein bleibt gestreckt', pose: coPose(1) },
    { d: 0.9, label: 'Hochdrücken und zur Mitte', pose: coPose(0) },
    { d: 0.3, label: 'Seite wechseln', pose: coPose(0) },
    { d: 1.4, label: 'Ferse bleibt am Boden, Brust aufrecht', pose: coPose(-1) },
    { d: 0.9, label: 'Zurück zur Mitte', pose: coPose(0) },
  ],
};
C.dead_hang = {
  view: 20, el: 8, props: [{ k: 'bar', a: [-700, -45, 2120], b: [700, -45, 2120], r: 16 }],
  keys: [
    { d: 2.5, label: 'Locker hängen, Schultern lang werden lassen', pose: { root: { p: [0, 30, 172] }, arm: { L: { t: [260, -45, 2120], pole: [1, 0.3, 0], shrug: 45, grip: X_ } }, leg: { L: { f: 'p', t: [92, -50, 56], pole: [0, -1, 0], footFollow: true } } } },
    { d: 2.5, label: 'Ruhig atmen, Griff bleibt fest', pose: { root: { p: [0, 26, 178] }, arm: { L: { t: [260, -45, 2120], pole: [1, 0.3, 0], shrug: 38, grip: X_ } }, leg: { L: { f: 'p', t: [92, -70, 58], pole: [0, -1, 0], footFollow: true } } } },
  ],
};
const spu = MOTIONS3D.pushup.keys[0].pose;
// Schulterblatt-Liegestütz: pro schiebt die Schulterblätter vor oder zurück, r neigt den Körper
const spPose = (pro, r) => ({ ...spu, root: place([r, 0, 0], AN, onBall([0, 760, -14], 72).t), arm: { L: { ...spu.arm.L, pro } } });
C.scap_pushup = {
  view: 110, el: 14, props: [],
  keys: [
    { d: 0.9, label: 'Liegestütz oben, Arme bleiben gestreckt', pose: spPose(20, 72) },
    { d: 0.9, label: 'Brustkorb sinken lassen, Schulterblätter zusammen', pose: spPose(-22, 77) },
    { d: 0.4, label: 'Kurz halten, Ellbogen nicht beugen', pose: spPose(-22, 77) },
    { d: 0.9, label: 'Boden wegdrücken, Schulterblätter auseinander', pose: spPose(20, 72) },
  ],
};

// ---------- Band ----------
// Rudern im Sitzen: Körper r Grad geneigt
const sbSeat = (r, sp = 0) => ({ root: place([r, 0, 0], HIP, [0, 0, 60]), spine: [sp, 0, 0], leg: { L: { t: [100, -745, 62], foot: [-80, 0, 4], pole: [0.1, 0, 1] } } });
// Rudern im Sitzen: Arme lang oder gezogen
const sbArm = pull => ({ L: pull ? { t: [215, -95, 330], pole: [0.25, 1, 0], pro: -20, shrug: -10, grip: Z_ } : { t: [95, -560, 360], pole: [0.6, 0.6, -0.6], pro: 14, grip: Z_ } });
C.seated_band_row = {
  view: 70, el: 14, props: [{ k: 'band', anchors: [[100, -815, 60], [-100, -815, 60]] }],
  keys: [
    { d: 0.5, label: 'Aufrecht sitzen, Band um die Füße, Arme lang', pose: { ...sbSeat(6, 4), arm: sbArm(false) } },
    { d: 0.9, label: 'Ellbogen eng am Körper nach hinten ziehen', pose: { ...sbSeat(-3), arm: sbArm(true) } },
    { d: 0.5, label: 'Schulterblätter zusammen, Schultern tief', pose: { ...sbSeat(-3), arm: sbArm(true) } },
    { d: 1.4, label: 'Langsam zurück, der Rumpf bleibt ruhig', pose: { ...sbSeat(6, 4), arm: sbArm(false) } },
  ],
};
// Rudern im Stehen: Arme lang oder gezogen
const brArm = pull => ({ L: pull ? { t: [205, -150, 1090], pole: [0.25, 1, 0], pro: -20, shrug: -10, grip: Z_ } : { t: [130, -630, 1190], pole: [0.6, 0.6, -0.6], pro: 14, grip: Z_ } });
// Rudern im Stehen: ganze Haltung
const brPose = pull => ({ root: { p: [0, 40, -40], r: [pull ? 0 : 4, 0, 0] }, arm: brArm(pull), leg: STAND(130) });
C.band_row = {
  view: 80, el: 10, props: [{ k: 'band', anchors: [[0, -1250, 1150], [0, -1250, 1150]] }, { k: 'bar', a: [0, -1275, -14], b: [0, -1275, 1700], r: 30 }],
  keys: [
    { d: 0.5, label: 'Stand, Band auf Bauch- bis Brusthöhe befestigt, Arme lang', pose: brPose(false) },
    { d: 0.9, label: 'Ellbogen nah am Körper nach hinten ziehen', pose: brPose(true) },
    { d: 0.5, label: 'Schulterblätter zusammen, Brust raus', pose: brPose(true) },
    { d: 1.4, label: 'Langsam nach vorn führen', pose: brPose(false) },
  ],
};
C.band_face_pull = { ...MOTIONS3D.face_pull, keys: MOTIONS3D.face_pull.keys.map(k => ({ ...k, label: k.label.replace('Seil', 'Band') })), props: [{ k: 'band', anchors: [[0, -1150, 1620], [0, -1150, 1620]] }, { k: 'bar', a: [0, -1175, -14], b: [0, -1175, 1900], r: 30 }] };
// Latzug mit Band im Knien: Arme lang oder gezogen
const blPose = pull => ({ root: place([pull ? -4 : 6, 0, 0], KN, [0, 0, 42]), spine: [pull ? -4 : 0, 0, 0], arm: { L: pull ? { t: [310, -120, 960], pole: [1, 0.5, -1], shrug: -20, pro: -16, grip: X_ } : { t: [235, -300, 1470], pole: [1, 0.3, 0], shrug: 35, pro: 5, grip: X_ } }, leg: { L: { t: [95, 362, 45], foot: [150, 0, 0], pole: [0, -0.7, -1] } } });
C.band_pulldown = {
  view: 30, el: 8, props: [{ k: 'band', anchors: [[60, -420, 2000], [-60, -420, 2000]] }, { k: 'bar', a: [-500, -420, 2010], b: [500, -420, 2010], r: 22 }],
  keys: [
    { d: 0.6, label: 'Knien, Band oben befestigt, Arme lang', pose: blPose(false) },
    { d: 1.0, label: 'Ellbogen nach unten zu den Rippen ziehen', pose: blPose(true) },
    { d: 0.5, label: 'Unten: Schulterblätter tief, Brust raus', pose: blPose(true) },
    { d: 1.5, label: 'Langsam nach oben führen lassen', pose: blPose(false) },
  ],
};

for (const [k, mo] of Object.entries(C)) MOTIONS3D['coach_' + k] = mo;
// Eingebaute Übungen mit einer Bewegung von oben (Übungs-ID = Schlüssel)
for (const k of ['nordic_curl', 'dead_hang', 'bird_dog', 'tibialis_raise', 'open_book', 'chest_stretch', 'band_row', 'superman', 'glute_bridge', 'wall_sit']) MOTIONS3D[k] = C[k];
for (const [k, mo] of Object.entries(EXTRA3D)) MOTIONS3D[k] = C[k] = mo;

// Name (deutsch oder englisch, klein geschrieben) → Bewegung. Der erste Treffer gilt. Varianten mit anderem Ablauf ausschließen.
const NAMES = [
  [/copenhagen/, 'copenhagen_plank'],
  [/^(?!.*(stand|steh|foam|faszien|blackroll)).*(\bab.?(wheel|roller)|bauch.?rolle|roll.?out)/, 'ab_wheel'],
  [/^(?!.*(cable|kabel|band|machine|maschine|seated|sitz|one|einarm)).*(reverse.?fl(y|ies)|rear.?delt.?fl(y|ies)|butterfly reverse)/, 'reverse_fly'],
  [/^(?!.*(reverse|rear|one|single|einarm|hinter)).*((cable|kabel).*(\bfl(y|ies)|crossover|cross.?over|butterfly)|fl(y|ie)s? am kabel)/, 'cable_fly'],
  [/^(?!.*(one|einarm|negativ|vs)).*\bchin.?ups?\b|klimm.*untergriff|untergriff.*klimm/, 'chinup'],
  [/^(?!.*(dumbbell|kurzhantel|kettlebell|goblet)).*(front.?squat|front.?kniebeuge)/, 'front_squat'],
  [/^(?!.*(cable|kabel|band|machine|maschine|reverse|rear|hinter|incline|schräg|one|einarm)).*(dumbbell|kurzhantel|chest|brust|\bdb\b).*(\bfl(y|ies)|fliegende)|^fliegende( mit kurzhanteln)?$/, 'db_fly'],
  [/^(?!.*(cable|kabel|band|barbell|langhantel|trizeps|triceps)).*(pull-?over|überz(u|ü)g)/, 'db_pullover'],
  [/^(?!.*(one|single|einarm|seil|rope)).*(straight.?arm.*(pull.?down|push.?down)|(latzug|lat-?drücken).*gestreckt)/, 'straight_arm_pulldown'],
  [/^(?!.*(barbell|langhantel|cable|kabel|band|machine|maschine|kneeling|overhead)).*(\bshrugs?\b|schulterheben)/, 'shrug'],
  [/^(?!.*(cable|kabel|band|barbell|langhantel|plate|scheibe|seated|sitz|one|einarm)).*(front.?raise|frontheben)/, 'front_raise'],
  [/^(?!.*(behind|hinter|leaning|both|reverse|rear)).*((cable|kabel).*(lateral.?raise|seitheben)|seitheben.*(kabel|cable))/, 'cable_lateral_raise'],
  [/^(?!.*(hammer|cable|kabel|barbell|langhantel|reverse)).*(incline|schrägbank).*curl/, 'incline_curl'],
  [/^(?!.*(barbell|langhantel|sz|ez|cable|kabel|band|one|einarm)).*(skull.?crusher|(trizeps|triceps).*(im liegen|liegend|lying))/, 'skullcrusher'],
  [/^(?!.*(barbell|langhantel|cable|kabel|band|behind|hinter|standing|stehend)).*(reverse.*wrist.?curl|unterarm-?curls? (umgekehrt|reverse))/, 'reverse_wrist_curl'],
  [/^(?!.*(barbell|langhantel|cable|kabel|band|behind|hinter|standing|stehend|reverse|umgekehrt)).*(wrist.?curl|unterarm-?curl|handgelenk-?curl)/, 'wrist_curl'],
  [/reverse.*nordic/, 'reverse_nordic'],
  [/^(?!.*(single|one|einbein|ball)).*(slid(er|ing).*(hamstring|leg).*curl|(hamstring|leg).*(slider|towel)|beinbeuger.*(tuch|rutsch|slider))/, 'slide_leg_curl'],
  [/^(?!.*(cable|kabel|standing|stehend|machine|maschine)).*(donkey.?kick|beinheben im vierfüßler)/, 'donkey_kick'],
  [/^(?!.*(plank|stütz)).*(side.?lying.*(adduction|inner)|innenschenkel.*seitenlage)/, 'adductor_raise'],
  [/^(?!.*(plank|stütz|clam|inner|adduc|rotation)).*(side.?lying.*(leg.?(raise|lift)|abduction)|beinheben.*(seitenlage|seitlich liegend))/, 'side_leg_raise'],
  [/^(?!.*(bicycle|fahrrad|cable|kabel|ball|side|seit|oblique|cross|decline|vertical|machine|maschine)).*reverse.?crunch/, 'reverse_crunch'],
  [/^(?!.*(bicycle|fahrrad|cable|kabel|ball|side|seit|oblique|cross|decline|vertical|machine|maschine|reverse|frog)).*\bcrunch(es)?\b/, 'crunch'],
  [/^(?!.*(cable|kabel|band|barbell|langhantel|stretch|dehn|yoga|seated|sitz)).*(\bside.?bends?\b|seitbeuge)/, 'side_bend'],
  [/turkish|türkisch/, 'turkish_getup'],
  [/open.?books?\b|buch.?öffnen|side.?lying.*thoracic.*rotation/, 'open_book'],
  [/clam.?shell/, 'clamshell'],
  [/cat.?(and.?)?cow|katze.?(und.?)?kuh/, 'cat_cow'],
  [/bird.?dog/, 'bird_dog'],
  [/^(?!.*(single|one|einbein|barbell|langhantel|march)).*(glute.?bridge|beckenheben|hüftheben am boden)/, 'glute_bridge'],
  [/^(?!.*(kneeling|quadruped|vierfüß|schrägbank)).*superman(?!.*(push|punch|liegest))/, 'superman'],
  [/hollow.?(body)?.?hold/, 'hollow_hold'],
  [/hip.?flexor.*stretch|hüftbeuger.*dehn/, 'hip_flexor_stretch'],
  [/^(?!.*reverse).*nordic/, 'nordic_curl'],
  [/knee.?to.?wall|knie.?(zur|an die).?wand/, 'knee_to_wall'],
  [/^(?!.*(single|one|einbein)).*(wall.?sit|wandsitz)/, 'wall_sit'],
  [/wall.?angel|wandengel/, 'wall_angel'],
  [/^(?!.*(seated|sitz)).*tibialis.*(raise|heben)/, 'tibialis_raise'],
  [/(brust|pec|chest).*(dehn|stretch).*(rack|ständer|door|tür)|(rack|ständer|door|tür).*(brust|pec|chest).*(dehn|stretch)/, 'chest_stretch'],
  [/(single.?leg|einbeinig).*(rdl|romanian|rumänisch)/, 'single_leg_rdl'],
  [/cossack/, 'cossack_squat'],
  [/\b(dead|passive).?hang\b/, 'dead_hang'],
  [/scap(ular|ula)?.?push.?up/, 'scap_pushup'],
  [/(seated|sitz).*\b(band|banded)\b.*(row\b|rudern)|\b(band|banded)\b.*(seated|sitz).*(row\b|rudern)|rudern.*sitz.*band|band-?rudern.*sitz|sitz.*band-?rudern/, 'seated_band_row'],
  [/\b(band|banded)\b.*face.?pull|face.?pull.*\bband\b/, 'band_face_pull'],
  [/\b(band|banded)\b.*(lat.?)?pull.?down|lat(zug|.?pull.?down).*\bband\b/, 'band_pulldown'],
  [/^(?!.*(upright|aufrecht|bent|vorgebeugt|single|einarm)).*(\b(band|banded)\b.*(\brows?\b|rudern)|(\brows?\b|rudern).*\bband\b|band-?rudern)/, 'band_row'],
];

// Bewegung zu einer Übung: eingebaute über die ID, eigene über den Namen. null = kein 3D-Modell.
export function motionFor(ex) {
  return MOTIONS3D[ex.id] || C[motionKey(ex)] || null;
}
// Name der Bewegung in COACH3D, die zum Übungsnamen passt
export function motionKey(ex) {
  const names = [ex.en, ex.name].filter(Boolean).map(s => s.toLowerCase());
  const hit = NAMES.find(([re]) => names.some(n => re.test(n)));
  return hit ? hit[1] : null;
}

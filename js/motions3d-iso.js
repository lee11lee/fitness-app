// 3D-Bewegungen der Isolationsübungen. Aufbau und Maße wie in motions3d.js.
// Sie gelten für die eingebauten Übungen (gleiche ID) und über den Namen auch für eigene Übungen (NAMES in motions3d-coach.js).
import { MOTIONS3D, PEL, HIP, GH, BENCH_BODY, BENCH, FOOT, STAND, incBody, place } from './motions3d.js';
import { COACH3D, PILLOW } from './motions3d-coach.js';

const X_ = [1, 0, 0], Y_ = [0, 1, 0], Z_ = [0, 0, 1];
const KN = [0, -66, 416]; // Knie im Stand
const ISO3D = {};
const I = ISO3D;

// Ablauf aus zwei Haltungen: Start, hin, halten, langsam zurück. texts: je ein Satz dazu, d: Dauer der vier Schritte
export const twoPose = (start, end, texts, d = [0.5, 1.0, 0.5, 1.6]) => [start, end, end, start].map((pose, i) => ({ d: d[i], label: texts[i], pose }));

// ---------- Brust, Latissimus ----------
// Fliegende: Arme leicht gebeugt, Hanteln zeigen längs
const flyArm = (t, pole) => ({ L: { t, pole, pro: -14, shrug: -10, bow: 1, grip: Y_ } });
I.db_fly = {
  view: 30, el: 16, props: [{ k: 'dumbbell' }, BENCH],
  keys: twoPose({ ...BENCH_BODY, arm: flyArm([75, 590, 1095], [1, -0.2, -0.2]) }, { ...BENCH_BODY, arm: flyArm([665, 545, 640], [0.2, -0.3, -1]) },
    ['Oben: Hanteln über der Brust, Ellbogen leicht gebeugt', 'Im weiten Bogen zur Seite senken', 'Unten: Dehnung in der Brust, nicht tiefer als die Schultern', 'Im gleichen Bogen wieder schließen'], [1.1, 1.7, 0.4, 1.1]),
};
// Überzug: eine Hantel in beiden Händen
const poArm = (t, pole, shrug) => ({ L: { t, pole, shrug, bow: 1, grip: X_ } });
I.db_pullover = {
  view: 80, el: 12, props: [{ k: 'kettlebell', r: 85 }, BENCH],
  keys: twoPose({ ...BENCH_BODY, arm: poArm([50, 575, 1112], [1, -0.3, 0], -5) }, { ...BENCH_BODY, arm: poArm([50, 1175, 690], [1, 0, 0.5], 25) },
    ['Gewicht über der Brust, Arme fast gestreckt', 'Im Bogen hinter den Kopf senken, Rippen bleiben unten', 'Hinten: Dehnung seitlich am Rücken', 'Im gleichen Bogen zurück über die Brust'], [1.2, 1.7, 0.4, 1.2]),
};
const spBody = { root: { p: [0, 90, -45], r: [24, 0, 0] }, spine: [-3, 0, 0], neck: [-12, 0, 0], leg: { L: FOOT(120, -52, 10, [0.1, -1, 0]) } };
// Gestreckte Arme an der Stange
const spArm = (t, shrug) => ({ L: { t, pole: [1, 0.3, 0.2], shrug, bow: 1, grip: X_ } });
I.straight_arm_pulldown = {
  view: 110, el: 8, props: [{ k: 'cable', anchor: [0, -900, 2150], mode: 'bar', w: 560 }],
  keys: twoPose({ ...spBody, arm: spArm([210, -770, 1420], 25) }, { ...spBody, arm: spArm([215, -290, 700], -15) },
    ['Leicht vorgebeugt, Arme lang, Stange vor dem Kopf', 'Mit langen Armen im Bogen zu den Oberschenkeln ziehen', 'Unten kurz halten, Schultern weg von den Ohren', 'Langsam nach oben führen lassen']),
};

// ---------- Schulter und Nacken ----------
// Schulterheben: up = Schultern in mm angehoben
const shPose = up => ({ root: { p: [0, 0, -6] }, arm: { L: { hang: [55, -25], pole: [0.6, 1, 0], shrug: up, grip: Y_ } }, leg: STAND() });
I.shrug = {
  view: 35, el: 8, props: [{ k: 'dumbbell', r: 65 }],
  keys: twoPose(shPose(-12), shPose(50), ['Aufrecht, Arme hängen lang', 'Schultern gerade nach oben zu den Ohren ziehen', 'Oben eine Sekunde halten', 'Langsam ganz ablassen'], [0.5, 0.9, 0.9, 1.6]),
};
const frBody = { root: { p: [0, 0, -6], r: [2, 0, 0] }, leg: STAND() };
I.front_raise = {
  view: 120, el: 8, props: [{ k: 'dumbbell' }],
  keys: twoPose({ ...frBody, arm: { L: { t: [200, -215, 740], pole: [1, 0.6, 0], bow: 1, grip: X_ } } }, { ...frBody, arm: { L: { t: [180, -680, 1325], pole: [1, 0, -0.4], bow: 1, grip: X_ } } },
    ['Hanteln vor den Oberschenkeln, Handrücken nach vorn', 'Arme nach vorn bis auf Schulterhöhe heben', 'Oben kurz halten, nicht zurücklehnen', 'Langsam absenken']),
};
// Hand in die Hüfte gestützt, rechte Seite
export const hipHand = { f: 't', t: [-185, -165, 915], pole: [-1, 0.9, 0], grip: X_ };
// Seitheben am Kabel: linker Arm
const clPose = arm => ({ root: { p: [0, 0, -6], r: [3, 0, 0] }, arm: { L: { bow: 1, ...arm }, R: hipHand }, leg: STAND() });
I.cable_lateral_raise = {
  view: 165, el: 8, props: [{ k: 'cable', side: 'L', mode: 'grip', anchor: [-850, -210, 60] }],
  keys: twoPose(clPose({ t: [95, -275, 760], pole: [1, 0.2, 0], pron: 80 }), clPose({ t: [725, -200, 1280], pole: [0, 0.4, 1], pron: 80 }),
    ['Seitlich zum Kabel, die äußere Hand hält den Griff vor dem Körper', 'Arm seitlich bis auf Schulterhöhe heben', 'Oben kurz halten, Schulter bleibt unten', 'Langsam vor den Körper zurück']),
};

// ---------- Arme ----------
// Schrägbank-Curl: Oberarme hängen hinter dem Körper
const icArm = (t, pole) => ({ L: { t, pole, shrug: -6, pro: -10, grip: X_ } });
I.incline_curl = {
  view: 110, el: 8, props: [{ k: 'dumbbell' }, { k: 'slab', c: [0, 315, 549], size: [280, 900, 80], rx: 35 }, { k: 'box', box: [[-140, -250, 160], [140, 100, 410]] }],
  keys: twoPose({ ...incBody, arm: icArm([240, 365, 262], [0.1, 1, 0]) }, { ...incBody, arm: icArm([235, 105, 840], [0.1, 0.1, -1]) },
    ['Zurückgelehnt, Arme hängen lang nach unten', 'Nur den Unterarm hochbeugen, der Oberarm bleibt hängen', 'Oben den Bizeps kurz anspannen', 'Langsam ganz strecken']),
};
// Trizepsstrecken im Liegen: Oberarme bleiben, nur die Unterarme gehen
const scArm = (t, pole) => ({ L: { t, pole, pro: -4, grip: Y_ } });
I.skullcrusher = {
  view: 75, el: 12, props: [{ k: 'dumbbell' }, BENCH],
  keys: twoPose({ ...BENCH_BODY, arm: scArm([165, 700, 1120], [0.2, -1, 0.1]) }, { ...BENCH_BODY, arm: scArm([165, 985, 690], [0.15, -0.3, 1]) },
    ['Arme gestreckt über den Schultern, leicht Richtung Kopf', 'Nur die Ellbogen beugen, Hanteln neben den Kopf', 'Unten: Dehnung im Trizeps', 'Ellbogen strecken, Oberarme bleiben stehen'], [1.0, 1.6, 0.3, 1.0]),
};
// Unterarm-Curls im Sitzen: Unterarme liegen auf den Oberschenkeln, nur das Handgelenk bewegt sich
const wcBody = { root: place([32, 0, 0], HIP, [0, 40, 520]), spine: [14, 0, 0], neck: [-6, 0, 0], leg: { L: { t: [165, -400, 54], foot: [0, 0, 8], pole: [0.1, -1, 0.3] } } };
// up: Handfläche nach oben (Beuger) oder unten (Strecker), wrist: Beugung des Handgelenks in Grad
const wcPose = (up, wrist) => ({ ...wcBody, arm: { L: { t: [165, -600, 555], pole: [0.4, 0.7, -0.8], pron: up ? 0 : 156, wrist } } });
const wcProps = [{ k: 'dumbbell', r: 45 }, { k: 'box', box: [[-260, -160, 160], [260, 260, 388]] }];
I.wrist_curl = {
  view: 115, el: 14, props: wcProps,
  keys: twoPose(wcPose(true, -45), wcPose(true, 45), ['Unterarme auf den Oberschenkeln, Handflächen nach oben', 'Nur die Handgelenke nach oben beugen', 'Oben kurz halten', 'Langsam absenken'], [0.4, 0.9, 0.6, 1.4]),
};
I.reverse_wrist_curl = {
  view: 115, el: 14, props: wcProps,
  keys: twoPose(wcPose(false, 45), wcPose(false, -40), ['Unterarme auf den Oberschenkeln, Handrücken nach oben', 'Nur die Handrücken nach oben ziehen', 'Oben kurz halten', 'Langsam absenken'], [0.4, 0.9, 0.6, 1.4]),
};

// ---------- Beine und Gesäß ----------
const kneeLeg = { t: [95, 362, 45], foot: [150, 0, 0], pole: [0, -0.7, -1] };
const foldedArms = { L: { f: 't', t: [-70, -275, 1235], pole: [1, -0.4, -0.6], grip: Z_ } };
// Knien und als gerade Linie um a Grad zurücklehnen
const rnPose = a => ({ root: { r: [-a, 0, 0], rest: HIP, world: [0, 0, 42], lever: HIP.map((v, i) => v - KN[i]), tilt: -a }, neck: [a * 0.4, 0, 0], arm: foldedArms, leg: { L: kneeLeg } });
I.reverse_nordic = {
  view: 80, el: 8, props: [],
  keys: twoPose(rnPose(0), rnPose(42), ['Aufrecht knien, Gesäß fest', 'Als gerade Linie langsam nach hinten lehnen', 'Nur so weit, wie die Hüfte gestreckt bleibt', 'Mit den Oberschenkeln wieder hochziehen'], [0.6, 2.2, 0.3, 1.5]),
};
const floorArm = { L: { t: [285, 0, 28], pole: [1, 0, 0.2], grip: X_ } };
// Beinbeuger mit Rutschtuch: Brücke, die Fersen rutschen vor und zurück
export const slPose = (lift, y, foot) => ({ root: place([-90 - lift, 0, 0], GH, [0, 506, 92]), neck: [lift * 1.3, 0, 0], arm: floorArm, leg: { L: { t: [110, y, 48], foot: [foot, 0, 6], pole: [0.1, -0.3, 1] } } });
I.slide_leg_curl = {
  view: 75, el: 10, props: [],
  keys: twoPose(slPose(26, -330, -22), slPose(8, -722, -68), ['Brücke: Hüfte oben, Fersen auf einem Tuch nah am Gesäß', 'Fersen langsam wegrutschen, Hüfte bleibt vom Boden weg', 'Lang gestreckt kurz halten', 'Fersen wieder heranziehen, Hüfte steigt'], [1.3, 2.0, 0.3, 1.3]),
};
const quadArm = { L: { t: [175, -490, 32], pole: [0.4, 1, 0], grip: Y_ } };
const mirKnee = { ...kneeLeg, t: [-95, 362, 45] };
// Vierfüßler, linkes Bein mit gebeugtem Knie nach hinten oben
const dkPose = leg => ({ root: place([83.8, 0, 0], HIP, [0, 0, 445]), neck: [-14, 0, 0], arm: quadArm, leg: { L: leg, R: mirKnee } });
I.donkey_kick = {
  view: 75, el: 10, props: [],
  keys: twoPose(dkPose(kneeLeg), dkPose({ t: [95, 420, 815], foot: [180, 0, 0], pole: [0, 1, -1] }), ['Vierfüßler, Rücken gerade, Bauch fest', 'Ferse mit gebeugtem Knie zur Decke drücken', 'Oben das Gesäß anspannen, kein Hohlkreuz', 'Langsam absenken'], [0.5, 1.1, 0.7, 1.4]),
};

// ---------- Seitenlage rechts (Kopf nach −x, Gesicht nach −y) ----------
const lyingArms = { L: { f: 't', t: [150, -330, 1010], pole: [0.8, 1, 0], grip: X_ }, R: { t: [-560, -330, 35], pole: [1, -0.3, 0], pro: 20, grip: X_ } };
const sideBody = { root: place([0, -90, 0], HIP, [0, 0, 146]), spine: [0, 0, 13], arm: lyingArms };
const longLeg = (y, z) => ({ t: [745, y, z], pole: [0, -1, 0], footFollow: true });
I.side_leg_raise = {
  view: 195, el: 14, props: [PILLOW],
  keys: twoPose({ ...sideBody, leg: { L: longLeg(-60, 190), R: longLeg(-90, 50) } }, { ...sideBody, leg: { L: { t: [650, 10, 560], pole: [0, -1, 0], footFollow: true }, R: longLeg(-90, 50) } },
    ['Seitenlage, Beine lang, Körper eine Linie', 'Oberes Bein mit der Ferse voran heben', 'Oben halten, das Becken kippt nicht', 'Langsam absenken'], [0.5, 1.1, 0.7, 1.5]),
};
const crossLeg = { t: [440, -330, 54], foot: [0, 0, 72], pole: [0.2, -0.4, 1] };
I.adductor_raise = {
  view: 200, el: 16, props: [PILLOW],
  keys: twoPose({ ...sideBody, leg: { L: crossLeg, R: longLeg(-60, 48) } }, { ...sideBody, leg: { L: crossLeg, R: longLeg(-60, 260) } },
    ['Seitenlage, oberer Fuß steht vor dem unteren Bein', 'Unteres Bein gestreckt anheben', 'Oben die Innenseite anspannen und halten', 'Langsam absenken'], [0.5, 1.0, 0.9, 1.4]),
};

// ---------- Bauch ----------
const hookLeg = { L: { t: [115, -335, 54], foot: [0, 0, 8], pole: [0.1, -0.3, 1] } };
// Rückenlage, Brustkorb um a Grad eingerollt
const crPose = a => ({ root: place([-90, 0, 0], PEL, [0, 0, 104]), spine: [a, 0, 0], neck: [a * 0.5, 0, 0], arm: foldedArms, leg: hookLeg });
I.crunch = {
  view: 75, el: 10, props: [],
  keys: twoPose(crPose(0), crPose(38), ['Rückenlage, Füße aufgestellt, Arme vor der Brust', 'Ausatmen und die Rippen zum Becken einrollen', 'Oben kurz halten, unterer Rücken bleibt liegen', 'Langsam Wirbel für Wirbel ablegen'], [0.4, 1.1, 0.6, 1.5]),
};
// Reverse Crunch: Becken um a Grad eingerollt, der Brustkorb bleibt liegen
const rcPose = (a, z, y, foot) => ({ root: place([-90 - a, 0, 0], PEL, [0, a * 0.9, 104 + a * 1.6]), spine: [a, 0, 0], arm: floorArm, leg: { L: { t: [95, y, z], pole: [0, 0.3, 1], footFollow: true } } });
I.reverse_crunch = {
  view: 75, el: 10, props: [],
  keys: twoPose(rcPose(0, 500, -375), rcPose(34, 780, -60), ['Rückenlage, Knie über der Hüfte, Arme am Boden', 'Becken einrollen, bis das Gesäß abhebt', 'Oben kurz halten, ohne Schwung', 'Langsam Wirbel für Wirbel ablegen'], [0.5, 1.1, 0.4, 1.6]),
};
// Seitbeugen: Rumpf um a Grad zur linken Seite geneigt, Gewicht links
const sbPose = a => ({ root: { p: [0, 0, -6] }, spine: [0, 0, a], neck: [0, 0, -a * 0.3], arm: { L: { hang: [60, -10], pole: [0.6, 1, 0], grip: Y_ }, R: hipHand }, leg: STAND(120) });
I.side_bend = {
  view: 170, el: 8, props: [{ k: 'dumbbell', side: 'L', r: 65 }],
  keys: twoPose(sbPose(24), sbPose(-14), ['Zur Seite des Gewichts neigen, Hüfte bleibt stehen', 'Mit der anderen Bauchseite aufrichten', 'Etwas zur Gegenseite neigen und kurz halten', 'Langsam wieder absenken'], [0.4, 1.3, 0.5, 1.6]),
};

for (const [key, motion] of Object.entries(ISO3D)) MOTIONS3D[key] = COACH3D[key] = motion;
MOTIONS3D.clamshell = COACH3D.clamshell;

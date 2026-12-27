// 3D-Bewegungen für später ergänzte Kraftübungen. Aufbau und Maße wie in motions3d.js.
// Sie gelten für die eingebauten Übungen (gleiche ID) und über den Namen auch für eigene Übungen (NAMES in motions3d-coach.js).
import { PEL, HIP, place, onBall, FOOT } from './motions3d.js';

const X_ = [1, 0, 0], Y_ = [0, 1, 0], Z_ = [0, 0, 1];
const KN = [0, -66, 416]; // Knie im Stand
export const EXTRA3D = {};
const E = EXTRA3D;

// ---------- Copenhagen Plank: linker Unterarm am Boden, rechter Fuß innen auf der Bank (Kopf nach +x) ----------
const cpFoot = { t: [-790, -52, 470], footFollow: true, pole: [0, -1, 0] };
const cpArms = { L: { t: [505, -350, 32], pole: [0, 0.2, -1], grip: X_ }, R: { f: 't', t: [-215, -190, 860], pole: [-1, 0.6, 0], grip: Z_ } };
// Copenhagen Plank: Hüfte oben oder abgesenkt
const cpPose = up => ({
  root: up ? place([0, 85, 0], [163, -74, 1326], [500, -52, 298]) : place([0, 64, 0], [163, -74, 1326], [500, -52, 298]),
  neck: [0, 0, up ? 0 : -8], arm: cpArms,
  leg: { L: up ? { t: [-774, -52, 282], pole: [0, -1, 0], footFollow: true } : { t: [-735, -52, 45], pole: [0, -1, 0], footFollow: true }, R: cpFoot },
});
E.copenhagen_plank = {
  view: 165, el: 12,
  props: [{ k: 'box', box: [[-900, -500, 350], [-640, 400, 420]] }, { k: 'box', box: [[-820, -460, -14], [-720, -400, 350]] }, { k: 'box', box: [[-820, 300, -14], [-720, 360, 350]] }],
  keys: [
    { d: 0.8, label: 'Unterarm unter der Schulter, oberer Fuß innen auf der Bank', pose: cpPose(false) },
    { d: 1.2, label: 'Oberes Bein in die Bank drücken und die Hüfte heben', pose: cpPose(true) },
    { d: 3.0, label: 'Halten: Kopf, Hüfte und Füße in einer Linie', pose: cpPose(true) },
    { d: 1.4, label: 'Langsam absenken', pose: cpPose(false) },
  ],
};

// ---------- Ab Wheel: das Becken schwenkt um die Knie, die Hände bleiben auf Achshöhe des Rades ----------
// Becken beim Knien: um tilt Grad um die Knie geschwenkt, r Grad geneigt
const kneel = (tilt, r) => ({ r: [r, 0, 0], rest: HIP, world: [0, 0, 42], lever: HIP.map((v, i) => v - KN[i]), tilt });
const awLeg = { L: { t: [95, 362, 45], foot: [150, 0, 0], pole: [0, -0.7, -1] } };
// Ganze Haltung am Rad. y: Lage der Hände
const awPose = (tilt, r, spine, neck, y, pole) => ({ root: kneel(tilt, r), spine: [spine, 0, 0], neck: [neck, 0, 0], leg: awLeg, arm: { L: { t: [115, y, 81], pole, grip: X_ } } });
const awIn = awPose(4, 58, 14, -10, -560, [1, 0.3, 0]);
const awOut = awPose(72, 76, 5, -6, -1530, [1, 0, 0.4]);
E.ab_wheel = {
  view: 95, el: 8, props: [{ k: 'wheel' }],
  keys: [
    { d: 0.6, label: 'Knien, Rad unter den Schultern, Bauch fest, Becken leicht eingerollt', pose: awIn },
    { d: 2.2, label: 'Langsam nach vorn rollen, Hüfte und Arme strecken sich zusammen', pose: awOut },
    { d: 0.5, label: 'Nur so weit, wie der untere Rücken nicht durchhängt', pose: awOut },
    { d: 1.6, label: 'Mit dem Bauch zurückziehen', pose: awIn },
  ],
};

// ---------- Reverse Flys, vorgebeugt mit Kurzhanteln ----------
const rfBody = { root: { p: [0, 250, -112], r: [68, 0, 0] }, spine: [-4, 0, 0], neck: [-22, 0, 0], leg: { L: FOOT(120, -52, 10, [0.15, -1, 0]) } };
const rfDown = { ...rfBody, arm: { L: { hang: [-20, -20], pole: [1, 0.4, 0.2], pro: 12, bow: 1, grip: Y_ } } };
const rfUp = { ...rfBody, arm: { L: { f: 't', t: [725, -55, 1300], pole: [0.1, 1, 0.1], pro: -18, bow: 1, grip: Z_ } } };
E.reverse_fly = {
  view: 150, el: 14, props: [{ k: 'dumbbell', r: 45 }],
  keys: [
    { d: 0.5, label: 'Weit vorgebeugt, Rücken gerade, Arme hängen', pose: rfDown },
    { d: 1.0, label: 'Arme seitlich heben, Ellbogen leicht gebeugt', pose: rfUp },
    { d: 0.5, label: 'Oben auf Schulterhöhe kurz halten', pose: rfUp },
    { d: 1.6, label: 'Langsam ablassen', pose: rfDown },
  ],
};

// ---------- Cable Flys: Seilzüge auf Schulterhöhe links und rechts, Schrittstellung ----------
const cfBody = { root: { p: [0, -40, -35], r: [8, 0, 0] }, neck: [-4, 0, 0], leg: { L: FOOT(105, -260, 6, [0.1, -1, 0]), R: { ...onBall([-105, 90, -14], 24), pole: [-0.1, -1, 0] } } };
const cfOpen = { ...cfBody, arm: { L: { f: 't', t: [715, -175, 1310], pole: [0.1, 1, -0.5], pro: -14, shrug: -8, bow: 1, grip: Z_ } } };
const cfShut = { ...cfBody, arm: { L: { f: 't', t: [48, -665, 1275], pole: [1, 0.2, -0.3], pro: 14, shrug: -8, bow: 1, grip: Z_ } } };
E.cable_fly = {
  view: 155, el: 10, props: [{ k: 'cable', side: 'L', mode: 'grip', anchor: [1050, 190, 1420] }, { k: 'cable', side: 'R', mode: 'grip', anchor: [-1050, 190, 1420] }],
  keys: [
    { d: 0.6, label: 'Schrittstellung, Arme weit offen, Ellbogen leicht gebeugt', pose: cfOpen },
    { d: 1.1, label: 'Hände im weiten Bogen vor der Brust zusammenführen', pose: cfShut },
    { d: 0.6, label: 'Vorn kurz halten, Brust anspannen', pose: cfShut },
    { d: 1.7, label: 'Langsam öffnen, bis die Brust dehnt', pose: cfOpen },
  ],
};

// ---------- Chin-up: Untergriff, schulterbreit ----------
const BAR_Z = 2120;
const cuLeg = { L: { f: 'p', t: [92, -110, 70], pole: [0, -1, 0], footFollow: true } };
const cuLow = { root: { p: [0, 30, 85] }, arm: { L: { t: [185, -45, BAR_Z], pole: [0.5, -1, 0], shrug: 45, pro: 8, grip: X_ } }, leg: cuLeg };
const cuTop = { root: { p: [0, 45, 715], r: [-10, 0, 0] }, spine: [-6, 0, 0], neck: [-6, 0, 0], arm: { L: { t: [185, -45, BAR_Z], pole: [0.45, -0.5, -1], shrug: -25, pro: -8, grip: X_ } }, leg: cuLeg };
E.chinup = {
  view: 150, el: 6, props: [{ k: 'bar', a: [-600, -45, BAR_Z], b: [600, -45, BAR_Z], r: 16 }],
  keys: [
    { d: 0.8, label: 'Hang im Untergriff, Handflächen zeigen zu dir', pose: cuLow },
    { d: 1.3, label: 'Schultern tief, Ellbogen nach unten zu den Rippen ziehen', pose: cuTop },
    { d: 0.5, label: 'Kinn über der Stange, Brust raus', pose: cuTop },
    { d: 1.8, label: 'Langsam absenken, bis die Arme lang sind', pose: cuLow },
  ],
};

// ---------- Frontkniebeuge: Stange auf den vorderen Schultern, Ellbogen hoch ----------
// Die Stange liegt auf den Fingern, nicht in der Faust: offene Hand, Handrücken nach unten, Finger nach hinten. a = Neigung des Rumpfs
const fsArm = a => { const c = Math.cos(a * Math.PI / 180), n = Math.sin(a * Math.PI / 180); return { L: { f: 't', t: [225, -172, 1362], flat: 1, palm: [0, n, -c], fdir: [0.35, c, n], pole: [0.38, -1, -0.35], shrug: 8, pro: 14 } }; };
const fsFoot = { L: FOOT(150, -52, 18, [0.35, -1, 0]) };
const fsTop = { root: { p: [0, 0, -6], r: [1, 0, 0] }, spine: [-3, 0, 0], arm: fsArm(0), leg: fsFoot };
const fsLow = { root: { p: [0, 190, -415], r: [27, 0, 0] }, spine: [-3, 0, 0], neck: [-16, 0, 0], arm: fsArm(25), leg: fsFoot };
E.front_squat = {
  view: 125, el: 8, props: [{ k: 'barbell' }],
  keys: [
    { d: 0.6, label: 'Stange liegt vorn auf den Schultern, Ellbogen hoch', pose: fsTop },
    { d: 1.6, label: 'Senkrecht nach unten, Oberkörper bleibt aufrecht', pose: fsLow },
    { d: 0.3, label: 'Unten: Ellbogen oben halten, Fersen am Boden', pose: fsLow },
    { d: 1.1, label: 'Hochdrücken, die Ellbogen führen', pose: fsTop },
  ],
};

// ---------- Turkish Get-up: Gewicht links, Kopf anfangs nach +y, am Ende Blick nach −y ----------
// Fest am Boden bleiben: linker Fuß die ganze Zeit, rechte Hand vom Aufstützen bis zum Kniestand, rechtes Knie danach.
const tgL = { over: [0, 0], pole: [1, 0.3, 0], grip: X_ };
const tgHand = { t: [-470, 215, 32], fdir: [-0.7, 0.7, 0], pole: [-0.3, 0.6, -1], grip: X_ };
const tgFoot = { t: [150, -400, 54], foot: [0, 0, 8], pole: [0.2, -0.5, 1] };
const tgFlat = { t: [-190, -745, 45], foot: [-80, 0, -10], pole: [-0.1, 0, 1] };
const tgKnee = { t: [-95, 425, 45], foot: [150, 0, 0], pole: [0, -0.7, -1] };
const tgLie = { root: place([-90, 0, 0], PEL, [0, 0, 104]), neck: [6, 0, 0], arm: { L: tgL, R: { t: [-550, 120, 32], fdir: [-0.8, -0.6, 0], pole: [-0.3, 1, 0], grip: X_ } }, leg: { L: tgFoot, R: tgFlat } };
const tgElbow = { root: place([-55, -25, 0], PEL, [0, 0, 104]), neck: [6, 0, 0], arm: { L: tgL, R: tgHand }, leg: { L: tgFoot, R: tgFlat } };
const tgSit = { root: place([-25, -22, 0], PEL, [0, 0, 104]), neck: [-6, 0, 0], arm: { L: tgL, R: tgHand }, leg: { L: tgFoot, R: tgFlat } };
const tgSweep = { root: place([0, -73, -25], PEL, [60, -15, 490]), neck: [0, 0, 0], arm: { L: tgL, R: tgHand }, leg: { L: tgFoot, R: tgKnee } };
const tgPass = { root: place([-10, -61, -12], PEL, [45, -5, 400]), arm: { L: tgL, R: tgHand }, leg: { L: tgFoot, R: { t: [-90, -80, 115], foot: [22, 4, -34], pole: [-0.7, -1, 0.2], detour: [0, 0, 130] } } };
const tgHalf = { root: place([-3, 0, 0], HIP, [0, 40, 443]), arm: { L: tgL, R: { hang: [-45, -10], pole: [-0.6, 1, 0], grip: Y_ } }, leg: { L: tgFoot, R: tgKnee } };
const tgRise = { root: place([14, 0, 0], HIP, [0, -60, 640]), arm: tgHalf.arm, leg: { L: tgFoot, R: { ...onBall([-105, 470, -14], 60), pole: [-0.1, -1, -0.2], detour: [0, 0, 60] } } };
const tgStand = { root: { p: [0, -348, -8] }, arm: tgHalf.arm, leg: { L: tgFoot, R: FOOT(-115, -400, -8) } };
E.turkish_getup = {
  view: 215, el: 12, props: [{ k: 'kettlebell', side: 'L', rack: 1, r: 85 }],
  keys: [
    { d: 1.0, label: 'Rückenlage, Gewicht senkrecht über der Schulter, ein Knie angestellt', pose: tgLie },
    { d: 1.3, label: 'Über den freien Arm auf den Ellbogen rollen', pose: tgElbow },
    { d: 1.0, label: 'Auf die Hand hochdrücken, Brust aufrecht', pose: tgSit },
    { d: 0.9, label: 'Hüfte heben und das lange Bein anziehen', pose: tgPass },
    { d: 0.8, label: 'Bein nach hinten durchziehen und das Knie ablegen', pose: tgSweep },
    { d: 1.2, label: 'Oberkörper aufrichten in den Halbkniestand', pose: tgHalf },
    { d: 0.8, label: 'Zehen aufstellen und über den vorderen Fuß hochdrücken', pose: tgRise },
    { d: 0.9, label: 'Aufstehen, der Arm bleibt gestreckt über Kopf', pose: tgStand },
    { d: 0.8, label: 'Oben ruhig stehen, Bauch und Gesäß fest', pose: tgStand },
    { d: 0.9, label: 'Den gleichen Weg zurück: großer Schritt nach hinten', pose: tgRise },
    { d: 0.9, label: 'Knie sanft absetzen', pose: tgHalf },
    { d: 1.2, label: 'Hand auf den Boden', pose: tgSweep },
    { d: 0.8, label: 'Bein wieder nach vorn durchziehen', pose: tgPass },
    { d: 0.9, label: 'Hinsetzen, Bein lang ausstrecken', pose: tgSit },
    { d: 1.0, label: 'Auf den Ellbogen', pose: tgElbow },
    { d: 1.3, label: 'Langsam Wirbel für Wirbel ablegen', pose: tgLie },
  ],
};

// 3D-Bewegungen für Yoga und Surf-Vorbereitung. Aufbau und Maße wie in motions3d.js.
import { MOTIONS3D, AN, GH, HIP, place, onBall, FOOT, STAND } from './motions3d.js';
import { COACH3D } from './motions3d-coach.js';
import './motions3d-iso.js'; // meldet die Isolationsübungen an

const M = MOTIONS3D;
const X_ = [1, 0, 0], Y_ = [0, 1, 0], Z_ = [0, 0, 1];
// Spiegelt eine Angabe in Weltkoordinaten von links nach rechts
const mir = s => ({ ...s, ...(s.t ? { t: [-s.t[0], s.t[1], s.t[2]] } : {}), ...(s.pole ? { pole: [-s.pole[0], s.pole[1], s.pole[2]] } : {}), ...(s.foot ? { foot: [s.foot[0], -s.foot[1], -s.foot[2]] } : {}) });
const up = { f: 't', t: [140, -110, 1955], pole: [1, 0, 0], shrug: 25, grip: Y_ }; // Arme gestreckt über Kopf
const hang = { hang: [35, -10], pole: [0.6, 1, 0], grip: Y_ };
const kneel = { t: [95, 362, 45], foot: [150, 0, 0], pole: [0, -0.7, -1] }; // Unterschenkel liegt am Boden

// ---------- Yoga ----------
// Herabschauender Hund: Füße um th Grad auf die Ballen gekippt
const ddFeet = (th, pole) => ({ L: { ...onBall([100, 305, -14], th), pole, detour: [0, 0, 28] } });
const ddHand = { t: [215, -905, 34], pole: [0.8, 0.5, 0.2], grip: Y_ };
const ddPlank = { root: place([74.3, 0, 0], AN, onBall([0, 305, -14], 72).t), neck: [-8, 0, 0], arm: { L: ddHand }, leg: ddFeet(72, [0, -0.3, -1]) };
const ddDog = { root: { ...place([124, 0, 0], HIP, [0, -22, 684]), detour: [0, -40, 60] }, spine: [-4, 0, 0], neck: [4, 0, 0], arm: { L: { ...ddHand, shrug: 25 } }, leg: ddFeet(12, [0, -1, 0.2]) };
M.yoga_downdog = {
  view: 80, el: 8, props: [],
  keys: [
    { d: 1.6, label: 'Stütz: Hände unter den Schultern, Körper lang', pose: ddPlank },
    { d: 1.8, label: 'Hüfte weit nach hinten oben schieben', pose: ddDog },
    { d: 3.0, label: 'Halten: Rücken lang, Fersen Richtung Boden', pose: ddDog },
  ],
};

const prLeg = { L: { t: [95, 762, 62], foot: [158, 0, 0], pole: [0, 0, -1] } };
const coArm = { t: [235, -470, 32], pole: [0.4, 1, 0.3], grip: Y_ };
const coLow = { root: place([90, 0, 0], HIP, [0, 0, 118]), neck: [-8, 0, 0], arm: { L: coArm }, leg: prLeg };
const coUp = { root: place([84, 0, 0], HIP, [0, 0, 118]), spine: [-44, 0, 0], neck: [-10, 0, 0], arm: { L: { ...coArm, shrug: -15, pro: -14 } }, leg: prLeg };
M.yoga_cobra = {
  view: 75, el: 10, props: [],
  keys: [
    { d: 0.8, label: 'Bauchlage, Hände neben der Brust, Ellbogen eng', pose: coLow },
    { d: 1.8, label: 'Brustbein nach vorn oben heben, Schambein bleibt am Boden', pose: coUp },
    { d: 2.5, label: 'Halten: Schultern tief, Nacken lang', pose: coUp },
    { d: 1.6, label: 'Wirbel für Wirbel ablegen', pose: coLow },
  ],
};

const chHand = { t: [185, -640, 32], pole: [0.7, 0.8, 0.3], grip: Y_ };
const chKnee = { L: { ...kneel, t: [80, 362, 62], pole: [0.45, -1, -0.25] } };
const chQuad = { root: place([84.8, 0, 0], HIP, [0, -30, 462]), neck: [-10, 0, 0], arm: { L: chHand }, leg: chKnee };
const chDown = { root: { ...place([84, 0, 0], HIP, [0, 345, 240]), detour: [0, 0, 45] }, spine: [26, 0, 0], neck: [-14, 0, 0], arm: { L: { ...chHand, shrug: 20 } }, leg: chKnee };
M.yoga_child = {
  view: 80, el: 10, props: [],
  keys: [
    { d: 1.0, label: 'Vierfüßler, Knie etwas weiter als hüftbreit', pose: chQuad },
    { d: 1.8, label: 'Gesäß zu den Fersen schieben, Arme bleiben lang', pose: chDown },
    { d: 3.5, label: 'Stirn ablegen, ruhig in den Rücken atmen', pose: chDown },
    { d: 1.6, label: 'Langsam zurück', pose: chQuad },
  ],
};

const w1Legs = { L: FOOT(90, -480, 4, [0.1, -1, 0.2]), R: { t: [-110, 476, 54], foot: [0, 0, -42], pole: [-0.6, -1, 0] } };
const w1High = { root: place([0, 0, 0], HIP, [0, 5, 606]), arm: { L: hang }, leg: w1Legs };
const w1Low = { root: place([-2, 0, 0], HIP, [0, -95, 555]), spine: [-8, 0, 0], neck: [-6, 0, 0], arm: { L: up }, leg: w1Legs };
M.yoga_warrior1 = {
  view: 70, el: 6, props: [],
  keys: [
    { d: 0.8, label: 'Weiter Schritt, hinterer Fuß leicht ausgedreht', pose: w1High },
    { d: 1.8, label: 'Vorderes Knie beugen, Arme über den Kopf heben', pose: w1Low },
    { d: 3.0, label: 'Halten: Becken zeigt nach vorn, hinteres Bein kräftig', pose: w1Low },
    { d: 1.5, label: 'Hochkommen, dann Seite wechseln', pose: w1High },
  ],
};

const w2Legs = { L: { t: [570, -52, 54], foot: [0, 0, 90], pole: [1, -0.1, 0.2] }, R: { t: [-548, -52, 54], foot: [0, 0, 8], pole: [0.1, -1, 0] } };
const w2Arm = { f: 't', t: [745, -74, 1335], pole: [0, 0.6, -1], grip: Y_ };
const w2High = { root: place([0, 0, 0], HIP, [35, -72, 612]), arm: { L: hang }, leg: w2Legs };
const w2Low = { root: place([0, 0, 0], HIP, [115, -72, 545]), neck: [0, -65, 0], arm: { L: w2Arm }, leg: w2Legs };
M.yoga_warrior2 = {
  view: 165, el: 6, props: [],
  keys: [
    { d: 0.8, label: 'Weiter Stand, vorderer Fuß zeigt zur Seite', pose: w2High },
    { d: 1.8, label: 'Vorderes Knie über den Knöchel beugen, Arme zur Seite', pose: w2Low },
    { d: 3.0, label: 'Halten: Oberkörper senkrecht, Blick über die vordere Hand', pose: w2Low },
    { d: 1.5, label: 'Hochkommen, dann Seite wechseln', pose: w2High },
  ],
};

const trLegs = { L: { t: [492, -52, 54], foot: [0, 0, 90], pole: [1, -0.1, 0.3] }, R: { t: [-545, -52, 54], foot: [0, 0, 8], pole: [0.1, -1, 0] } };
const trHigh = { root: place([0, 0, 0], HIP, [-40, -72, 652]), arm: { L: { t: [745, -54, 1170], pole: [0, 1, -0.3], grip: X_ }, R: mir(w2Arm) }, leg: trLegs };
const trLow = { root: place([0, 38, 0], HIP, [-55, -72, 636]), spine: [0, 0, 36], neck: [0, 40, 0], arm: { L: { t: [430, -112, 250], pole: [0, 1, 0], grip: X_ }, R: mir(w2Arm) }, leg: trLegs };
M.yoga_triangle = {
  view: 170, el: 6, props: [],
  keys: [
    { d: 1.0, label: 'Weiter Stand, beide Beine gestreckt, Arme zur Seite', pose: trHigh },
    { d: 2.0, label: 'Seitlich über das vordere Bein neigen, beide Flanken lang', pose: trLow },
    { d: 3.0, label: 'Halten: untere Hand am Schienbein, oberer Arm zur Decke', pose: trLow },
    { d: 1.6, label: 'Aufrichten, dann Seite wechseln', pose: trHigh },
  ],
};

const teStand = { root: { p: [0, 0, -5] }, arm: { L: hang }, leg: { L: FOOT(45, -52, 4), R: FOOT(-95, -52, -8) } };
const prayer = { f: 't', t: [22, -300, 1210], pole: [1, 0.2, -0.8], grip: Z_ };
const teFoot = { t: [-40, -80, 640], foot: [90, 0, -90], pole: [-1, -0.25, 0] };
// Baum: Arme a, ein Fuß am Oberschenkel
const teTree = a => ({ root: { p: [-10, 0, -5] }, arm: { L: a }, leg: { L: FOOT(45, -52, 4), R: teFoot } });
M.yoga_tree = {
  view: 165, el: 6, props: [],
  keys: [
    { d: 0.8, label: 'Aufrecht stehen, Gewicht auf ein Bein', pose: teStand },
    { d: 1.6, label: 'Fußsohle an die Innenseite des Oberschenkels setzen', pose: teTree(prayer) },
    { d: 1.6, label: 'Arme nach oben strecken, Blick auf einen festen Punkt', pose: teTree({ ...up, t: [60, -110, 1955] }) },
    { d: 3.0, label: 'Halten: Standbein fest, Becken gerade', pose: teTree({ ...up, t: [60, -110, 1955] }) },
    { d: 1.6, label: 'Langsam lösen, dann Seite wechseln', pose: teStand },
  ],
};

const caFoot = { L: FOOT(75, -52, 0, [0.05, -1, 0]) };
const caStand = { root: { p: [0, 0, -6] }, arm: { L: hang }, leg: caFoot };
const caSit = { root: { p: [0, 210, -270], r: [36, 0, 0] }, spine: [-8, 0, 0], neck: [-10, 0, 0], arm: { L: up }, leg: caFoot };
M.yoga_chair = {
  view: 80, el: 6, props: [],
  keys: [
    { d: 0.8, label: 'Aufrecht stehen, Füße hüftbreit', pose: caStand },
    { d: 1.6, label: 'Hüfte nach hinten setzen wie auf einen Stuhl, Arme heben', pose: caSit },
    { d: 3.0, label: 'Halten: Gewicht auf den Fersen, Brust offen', pose: caSit },
    { d: 1.2, label: 'Aufrichten', pose: caStand },
  ],
};

const llLegs = { L: FOOT(100, -565, 4, [0.1, -1, 0.2]), R: { t: [-95, 420, 45], foot: [150, 0, 0], pole: [0, -0.7, -1] } };
const llHigh = { root: place([-2, 0, 0], HIP, [0, 40, 443]), arm: { L: hang }, leg: llLegs };
const llLow = { root: place([-4, 0, 0], HIP, [0, -175, 380]), spine: [-22, 0, 0], neck: [-10, 0, 0], arm: { L: up }, leg: llLegs };
M.yoga_low_lunge = {
  view: 80, el: 6, props: [],
  keys: [
    { d: 0.8, label: 'Halbkniestand, vorderer Fuß weit vorn', pose: llHigh },
    { d: 1.8, label: 'Hüfte nach vorn sinken lassen, Arme nach oben', pose: llLow },
    { d: 3.0, label: 'Halten: Dehnung vorn an der Hüfte des hinteren Beins', pose: llLow },
    { d: 1.5, label: 'Zurück, dann Seite wechseln', pose: llHigh },
  ],
};

const piLegs = { L: { t: [-75, -260, 40], foot: [0, 90, 0], pole: [1, -1, 0] }, R: { t: [-95, 755, 48], foot: [158, 0, 0], pole: [0, 0, -1] } };
const piUp = { root: place([59, 0, 0], HIP, [0, 0, 136]), spine: [-24, 0, 0], neck: [-14, 0, 0], arm: { L: { t: [215, -330, 34], pole: [0.6, 1, 0], grip: Y_ } }, leg: piLegs };
const piDown = { root: place([62, 0, 0], HIP, [0, 0, 136]), spine: [22, 0, 0], neck: [8, 0, 0], arm: { L: { t: [210, -900, 32], pole: [0.8, 0.5, 0.3], grip: Y_ } }, leg: piLegs };
M.yoga_pigeon = {
  view: 110, el: 14, props: [],
  keys: [
    { d: 1.0, label: 'Vorderes Schienbein quer ablegen, hinteres Bein lang', pose: piUp },
    { d: 1.8, label: 'Mit geradem Rücken nach vorn ablegen', pose: piDown },
    { d: 3.5, label: 'Halten: Dehnung tief im Gesäß, das Knie bleibt schmerzfrei', pose: piDown },
    { d: 1.6, label: 'Aufrichten, dann Seite wechseln', pose: piUp },
  ],
};

const ffStand = { root: { p: [0, 0, -6] }, arm: { L: { ...up, f: 'w', pole: [1, 0.3, 0] } }, leg: { L: FOOT(80, -52, 0, [0, -1, 0]) } };
const ffDown = { root: { p: [0, 85, -18], r: [107, 0, 0] }, spine: [42, 0, 0], neck: [10, 0, 0], arm: { L: { t: [150, -190, 40], pole: [0.8, 0.4, 0.3], grip: X_ } }, leg: { L: FOOT(80, -52, 0, [0, -1, 0]) } };
M.yoga_forward_fold = {
  view: 80, el: 6, props: [],
  keys: [
    { d: 1.0, label: 'Aufrecht stehen, Arme nach oben strecken', pose: ffStand },
    { d: 2.0, label: 'Aus der Hüfte nach vorn beugen, Rücken erst lang lassen', pose: ffDown },
    { d: 3.0, label: 'Kopf und Nacken hängen lassen, Knie dürfen weich sein', pose: ffDown },
    { d: 1.8, label: 'Mit langem Rücken aufrichten', pose: ffStand },
  ],
};

const [gb0, gb1] = COACH3D.glute_bridge.keys.map(k => k.pose);
M.yoga_bridge = {
  view: 75, el: 10, props: [],
  keys: [
    { d: 0.8, label: 'Rückenlage, Füße hüftbreit nah am Gesäß', pose: gb0 },
    { d: 1.8, label: 'Becken langsam heben, Knie bleiben parallel', pose: gb1 },
    { d: 3.0, label: 'Halten: Schultern in den Boden, Brustbein zum Kinn', pose: gb1 },
    { d: 1.8, label: 'Wirbel für Wirbel abrollen', pose: gb0 },
  ],
};

const boSit = { root: place([-14, 0, 0], HIP, [0, 0, 56]), spine: [4, 0, 0], arm: { L: { t: [200, -410, 370], pole: [1, 0.2, -0.6], grip: Y_ } }, leg: { L: { t: [75, -470, 54], foot: [0, 0, 0], pole: [0, 0, 1] } } };
const boUp = { root: place([-36, 0, 0], HIP, [0, 0, 62]), spine: [6, 0, 0], neck: [8, 0, 0], arm: { L: { t: [205, -260, 430], pole: [1, 0.2, -0.6], grip: Y_ } }, leg: { L: { t: [60, -560, 565], foot: [-86, 0, 0], pole: [0, 0, 1] } } };
M.yoga_boat = {
  view: 80, el: 8, props: [],
  keys: [
    { d: 0.8, label: 'Aufrecht sitzen, Füße am Boden', pose: boSit },
    { d: 1.6, label: 'Zurücklehnen und die Beine strecken, bis du ein V bildest', pose: boUp },
    { d: 3.0, label: 'Halten: Brust heben, Rücken lang', pose: boUp },
    { d: 1.4, label: 'Füße wieder absetzen', pose: boSit },
  ],
};

M.yoga_cat_cow = COACH3D.cat_cow;

const cmLeg = { L: { ...kneel, t: [105, 362, 45] } };
const cmUp = { root: place([0, 0, 0], HIP, [0, 0, 445]), arm: { L: { f: 't', t: [105, 45, 905], pole: [0.8, 1, 0], grip: X_ } }, leg: cmLeg };
const cmBack = { root: place([-8, 0, 0], HIP, [0, -45, 441]), spine: [-34, 0, 0], neck: [-12, 0, 0], arm: { L: { f: 't', t: [100, 85, 960], pole: [0.8, 1, 0], pro: -20, grip: X_ } }, leg: cmLeg };
M.yoga_camel = {
  view: 80, el: 6, props: [],
  keys: [
    { d: 1.0, label: 'Aufrecht knien, Hände stützen am unteren Rücken', pose: cmUp },
    { d: 2.0, label: 'Brust nach oben heben und nach hinten beugen', pose: cmBack },
    { d: 2.5, label: 'Halten: Hüfte bleibt über den Knien, Nacken lang', pose: cmBack },
    { d: 1.8, label: 'Langsam aufrichten, der Kopf kommt zuletzt', pose: cmUp },
  ],
};

const sfLeg = { L: { t: [85, -750, 62], foot: [-80, 0, 0], pole: [0, 0, 1] } };
const sfUp = { root: place([4, 0, 0], HIP, [0, 0, 65]), arm: { L: { ...up, f: 'w', t: [140, -95, 1195] } }, leg: sfLeg };
const sfDown = { root: place([42, 0, 0], HIP, [0, 0, 60]), spine: [40, 0, 0], neck: [10, 0, 0], arm: { L: { t: [150, -745, 150], pole: [1, 0, 0.4], grip: X_ } }, leg: sfLeg };
M.yoga_seated_fold = {
  view: 80, el: 8, props: [],
  keys: [
    { d: 1.0, label: 'Aufrecht sitzen, Beine gestreckt, Arme nach oben', pose: sfUp },
    { d: 2.0, label: 'Aus der Hüfte nach vorn falten', pose: sfDown },
    { d: 3.5, label: 'Halten: mit jeder Ausatmung etwas tiefer', pose: sfDown },
    { d: 1.6, label: 'Langsam aufrichten', pose: sfUp },
  ],
};

// Glückliches Baby: Becken bleibt liegen, Knie neben den Rippen, Schienbeine senkrecht, Sohlen zur Decke. Die Zehen zeigen wie die
// Knie zum Kopf und nur leicht nach außen. low: Knie so viele mm tiefer Richtung Boden gezogen, Hände an den Fußaußenkanten
const hbPose = low => ({
  root: place([-88, 0, 0], HIP, [0, 0, 94]), neck: [6, 0, 0],
  arm: { L: { t: [300, 385 + low * 0.3, 640 - low], pole: [1, 0.3, -0.4], grip: Y_ } },
  leg: { L: { t: [235, 300 + low * 0.3, 610 - low], foot: [180, 0, -15], pole: [0.45, 1, -0.3] } },
});
M.yoga_happy_baby = {
  view: 60, el: 14, props: [],
  keys: [
    { d: 1.8, label: 'Rückenlage, Knie Richtung Achseln, Fußaußenkanten greifen', pose: hbPose(0) },
    { d: 2.2, label: 'Knie sanft neben die Rippen ziehen, Sohlen zeigen zur Decke', pose: hbPose(70) },
    { d: 2.5, label: 'Halten: Schienbeine senkrecht, unterer Rücken am Boden', pose: hbPose(70) },
  ],
};

// ---------- Surf-Vorbereitung ----------
// Surfstellung: Brett entlang y (vorn −y), linker Fuß vorn, Brust zeigt nach −x
const ssLegs = { L: { t: [10, -270, 54], foot: [0, 0, -55], pole: [-0.75, -0.6, 0.1] }, R: { t: [10, 300, 54], foot: [0, 0, -88], pole: [-1, -0.25, 0.1] } };
// Surfstellung: Becken auf Höhe z, um lean Grad vorgeneigt, Brustkorb um tw Grad gedreht
const ssPose = (z, lean, tw = 0) => ({ root: place([lean, 0, -72], HIP, [55 + (660 - z) * 0.45, 15, z]), spine: [6, tw, 0], neck: [-12, -50, 0], leg: ssLegs });
const ssArms = { L: { t: [-190, -560, 900], pole: [0.3, 0.2, -1], grip: Y_ }, R: { t: [-190, 480, 880], pole: [0.3, 0.2, -1], grip: Y_ } };
const ssLow = { ...ssPose(500, 34), arm: ssArms };
const puLow = { root: { ...place([88, 0, 0], HIP, [0, 0, 118]), detour: [0, 0, 55] }, spine: [-24, 0, 0], neck: [-14, 0, 0], arm: { L: { t: [215, -400, 32], pole: [0.3, 1, 0.5], grip: Y_ }, R: { t: [-215, -400, 32], pole: [-0.3, 1, 0.5], grip: Y_ } }, leg: { L: prLeg.L, R: mir(prLeg.L) } };
const puHands = { L: { t: [215, -480, 32], pole: [0.6, 1, 0.2], grip: Y_ }, R: { t: [-215, -480, 32], pole: [-0.6, 1, 0.2], grip: Y_ } };
const puTuck = { root: place([99, 0, -10], HIP, [0, 60, 600]), spine: [6, 0, 0], neck: [-20, 0, 0], arm: puHands, leg: { L: { t: [60, -160, 130], foot: [35, 10, 15], pole: [0.9, -1, 0.7] }, R: { ...onBall([-90, 520, -14], 50, -20), pole: [-0.5, -1, 0] } } };
const puPush = { root: place([86, 0, -4], HIP, [0, 40, 420]), spine: [-4, 0, 0], neck: [-18, 0, 0], arm: puHands, leg: { L: { t: [85, 420, 185], foot: [92, -55, 70], pole: [1, -0.8, 0.2], detour: [0, 0, 90] }, R: { ...onBall([-85, 760, -14], 70), pole: [0, -0.3, -1], detour: [0, 0, 25] } } };
M.surf_popup = {
  view: 235, el: 14, props: [],
  keys: [
    { d: 0.9, label: 'Bauchlage, Hände neben den unteren Rippen, Blick nach vorn', pose: puLow },
    { d: 0.35, label: 'Explosiv hochdrücken', pose: puPush },
    { d: 0.4, label: 'Das vordere Knie unter die Brust ziehen', pose: puTuck },
    { d: 0.45, label: 'Vorderen Fuß zwischen die Hände setzen, sofort in die Knie', pose: ssLow },
    { d: 1.4, label: 'Tief und stabil landen, Blick nach vorn', pose: ssLow },
    { d: 0.8, label: 'Hände absetzen, Füße zurück', pose: puTuck },
    { d: 0.6, label: 'In die Stützposition', pose: puPush },
    { d: 0.7, label: 'Wieder ablegen', pose: puLow },
  ],
};
M.surf_stance = {
  view: 250, el: 10, props: [],
  keys: [
    { d: 0.8, label: 'Surfstellung: Füße etwas weiter als schulterbreit', pose: { ...ssPose(640, 14), arm: ssArms } },
    { d: 1.4, label: 'Knie beugen, Gewicht mittig, hinteres Knie nach innen', pose: ssLow },
    { d: 1.2, label: 'Oberkörper nach vorn zur Welle drehen', pose: { ...ssPose(490, 36, -24), arm: { L: { ...ssArms.L, t: [-60, -590, 860] }, R: { ...ssArms.R, t: [-430, 210, 820] } } } },
    { d: 1.2, label: 'Oberkörper zurückdrehen, die Hüfte bleibt tief', pose: { ...ssPose(490, 36, 20), arm: { L: { ...ssArms.L, t: [-420, -330, 820] }, R: { ...ssArms.R, t: [-80, 500, 860] } } } },
    { d: 1.0, label: 'Zur Mitte und wieder aufrichten', pose: { ...ssPose(640, 14), arm: ssArms } },
  ],
};

// Paddeln: beide Arme im Wechsel, der Zyklus ist um eine halbe Runde versetzt
const paddle = [
  { f: 't', t: [185, -230, 1890], pole: [1, 0.3, 0.2], shrug: 25, pro: 6, grip: X_ },   // vorn eintauchen
  { f: 't', t: [300, -290, 1440], pole: [1, 0.2, 0.6], shrug: 5, pro: 4, grip: X_ },    // Zug unter der Schulter
  { f: 't', t: [250, -60, 790], pole: [0.7, 1, 0], tuck: 70, shrug: -10, pro: -8, grip: X_ },    // am Oberschenkel heraus
  { f: 't', t: [440, 40, 1290], pole: [0.6, 1, 0.4], shrug: 10, pro: -18, grip: X_ },   // Ellbogen hoch nach vorn
];
const pdBody = { root: place([90, 0, 0], HIP, [0, 0, 118]), neck: [-6, 0, 0], leg: { L: prLeg.L, R: mir(prLeg.L) } };
// Paddeln: Schritt i des Armzugs, Brustkorb um tw Grad gedreht. Der andere Arm ist zwei Schritte weiter
const pdPose = (i, tw) => ({ ...pdBody, spine: [-26, tw, 0], arm: { L: paddle[i % 4], R: mir(paddle[(i + 2) % 4]) } });
M.surf_paddle = {
  view: 60, el: 14, props: [],
  keys: [
    { d: 0.6, label: 'Brust angehoben, eine Hand greift weit nach vorn', pose: pdPose(0, 5) },
    { d: 0.6, label: 'Mit hohem Ellbogen unter dem Körper durchziehen', pose: pdPose(1, 0) },
    { d: 0.6, label: 'Bis zum Oberschenkel ziehen, die andere Hand greift vor', pose: pdPose(2, -5) },
    { d: 0.6, label: 'Ellbogen hoch nach vorn führen, Kopf bleibt ruhig', pose: pdPose(3, 0) },
  ],
};

// Gestreckte Arme von vorn oben zur Hüfte
const bpBody = { root: { p: [0, 150, -70], r: [38, 0, 0] }, spine: [-4, 0, 0], neck: [-20, 0, 0], leg: STAND(120) };
// Arme um deg Grad angehoben, 0 = hängend
const bpArm = (deg, o = {}) => { const a = deg * Math.PI / 180; return { L: { f: 't', t: [200, -74 - 545 * Math.sin(a), 1326 - 545 * Math.cos(a)], pole: [1, 0.6, 0], grip: X_, bow: 1, ...o } }; };
M.surf_band_pull = {
  view: 80, el: 8, props: [{ k: 'band', anchors: [[0, -1150, 1650], [0, -1150, 1650]] }, { k: 'bar', a: [0, -1175, -14], b: [0, -1175, 1950], r: 30 }],
  keys: [
    { d: 0.6, label: 'Hüfte gebeugt, Rücken gerade, Arme lang nach vorn oben', pose: { ...bpBody, arm: bpArm(140, { shrug: 20 }) } },
    { d: 0.5, label: 'Band mit fast gestreckten Armen nach unten ziehen', pose: { ...bpBody, arm: bpArm(75) } },
    { d: 0.5, label: 'Bis neben die Hüfte durchziehen', pose: { ...bpBody, arm: bpArm(8, { shrug: -15, pro: -10 }) } },
    { d: 0.4, label: 'Kurz halten, Schultern weg von den Ohren', pose: { ...bpBody, arm: bpArm(8, { shrug: -15, pro: -10 }) } },
    { d: 0.8, label: 'Langsam zurück', pose: { ...bpBody, arm: bpArm(75) } },
    { d: 0.7, label: 'Arme wieder lang nach vorn oben', pose: { ...bpBody, arm: bpArm(140, { shrug: 20 }) } },
  ],
};

// Außenrotation: Hände innen oder außen
export const erArm = out => ({ L: { f: 't', t: out ? [470, -225, 1062] : [175, -368, 1062], pole: [0.15, 1, -0.4], pro: out ? -16 : 0, grip: Y_ } });
M.surf_band_er = {
  view: 155, el: 12, props: [{ k: 'band' }],
  keys: [
    { d: 0.6, label: 'Ellbogen 90° gebeugt am Körper, Band in beiden Händen', pose: { root: { p: [0, 0, -6] }, arm: erArm(false), leg: STAND() } },
    { d: 1.0, label: 'Hände nach außen drehen, Ellbogen bleiben am Körper', pose: { root: { p: [0, 0, -6] }, arm: erArm(true), leg: STAND() } },
    { d: 0.6, label: 'Halten, Schulterblätter leicht zusammen', pose: { root: { p: [0, 0, -6] }, arm: erArm(true), leg: STAND() } },
    { d: 1.4, label: 'Langsam zurück', pose: { root: { p: [0, 0, -6] }, arm: erArm(false), leg: STAND() } },
  ],
};

// Y-T-W: Bauchlage, Brust angehoben oder abgelegt, Arme a
const ytwPose = (lift, a) => ({ root: place([90, 0, 0], HIP, [0, 0, 118]), spine: [lift ? -14 : 0, 0, 0], neck: [lift ? 2 : -8, 0, 0], arm: { L: { f: 't', grip: Z_, ...a } }, leg: prLeg });
const yLow = ytwPose(0, { t: [430, -145, 1810], pole: [0.6, 0.6, -0.6], shrug: 10 });
M.surf_ytw = {
  view: 30, el: 32, props: [],
  keys: [
    { d: 0.8, label: 'Bauchlage, Arme schräg nach vorn, Daumen nach oben', pose: yLow },
    { d: 1.2, label: 'Y: Arme schräg nach vorn vom Boden heben', pose: ytwPose(1, { t: [430, -20, 1810], pole: [0.6, 0.6, -0.6], shrug: 5, pro: -10 }) },
    { d: 1.2, label: 'T: Arme zur Seite, Schulterblätter zusammen', pose: ytwPose(1, { t: [735, 0, 1340], pole: [0, 0.6, -1], pro: -20 }) },
    { d: 1.2, label: 'W: Ellbogen zu den Rippen ziehen', pose: ytwPose(1, { t: [430, -20, 1400], pole: [0.8, 0.4, -1], shrug: -15, pro: -24 }) },
    { d: 1.2, label: 'Arme lang machen und ablegen', pose: yLow },
  ],
};

const sjFoot = { L: FOOT(140, -52, 14, [0.3, -1, 0]) };
const sjAir = { L: { t: [130, -40, 250], foot: [48, 0, 10], pole: [0.2, -1, 0] } };
const sjBack = { L: { t: [255, 90, 640], pole: [0.4, 1, 0], grip: Y_ } };
M.surf_squat_jump = {
  view: 110, el: 6, props: [],
  keys: [
    { d: 0.6, label: 'Schulterbreit stehen', pose: { root: { p: [0, 0, -8] }, arm: { L: { t: [235, -120, 790], pole: [0.4, 1, 0], grip: Y_ } }, leg: sjFoot } },
    { d: 0.6, label: 'In die Kniebeuge, Arme schwingen nach hinten', pose: { root: { p: [0, 190, -330], r: [44, 0, 0] }, neck: [-18, 0, 0], arm: sjBack, leg: sjFoot } },
    { d: 0.5, label: 'Explosiv abspringen, Hüfte ganz strecken', pose: { root: { p: [0, 0, 175] }, arm: { L: { t: [210, -330, 1650], pole: [1, 0.2, -0.4], grip: Y_ } }, leg: sjAir } },
    { d: 0.45, label: 'Leise landen, Knie federn über den Zehen ab', pose: { root: { p: [0, 165, -280], r: [38, 0, 0] }, neck: [-16, 0, 0], arm: { L: { t: [250, -330, 860], pole: [0.6, 1, -0.3], grip: Y_ } }, leg: sjFoot } },
    { d: 0.8, label: 'Aufrichten und neu ansetzen', pose: { root: { p: [0, 0, -8] }, arm: { L: { t: [235, -120, 790], pole: [0.4, 1, 0], grip: Y_ } }, leg: sjFoot } },
  ],
};

// Russian Twist: Brustkorb um tw Grad gedreht
const rtPose = tw => ({ root: place([-34, 0, 0], HIP, [0, 0, 61]), spine: [14, tw, 0], neck: [8, -tw * 0.3, 0], arm: { L: { f: 't', t: [28, -400, 1080], pole: [1, 0.2, -0.6], grip: Z_ } }, leg: { L: { t: [70, -520, 190], foot: [-12, 0, 0], pole: [0, 0, 1] } } });
M.surf_russian_twist = {
  view: 140, el: 14, props: [],
  keys: [
    { d: 0.8, label: 'Zurückgelehnt sitzen, Füße angehoben, Rücken lang', pose: rtPose(0) },
    { d: 0.9, label: 'Brustkorb zur einen Seite drehen', pose: rtPose(-42) },
    { d: 0.8, label: 'Durch die Mitte, die Knie bleiben ruhig', pose: rtPose(0) },
    { d: 0.9, label: 'Zur anderen Seite drehen', pose: rtPose(42) },
  ],
};

// Die Hüfte ist etwas höher als im Liegestütz, sonst passt das Knie beim Wechsel nicht zwischen Rumpf und Boden durch
const mcBody = { root: place([79.5, 0, 0], HIP, [0, 2, 398]), neck: [-10, 0, 0], arm: { L: { t: [225, -450, 40], pole: [0.6, 0.6, 0.1], grip: Y_ } } };
const mcBack = { ...onBall([95, 760, -14], 72), pole: [0.25, -0.75, -0.5] };
const mcIn = { t: [85, 10, 190], foot: [75, 0, 0], pole: [0.25, -1, 0.3], detour: [0, 0, 60] };
M.surf_mountain_climber = {
  view: 80, el: 10, props: [],
  keys: [
    { d: 0.45, label: 'Stütz: Schultern über den Händen, Hüfte tief', pose: { ...mcBody, leg: { L: mcIn, R: mir(mcBack) } } },
    { d: 0.25, label: 'Knie zügig zur Brust ziehen', pose: { ...mcBody, leg: { L: mcIn, R: mir(mcBack) } } },
    { d: 0.45, label: 'Beine im Wechsel, der Rücken bleibt gerade', pose: { ...mcBody, leg: { L: mcBack, R: mir(mcIn) } } },
    { d: 0.25, label: 'Knie zügig zur Brust ziehen', pose: { ...mcBody, leg: { L: mcBack, R: mir(mcIn) } } },
  ],
};

const skL = {
  root: { p: [330, 130, -210], r: [34, 0, 0] }, spine: [4, 0, 0], neck: [-16, 0, 0],
  arm: { L: { t: [560, 190, 700], pole: [0.4, 1, 0], grip: Y_ }, R: { t: [230, -440, 760], pole: [-1, 0.2, -0.6], grip: Y_ } },
  leg: { L: { t: [400, -52, 54], foot: [0, 0, 6], pole: [0.05, -1, 0] }, R: { t: [420, 420, 210], foot: [50, 0, 0], pole: [-0.5, -1, -0.4] } },
};
// Spiegelt eine ganze Haltung auf die andere Seite
export const mirPose = p => ({ root: { p: [-p.root.p[0], p.root.p[1], p.root.p[2]], r: [p.root.r[0], -p.root.r[1], -p.root.r[2]] }, spine: [p.spine[0], -p.spine[1], -p.spine[2]], neck: [p.neck[0], -p.neck[1], -p.neck[2]], arm: { L: mir(p.arm.R), R: mir(p.arm.L) }, leg: { L: mir(p.leg.R), R: mir(p.leg.L) } });
// Skatersprung in der Luft. dir: Sprungrichtung
const skAir = dir => ({
  root: { p: [0, 40, 60], r: [12, 0, 0] }, spine: [2, 0, 0], neck: [-8, 0, 0],
  arm: { L: { t: [420, -180, 960], pole: [0.8, 0.6, -0.4], grip: Y_ }, R: { t: [-420, -180, 960], pole: [-0.8, 0.6, -0.4], grip: Y_ } },
  leg: { L: { t: [dir > 0 ? 330 : 200, dir > 0 ? 0 : 80, 210], foot: [25, 0, 0], pole: [0.2, -1, 0] }, R: { t: [dir > 0 ? -200 : -330, dir > 0 ? 80 : 0, 210], foot: [25, 0, 0], pole: [-0.2, -1, 0] } },
});
M.surf_skater = {
  view: 165, el: 8, props: [],
  keys: [
    { d: 0.45, label: 'Weich auf einem Bein landen, Knie über den Zehen', pose: skL },
    { d: 0.5, label: 'Kurz stabil halten', pose: skL },
    { d: 0.35, label: 'Kraftvoll zur Seite abspringen', pose: skAir(-1) },
    { d: 0.45, label: 'Auf dem anderen Bein landen', pose: mirPose(skL) },
    { d: 0.5, label: 'Kurz stabil halten', pose: mirPose(skL) },
    { d: 0.35, label: 'Zurückspringen', pose: skAir(1) },
  ],
};

M.surf_cossack = COACH3D.cossack_squat;
M.surf_sl_rdl = COACH3D.single_leg_rdl;
M.surf_hollow = COACH3D.hollow_hold;
M.surf_scap_pushup = COACH3D.scap_pushup;

// Last- und Kraftarm: Bei diesen Bewegungen lassen sie sich einblenden (Einträge in hebel-werte.js). Ohne klaren oder ruhigen Hebel
// (Dehnungen, Sprünge, Schwünge, Tragen, Drehungen, Seitwechsel) und bei Schrittstellungen, in denen der seitliche Schub der Füße unbekannt ist, bleibt der Knopf weg.
const LEVER = ['db_curl', 'hammer_curl', 'triceps_pushdown', 'oh_triceps', 'lateral_raise', 'ohp', 'db_ohp', 'reverse_fly', 'face_pull', 'band_pull_apart', 'surf_band_er', 'bench_press', 'db_bench', 'incline_db', 'pushup', 'dips', 'cable_fly',
  'pullup', 'chinup', 'lat_pulldown', 'bb_row', 'db_row', 'cable_row', 'inverted_row', 'surf_band_pull', 'back_squat', 'front_squat', 'goblet_squat', 'yoga_chair', 'leg_press', 'bulgarian', 'reverse_lunge', 'step_up', 
  'rdl', 'deadlift', 'back_ext', 'hip_thrust', 'yoga_bridge', 'leg_ext', 'leg_curl', 'copenhagen_plank', 'calf_raise', 'achilles_iso', 'achilles_slow_straight', 'achilles_slow_bent', 'achilles_eccentric', 'plank', 'ab_wheel', 'side_plank', 'hanging_leg_raise', 'yoga_boat', 'dead_bug'];
const LEVER_COACH = ['band_face_pull', 'band_pulldown', 'band_row', 'seated_band_row', 'wall_sit', 'single_leg_rdl', 'glute_bridge', 'nordic_curl', 'tibialis_raise', 'hollow_hold'];
for (const id of LEVER) MOTIONS3D[id].levers = id;
for (const id of LEVER_COACH) COACH3D[id].levers = id;

// 3D-Bewegungen der einseitigen Übungen. Aufbau und Maße wie in motions3d.js. Gezeigt wird immer die linke Seite als Arbeitsseite.
import {
  MOTIONS3D, AN, GH, BENCH_BODY, BENCH, FOOT, STAND, place, onBall, lpBody, lpLeg, lpArm, htTop, htBot, htLeg,
  cfBall, calfBody, leBody, leLeg, leArm, dbBenchArm, latSeat, fwBody, fwA, fwB, fwC, fwD,
} from './motions3d.js';
import { COACH3D, WALL } from './motions3d-coach.js';
import { twoPose, hipHand } from './motions3d-iso.js';
import { mirPose, erArm } from './motions3d-flow.js';

const X_ = [1, 0, 0], Y_ = [0, 1, 0], Z_ = [0, 0, 1], D = Math.PI / 180;
const SINGLE3D = {};
const S = SINGLE3D;

// ---------- Bausteine ----------
// Arm hängt neben dem Körper, dx: Abstand nach außen
const hang = (dx = 60) => ({ hang: [dx, -5], pole: [0.6, 1, 0], grip: Y_ });
const hangBoth = { L: hang(70) };
const kneeFwd = [0.05, -1, 0]; // Knie zeigt nach vorn
// Arme waagrecht nach vorn, wenn der Oberkörper um deg Grad vorgeneigt ist
const armsFwd = deg => ({ L: { f: 't', t: [120, -74 - 575 * Math.cos(deg * D), 1318 + 575 * Math.sin(deg * D)], pole: [0.8, 0.2, -1], grip: Z_ } });
// Freies rechtes Bein im Beckenraum: gestreckt und um deg Grad in der Hüfte nach vorn gehoben, len: Hüfte bis Sprunggelenk
const freeLeg = (deg, len = 762) => ({ f: 'p', t: [-78, -92 - len * Math.sin(deg * D), 820 - len * Math.cos(deg * D)], pole: [0, -1, 0.15], footFollow: true });
// Schwerer Halt: mit beiden Beinen oder abgelegt entlasten, belasten, 3 Sekunden halten, entlasten
const holdKeys = (rest, work, texts) => [rest, work, work, rest].map((pose, i) => ({ d: [1.2, 0.8, 3, 0.9][i], label: texts[i], pose }));

// ---------- Beine, kniedominant ----------
const wlLow = { root: { p: [0, 0, -368], r: [8, 0, 0] }, spine: [0, 0, 0], neck: [-4, 0, 0], arm: { L: hang(70), R: { ...hang(-70), pole: [-0.6, 1, 0] } }, leg: { L: FOOT(110, -345, 6, [0.1, -1, 0]), R: { ...onBall([-110, 372, -14], 55), pole: [0, -0.3, -1], detour: [0, 0, 60] } } };
const wlMid = { ...wlLow, root: { p: [12, -10, -8], r: [2, 0, 0] }, neck: [0, 0, 0], leg: { L: FOOT(80, -60, 6, kneeFwd), R: { t: [-95, -150, 330], foot: [18, 0, 0], pole: [0, -1, 0] } } };
S.walking_lunge = {
  view: 100, el: 8, props: [{ k: 'dumbbell' }],
  keys: [
    { d: 0.9, label: 'Großer Schritt nach vorn, hinteres Knie fast am Boden', pose: wlLow },
    { d: 0.8, label: 'Über den vorderen Fuß hochdrücken, hinteres Bein durchziehen', pose: wlMid },
    { d: 0.9, label: 'Direkt der nächste Schritt mit dem anderen Bein', pose: mirPose(wlLow) },
    { d: 0.8, label: 'Wieder hochdrücken, der Oberkörper bleibt aufrecht', pose: mirPose(wlMid) },
  ],
};
const SD = 180; // Höhe der Stufe beim Step-down
const sdLeg = { t: [80, -52, SD + 68], foot: [0, 0, 5], pole: kneeFwd };
S.step_down = {
  view: 115, el: 8, props: [{ k: 'box', box: [[-25, -270, -14], [330, 180, SD]] }],
  keys: twoPose({ root: { p: [10, -5, SD + 8] }, arm: { L: hipHand2() }, leg: { L: sdLeg, R: { t: [-110, -110, 300], foot: [-5, 0, 0], pole: [0, -1, 0] } } },
    { root: { p: [10, 145, -62], r: [32, 0, 0] }, spine: [2, 0, 0], neck: [-16, 0, 0], arm: { L: hipHand2() }, leg: { L: sdLeg, R: { t: [-120, -245, 58], foot: [-8, 0, 0], pole: [0, -1, 0] } } },
    ['Auf einem Bein auf der Stufe stehen, Becken gerade', 'In 3 bis 4 Sekunden absenken, Knie über den Zehen', 'Die freie Ferse tippt den Boden nur an', 'Ohne Abstoßen wieder hochdrücken'], [0.5, 3.0, 0.3, 1.3]),
};
S.pistol_squat = {
  view: 80, el: 8, props: [],
  keys: twoPose({ root: { p: [20, 0, -8] }, arm: armsFwd(0), leg: { L: FOOT(60, -52, 5, kneeFwd), R: { t: [-85, -330, 150], foot: [-10, 0, 0], pole: [0, -1, 0.2] } } },
    { root: { p: [20, 165, -455], r: [48, 0, 0] }, spine: [6, 0, 0], neck: [-26, 0, 0], arm: armsFwd(54), leg: { L: FOOT(60, -52, 5, kneeFwd), R: { t: [-85, -650, 330], foot: [-18, 0, 0], pole: [0, -1, 1] } } },
    ['Auf einem Bein, das andere leicht vor dem Körper', 'Langsam absenken, Arme gehen nach vorn', 'Tief: Ferse bleibt am Boden, freies Bein schwebt', 'Über den ganzen Fuß hochdrücken'], [0.5, 2.0, 0.4, 1.4]),
};
S.skater_squat = {
  view: 80, el: 8, props: [{ k: 'box', box: [[-260, 120, -14], [60, 640, 16]] }],
  keys: twoPose({ root: { p: [20, 5, -10], r: [4, 0, 0] }, arm: armsFwd(-60), leg: { L: FOOT(60, -52, 5, kneeFwd), R: { t: [-80, 200, 300], foot: [62, 0, 0], pole: [0, -1, 0] } } },
    { root: { p: [20, 215, -368], r: [48, 0, 0] }, spine: [2, 0, 0], neck: [-24, 0, 0], arm: armsFwd(50), leg: { L: FOOT(60, -52, 5, kneeFwd), R: { t: [-80, 600, 160], foot: [140, 0, 0], pole: [0, 0.2, -1] } } },
    ['Auf einem Bein stehen, freies Bein nach hinten gebeugt', 'Hüfte nach hinten, Arme gehen nach vorn', 'Das hintere Knie berührt die Matte nur leicht', 'Über den ganzen Standfuß hochdrücken'], [0.5, 1.8, 0.3, 1.2]),
};
// Kürzerer, etwas tieferer Sitz, damit das freie Bein davor Platz hat
const LP_PROPS = [MOTIONS3D.leg_press.props[0], { k: 'slab', c: [0, -60, 285], size: [520, 300, 90], rx: 10 }, { k: 'platform', side: 'L' }];
const lpRest = { t: [-170, -440, 54], foot: [0, 0, -10], pole: [-0.2, -0.4, 1] }; // rechter Fuß steht neben dem Gerät am Boden
const lpOne = (s, R = lpRest) => ({ root: lpBody, spine: [8, 0, 0], neck: [10, 0, 0], arm: { L: { ...lpArm.L, grip: Y_ } }, leg: { L: lpLeg(s).L, R } });
S.sl_leg_press = {
  view: 80, el: 10, props: LP_PROPS,
  keys: twoPose(lpOne(675), lpOne(455), ['Ein Fuß auf der Platte, das Knie nicht ganz durchgestreckt', 'Platte langsam ablassen, Knie zeigt über die Zehen', 'Unten: Becken und unterer Rücken bleiben am Polster', 'Über den ganzen Fuß wegdrücken'], [0.5, 1.7, 0.2, 1.1]),
};
const llArm = { L: { f: 't', t: [30, -330, 1170], pole: [0.8, 0.2, -1], grip: Z_ } };
const llR = FOOT(-90, -52, -4, [-0.1, -1, 0]);
S.lateral_lunge = {
  view: 165, el: 8, props: [{ k: 'goblet' }],
  keys: twoPose({ root: { p: [0, 0, -6] }, arm: llArm, leg: { L: FOOT(90, -52, 4, [0.1, -1, 0]), R: llR } },
    { root: { p: [500, 195, -262], r: [40, 0, 0] }, neck: [-20, 0, 0], arm: llArm, leg: { L: { ...FOOT(735, -52, 6, [0.15, -1, 0]), detour: [0, 0, 70] }, R: llR } },
    ['Aufrecht stehen, Gewicht vor der Brust', 'Weiter Schritt zur Seite, Hüfte nach hinten', 'Ein Bein beugt, das andere bleibt gestreckt', 'Kräftig vom äußeren Fuß zurückdrücken'], [0.5, 1.4, 0.3, 1.2]),
};

// ---------- Beine, hüftdominant ----------
const bellyHands = { L: { f: 't', t: [60, -235, 1060], pole: [1, 0.2, -0.3], grip: X_ } }; // Hände liegen auf dem Bauch
S.sl_hip_thrust = {
  view: 70, el: 12, props: [{ k: 'box', box: [[-600, 380, -14], [600, 700, 420]] }],
  keys: twoPose({ root: htBot, neck: [25, 0, 0], arm: bellyHands, leg: { L: { ...htLeg.L, t: [95, -470, 54] }, R: { t: [-85, -420, 560], foot: [-78, 0, 0], pole: [0, 0.2, 1] } } },
    { root: htTop, neck: [25, 0, 0], arm: bellyHands, leg: { L: { ...htLeg.L, t: [95, -470, 54] }, R: { t: [-85, -400, 860], foot: [-78, 0, 0], pole: [0, 0.2, 1] } } },
    ['Schulterblätter an der Bankkante, ein Bein angehoben', 'Über die Ferse des Standbeins die Hüfte hochdrücken', 'Oben: Rumpf und Oberschenkel in einer Linie, Becken gerade', 'Langsam ablassen'], [0.6, 1.0, 0.8, 1.4]),
};
const floorArm = { L: { t: [285, 0, 28], pole: [1, 0, 0.2], grip: X_ } };
// Rückenlage: Becken um lift Grad angehoben, linker Fuß bei y, foot: Zehen hoch (−), rechtes Bein in der Hüfte um deg Grad gebeugt
const backPose = (lift, y, foot, R) => ({ root: place([-90 - lift, 0, 0], GH, [0, 506, 92]), neck: [lift * 1.3, 0, 0], arm: floorArm, leg: { L: { t: [75, y, foot ? 66 : 54], foot: [foot, 0, 5], pole: [0.05, -0.3, 1] }, R } });
S.sl_glute_bridge = {
  view: 75, el: 10, props: [],
  keys: twoPose(backPose(0, -335, 0, freeLeg(46)), backPose(27, -335, 0, freeLeg(4)),
    ['Rückenlage, ein Fuß steht, das andere Bein ist gestreckt', 'Über den ganzen Fuß das Becken anheben', 'Oben: Schulter, Hüfte und Knie in einer Linie', 'Langsam ablegen'], [0.5, 1.1, 0.8, 1.5]),
};
S.sl_slide_curl = {
  view: 75, el: 10, props: [],
  keys: twoPose(backPose(26, -330, -22, freeLeg(6)), backPose(9, -715, -62, freeLeg(14)),
    ['Becken oben, eine Ferse auf dem Tuch nah am Gesäß', 'Ferse langsam wegschieben, der Bauch bleibt fest', 'Fast gestreckt, das Becken bleibt vom Boden weg', 'Ferse zurückziehen, das Becken bleibt oben'], [1.3, 2.4, 0.3, 1.4]),
};
const HH = 150; // Höhe der Stufe beim Hip Hike
// Becken kippt um a Grad um die linke Hüfte: + = freie rechte Seite hoch
const hhPose = a => ({ root: place([2, a, 0], [69.8, -92.5, 820.8], [84, -92, 818 + HH + 14]), spine: [0, 0, -a * 0.8], arm: { L: hipHand2() }, leg: { L: { t: [90, -52, HH + 68], foot: [0, 0, 5], pole: kneeFwd }, R: { ...freeLeg(3), t: [-78 + a * 13.9, -132, 60] } } }); // das freie Bein hängt senkrecht
S.hip_hike = {
  view: 25, el: 5, props: [{ k: 'box', box: [[0, -270, -14], [330, 130, HH]] }],
  keys: twoPose(hhPose(-8), hhPose(7), ['Ein Bein auf der Stufe, die freie Beckenseite sinkt ab', 'Mit dem seitlichen Gesäß des Standbeins hochziehen', 'Oben: etwas über der Waagrechten halten', 'Langsam absinken lassen, das Standknie bleibt gestreckt'], [0.5, 1.2, 0.7, 1.6]),
};

// ---------- Unterschenkel ----------
const CALF_BOX = MOTIONS3D.achilles_eccentric.props;
// Linke Hand an der Stange, rechts hängt die Hantel
const railArms = { L: { t: [330, -300, 1000], pole: [0.8, 0.5, -1], grip: Y_, fist: 1, loose: 1 }, R: { hang: [-60, -5], pole: [-0.6, 1, 0], grip: Y_ } };
// Einbeinig auf der Stufe: Fuß um th Grad gekippt, bend: Knie etwa 30 Grad gebeugt, both: der rechte Fuß hilft
const calfPose = (th, bend = false, both = false) => {
  const { p, r } = calfBody(th).root, foot = x => ({ ...onBall(cfBall(x), th, Math.sign(x) * 5), pole: [Math.sign(x) * 0.05, -1, 0] });
  const root = bend ? { p: [both ? 0 : 22, p[1] + 84, p[2] - 87], r: [10, 0, 0] } : { p: [both ? 0 : 22, p[1], p[2]], r };
  return { root, neck: [bend ? -6 : 0, 0, 0], arm: railArms, leg: { L: foot(75), R: both ? foot(-75) : { t: [-90, 190, 330 + p[2] * 0.6], foot: [45, 0, 0], pole: [0, -1, 0] } } };
};
const CALF = { view: 80, el: 6, props: [...CALF_BOX, { k: 'dumbbell', side: 'R' }] };
S.sl_calf_raise = { ...CALF, keys: twoPose(calfPose(-18), calfPose(42), ['Ein Fußballen auf der Kante, Ferse tief', 'Über den großen Zeh ganz hochdrücken, Knie gestreckt', 'Oben eine Sekunde halten', 'In 3 Sekunden absenken'], [0.4, 1.0, 1.0, 3.0]) };
S.sl_calf_raise_bent = { ...CALF, keys: twoPose(calfPose(-10, true), calfPose(36, true), ['Knie leicht gebeugt, dieser Winkel bleibt', 'Gerade nach oben auf den Fußballen drücken', 'Oben kurz halten', 'In 3 Sekunden absenken, das Knie bleibt gebeugt'], [0.4, 1.0, 0.8, 3.0]) };
S.sl_calf_hold = { ...CALF, keys: holdKeys(calfPose(0, false, true), calfPose(12), ['Entlasten: beide Füße tragen das Gewicht', 'Auf ein Bein wechseln, Ferse etwas angehoben', '3 Sekunden fest nach oben drücken und halten', 'Zweiten Fuß dazustellen']) };
S.sl_calf_hold_bent = { ...CALF, keys: holdKeys(calfPose(0, true, true), calfPose(12, true), ['Entlasten: beide Füße tragen, Knie leicht gebeugt', 'Auf ein Bein wechseln, der Kniewinkel bleibt', '3 Sekunden fest gegen das Gewicht halten', 'Zweiten Fuß dazustellen']) };
// Rücken an der Wand, linker Fuß vorn, up: Vorfuß hochgezogen. Der rechte Fuß stützt an der Wand
const tibPose = up => ({ root: place([-13, 0, 0], AN, [18, -330, up ? 62 : 50]), spine: [2, 0, 0], neck: [8, 0, 0], arm: { L: hang(50) }, leg: { L: { t: [80, -330, up ? 66 : 54], foot: [up ? -28 : 0, 0, 5], pole: kneeFwd }, R: { t: [-100, -52, 330], foot: [72, 0, 0], pole: [0, -1, 0.1] } } });
S.sl_tibialis_raise = {
  view: 80, el: 4, props: [WALL(36)],
  keys: twoPose(tibPose(false), tibPose(true), ['Rücken an der Wand, ein Fuß trägt das Gewicht', 'Vorfuß so hoch wie möglich ziehen, Ferse bleibt am Boden', 'Oben eine Sekunde halten', 'Langsam absenken'], [0.4, 0.8, 1.0, 1.5]),
};

// ---------- Schwere Halte ----------
const lpHelp = { ...lpLeg(560).L, t: lpLeg(560).L.t.map((v, i) => (i ? v : -v)), foot: [-135.6, -8.5, 8.5], pole: [-0.35, 0.6, 0.7] };
S.sl_leg_press_hold = { view: 80, el: 10, props: LP_PROPS, keys: holdKeys(lpOne(560, lpHelp), lpOne(560), ['Entlasten: beide Füße an der Platte', 'Ein Bein wegnehmen, das andere hält das Gewicht', '3 Sekunden halten, das Knie bleibt gebeugt', 'Zweiten Fuß wieder dazunehmen']) };
const lePose = right => ({ root: leBody, arm: { L: { ...leArm.L, grip: Y_ } }, leg: { L: leLeg(32).L, R: { ...leLeg(right).L, t: [-95, -490, 545] } } });
S.sl_leg_ext_hold = {
  view: 80, el: 10, props: MOTIONS3D.leg_ext.props.map(p => (p.k === 'roller' ? { ...p, one: 1 } : p)),
  keys: holdKeys(lePose(32), lePose(9), ['Entlasten: beide Beine halten das Polster', 'Ein Bein wegnehmen, das andere hält', '3 Sekunden halten, Knie etwa 60 Grad gebeugt', 'Zweites Bein wieder dazunehmen']),
};
const ssPose = (dz, r) => ({ root: { p: [0, 0, dz], r: [r, 0, 0] }, neck: [-r / 2, 0, 0], arm: hangBoth, leg: { L: FOOT(105, -330, 6, [0.1, -1, 0]), R: { ...onBall([-105, 372, -14], 50), pole: [0, -0.6, -1] } } });
S.split_squat_hold = { view: 80, el: 8, props: [{ k: 'dumbbell' }], keys: holdKeys(ssPose(-150, 4), ssPose(-318, 8), ['Entlasten: etwas höher kommen', 'Absenken, bis das vordere Knie etwa 80 Grad gebeugt ist', '3 Sekunden halten, vorderen Fuß fest in den Boden drücken', 'Hochkommen und entlasten']) };
S.sl_bridge_hold = { view: 75, el: 10, props: [], keys: holdKeys(backPose(0, -640, -38, freeLeg(24)), backPose(16, -640, -38, freeLeg(8)), ['Entlasten: das Becken liegt, der Fuß steht weit weg', 'Ferse in den Boden drücken und Becken anheben', '3 Sekunden halten, die Hüfte bleibt fast gestreckt', 'Becken ablegen']) };

// ---------- Oberkörper drücken ----------
const bellyHand = { ...bellyHands.L, t: [-60, -235, 1060], pole: [-1, 0.2, -0.3] }; // freie rechte Hand liegt auf dem Bauch
const oneArm = (pose, L) => ({ ...pose, arm: { L, R: bellyHand } });
const benchL = (...a) => ({ ...dbBenchArm(...a).arm.L, pron: 0, grip: X_ });
S.sa_db_bench = {
  view: 55, el: 14, props: [{ k: 'dumbbell', side: 'L' }, BENCH],
  keys: twoPose(oneArm(BENCH_BODY, benchL(200, 580, 1110, [0.8, -0.5, -0.4], 0)), oneArm(BENCH_BODY, benchL(330, 480, 740, [0.75, -0.55, -0.4], 0)),
    ['Eine Hantel über der Schulter, beide Füße fest am Boden', 'Neben die Brust senken, der Rumpf dreht nicht mit', 'Unten kurz halten, Bauch und Gesäß fest', 'Gerade nach oben drücken'], [0.5, 1.5, 0.3, 1.0]),
};
// Stand mit hängendem oder aufgelegtem rechten Arm, L: linker Arm
const standArm = (L, R = { hang: [-55, -5], pole: [-0.6, 1, 0], grip: Y_ }) => ({ root: { p: [0, 0, -6] }, arm: { L, R }, leg: STAND(115) });
S.sa_db_ohp = {
  view: 140, el: 8, props: [{ k: 'dumbbell', side: 'L' }],
  keys: twoPose(standArm({ t: [250, -200, 1390], pole: [0.6, -0.4, -1], grip: Y_ }), standArm({ t: [205, -85, 1940], pole: [1, -0.2, -0.6], shrug: 25, grip: Y_ }),
    ['Hantel auf Schulterhöhe, Gesäß und Bauch fest', 'Nach oben drücken, ohne zur Seite zu kippen', 'Oben: Arm neben dem Ohr gestreckt', 'Kontrolliert auf Schulterhöhe senken'], [0.5, 1.0, 0.5, 1.4]),
};
const splitLegs = { L: FOOT(-0 + 95, 130, 6, kneeFwd), R: FOOT(-105, -250, -6, [-0.05, -1, 0]) }; // Schrittstellung, linker Fuß hinten
const splitBody = (r = 3) => ({ root: { p: [0, 0, -52], r: [r, 0, 0] }, neck: [-r / 2, 0, 0], leg: splitLegs });
const LM = [60, -1900, 25], LM_LEN = 2010; // Drehpunkt und Länge der Landmine-Stange bis zur Hand
// Handziel auf dem Kreisbogen der Stange: Höhe z, Abstand x zur Mitte
const lmHand = (x, z) => [x, LM[1] + Math.sqrt(LM_LEN ** 2 - (x - LM[0]) ** 2 - (z - LM[2]) ** 2), z];
S.landmine_press = {
  view: 110, el: 8, props: [{ k: 'landmine', side: 'L', pivot: LM }],
  keys: twoPose({ ...splitBody(8), arm: { L: { t: lmHand(200, 1240), pole: [0.6, 0.3, -1], grip: X_ }, R: hipHand } }, { ...splitBody(12), arm: { L: { t: lmHand(150, 1600), pole: [0.9, 0.2, -0.6], pro: 14, shrug: 15, grip: X_ }, R: hipHand } },
    ['Stangenende vor der Schulter, leicht zur Stange geneigt', 'Schräg nach vorn oben drücken', 'Arm gestreckt, das Schulterblatt geht mit', 'Langsam zur Schulter zurück'], [0.5, 1.0, 0.4, 1.4]),
};
S.sa_cable_press = {
  view: 120, el: 8, props: [{ k: 'cable', side: 'L', mode: 'grip', anchor: [330, 1000, 1230] }],
  keys: twoPose({ ...splitBody(6), arm: { L: { t: [285, -190, 1190], pole: [0.7, 0.6, -0.8], pro: -14, grip: X_ }, R: hipHand } }, { ...splitBody(6), arm: { L: { t: [165, -690, 1220], pole: [1, 0.2, -0.4], pro: 12, grip: X_ }, R: hipHand } },
    ['Mit dem Rücken zum Kabel, Griff neben der Brust', 'Gerade nach vorn drücken, Brust und Becken bleiben vorn', 'Kurz halten, ohne zu drehen', 'Langsam zur Brust zurück'], [0.5, 0.9, 0.6, 1.4]),
};

// ---------- Oberkörper ziehen ----------
S.sa_cable_row = {
  view: 100, el: 8, props: [{ k: 'cable', side: 'L', mode: 'grip', anchor: [150, -1250, 1040] }],
  keys: twoPose({ ...splitBody(6), arm: { L: { t: [170, -640, 1040], pole: [0.4, 0.6, -1], pro: 16, grip: Z_ }, R: hipHand } }, { ...splitBody(2), arm: { L: { t: [235, -190, 1020], pole: [0.25, 1, -0.1], pro: -18, shrug: -10, grip: Z_ }, R: hipHand } },
    ['Zum Kabel stehen, der Arm ist lang', 'Ellbogen dicht am Körper nach hinten ziehen', 'Hand am Bauch, der Rumpf dreht nicht mit', 'Langsam strecken, das Schulterblatt geht nach vorn'], [0.5, 1.0, 0.5, 1.5]),
};
const thighHand = { t: [-150, -290, 752], pole: [-1, 0.6, 0], grip: X_ };
S.sa_lat_pulldown = {
  view: 25, el: 10, props: [{ k: 'cable', side: 'L', mode: 'grip', anchor: [190, -170, 2350] }, ...MOTIONS3D.lat_pulldown.props.slice(1)],
  keys: twoPose({ ...latSeat(-6), arm: { L: { t: [235, -150, 1640], pole: [1, 0.2, 0], shrug: 42, pro: 5, grip: Z_ }, R: thighHand } }, { ...latSeat(-10), spine: [-3, 0, 0], arm: { L: { t: [265, -210, 1085], pole: [0.5, 0.6, -1], shrug: -20, pro: -14, grip: Z_ }, R: thighHand } },
    ['Arm oben lang, Oberkörper aufrecht', 'Ellbogen seitlich am Körper nach unten ziehen', 'Griff auf Schulterhöhe, kurz halten', 'Langsam ganz nach oben strecken'], [0.6, 1.0, 0.5, 1.7]),
};
const erPose = out => ({ root: { p: [0, 0, -6] }, arm: { L: { ...erArm(out).L, ...(out ? {} : { t: [60, -372, 1062] }) }, R: hipHand }, leg: STAND() });
S.sa_cable_er = {
  view: 155, el: 12, props: [{ k: 'cable', side: 'L', mode: 'grip', anchor: [-900, -420, 1050] }],
  keys: twoPose(erPose(false), erPose(true), ['Seitlich zum Kabel, Ellbogen 90 Grad gebeugt am Körper', 'Unterarm nach außen drehen, der Ellbogen bleibt', 'Kurz halten, die Schulter bleibt tief', 'In 2 bis 3 Sekunden zurück'], [0.5, 1.1, 0.5, 2.2]),
};

// ---------- Rumpf ----------
// Gehen wie beim Farmer's Walk, aber mit eigenen Armen
const walk = (arm, texts) => [[fwA, -14], [fwB, -4], [fwC, -14], [fwD, -4]].map(([leg, dz], i) => ({ d: 0.5, label: texts[i], pose: { root: fwBody(dz), arm, leg } }));
S.suitcase_carry = { view: 140, el: 8, props: [{ k: 'kettlebell', side: 'L', r: 95 }], keys: walk({ L: { ...hang(70), shrug: -8 }, R: { hang: [-90, -10], pole: [-0.6, 1, 0], grip: Y_ } }, ['Gewicht nur auf einer Seite, groß aufrichten', 'Schultern bleiben auf gleicher Höhe', 'Nicht zur Seite neigen, ruhig atmen', 'Kleine, gleichmäßige Schritte']) };
S.overhead_carry = { view: 140, el: 8, props: [{ k: 'kettlebell', side: 'L', rack: 1, r: 85 }], keys: walk({ L: { over: [8, 4], pole: [1, 0, 0], shrug: 25, grip: X_ }, R: { hang: [-80, -10], pole: [-0.6, 1, 0], grip: Y_ } }, ['Arm gestreckt über der Schulter', 'Rippen unten, Bauch und Gesäß fest', 'Der Arm bleibt ruhig neben dem Ohr', 'Kleine, gleichmäßige Schritte']) };
// Beide Hände am Griff bei c, die linke etwas näher am Kabel. turn: Drehung nach links (+)
const chopPose = (c, turn, r, dz) => ({ root: { p: [0, r * 2, dz], r: [r, 0, turn * 0.35] }, spine: [r * 0.3, -turn * 0.65, 0], neck: [0, turn * 0.2, 0], arm: { L: { t: [c[0] + 45, c[1], c[2] + 12], pole: [0.6, 0, -1], grip: X_ }, R: { t: [c[0] - 45, c[1], c[2] - 12], pole: [-0.6, 0, -1], grip: X_ } }, leg: { L: FOOT(190, -52, 14, [0.3, -1, 0]), R: FOOT(-190, -52, -14, [-0.3, -1, 0]) } });
S.cable_chop = {
  view: 165, el: 8, props: [{ k: 'cable', mode: 'mid', anchor: [900, -700, 1950] }],
  keys: twoPose(chopPose([330, -420, 1560], 32, 2, -40), chopPose([-300, -400, 780], -30, 16, -110),
    ['Seitlich zum Kabel, Griff oben neben dem Kopf', 'Im Bogen zur anderen Hüfte ziehen, der Rumpf dreht mit', 'Unten kurz halten, Bauch fest', 'Langsam den gleichen Weg zurück'], [0.5, 1.0, 0.5, 1.6]),
};

// ---------- Einbeinig springen und landen ----------
// Schwungarme in Weltkoordinaten: y, z der Hände
const swing = (y, z, x = 235) => ({ L: { t: [x, y, z], pole: [0.5, 1, 0], grip: Y_ } });
const tuckR = (y, z, foot = 55) => ({ t: [-85, y, z], foot: [foot, 0, 0], pole: [0, -1, 0] });
const flat1 = x => [x, -185, -14]; // Fußballen am Boden
const pogo = (th, dz, up = 0) => { const f = onBall(flat1(62), th, 4); return { root: { p: [22, f.t[1] - AN[1] + 10, f.t[2] - AN[2] + dz + up], r: [3, 0, 0] }, arm: swing(-250, 980 + up, 245), leg: { L: { t: [f.t[0], f.t[1], f.t[2] + up], foot: f.foot, pole: kneeFwd }, R: tuckR(190, 340 + up) } }; };
S.sl_pogo = {
  view: 80, el: 5, props: [],
  keys: [
    { d: 0.16, label: 'Auf dem Ballen landen, die Ferse berührt den Boden kaum', pose: pogo(8, -22) },
    { d: 0.14, label: 'Sofort aus dem Sprunggelenk wieder abspringen', pose: pogo(38, -4) },
    { d: 0.16, label: 'Nur ein paar Zentimeter hoch, das Knie bleibt fast gestreckt', pose: pogo(38, -4, 65) },
    { d: 0.16, label: 'Fuß früh anspannen', pose: pogo(22, -6, 8) },
  ],
};
const BX = 300, bxAn = BX + 68; // Höhe der Box, Sprunggelenk darauf
const bjStand = { root: { p: [22, 0, -8], r: [2, 0, 0] }, arm: swing(-110, 790), leg: { L: { ...FOOT(65, -52, 5, kneeFwd), detour: [0, 210, 60] }, R: tuckR(120, 260, 45) } };
const bjTop = { root: { p: [22, -590, BX + 6], r: [2, 0, 0] }, arm: swing(-700, 790 + BX), leg: { L: { t: [65, -642, bxAn], foot: [0, 0, 5], pole: kneeFwd }, R: tuckR(-470, 260 + BX, 45) } };
S.sl_box_jump = {
  view: 80, el: 8, props: [{ k: 'box', box: [[-300, -960, -14], [300, -450, BX]] }],
  keys: [
    { d: 0.7, label: 'Auf einem Bein vor der Box stehen', pose: bjStand },
    { d: 0.6, label: 'Knie und Hüfte leicht beugen, Arme nach hinten', pose: { root: { p: [22, 140, -200], r: [40, 0, 0] }, neck: [-18, 0, 0], arm: swing(230, 760, 260), leg: { L: FOOT(65, -52, 5, kneeFwd), R: tuckR(330, 230) } } },
    { d: 0.4, label: 'Explosiv abspringen, Arme schwingen nach vorn', pose: { root: { p: [22, -230, 330], r: [14, 0, 0] }, neck: [-8, 0, 0], arm: swing(-760, 1560, 200), leg: { L: { t: [65, -300, 560], foot: [15, 0, 5], pole: kneeFwd }, R: tuckR(-60, 640) } } },
    { d: 0.45, label: 'Leise auf demselben Bein landen, mitten auf der Box', pose: { root: { p: [22, -440, BX - 200], r: [38, 0, 0] }, neck: [-18, 0, 0], arm: swing(-960, 1180, 230), leg: { L: bjTop.leg.L, R: tuckR(-260, 230 + BX) } } },
    { d: 0.9, label: 'Aufrichten und kurz ruhig stehen', pose: bjTop },
    { d: 1.0, label: 'Mit dem anderen Bein zuerst heruntersteigen, nicht springen', pose: { root: { p: [-10, -220, -50], r: [22, 0, 0] }, neck: [-10, 0, 0], arm: swing(-420, 760), leg: { L: bjTop.leg.L, R: { ...onBall([-85, -250, -14], 20, -4), pole: [0, -1, 0], detour: [0, 90, 40] } } } },
  ],
};
// Sprunglauf auf der Stelle gezeigt: Landung links, dann Flug mit dem rechten Knie vorn
const bdArm = { L: { t: [290, 170, 860], pole: [0.5, 1, 0], grip: Y_ }, R: { t: [-215, -430, 1180], pole: [-0.8, 0.5, -0.8], grip: Y_ } };
const bdLand = { root: { p: [18, 0, -95], r: [13, 0, 0] }, spine: [0, 0, 0], neck: [-8, 0, 0], arm: { L: { t: [285, -80, 830], pole: [0.5, 1, 0], grip: Y_ }, R: { t: [-275, -150, 850], pole: [-0.5, 1, 0], grip: Y_ } }, leg: { L: FOOT(60, -170, 5, kneeFwd), R: { t: [-85, 260, 330], foot: [75, 0, 0], pole: [0, -1, 0] } } };
const bdAir = { root: { p: [0, 0, 150], r: [8, 0, 0] }, spine: [0, 0, 0], neck: [-4, 0, 0], arm: bdArm, leg: { L: { t: [80, 400, 380], foot: [70, 0, 0], pole: [0, -1, -0.2] }, R: { t: [-85, -430, 560], foot: [8, 0, 0], pole: [0, -1, 0.4] } } };
// Der Gegenarm schwingt mit: im Flug ist der linke Arm hinten, wenn das rechte Knie vorn ist
const bdFly = { ...bdAir, arm: { L: { t: [215, -430, 1300], pole: [0.8, 0.5, -0.8], grip: Y_ }, R: { t: [-290, 170, 990], pole: [-0.5, 1, 0], grip: Y_ } } };
S.bounding = {
  view: 85, el: 6, props: [],
  keys: [
    { d: 0.35, label: 'Auf einem Bein landen, der Fuß kommt unter den Körper', pose: bdLand },
    { d: 0.45, label: 'Kräftig nach vorn oben abspringen, Knie hoch', pose: bdFly },
    { d: 0.35, label: 'Auf dem anderen Bein landen', pose: mirPose(bdLand) },
    { d: 0.45, label: 'Sofort in den nächsten Sprung, der Gegenarm schwingt mit', pose: mirPose(bdFly) },
  ],
};
const DB = 280, dlBack = 330; // Höhe der Box und Standpunkt darauf
const dlOnBox = { t: [-75, dlBack, DB + 68], foot: [0, 0, -5], pole: [-0.05, -1, 0] };
S.sl_drop_landing = {
  view: 80, el: 8, props: [{ k: 'box', box: [[-300, 110, -14], [300, 600, DB]] }],
  keys: [
    { d: 0.9, label: 'Auf der Box stehen, ein Bein über die Kante halten', pose: { root: { p: [-22, dlBack + 30, DB - 8], r: [3, 0, 0] }, arm: swing(270, 790 + DB, 260), leg: { L: { t: [80, 60, DB + 150], foot: [-5, 0, 0], pole: kneeFwd }, R: dlOnBox } } },
    { d: 0.45, label: 'Heruntersteigen, nicht abspringen', pose: { root: { p: [10, 40, 60], r: [10, 0, 0] }, neck: [-6, 0, 0], arm: swing(-250, 1060, 330), leg: { L: { t: [68, -90, 190], foot: [22, 0, 5], pole: kneeFwd }, R: { t: [-80, 190, 470], foot: [35, 0, 0], pole: [0, -1, 0] } } } },
    { d: 0.4, label: 'Auf einem Bein landen, Knie und Hüfte geben weich nach', pose: { root: { p: [20, -20, -225], r: [38, 0, 0] }, neck: [-18, 0, 0], arm: swing(-580, 900, 300), leg: { L: FOOT(65, -212, 5, kneeFwd), R: tuckR(-10, 270, 40) } } },
    { d: 2.0, label: 'Zwei Sekunden ruhig stehen, Knie über den Zehen', pose: { root: { p: [20, -20, -225], r: [38, 0, 0] }, neck: [-18, 0, 0], arm: swing(-580, 900, 300), leg: { L: FOOT(65, -212, 5, kneeFwd), R: tuckR(-10, 270, 40) } } },
    { d: 0.9, label: 'Aufrichten, dann in Ruhe wieder hochsteigen', pose: { root: { p: [0, -160, -6] }, arm: swing(-260, 790), leg: { L: FOOT(75, -212, 5, kneeFwd), R: { ...FOOT(-85, -212, -5, kneeFwd), detour: [0, -60, 40] } } } },
  ],
};

for (const [key, motion] of Object.entries(SINGLE3D)) MOTIONS3D[key] = COACH3D[key] = motion;

// Freie Hände an den Hüften (beide Seiten gespiegelt)
function hipHand2() { return { ...hipHand, t: [185, hipHand.t[1], hipHand.t[2]], pole: [1, 0.9, 0] }; }

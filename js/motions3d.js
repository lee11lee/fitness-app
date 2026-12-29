// Bewegungen für das 3D-Muskelmodell (rig3d.js). Maße in mm wie im Modell:
// x = links des Körpers, y = hinten (vorn ist −y), z = oben, Boden bei z = −14.
// view: Blickwinkel in Grad um die Hochachse (0 = von hinten, 90 = von links, 180 = von vorn); el: Kamerahöhe in Grad.
// Jede Bewegung: keys = [{ d: Dauer in s, label, pose }]; d ist die Zeit bis zur Haltung pose. Der Ablauf wiederholt sich.
// Arme und Beine werden für links angegeben und für rechts gespiegelt, außer es gibt eine eigene Angabe für R (in Weltkoordinaten).

const RAD = Math.PI / 180;
// Ruhepunkte des Modells (aufrecht stehend)
export const PEL = [0, -92.6, 820.5], AN = [0, -52.6, 53.7], GH = [0, -74, 1326.5], HIP = [0, -92.5, 820.5];
const BALL = [5, -132, -67]; // Fußballen relativ zum Sprunggelenk
// Drehung wie Euler 'ZYX' in three.js (Rz·Ry·Rx)
function rot(r, v) {
  const [a, b, c] = r.map(x => x * RAD);
  let [x, y, z] = v;
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  return [x, y, z];
}
// Punkt a minus Punkt b
const sub = (a, b) => a.map((x, i) => x - b[i]);
// Punkt a plus Punkt b
const add = (a, b) => a.map((x, i) => x + b[i]);
// Becken so legen, dass der Ruhepunkt rest nach der Drehung r am Weltpunkt world liegt
export const place = (r, rest, world) => ({ p: sub(sub(world, PEL), rot(r, sub(rest, PEL))), r, rest, world });
// Sprunggelenk für einen Fuß, dessen Ballen bei ball liegt und um th (Grad, + = Zehen nach unten) gekippt ist
// (Zehen sind starr: beim Hochgehen etwas anheben, sonst stechen die Zehenspitzen in den Boden)
export const onBall = (ball, th, rz = 0) => ({ t: add(sub(ball, rot([th, 0, rz], BALL)), [0, 0, Math.max(0, th) * 0.65]), foot: [th, 0, rz] });
// Stehender Fuß, flach am Boden
export const FOOT = (x, y = -52, rz = 12, pole = [0.25, -1, 0]) => ({ t: [x, y, 54], foot: [0, 0, rz], pole });
// Beide Füße flach am Boden. x: Abstand zur Mitte, rz: Zehen nach außen
export const STAND = (x = 105, rz = 10) => ({ L: FOOT(x, -52, rz) });

export const MOTIONS3D = {};
const M = MOTIONS3D;

// ---------- Beine ----------
const sqFoot = { L: FOOT(150, -52, 18, [0.35, -1, 0]) };
const bbBack = { L: { f: 't', t: [300, 8, 1390], pole: [0.2, 0.7, -1], pro: -8 } };
M.back_squat = {
  view: 125, el: 8, props: [{ k: 'barbell' }],
  keys: [
    { d: 0.6, label: 'Oben: Brust raus, Stange auf dem oberen Rücken', pose: { root: { p: [0, -20, -8], r: [8, 0, 0] }, spine: [-2, 0, 0], neck: [-6, 0, 0], arm: bbBack, leg: sqFoot } },
    { d: 1.5, label: 'Hüfte nach hinten, Knie über die Zehen, tief', pose: { root: { p: [0, 200, -390], r: [38, 0, 0] }, spine: [-2, 0, 0], neck: [-22, 0, 0], arm: bbBack, leg: sqFoot } },
    { d: 0.25, label: 'Unten kurz halten, Spannung bleibt', pose: { root: { p: [0, 200, -390], r: [38, 0, 0] }, spine: [-2, 0, 0], neck: [-22, 0, 0], arm: bbBack, leg: sqFoot } },
    { d: 1.1, label: 'Über die Fußmitte hochdrücken, Hüfte und Brust gleichzeitig', pose: { root: { p: [0, -20, -8], r: [8, 0, 0] }, spine: [-2, 0, 0], neck: [-6, 0, 0], arm: bbBack, leg: sqFoot } },
  ],
};

const goblet = { L: { f: 't', t: [52, -305, 1225], pole: [-0.1, -0.3, -1] } };
M.goblet_squat = {
  view: 140, el: 8, props: [{ k: 'goblet' }],
  keys: [
    { d: 0.6, label: 'Oben: Hantel senkrecht vor der Brust, Ellbogen unten', pose: { root: { p: [0, 0, -6] }, arm: goblet, leg: sqFoot } },
    { d: 1.5, label: 'Zwischen die Knie absenken, Oberkörper bleibt aufrecht', pose: { root: { p: [0, 150, -420], r: [28, 0, 0] }, spine: [0, 0, 0], neck: [-12, 0, 0], arm: goblet, leg: sqFoot } },
    { d: 0.3, label: 'Unten: Ellbogen innen an den Knien', pose: { root: { p: [0, 150, -420], r: [28, 0, 0] }, neck: [-12, 0, 0], arm: goblet, leg: sqFoot } },
    { d: 1.1, label: 'Durch die ganze Fußsohle hochdrücken', pose: { root: { p: [0, 0, -6] }, arm: goblet, leg: sqFoot } },
  ],
};

// Beinpresse 45°: Schlitten bewegt sich entlang d
const LP_R = [-50, 0, 0], LP_HIP = [70, -40, 420];
export const lpBody = place(LP_R, HIP, [0, -40, 420]);
const lpD = [0, -0.707, 0.707], LP_UP = 130;
// Beinpresse: Platte s mm von der Hüfte entfernt. Die Füße stehen etwas oberhalb der Hüftlinie, damit die Fersen unten aufliegen können
// und das Sprunggelenk nicht zu stark beugt. foot: Sohle flach auf der 45°-Platte, Zehen 12° nach außen
export const lpLeg = s => ({ L: { t: add([118, -40 + 0.707 * LP_UP, 420 + 0.707 * LP_UP], lpD.map(x => x * s)), foot: [-135.6, 8.5, -8.5], pole: [0.35, 0.6, 0.7] } });
export const lpArm = { L: { t: [300, 40, 430], pole: [1, 0.3, -0.3] } };
M.leg_press = {
  view: 80, el: 10, props: [{ k: 'slab', c: [0, 256, 460], size: [520, 700, 80], rx: 40 }, { k: 'slab', c: [0, -90, 300], size: [520, 380, 90], rx: 10 }, { k: 'platform' }],
  keys: [
    { d: 0.5, label: 'Oben: Beine fast gestreckt, Knie nicht durchdrücken', pose: { root: lpBody, spine: [8, 0, 0], neck: [10, 0, 0], arm: lpArm, leg: lpLeg(680) } },
    { d: 1.5, label: 'Platte langsam ablassen, bis die Knie nah an der Brust sind', pose: { root: lpBody, spine: [8, 0, 0], neck: [10, 0, 0], arm: lpArm, leg: lpLeg(440) } },
    { d: 0.2, label: 'Unteren Rücken am Polster lassen', pose: { root: lpBody, spine: [8, 0, 0], neck: [10, 0, 0], arm: lpArm, leg: lpLeg(440) } },
    { d: 1.0, label: 'Über die ganze Fußsohle wegdrücken', pose: { root: lpBody, spine: [8, 0, 0], neck: [10, 0, 0], arm: lpArm, leg: lpLeg(680) } },
  ],
};

// Hängende Arme. dx, dy: Hände neben und hinter der Schulter
export const hangArm = (dx = 60, dy = -20, extra = {}) => ({ L: { hang: [dx, dy], pole: [0.6, 1, 0], ...extra } });
M.rdl = {
  view: 100, el: 8, props: [{ k: 'barbell' }],
  keys: [
    { d: 0.5, label: 'Stand: Stange an den Oberschenkeln, Knie leicht gebeugt', pose: { root: { p: [0, 10, -12], r: [2, 0, 0] }, spine: [-3, 0, 0], arm: { L: { t: [240, -150, 745], pole: [0.6, 1, 0] } }, leg: { L: FOOT(120, -52, 10, [0.1, -1, 0]) } } },
    { d: 1.6, label: 'Hüfte weit nach hinten schieben, Rücken bleibt gerade', pose: { root: { p: [0, 200, -60], r: [62, 0, 0] }, spine: [-4, 0, 0], neck: [-25, 0, 0], arm: { L: { t: [240, -160, 470], pole: [0.6, 1, 0] } }, leg: { L: FOOT(120, -52, 10, [0.1, -1, 0]) } } },
    { d: 0.25, label: 'Dehnung hinten im Oberschenkel', pose: { root: { p: [0, 200, -60], r: [62, 0, 0] }, spine: [-4, 0, 0], neck: [-25, 0, 0], arm: { L: { t: [240, -160, 470], pole: [0.6, 1, 0] } }, leg: { L: FOOT(120, -52, 10, [0.1, -1, 0]) } } },
    { d: 1.0, label: 'Hüfte nach vorn bringen, Gesäß anspannen', pose: { root: { p: [0, 10, -12], r: [2, 0, 0] }, spine: [-3, 0, 0], arm: { L: { t: [240, -150, 745], pole: [0.6, 1, 0] } }, leg: { L: FOOT(120, -52, 10, [0.1, -1, 0]) } } },
  ],
};

const dlFoot = { L: FOOT(125, -52, 8, [0.08, -1, 0]) };
const dlStart = { root: { p: [0, 300, -290], r: [62, 0, 0] }, spine: [-3, 0, 0], neck: [-30, 0, 0], arm: { L: { t: [258, -115, 228], pole: [0.6, 1, 0] } }, leg: dlFoot };
const dlKnee = { root: { p: [0, 250, -165], r: [42, 0, 0] }, spine: [-3, 0, 0], neck: [-25, 0, 0], arm: { L: { t: [258, -125, 470], pole: [0.6, 1, 0] } }, leg: dlFoot };
const dlTop = { root: { p: [0, 0, -8], r: [0, 0, 0] }, spine: [-3, 0, 0], arm: { L: { t: [258, -140, 745], pole: [0.6, 1, 0] } }, leg: dlFoot };
M.deadlift = {
  view: 105, el: 8, props: [{ k: 'barbell' }],
  keys: [
    { d: 0.5, label: 'Start: Stange über der Fußmitte, Schienbeine an der Stange', pose: dlStart },
    { d: 0.8, label: 'Beine drücken den Boden weg, Stange bleibt am Körper', pose: dlKnee },
    { d: 0.7, label: 'Hüfte nach vorn, aufrecht stehen', pose: dlTop },
    { d: 0.4, label: 'Oben kurz stehen, nicht nach hinten lehnen', pose: dlTop },
    { d: 1.4, label: 'Kontrolliert absetzen: erst Hüfte zurück, dann Knie beugen', pose: dlStart },
  ],
};

// Hip Thrust: oberer Rücken auf der Bankkante (Bank quer, Kante bei y = 380)
export const htTop = place([-83, 0, 0], HIP, [0, -90, 468]);
export const htBot = place([-45, 0, 0], HIP, [0, -28, 162]);
export const htLeg = { L: { t: [150, -470, 54], foot: [0, 0, 10], pole: [0.3, 0, 1] } };
// Hip Thrust: Hände an der Stange auf der Hüfte
const htArm = (y, z) => ({ L: { t: [380, y, z], pole: [0.5, 0, -1] } });
M.hip_thrust = {
  view: 70, el: 12, props: [{ k: 'barbell' }, { k: 'box', box: [[-600, 380, -14], [600, 700, 420]] }],
  keys: [
    { d: 0.6, label: 'Unten: Schulterblätter an der Bankkante, Kinn zur Brust', pose: { root: htBot, neck: [25, 0, 0], arm: htArm(-108, 262), leg: htLeg } },
    { d: 1.0, label: 'Hüfte hochdrücken, bis Oberkörper und Oberschenkel eine Linie bilden', pose: { root: htTop, neck: [25, 0, 0], arm: htArm(-104, 592), leg: htLeg } },
    { d: 0.6, label: 'Oben: Gesäß fest anspannen, nicht ins Hohlkreuz', pose: { root: htTop, neck: [25, 0, 0], arm: htArm(-104, 592), leg: htLeg } },
    { d: 1.2, label: 'Langsam ablassen', pose: { root: htBot, neck: [25, 0, 0], arm: htArm(-108, 262), leg: htLeg } },
  ],
};

const kbLeg = { L: FOOT(170, -52, 18, [0.2, -1, 0]) };
M.kb_swing = {
  view: 95, el: 8, props: [{ k: 'kettlebell' }],
  keys: [
    { d: 0.5, label: 'Hinten: Glocke zwischen den Beinen, Hüfte gebeugt', pose: { root: { p: [0, 180, -110], r: [58, 0, 0] }, spine: [-3, 0, 0], neck: [-25, 0, 0], arm: { L: { t: [40, 60, 600], pole: [1, 0, 0] } }, leg: kbLeg } },
    { d: 0.45, label: 'Explosiv die Hüfte strecken', pose: { root: { p: [0, 40, -40], r: [15, 0, 0] }, spine: [-3, 0, 0], arm: { L: { t: [40, -420, 820], pole: [1, 0, 0] } }, leg: kbLeg } },
    { d: 0.45, label: 'Oben: Arme schwingen bis Brusthöhe, Körper ist eine Linie', pose: { root: { p: [0, 0, -6], r: [-2, 0, 0] }, spine: [-2, 0, 0], arm: { L: { t: [40, -590, 1250], pole: [1, 0, 0] } }, leg: kbLeg } },
    { d: 0.6, label: 'Glocke fallen lassen, erst spät in die Hüfte gehen', pose: { root: { p: [0, 40, -40], r: [15, 0, 0] }, spine: [-3, 0, 0], arm: { L: { t: [40, -420, 820], pole: [1, 0, 0] } }, leg: kbLeg } },
  ],
};

// Rückenstrecker an der 45°-Bank: Füße hinten fixiert, Hüfte am Polster
const beLeg = { L: { t: [110, 520, 120], foot: [25, 0, 6], pole: [0, -1, 0] } };
const beArm = { L: { f: 't', t: [-110, -190, 1270], pole: [0.4, -0.3, -1] } };
M.back_ext = {
  view: 90, el: 6, props: [{ k: 'slab', c: [0, -31, 392], size: [420, 260, 110], rx: -45 }, { k: 'slab', c: [0, 604, 176], size: [420, 120, 70], rx: -45 }],
  keys: [
    { d: 0.5, label: 'Oben: Körper in einer Linie, nicht überstrecken', pose: { root: place([45, 0, 0], HIP, [0, 0, 640]), arm: beArm, leg: beLeg } },
    { d: 1.5, label: 'Aus der Hüfte langsam nach unten beugen', pose: { root: place([108, 0, 0], HIP, [0, 0, 640]), spine: [8, 0, 0], neck: [10, 0, 0], arm: beArm, leg: beLeg } },
    { d: 0.3, label: 'Unten kurz halten', pose: { root: place([108, 0, 0], HIP, [0, 0, 640]), spine: [8, 0, 0], neck: [10, 0, 0], arm: beArm, leg: beLeg } },
    { d: 1.0, label: 'Mit Gesäß und Rückenstrecker hoch in die Linie', pose: { root: place([45, 0, 0], HIP, [0, 0, 640]), arm: beArm, leg: beLeg } },
  ],
};

// Bulgarian Split Squat: linkes Bein vorn, rechter Fuß hinten auf der Bank
const bsLegs = { L: FOOT(120, -380, 8, [0.15, -1, 0]), R: { t: [-120, 520, 470], foot: [156, 0, 0], pole: [0, 0, -1] } };
export const dbHang = hangArm(70, 0, { pron: 80 });
M.bulgarian = {
  view: 80, el: 8, props: [{ k: 'dumbbell' }, { k: 'box', box: [[-260, 480, -14], [260, 900, 420]] }],
  keys: [
    { d: 0.5, label: 'Oben: Gewicht auf dem vorderen Fuß', pose: { root: { p: [0, -80, -70], r: [6, 0, 0] }, arm: dbHang, leg: bsLegs } },
    { d: 1.4, label: 'Senkrecht nach unten, hinteres Knie Richtung Boden', pose: { root: { p: [0, -40, -360], r: [14, 0, 0] }, neck: [-8, 0, 0], arm: dbHang, leg: bsLegs } },
    { d: 0.3, label: 'Unten: vorderer Oberschenkel etwa waagrecht', pose: { root: { p: [0, -40, -360], r: [14, 0, 0] }, neck: [-8, 0, 0], arm: dbHang, leg: bsLegs } },
    { d: 1.0, label: 'Über die ganze vordere Fußsohle hochdrücken', pose: { root: { p: [0, -80, -70], r: [6, 0, 0] }, arm: dbHang, leg: bsLegs } },
  ],
};

const rlStand = { L: FOOT(110, -52, 8), R: FOOT(-110, -52, -8) };
export const rlBack = { L: FOOT(110, -52, 8, [0.15, -1, 0]), R: { ...onBall([-110, 658, -14], 55), pole: [0, -0.3, -1], detour: [0, 0, 60] } };
M.reverse_lunge = {
  view: 80, el: 8, props: [{ k: 'dumbbell' }],
  keys: [
    { d: 0.5, label: 'Aufrecht stehen', pose: { root: { p: [0, 0, -6] }, arm: dbHang, leg: rlStand } },
    { d: 1.1, label: 'Großer Schritt zurück, hinteres Knie Richtung Boden', pose: { root: { p: [0, 288, -370], r: [8, 0, 0] }, arm: dbHang, leg: rlBack } },
    { d: 0.3, label: 'Unten: beide Knie etwa 90°', pose: { root: { p: [0, 288, -370], r: [8, 0, 0] }, arm: dbHang, leg: rlBack } },
    { d: 1.0, label: 'Über die vordere Ferse zurück in den Stand', pose: { root: { p: [0, 0, -6] }, arm: dbHang, leg: rlStand } },
  ],
};

const suLow = { L: { t: [110, -420, 468], foot: [0, 0, 6], pole: [0.1, -1, 0] }, R: FOOT(-110, 30, -6) };
const suHigh = { L: { t: [110, -420, 468], foot: [0, 0, 6], pole: [0.1, -1, 0] }, R: { t: [-110, -330, 560], foot: [20, 0, 0], pole: [0, -1, 0.3], detour: [0, 190, 175] } }; // der Fuß geht hinten um die Kante herum
M.step_up = {
  view: 80, el: 8, props: [{ k: 'dumbbell' }, { k: 'box', box: [[-300, -640, -14], [300, -230, 400]] }],
  keys: [
    { d: 0.5, label: 'Ganzen Fuß auf die Box stellen', pose: { root: { p: [0, -20, -40], r: [14, 0, 0] }, arm: dbHang, leg: suLow } },
    { d: 1.2, label: 'Mit dem oberen Bein hochdrücken, nicht abstoßen', pose: { root: { p: [0, -360, 370], r: [3, 0, 0] }, arm: dbHang, leg: suHigh } },
    { d: 0.3, label: 'Oben aufrecht stehen', pose: { root: { p: [0, -360, 370], r: [3, 0, 0] }, arm: dbHang, leg: suHigh } },
    { d: 1.3, label: 'Langsam wieder absteigen', pose: { root: { p: [0, -20, -40], r: [14, 0, 0] }, arm: dbHang, leg: suLow } },
  ],
};

// Beinbeuger liegend: Bauchlage, Kopf nach −y, Knie über der Bankkante
const lcBody = place([90, 0, 0], HIP, [0, 0, 562]);
const lcArm = { L: { t: [245, -560, 455], pole: [0.4, 0.3, -1] } };
// Beinbeuger: Knie um deg Grad gebeugt
const lcLeg = deg => ({ L: { t: [110, 405, 525], swing: deg, footFollow: true, pole: [0, 0, -1] } });
M.leg_curl = {
  view: 90, el: 10, props: [{ k: 'box', box: [[-200, -900, 300], [200, 330, 430]] }, { k: 'roller', side: 'back' }],
  keys: [
    { d: 0.5, label: 'Beine fast gestreckt, Hüfte bleibt auf dem Polster', pose: { root: lcBody, neck: [-15, 0, 0], arm: lcArm, leg: lcLeg(-5) } },
    { d: 1.0, label: 'Fersen Richtung Gesäß ziehen', pose: { root: lcBody, neck: [-15, 0, 0], arm: lcArm, leg: lcLeg(115) } },
    { d: 0.3, label: 'Oben kurz anspannen', pose: { root: lcBody, neck: [-15, 0, 0], arm: lcArm, leg: lcLeg(115) } },
    { d: 1.6, label: 'Langsam ablassen', pose: { root: lcBody, neck: [-15, 0, 0], arm: lcArm, leg: lcLeg(-5) } },
  ],
};

// Beinstrecker: sitzend, Knie an der Sitzkante
export const leBody = place([-6, 0, 0], HIP, [0, -80, 560]);
// Beinstrecker: Unterschenkel um deg Grad angehoben, 0 = hängend, 90 = Bein gestreckt
export const leLeg = deg => ({ L: { t: [95, -490, 545], swing: 270 - deg, footFollow: true, pole: [0, -0.4, 1] } });
export const leArm = { L: { t: [290, -60, 520], pole: [1, 0.3, 0] } };
M.leg_ext = {
  view: 80, el: 10, props: [{ k: 'box', box: [[-230, -455, 280], [230, 60, 385]] }, { k: 'slab', c: [0, 120, 850], size: [460, 80, 600], rx: -8, wall: 1 }, { k: 'roller', side: 'front' }],
  keys: [
    { d: 0.5, label: 'Sitzen, Knie an der Sitzkante, Rücken an der Lehne', pose: { root: leBody, arm: leArm, leg: leLeg(5) } },
    { d: 1.0, label: 'Unterschenkel nach vorn strecken', pose: { root: leBody, arm: leArm, leg: leLeg(85) } },
    { d: 0.5, label: 'Oben: Oberschenkel fest anspannen', pose: { root: leBody, arm: leArm, leg: leLeg(85) } },
    { d: 1.6, label: 'Langsam zurück', pose: { root: leBody, arm: leArm, leg: leLeg(5) } },
  ],
};

// Wadenheben: Fußballen auf einer Stufe (Höhe 100), Ferse frei
const STEP = 100;
// Fußballen auf der Stufe
export const cfBall = x => [x, -185, -14 + STEP + 14];
// Wadenheben auf der Stufe: Füße um th Grad gekippt
const calfLegs = th => ({ L: { ...onBall(cfBall(110), th, 8), pole: [0.1, -1, 0] } });
// Der Körper dazu, senkrecht über den Füßen
export const calfBody = th => { const an = onBall(cfBall(0), th).t; return { root: { p: [0, an[1] - AN[1] + 6, an[2] - AN[2] - 3], r: [2, 0, 0] } }; };
M.calf_raise = {
  view: 80, el: 6, props: [{ k: 'dumbbell' }, { k: 'box', box: [[-300, -330, -14], [300, -150, STEP]] }],
  keys: [
    { d: 0.4, label: 'Unten: Fersen tief unter die Stufe', pose: { ...calfBody(-18), arm: dbHang, leg: calfLegs(-18) } },
    { d: 1.0, label: 'So hoch wie möglich auf die Fußballen', pose: { ...calfBody(42), arm: dbHang, leg: calfLegs(42) } },
    { d: 0.8, label: 'Oben halten', pose: { ...calfBody(42), arm: dbHang, leg: calfLegs(42) } },
    { d: 1.6, label: 'Langsam absenken', pose: { ...calfBody(-18), arm: dbHang, leg: calfLegs(-18) } },
  ],
};

// Fußballen flach am Boden
const flBall = x => [x, -185, -14];
// Wadenheben am Boden: Füße um th Grad gekippt
const flLegs = (th, x = 105) => ({ L: { ...onBall(flBall(x), th, 8), pole: [0.1, -1, 0] } });
// Der Körper dazu. dz: Höhe zusätzlich, r: Vorneigung
const flBody = (th, dz = 0, r = 2) => { const an = onBall(flBall(0), th).t; return { p: [0, an[1] - AN[1] + 6, an[2] - AN[2] - 3 + dz], r: [r, 0, 0] }; };
const wallArm = { L: { t: [200, -620, 1290], pole: [0.8, 0.5, -1] } };
M.achilles_iso = {
  view: 80, el: 6, props: [{ k: 'box', box: [[-500, -700, -14], [500, -620, 1900]] }],
  keys: [
    { d: 0.6, label: 'Hände locker an der Wand', pose: { root: flBody(0), arm: wallArm, leg: flLegs(0) } },
    { d: 1.0, label: 'Etwa bis zur halben Höhe hochdrücken', pose: { root: flBody(22), arm: wallArm, leg: flLegs(22) } },
    { d: 4.0, label: 'Ruhig halten, normal weiteratmen', pose: { root: flBody(22), arm: wallArm, leg: flLegs(22) } },
    { d: 1.0, label: 'Langsam absetzen', pose: { root: flBody(0), arm: wallArm, leg: flLegs(0) } },
  ],
};
M.achilles_slow_straight = {
  view: 80, el: 6, props: [{ k: 'box', box: [[-500, -700, -14], [500, -620, 1900]] }],
  keys: [
    { d: 0.4, label: 'Knie gestreckt, Gewicht auf beiden Füßen', pose: { root: flBody(0), arm: wallArm, leg: flLegs(0) } },
    { d: 3.0, label: '3 s hoch auf die Zehenballen', pose: { root: flBody(38), arm: wallArm, leg: flLegs(38) } },
    { d: 0.6, label: 'Oben kurz halten', pose: { root: flBody(38), arm: wallArm, leg: flLegs(38) } },
    { d: 3.0, label: '3 s langsam absenken', pose: { root: flBody(0), arm: wallArm, leg: flLegs(0) } },
  ],
};
// Wadenheben mit gebeugten Knien: Füße um th Grad gekippt
const bentLegs = th => ({ L: { ...onBall(flBall(105), th, 8), pole: [0.1, -1, 0] } });
// Der Körper dazu, tiefer und weiter hinten
const bentBody = th => { const an = onBall(flBall(0), th).t; return { p: [0, an[1] - AN[1] + 90, an[2] - AN[2] - 90], r: [10, 0, 0] }; };
M.achilles_slow_bent = {
  view: 80, el: 6, props: [{ k: 'box', box: [[-500, -700, -14], [500, -620, 1900]] }],
  keys: [
    { d: 0.4, label: 'Knie leicht gebeugt (etwa 30°)', pose: { root: bentBody(0), arm: wallArm, leg: bentLegs(0) } },
    { d: 3.0, label: '3 s hoch, Kniewinkel bleibt gleich', pose: { root: bentBody(34), arm: wallArm, leg: bentLegs(34) } },
    { d: 0.6, label: 'Oben kurz halten', pose: { root: bentBody(34), arm: wallArm, leg: bentLegs(34) } },
    { d: 3.0, label: '3 s langsam absenken', pose: { root: bentBody(0), arm: wallArm, leg: bentLegs(0) } },
  ],
};
// Exzentrisch: mit beiden Beinen hoch, auf dem linken Bein langsam unter Stufenhöhe absenken
const ecLegs = (th, rUp) => ({ L: { ...onBall(cfBall(105), th, 8), pole: [0.1, -1, 0] }, R: rUp ? { t: [-105, 120, 315], foot: [30, 0, 0], pole: [0, -1, 0] } : { ...onBall(cfBall(-105), th, -8), pole: [-0.1, -1, 0] } });
const railArm = { L: { t: [330, -300, 1000], pole: [0.8, 0.5, -1] }, R: { hang: [40, -10], pole: [-0.6, 1, 0] } };
M.achilles_eccentric = {
  view: 80, el: 6, props: [{ k: 'box', box: [[-300, -330, -14], [300, -150, STEP]] }, { k: 'bar', a: [400, -500, 1000], b: [400, 300, 1000], r: 18 }],
  keys: [
    { d: 0.8, label: 'Mit beiden Beinen hoch auf die Zehenballen', pose: { root: calfBody(40).root, arm: railArm, leg: ecLegs(40, false) } },
    { d: 0.6, label: 'Ein Bein anheben', pose: { root: calfBody(40).root, arm: railArm, leg: ecLegs(40, true) } },
    { d: 4.0, label: 'Auf einem Bein 4 s langsam unter Stufenhöhe absenken', pose: { root: calfBody(-18).root, arm: railArm, leg: ecLegs(-18, true) } },
    { d: 0.6, label: 'Zweites Bein dazu, wieder beidbeinig hoch', pose: { root: calfBody(-18).root, arm: railArm, leg: ecLegs(-18, false) } },
  ],
};

// ---------- Drücken ----------
// Bankdrücken: Rückenlage (Kopf nach +y), Bankoberkante 430
export const BENCH_BODY = { root: { p: [0, 150, -304], r: [-77, 0, 0] }, spine: [-10, 0, 0], neck: [-18, 0, 0], leg: { L: { t: [215, -280, 54], foot: [0, 0, 10], pole: [0.25, -1, 0.2] } } };
// Arme an der Stange beim Bankdrücken. pole: wohin die Ellbogen zeigen
const benchArm = (y, z, pole) => ({ arm: { L: { t: [300, y, z], pole, pro: -14, shrug: -10 } } });
export const BENCH = { k: 'box', box: [[-140, -60, 160], [140, 1000, 430]] };
M.bench_press = {
  view: 55, el: 14, props: [{ k: 'barbell' }, BENCH],
  keys: [
    { d: 0.5, label: 'Oben: Arme gestreckt, Schulterblätter zusammen', pose: { ...BENCH_BODY, ...benchArm(590, 1110, [0.8, -0.5, -0.4]) } },
    { d: 1.4, label: 'Langsam zur unteren Brust, Ellbogen etwa 45–70°', pose: { ...BENCH_BODY, ...benchArm(470, 715, [0.75, -0.55, -0.4]) } },
    { d: 0.25, label: 'Kurz auf der Brust, nicht abfedern', pose: { ...BENCH_BODY, ...benchArm(470, 715, [0.75, -0.55, -0.4]) } },
    { d: 1.0, label: 'Kraftvoll hochdrücken, leicht Richtung Schultern', pose: { ...BENCH_BODY, ...benchArm(590, 1110, [0.8, -0.5, -0.4]) } },
  ],
};
// Arme mit Kurzhanteln. pron: Drehung der Unterarme
export const dbBenchArm = (x, y, z, pole, pron) => ({ arm: { L: { t: [x, y, z], pole, pro: -14, shrug: -10, pron } } });
M.db_bench = {
  view: 55, el: 14, props: [{ k: 'dumbbell' }, BENCH],
  keys: [
    { d: 0.5, label: 'Oben: Hanteln über den Schultern', pose: { ...BENCH_BODY, ...dbBenchArm(200, 580, 1110, [0.8, -0.5, -0.4], 0) } },
    { d: 1.4, label: 'Langsam seitlich der Brust absenken, Unterarme senkrecht', pose: { ...BENCH_BODY, ...dbBenchArm(330, 480, 740, [0.75, -0.55, -0.4], 0) } },
    { d: 0.25, label: 'Unten: Dehnung in der Brust', pose: { ...BENCH_BODY, ...dbBenchArm(330, 480, 740, [0.75, -0.55, -0.4], 0) } },
    { d: 1.0, label: 'Hoch und leicht zusammen drücken', pose: { ...BENCH_BODY, ...dbBenchArm(200, 580, 1110, [0.8, -0.5, -0.4], 0) } },
  ],
};
// Schrägbank 35°: Sitz unter dem Becken, Lehne steigt nach +y an
const INC_R = [-55, 0, 0];
export const incBody = { root: place(INC_R, HIP, [0, 0, 585]), spine: [-6, 0, 0], neck: [-5, 0, 0], leg: { L: { t: [200, -330, 54], foot: [0, 0, 10], pole: [0.25, -1, 0.2] } } };
M.incline_db = {
  view: 60, el: 12, props: [{ k: 'dumbbell' }, { k: 'slab', c: [0, 315, 549], size: [280, 900, 80], rx: 35 }, { k: 'box', box: [[-140, -250, 160], [140, 100, 410]] }],
  keys: [
    { d: 0.5, label: 'Oben: Hanteln über der oberen Brust', pose: { ...incBody, ...dbBenchArm(190, 420, 1395, [0.8, -0.6, -0.3], 0) } },
    { d: 1.4, label: 'Langsam neben die obere Brust absenken', pose: { ...incBody, ...dbBenchArm(330, 360, 950, [0.75, -0.6, -0.3], 0) } },
    { d: 0.25, label: 'Unten kurz halten', pose: { ...incBody, ...dbBenchArm(330, 360, 950, [0.75, -0.6, -0.3], 0) } },
    { d: 1.0, label: 'Senkrecht nach oben drücken', pose: { ...incBody, ...dbBenchArm(190, 420, 1395, [0.8, -0.6, -0.3], 0) } },
  ],
};

// Liegestütz: Bauchlage, Kopf nach −y, auf den Fäusten, Drehpunkt Sprunggelenke
const puAn = onBall([0, 760, -14], 72).t;
const puFeet = { L: { ...onBall([95, 760, -14], 72), pole: [0, 0, -1] } };
// Liegestütz: Hände am Boden, pole: wohin die Ellbogen zeigen
const puArm = pole => ({ L: { t: [235, -450, 40], pole } });
M.pushup = {
  view: 120, el: 12, props: [],
  keys: [
    { d: 0.5, label: 'Oben: Körper gerade wie ein Brett', pose: { root: place([74.3, 0, 0], AN, puAn), neck: [-8, 0, 0], arm: puArm([0.6, 0.6, 0.1]), leg: puFeet } },
    { d: 1.2, label: 'Brust zum Boden, Ellbogen etwa 45° vom Körper', pose: { root: place([88, 0, 0], AN, puAn), neck: [-13, 0, 0], arm: puArm([0.6, 0.8, 0.4]), leg: puFeet } },
    { d: 0.2, label: 'Unten: Brust knapp über dem Boden', pose: { root: place([88, 0, 0], AN, puAn), neck: [-13, 0, 0], arm: puArm([0.6, 0.8, 0.4]), leg: puFeet } },
    { d: 0.9, label: 'Hochdrücken, Hüfte bleibt in der Linie', pose: { root: place([74.3, 0, 0], AN, puAn), neck: [-8, 0, 0], arm: puArm([0.6, 0.6, 0.1]), leg: puFeet } },
  ],
};

const DIP_Z = 1250;
const dipArm = { L: { t: [265, -40, DIP_Z], pole: [0.15, 1, 0] } };
const dipLeg = { L: { f: 'p', t: [95, 260, 470], pole: [0, -1, 0], footFollow: true } };
M.dips = {
  view: 100, el: 8, props: [{ k: 'bar', a: [275, -500, DIP_Z - 12], b: [275, 350, DIP_Z - 12], r: 22 }, { k: 'bar', a: [-275, -500, DIP_Z - 12], b: [-275, 350, DIP_Z - 12], r: 22 }],
  keys: [
    { d: 0.5, label: 'Oben: Arme gestreckt, Schultern tief', pose: { root: { p: [0, 30, 500], r: [6, 0, 0] }, arm: { L: { ...dipArm.L, shrug: -20 } }, leg: dipLeg } },
    { d: 1.4, label: 'Langsam absenken, Oberkörper leicht vorgeneigt', pose: { root: { p: [0, 80, 230], r: [22, 0, 0] }, neck: [-10, 0, 0], arm: { L: { ...dipArm.L, shrug: 10 } }, leg: dipLeg } },
    { d: 0.2, label: 'Unten: Oberarme etwa waagrecht', pose: { root: { p: [0, 80, 230], r: [22, 0, 0] }, neck: [-10, 0, 0], arm: { L: { ...dipArm.L, shrug: 10 } }, leg: dipLeg } },
    { d: 1.0, label: 'Hochdrücken bis die Arme gestreckt sind', pose: { root: { p: [0, 30, 500], r: [6, 0, 0] }, arm: { L: { ...dipArm.L, shrug: -20 } }, leg: dipLeg } },
  ],
};

const ohpFoot = { L: FOOT(125, -52, 10) };
M.ohp = {
  view: 120, el: 8, props: [{ k: 'barbell' }],
  keys: [
    { d: 0.5, label: 'Start: Stange vorn auf den Schultern, Ellbogen leicht vor der Stange', pose: { root: { p: [0, 0, -6], r: [-3, 0, 0] }, neck: [-8, 0, 0], arm: { L: { t: [255, -225, 1355], pole: [0.3, -0.7, -1], shrug: -5 } }, leg: ohpFoot } },
    { d: 0.9, label: 'Senkrecht hochdrücken, Kopf kurz zurück', pose: { root: { p: [0, 0, -6], r: [-2, 0, 0] }, neck: [-12, 0, 0], arm: { L: { t: [255, -170, 1650], pole: [0.5, -0.4, -1], shrug: 10 } }, leg: ohpFoot } },
    { d: 0.5, label: 'Oben: Stange über der Fußmitte, Kopf durch', pose: { root: { p: [0, 0, -6] }, neck: [8, 0, 0], arm: { L: { t: [240, -95, 1890], pole: [0.6, 0.2, -1], shrug: 25 } }, leg: ohpFoot } },
    { d: 1.2, label: 'Kontrolliert zurück auf die Schultern', pose: { root: { p: [0, 0, -6], r: [-3, 0, 0] }, neck: [-8, 0, 0], arm: { L: { t: [255, -225, 1355], pole: [0.3, -0.7, -1], shrug: -5 } }, leg: ohpFoot } },
  ],
};

// Sitzen auf der Bank mit Lehne: Becken auf 540, Füße vorn
export const seat = (r = 0) => ({ root: place([r, 0, 0], HIP, [0, 20, 545]), leg: { L: { t: [190, -430, 54], foot: [0, 0, 12], pole: [0.25, -1, 0.3] } } });
M.db_ohp = {
  view: 125, el: 8, props: [{ k: 'dumbbell' }, { k: 'box', box: [[-200, -130, 160], [200, 165, 412]] }, { k: 'slab', c: [0, 210, 900], size: [300, 80, 760], wall: 1 }],
  keys: [
    { d: 0.5, label: 'Start: Hanteln auf Ohrhöhe, Ellbogen unter den Händen', pose: { ...seat(-4), arm: { L: { t: [300, -100, 1100], pole: [1, -0.2, -1], pron: 0 } } } },
    { d: 1.0, label: 'Nach oben drücken, Hanteln leicht zusammen', pose: { ...seat(-4), arm: { L: { t: [185, -70, 1600], pole: [1, 0, -0.5], shrug: 25, pron: 0 } } } },
    { d: 0.3, label: 'Oben: Arme fast gestreckt', pose: { ...seat(-4), arm: { L: { t: [185, -70, 1600], pole: [1, 0, -0.5], shrug: 25, pron: 0 } } } },
    { d: 1.3, label: 'Langsam zurück auf Ohrhöhe', pose: { ...seat(-4), arm: { L: { t: [300, -100, 1100], pole: [1, -0.2, -1], pron: 0 } } } },
  ],
};

M.lateral_raise = {
  view: 160, el: 10, props: [{ k: 'dumbbell' }],
  keys: [
    { d: 0.4, label: 'Hanteln seitlich, Ellbogen leicht gebeugt', pose: { root: { p: [0, 0, -6], r: [6, 0, 0] }, arm: { L: { t: [215, -165, 765], pole: [1, 0.4, 0.2], pron: 80, bow: 1 } }, leg: STAND() } },
    { d: 1.0, label: 'Seitlich bis Schulterhöhe heben, führen mit den Ellbogen', pose: { root: { p: [0, 0, -6], r: [6, 0, 0] }, arm: { L: { t: [720, -230, 1270], pole: [0, 0.4, 1], pron: 80, bow: 1 } }, leg: STAND() } },
    { d: 0.3, label: 'Oben kurz halten, Schultern bleiben unten', pose: { root: { p: [0, 0, -6], r: [6, 0, 0] }, arm: { L: { t: [720, -230, 1270], pole: [0, 0.4, 1], pron: 80, bow: 1 } }, leg: STAND() } },
    { d: 1.5, label: 'Langsam absenken', pose: { root: { p: [0, 0, -6], r: [6, 0, 0] }, arm: { L: { t: [215, -165, 765], pole: [1, 0.4, 0.2], pron: 80, bow: 1 } }, leg: STAND() } },
  ],
};

// ---------- Ziehen ----------
const BAR_Z = 2120;
const puLeg = { L: { f: 'p', t: [92, -110, 70], pole: [0, -1, 0], footFollow: true } };
M.pullup = {
  view: 20, el: 8, props: [{ k: 'bar', a: [-700, -45, BAR_Z], b: [700, -45, BAR_Z], r: 16 }],
  keys: [
    { d: 0.8, label: 'Hang, Schulterblätter oben', pose: { root: { p: [0, 30, 190] }, arm: { L: { t: [330, -45, BAR_Z], pole: [1, 0.3, 0], shrug: 45, pro: 6 } }, leg: puLeg } },
    { d: 1.3, label: 'Schulterblätter runterziehen, Ellbogen zur Hüfte', pose: { root: { p: [0, 50, 690], r: [-8, 0, 0] }, spine: [-6, 0, 0], neck: [-8, 0, 0], arm: { L: { t: [330, -45, BAR_Z], pole: [1, 0.4, -1], shrug: -25, pro: -16 } }, leg: puLeg } },
    { d: 0.5, label: 'Kinn über der Stange', pose: { root: { p: [0, 50, 690], r: [-8, 0, 0] }, spine: [-6, 0, 0], neck: [-8, 0, 0], arm: { L: { t: [330, -45, BAR_Z], pole: [1, 0.4, -1], shrug: -25, pro: -16 } }, leg: puLeg } },
    { d: 1.8, label: 'Kontrolliert absenken', pose: { root: { p: [0, 30, 190] }, arm: { L: { t: [330, -45, BAR_Z], pole: [1, 0.3, 0], shrug: 45, pro: 6 } }, leg: puLeg } },
  ],
};

// Latzug: Sitz, r Grad zurückgelehnt (negativ)
export const latSeat = r => ({ root: place([r, 0, 0], HIP, [0, 20, 545]), leg: { L: { t: [150, -420, 54], foot: [0, 0, 10], pole: [0.2, -1, 0.3] } } });
M.lat_pulldown = {
  view: 25, el: 10, props: [{ k: 'cable', anchor: [0, -130, 2350], mode: 'bar', w: 1100 }, { k: 'box', box: [[-200, -130, 160], [200, 160, 414]] }, { k: 'slab', c: [0, -280, 680], size: [420, 110, 80] }],
  keys: [
    { d: 0.6, label: 'Oben: Arme gestreckt, Schultern lang', pose: { ...latSeat(-8), arm: { L: { t: [400, -170, 1600], pole: [1, 0.3, 0], shrug: 40, pro: 5 } } } },
    { d: 1.0, label: 'Ellbogen nach unten zur Seite ziehen, Brust raus', pose: { ...latSeat(-16), spine: [-6, 0, 0], arm: { L: { t: [330, -215, 1085], pole: [1, 0.5, -1], shrug: -20, pro: -16 } } } },
    { d: 0.4, label: 'Stange an der oberen Brust, Schulterblätter zusammen', pose: { ...latSeat(-16), spine: [-6, 0, 0], arm: { L: { t: [330, -215, 1085], pole: [1, 0.5, -1], shrug: -20, pro: -16 } } } },
    { d: 1.6, label: 'Langsam nach oben führen lassen', pose: { ...latSeat(-8), arm: { L: { t: [400, -170, 1600], pole: [1, 0.3, 0], shrug: 40, pro: 5 } } } },
  ],
};

const rowFoot = { L: FOOT(125, -52, 10, [0.15, -1, 0]) };
const rowBody = { root: { p: [0, 240, -132], r: [50, 0, 0] }, spine: [-4, 0, 0], neck: [-25, 0, 0], leg: rowFoot };
M.bb_row = {
  view: 110, el: 10, props: [{ k: 'barbell' }],
  keys: [
    { d: 0.5, label: 'Vorgebeugt, Rücken gerade, Arme hängen', pose: { ...rowBody, arm: { L: { hang: [80, -10], pole: [0.4, 1, 0], pro: 10 } } } },
    { d: 0.9, label: 'Stange zum Bauchnabel ziehen, Ellbogen nach hinten', pose: { ...rowBody, arm: { L: { f: 't', t: [270, -245, 1050], pole: [0.3, 1, 0], pro: -18 } } } },
    { d: 0.4, label: 'Schulterblätter zusammen, kurz halten', pose: { ...rowBody, arm: { L: { f: 't', t: [270, -245, 1050], pole: [0.3, 1, 0], pro: -18 } } } },
    { d: 1.3, label: 'Langsam ablassen, bis die Arme gestreckt sind', pose: { ...rowBody, arm: { L: { hang: [80, -10], pole: [0.4, 1, 0], pro: 10 } } } },
  ],
};

// Einarmiges Rudern: linkes Knie und linke Hand auf der Bank, rechts rudern
const drBody = place([82, 0, 0], HIP, [-30, 0, 790]);
const drLegs = { L: { t: [130, 235, 409], foot: [150, 0, 0], pole: [0, -1, -0.5] }, R: FOOT(-250, 40, -10, [-0.2, -1, 0]) };
const drArmL = { t: [150, -470, 350], flat: 1, pole: [0.3, 1, 0] }; // Hand flach auf der Bank
M.db_row = {
  view: 200, el: 12, props: [{ k: 'dumbbell', side: 'R' }, { k: 'box', box: [[0, -650, 160], [280, 480, 350]] }],
  keys: [
    { d: 0.5, label: 'Abgestützt, Rücken waagrecht, Arm hängt', pose: { root: drBody, neck: [-15, 0, 0], leg: drLegs, arm: { L: drArmL, R: { hang: [10, -20], pole: [-0.2, 1, 0], pro: 10, pron: 80 } } } },
    { d: 0.9, label: 'Hantel zur Hüfte ziehen, Ellbogen nah am Körper', pose: { root: drBody, neck: [-15, 0, 0], leg: drLegs, arm: { L: drArmL, R: { f: 't', t: [-235, -170, 1010], pole: [-0.1, 1, 0.2], pro: -18, pron: 80 } } } },
    { d: 0.3, label: 'Oben: Schulterblatt zur Wirbelsäule', pose: { root: drBody, neck: [-15, 0, 0], leg: drLegs, arm: { L: drArmL, R: { f: 't', t: [-235, -170, 1010], pole: [-0.1, 1, 0.2], pro: -18, pron: 80 } } } },
    { d: 1.3, label: 'Langsam ablassen, Schulter darf nach unten', pose: { root: drBody, neck: [-15, 0, 0], leg: drLegs, arm: { L: drArmL, R: { hang: [10, -20], pole: [-0.2, 1, 0], pro: 10, pron: 80 } } } },
  ],
};

// Rudern am Kabel: Sitz, r Grad vorgeneigt
const crSeat = r => ({ root: place([r, 0, 0], HIP, [0, 0, 420]), leg: { L: { t: [130, -720, 240], foot: [-72, 0, 6], pole: [0.2, 0, 1] } } });
M.cable_row = {
  view: 80, el: 12, props: [{ k: 'cable', anchor: [0, -1500, 830], mode: 'mid' }, { k: 'box', box: [[-200, -250, -14], [200, 250, 330]] }, { k: 'slab', c: [0, -833, 230], size: [520, 40, 360], rx: 18 }],
  keys: [
    { d: 0.5, label: 'Arme lang, Schultern nach vorn gezogen', pose: { ...crSeat(12), spine: [8, 0, 0], arm: { L: { t: [55, -740, 760], pole: [0.8, 0.5, -0.5], pro: 15, pron: 90 } } } },
    { d: 0.9, label: 'Aufrichten und Griff zum Bauch ziehen', pose: { ...crSeat(-4), arm: { L: { t: [70, -290, 880], pole: [0.4, 1, -0.3], pro: -18, pron: 90 } } } },
    { d: 0.4, label: 'Schulterblätter zusammen, Brust raus', pose: { ...crSeat(-4), arm: { L: { t: [70, -290, 880], pole: [0.4, 1, -0.3], pro: -18, pron: 90 } } } },
    { d: 1.3, label: 'Langsam nach vorn führen lassen', pose: { ...crSeat(12), spine: [8, 0, 0], arm: { L: { t: [55, -740, 760], pole: [0.8, 0.5, -0.5], pro: 15, pron: 90 } } } },
  ],
};

// Inverted Row: Rückenlage unter der Stange, Fersen am Boden (Kopf nach +y)
const IR_Z = 950;
const irHeel = [0, -1230, 57];
const irLeg = { L: { t: [92, -1230, 57], foot: [-85, 0, 0], pole: [0, 0, 1] } };
M.inverted_row = {
  view: 75, el: 12, props: [{ k: 'bar', a: [-700, 0, IR_Z], b: [700, 0, IR_Z], r: 16 }],
  keys: [
    { d: 0.6, label: 'Unten: Arme gestreckt, Körper gerade', pose: { root: place([-76, 0, 0], AN, irHeel), arm: { L: { t: [330, 0, IR_Z], pole: [1, -0.3, -0.5], pro: 10 } }, leg: irLeg } },
    { d: 1.0, label: 'Brust zur Stange ziehen, Hüfte bleibt oben', pose: { root: place([-55, 0, 0], AN, irHeel), arm: { L: { t: [330, 0, IR_Z], pole: [1, -0.6, -1], pro: -18 } }, leg: irLeg } },
    { d: 0.4, label: 'Oben: Schulterblätter zusammen', pose: { root: place([-55, 0, 0], AN, irHeel), arm: { L: { t: [330, 0, IR_Z], pole: [1, -0.6, -1], pro: -18 } }, leg: irLeg } },
    { d: 1.3, label: 'Langsam ablassen', pose: { root: place([-76, 0, 0], AN, irHeel), arm: { L: { t: [330, 0, IR_Z], pole: [1, -0.3, -0.5], pro: 10 } }, leg: irLeg } },
  ],
};

M.face_pull = {
  view: 120, el: 10, props: [{ k: 'cable', anchor: [0, -1150, 1620], mode: 'rope' }],
  keys: [
    { d: 0.5, label: 'Arme lang, Seil auf Augenhöhe', pose: { root: { p: [0, 20, -6], r: [-4, 0, 0] }, arm: { L: { t: [70, -620, 1500], pole: [1, 0, 0.3], pro: 12, pron: 90 } }, leg: STAND(120) } },
    { d: 1.0, label: 'Seil zum Gesicht ziehen, Ellbogen hoch und weit', pose: { root: { p: [0, 20, -6], r: [-4, 0, 0] }, arm: { L: { t: [190, -260, 1570], pole: [1, 0.3, 0.5], pro: -20, pron: 30 } }, leg: STAND(120) } },
    { d: 0.5, label: 'Hände neben den Ohren, Schultern nach außen drehen', pose: { root: { p: [0, 20, -6], r: [-4, 0, 0] }, arm: { L: { t: [190, -260, 1570], pole: [1, 0.3, 0.5], pro: -20, pron: 30 } }, leg: STAND(120) } },
    { d: 1.2, label: 'Langsam nach vorn lassen', pose: { root: { p: [0, 20, -6], r: [-4, 0, 0] }, arm: { L: { t: [70, -620, 1500], pole: [1, 0, 0.3], pro: 12, pron: 90 } }, leg: STAND(120) } },
  ],
};

M.band_pull_apart = {
  view: 150, el: 12, props: [{ k: 'band' }],
  keys: [
    { d: 0.4, label: 'Arme gestreckt vor der Brust, Band schulterbreit', pose: { root: { p: [0, 0, -6] }, arm: { L: { t: [160, -650, 1250], pole: [0, 0.3, -1], pro: 10, pron: 60, bow: 1 } }, leg: STAND() } },
    { d: 0.9, label: 'Band auseinanderziehen, Arme bleiben gestreckt', pose: { root: { p: [0, 0, -6] }, arm: { L: { t: [650, -250, 1280], pole: [0, 0.3, -1], pro: -20, pron: 60, bow: 1 } }, leg: STAND() } },
    { d: 0.5, label: 'Band an der Brust, Schulterblätter zusammen', pose: { root: { p: [0, 0, -6] }, arm: { L: { t: [650, -250, 1280], pole: [0, 0.3, -1], pro: -20, pron: 60, bow: 1 } }, leg: STAND() } },
    { d: 1.0, label: 'Kontrolliert zurück', pose: { root: { p: [0, 0, -6] }, arm: { L: { t: [160, -650, 1250], pole: [0, 0.3, -1], pro: 10, pron: 60, bow: 1 } }, leg: STAND() } },
  ],
};

// ---------- Arme ----------
// Ellbogen um deg Grad gebeugt
export const curl = (deg, pron) => ({ L: { f: 't', curl: deg, pron } });
M.db_curl = {
  view: 120, el: 8, props: [{ k: 'dumbbell' }],
  keys: [
    { d: 0.4, label: 'Arme lang, Handflächen nach vorn', pose: { root: { p: [0, 0, -6] }, arm: curl(8, 0), leg: STAND() } },
    { d: 1.0, label: 'Hochbeugen, Ellbogen bleiben am Körper', pose: { root: { p: [0, 0, -6] }, arm: curl(140, 0), leg: STAND() } },
    { d: 0.4, label: 'Oben Bizeps anspannen', pose: { root: { p: [0, 0, -6] }, arm: curl(140, 0), leg: STAND() } },
    { d: 1.6, label: 'Langsam ganz ablassen', pose: { root: { p: [0, 0, -6] }, arm: curl(8, 0), leg: STAND() } },
  ],
};
M.hammer_curl = {
  view: 120, el: 8, props: [{ k: 'dumbbell' }],
  keys: [
    { d: 0.4, label: 'Arme lang, Daumen zeigen nach vorn', pose: { root: { p: [0, 0, -6] }, arm: curl(8, 85), leg: STAND() } },
    { d: 1.0, label: 'Hochbeugen, Handgelenk bleibt gerade', pose: { root: { p: [0, 0, -6] }, arm: curl(135, 85), leg: STAND() } },
    { d: 0.4, label: 'Oben kurz halten', pose: { root: { p: [0, 0, -6] }, arm: curl(135, 85), leg: STAND() } },
    { d: 1.6, label: 'Langsam ablassen', pose: { root: { p: [0, 0, -6] }, arm: curl(8, 85), leg: STAND() } },
  ],
};
M.triceps_pushdown = {
  view: 120, el: 10, props: [{ k: 'cable', anchor: [0, -470, 2150], mode: 'bar', w: 540 }],
  keys: [
    { d: 0.4, label: 'Ellbogen fest an der Seite, Unterarme etwa waagrecht', pose: { root: { p: [0, 30, -20], r: [12, 0, 0] }, arm: curl(95, 0), leg: STAND(120) } },
    { d: 0.9, label: 'Nach unten strecken, nur der Unterarm bewegt sich', pose: { root: { p: [0, 30, -20], r: [12, 0, 0] }, arm: curl(28, 0), leg: STAND(120) } },
    { d: 0.4, label: 'Unten Trizeps fest anspannen', pose: { root: { p: [0, 30, -20], r: [12, 0, 0] }, arm: curl(28, 0), leg: STAND(120) } },
    { d: 1.4, label: 'Langsam zurück bis etwa 90°', pose: { root: { p: [0, 30, -20], r: [12, 0, 0] }, arm: curl(95, 0), leg: STAND(120) } },
  ],
};
// Rücken zum Kabelzug, Schrittstellung: Seil kommt von unten hinten
const ohBody = { root: { p: [0, -20, -40], r: [14, 0, 0] }, neck: [-6, 0, 0], leg: { L: FOOT(100, -260, 6, [0.1, -1, 0]), R: { t: [-100, 190, 86], foot: [10, 0, 6], pole: [-0.1, -1, 0] } } };
// Trizeps über Kopf: Arme nach oben gestreckt oder hinter dem Kopf
const ohArm = up => ({ L: { f: 't', bow: 1, t: up ? [80, -420, 1900] : [80, 60, 1500], pole: up ? [0.5, -1, -0.2] : [0.25, -1, 0.7], shrug: 20 } });
M.oh_triceps = {
  view: 110, el: 8, props: [{ k: 'cable', anchor: [0, 1050, 120], mode: 'rope' }],
  keys: [
    { d: 1.0, label: 'Arme nach vorn oben strecken, Bauch fest', pose: { ...ohBody, arm: ohArm(true) } },
    { d: 0.4, label: 'Oben kurz halten', pose: { ...ohBody, arm: ohArm(true) } },
    { d: 1.5, label: 'Langsam hinter den Kopf, Ellbogen bleiben eng', pose: { ...ohBody, arm: ohArm(false) } },
    { d: 0.3, label: 'Hinten: Dehnung im Trizeps', pose: { ...ohBody, arm: ohArm(false) } },
  ],
};

// ---------- Rumpf ----------
const plArm = { L: { t: [125, -880, 45], pole: [0.3, 0, -1] } };
M.plank = {
  view: 120, el: 12, props: [],
  keys: [
    { d: 2.0, label: 'Unterarme unter den Schultern, Körper gerade', pose: { root: place([84, 0, 0], AN, puAn), neck: [-5, 0, 0], arm: plArm, leg: puFeet } },
    { d: 2.0, label: 'Bauch und Gesäß fest, ruhig weiteratmen', pose: { root: place([83.5, 0, 0], AN, puAn), neck: [-5, 0, 0], arm: plArm, leg: puFeet } },
  ],
};
// Seitstütz auf dem linken Unterarm: Körper um y gedreht (Kopf nach +x)
const spAn = [-700, -52, 54];
// Seitstütz: Füße liegen auf der Kante übereinander, die Sohlen zeigen vom Körper weg und nicht zum Boden
const spLeg = { L: { f: 'p', t: [93, -52.6, 53.7], foot: [0, 75, 0], pole: [0, -1, 0] }, R: { f: 'p', t: [-2, -52.6, 53.7], foot: [0, 75, 0], pole: [0, -1, 0] } };
const spArms = { L: { t: [565, -340, 45], pole: [0, 0.2, -1] }, R: { f: 't', t: [-760, -74, 1330], pole: [0, -1, 0] } };
M.side_plank = {
  view: 175, el: 10, props: [],
  keys: [
    { d: 2.0, label: 'Ellbogen unter der Schulter, Hüfte hoch', pose: { root: place([0, 75.6, 0], [93, -52.6, 53.7], spAn), arm: spArms, leg: spLeg } },
    { d: 2.0, label: 'Kopf, Hüfte und Füße in einer Linie halten', pose: { root: place([0, 75, 0], [93, -52.6, 53.7], spAn), arm: spArms, leg: spLeg } },
  ],
};

// Dead Bug: Rückenlage auf dem Boden (Kopf nach +y)
const dbBody = place([-90, 0, 0], PEL, [0, 0, 106]);
const dbArmUp = { t: [170, 510, 630], pole: [1, 0, 0] };
const dbArmBack = { t: [-170, 1050, 110], pole: [-1, 0, 0.5] };
const dbLegUp = { t: [95, -360, 470], footFollow: true, pole: [0, 0.7, 0.7] };
const dbLegOut = { t: [95, -740, 200], footFollow: true, pole: [0, 0, 1] };
M.dead_bug = {
  view: 120, el: 25, props: [],
  keys: [
    { d: 0.5, label: 'Arme senkrecht, Hüfte und Knie 90°, Rücken flach am Boden', pose: { root: dbBody, arm: { L: dbArmUp }, leg: { L: dbLegUp } } },
    { d: 1.5, label: 'Gegengleich: rechten Arm und linkes Bein langsam strecken', pose: { root: dbBody, arm: { L: dbArmUp, R: dbArmBack }, leg: { L: dbLegOut, R: { ...dbLegUp, t: [-95, -360, 470] } } } },
    { d: 0.4, label: 'Kurz halten, unterer Rücken bleibt am Boden', pose: { root: dbBody, arm: { L: dbArmUp, R: dbArmBack }, leg: { L: dbLegOut, R: { ...dbLegUp, t: [-95, -360, 470] } } } },
    { d: 1.0, label: 'Zurück zur Mitte', pose: { root: dbBody, arm: { L: dbArmUp }, leg: { L: dbLegUp } } },
    { d: 1.5, label: 'Seite wechseln', pose: { root: dbBody, arm: { L: { ...dbArmBack, t: [170, 1050, 110], pole: [1, 0, 0.5] }, R: { ...dbArmUp, t: [-170, 510, 630], pole: [-1, 0, 0] } }, leg: { L: dbLegUp, R: { ...dbLegOut, t: [-95, -740, 200] } } } },
    { d: 1.0, label: 'Zurück zur Mitte', pose: { root: dbBody, arm: { L: dbArmUp }, leg: { L: dbLegUp } } },
  ],
};

// Pallof Press: Hände d mm weiter von der Brust weg
const pfArm = d => ({ L: { t: [25, -250 - d, 1200], pole: [0.8, 0.3, -0.6] } });
const pfLeg = { L: FOOT(175, -52, 12, [0.3, -1, 0]) };
M.pallof = {
  view: 150, el: 10, props: [{ k: 'cable', anchor: [900, -260, 1200], mode: 'mid' }],
  keys: [
    { d: 0.5, label: 'Seitlich zum Kabel, Griff an der Brust', pose: { root: { p: [0, 20, -45], r: [4, 0, 0] }, arm: pfArm(0), leg: pfLeg } },
    { d: 0.9, label: 'Gerade nach vorn drücken, nicht mitdrehen', pose: { root: { p: [0, 20, -45], r: [4, 0, 0] }, arm: pfArm(370), leg: pfLeg } },
    { d: 1.5, label: 'Arme gestreckt halten, Rumpf fest', pose: { root: { p: [0, 20, -45], r: [4, 0, 0] }, arm: pfArm(370), leg: pfLeg } },
    { d: 0.9, label: 'Zurück zur Brust', pose: { root: { p: [0, 20, -45], r: [4, 0, 0] }, arm: pfArm(0), leg: pfLeg } },
  ],
};

const hlArm = { L: { t: [330, -45, BAR_Z], pole: [1, 0.3, 0], shrug: 10, pro: 0 } };
M.hanging_leg_raise = {
  view: 95, el: 6, props: [{ k: 'bar', a: [-700, -45, BAR_Z], b: [700, -45, BAR_Z], r: 16 }],
  keys: [
    { d: 0.5, label: 'Ruhig hängen, Schultern aktiv', pose: { root: { p: [0, 40, 210] }, arm: hlArm, leg: { L: { f: 'p', t: [92, -70, 60], pole: [0, -1, 0], footFollow: true } } } },
    { d: 1.2, label: 'Gestreckte Beine bis Hüfthöhe heben, Becken kippt mit', pose: { root: { p: [0, 0, 210], r: [-14, 0, 0] }, spine: [14, 0, 0], arm: hlArm, leg: { L: { f: 'p', t: [92, -860, 760], pole: [0, -0.3, 1], footFollow: true } } } },
    { d: 0.4, label: 'Oben kurz halten', pose: { root: { p: [0, 0, 210], r: [-14, 0, 0] }, spine: [14, 0, 0], arm: hlArm, leg: { L: { f: 'p', t: [92, -860, 760], pole: [0, -0.3, 1], footFollow: true } } } },
    { d: 1.5, label: 'Langsam absenken, nicht schwingen', pose: { root: { p: [0, 40, 210] }, arm: hlArm, leg: { L: { f: 'p', t: [92, -70, 60], pole: [0, -1, 0], footFollow: true } } } },
  ],
};

export const fwArm = hangArm(55, 0, { pron: 80, shrug: -10 });
// Gehen: Körper, dz: Auf und Ab beim Schritt
export const fwBody = dz => ({ p: [0, -40, dz] });
export const fwA = { L: FOOT(100, -170, 6), R: { ...onBall([-100, -10, -14], 28), pole: [0, -1, 0] } };
export const fwB = { L: FOOT(100, -70, 6), R: { t: [-100, -150, 150], foot: [-5, 0, 0], pole: [0, -1, 0] } };
export const fwC = { L: { ...onBall([100, -10, -14], 28), pole: [0, -1, 0] }, R: FOOT(-100, -170, -6) };
export const fwD = { L: { t: [100, -150, 150], foot: [-5, 0, 0], pole: [0, -1, 0] }, R: FOOT(-100, -70, -6) };
M.farmers_walk = {
  view: 120, el: 8, props: [{ k: 'dumbbell', r: 65 }],
  keys: [
    { d: 0.45, label: 'Aufrecht, Schultern tief, Hanteln fest im Griff', pose: { root: fwBody(-14), arm: fwArm, leg: fwA } },
    { d: 0.45, label: 'Kurze, ruhige Schritte', pose: { root: fwBody(-4), arm: fwArm, leg: fwB } },
    { d: 0.45, label: 'Rumpf bleibt gerade, kein Schaukeln', pose: { root: fwBody(-14), arm: fwArm, leg: fwC } },
    { d: 0.45, label: 'Weitergehen', pose: { root: fwBody(-4), arm: fwArm, leg: fwD } },
  ],
};

// Griff: Richtung der Knöchellinie je Übung (Welt; bei Zielen im Brustkorb-Raum dort). Ersetzt feste Unterarmdrehungen.
const X_ = [1, 0, 0], Y_ = [0, 1, 0], Z_ = [0, 0, 1];
const GRIP = {
  back_squat: X_, goblet_squat: Z_, leg_press: Y_, rdl: X_, deadlift: X_, hip_thrust: X_, kb_swing: X_, back_ext: Z_,
  bulgarian: Y_, reverse_lunge: Y_, step_up: Y_, leg_curl: X_, leg_ext: Y_, calf_raise: Y_, achilles_iso: Z_, achilles_slow_straight: Z_,
  achilles_slow_bent: Z_, achilles_eccentric: Y_, bench_press: X_, db_bench: X_, incline_db: X_, pushup: Y_, dips: Y_, ohp: X_,
  db_ohp: X_, lateral_raise: Y_, pullup: X_, lat_pulldown: X_, bb_row: X_, db_row: Y_, cable_row: Z_, inverted_row: X_,
  face_pull: Z_, band_pull_apart: Z_, db_curl: X_, hammer_curl: Y_, triceps_pushdown: X_, oh_triceps: Y_, plank: X_, side_plank: X_,
  dead_bug: X_, pallof: Z_, hanging_leg_raise: X_, farmers_walk: Y_,
};
for (const [id, g] of Object.entries(GRIP)) {
  for (const k of M[id]?.keys || []) {
    const arm = k.pose.arm; if (!arm) continue;
    k.pose = { ...k.pose, arm: Object.fromEntries(Object.entries(arm).map(([sd, a]) => {
      if (a.grip) return [sd, a];
      const { pron, ...rest } = a; void pron;
      return [sd, { ...rest, grip: g }];
    })) };
  }
}

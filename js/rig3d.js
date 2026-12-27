// Ganzkörper-Skelett für das Muskelmodell (BodyParts3D, Maße in mm, x = links, y = hinten, z = oben).
// Pose-Beschreibung pro Schlüsselbild:
//   root:  { p:[x,y,z] Verschiebung des Beckens, r:[rx,ry,rz] Grad }
//          mit lever/tilt (siehe kneel() in motions3d-extra.js): Becken schwenkt am Oberschenkel um das aufliegende Knie
//   spine: [Beugung, Seitneigung, Drehung] in Grad (Beugung > 0 = nach vorn)
//   neck:  [Beugung, Seitneigung, Drehung]
//   arm.L / arm.R: { t:[x,y,z] Ziel der Hand, f:'w'|'t'|'p' (Welt, Brustkorb, Becken), pole:[x,y,z] Ellbogenrichtung,
//                    shrug (mm), pro (Schulterblatt vor: + / zurück: −, Grad), pron (Unterarmdrehung, Grad),
//                    hang:[außen, vor/zurück] statt t: Arm hängt senkrecht unter der Schulter,
//                    curl: Beugung im Ellbogen in Grad statt t, der Oberarm bleibt dabei am Brustkorb (Bizepscurls),
//                    over:[seitlich, vor/zurück] statt t: Arm senkrecht nach oben über der Schulter (Gewicht über Kopf halten),
//                    fist / open 0…1: Faust um eine Stange / gestreckte Finger (sonst locker),
//                    flat 0…1 mit palm (Richtung Handrücken) und fdir (Fingerrichtung): Hand liegt flach auf, t = Punkt darunter,
//                    loose: Hände halten nichts Gemeinsames (Kurzhanteln), bow: Hand geht trotz Griff im Bogen um die Schulter,
//                    tuck: so viele mm zieht der Ellbogen den freien Arm auf halbem Weg an, damit die Finger nicht durch den Boden streifen,
//                    wrist: Handgelenk in Grad gebeugt (+ = zur Handfläche, − = zum Handrücken), das Gerät geht mit (Unterarm-Curls),
//                    grip:[x,y,z] Richtung der Knöchellinie (Welt bzw. Brustkorb bei f:'t'), dreht den Unterarm passend }
//   leg.L / leg.R: { t:[x,y,z] Ziel des Sprunggelenks, f:'w'|'p', pole:[...] Knierichtung, foot:[rx,ry,rz] Fußlage in Welt (Grad),
//                    swing: Winkel in Grad, dann ist t das feste Knie und der Unterschenkel dreht darum (Beinbeuger, Beinstrecker) }
//   detour:[x,y,z] an einem Bein oder am root mit world: Auf dem Weg zu dieser Haltung und zurück weicht der Punkt in der Mitte
//                    um so viel von der geraden Linie ab, z. B. damit ein Fuß über den Boden gehoben statt hindurchgezogen wird
// Rechte Seite: Ziele werden wie für die linke angegeben (x spiegelt sich automatisch), mit eigener Angabe möglich.
import * as T from './vendor/three.min.js';

// Vektor aus einer Liste
const V = a => new T.Vector3(a[0], a[1], a[2]);
const D = Math.PI / 180;
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
// Drehung um die Achse ax mit dem Winkel a (Bogenmaß)
const qAxis = (ax, a) => new T.Quaternion().setFromAxisAngle(ax, a);
// Drehung aus drei Winkeln in Grad
const qEuler = r => new T.Quaternion().setFromEuler(new T.Euler(r[0] * D, r[1] * D, r[2] * D, 'ZYX'));
// Starre Lage: Ruhepunkt pr -> Weltpunkt pw, Drehung q
const rigid = (q, pr, pw) => new T.Matrix4().compose(pw.clone().sub(pr.clone().applyQuaternion(q)), q, new T.Vector3(1, 1, 1));
// Drehung um die Achse ax durch den Punkt p
const about = (ax, a, p) => rigid(qAxis(ax, a), p, p);

const O3 = [0, 0, 0], UP = [0, 0, 1], FWD = [0, -1, 0];
const GRIP_D = 100;            // Handgelenk bis Mitte der Faust (Stange)
const GRIP_EXT = 31 * D;       // Faust um eine Stange: Handgelenk so weit gestreckt, dass die Stange auf der Unterarmachse liegt
const PALM_N = new T.Vector3(0.129, 0.99, -0.059).normalize(), PALM_H = 37; // offene Hand in Ruhe: Richtung Handrücken, Handgelenk über der Auflage
const PRON_MIN = -25 * D;      // Unterarm: von leicht über die Supination hinaus bis fast volle Pronation (180° Spielraum)

// Angabe für einen Arm oder ein Bein von einer Körperseite auf die andere spiegeln
const mirX = v => [-v[0], v[1], v[2]], mirR = v => [v[0], -v[1], -v[2]];
// Spiegelt eine ganze Angabe: Ziele und Richtungen, den Fuß als Drehung
const mirSpec = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, !v ? v : /^(t|pole|grip|palm|fdir|detour)$/.test(k) ? mirX(v) : k === 'foot' ? mirR(v) : v]));

// Baut das Skelett aus den Gelenkpunkten J. solve() macht daraus die Lagen aller Knochen für eine Haltung.
// chest: Form des Brustkorbs aus der Modelldatei, damit das Schulterblatt darauf gleitet
export function makeRig(J, chest = null) {
  const P = k => V(J[k]);
  const pel = P('pelvis'), lp = P('lpiv'), tp = P('tpiv'), np_ = P('npiv'), hp = P('hpiv');
  const L = {
    gh: P('gh_L'), el: P('el_L'), wr: P('wr_L'), sc: P('sc_L'), ac: P('ac_L'), scp: P('scap_L'), ins: P('ins_L'),
    hip: P('hip_L'), kn: P('kn_L'), an: P('an_L'),
  };
  L.piv = L.ac.clone().add(L.scp).multiplyScalar(0.5);
  L.grip = L.wr.clone().addScaledVector(L.wr.clone().sub(L.el).normalize(), GRIP_D);
  const lenUa = L.gh.distanceTo(L.el), lenFa = L.el.distanceTo(L.grip), lenWr = L.el.distanceTo(L.wr), lenTh = L.hip.distanceTo(L.kn), lenSh = L.kn.distanceTo(L.an);
  const FLOOR = -14;

  // Zwei-Gelenk-Kette: Start S, Ziel W, Polrichtung (wohin Ellbogen/Knie zeigt). Gibt Weltpositionen von Mittelgelenk und Ende.
  function twoBone(S, W, l1, l2, pole) {
    const d = W.clone().sub(S); let dist = d.length(); const dir = d.clone().normalize();
    dist = Math.min(l1 + l2 - 0.3, Math.max(Math.abs(l1 - l2) + 1, dist));
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const pp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    const E = S.clone().addScaledVector(dir, a).addScaledVector(pp, h);
    const Wc = S.clone().addScaledVector(dir, dist);
    return { E, W: Wc, pp };
  }
  // Drehungen für Ober- und Unterglied aus Richtungen; Scharnierachse in Ruhe = x (Beugung zur Seite pp)
  function limbRot(u0, l0, u, l, pp, kneeLike, parentQ) {
    // Ruhe-Richtungen im Elternraum gedreht
    const U0 = u0.clone().applyQuaternion(parentQ).normalize(), L0 = l0.clone().applyQuaternion(parentQ).normalize();
    const H0 = X.clone().applyQuaternion(parentQ);
    const q1 = new T.Quaternion().setFromUnitVectors(U0, u);
    // gewünschte Scharnierachse: senkrecht auf u, so dass sich das Glied von pp weg beugt
    // (bezogen auf die Linie Schulter–Hand: u selbst kippt bei stark gebeugtem Ellbogen über pp hinaus)
    let hd = new T.Vector3().crossVectors(pp, u.clone().multiplyScalar(u0.length()).addScaledVector(l, l0.length()));
    if (hd.lengthSq() < 1e-8) hd = H0.clone().applyQuaternion(q1);
    hd.normalize(); if (!kneeLike) hd.negate();
    const h1 = H0.clone().applyQuaternion(q1); h1.sub(u.clone().multiplyScalar(h1.dot(u))).normalize();
    const tw = Math.atan2(new T.Vector3().crossVectors(h1, hd).dot(u), h1.dot(hd));
    const qU = qAxis(u, tw).multiply(q1).multiply(parentQ);
    // Unterglied: Scharnierwinkel zwischen Ruhe- und Zielwinkel
    const restBend = Math.acos(Math.max(-1, Math.min(1, u0.clone().normalize().dot(l0.clone().normalize()))));
    const bend = Math.acos(Math.max(-1, Math.min(1, u.dot(l))));
    const hW = X.clone().applyQuaternion(qU);
    const qL = qAxis(hW, (kneeLike ? 1 : -1) * (bend - restBend)).multiply(qU);
    // Unterglied genau auf l ausrichten (Restfehler durch Ruhe-Knick)
    const lNow = l0.clone().normalize().applyQuaternion(qL);
    const qFix = new T.Quaternion().setFromUnitVectors(lNow, l);
    return { qU, qL: qFix.multiply(qL) };
  }

  const F = new T.Matrix4().makeScale(-1, 1, 1);
  const mirV = v => new T.Vector3(-v.x, v.y, v.z);
  const mirM = M => F.clone().multiply(M).multiply(F);

  // Drehung, die x auf d und y auf den zu d senkrechten Teil von p legt
  function frame3(d, p) {
    const y = p.clone().addScaledVector(d, -p.dot(d)).normalize();
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(d, y, new T.Vector3().crossVectors(d, y)));
  }
  // Lage der flach aufgelegten Hand: Finger entlang fd, Handrücken entlang n
  const restF = Z.clone().negate().addScaledVector(PALM_N, PALM_N.z).normalize();
  const basis = (f, n) => new T.Matrix4().makeBasis(new T.Vector3().crossVectors(f, n), f, n);
  const restB = basis(restF, PALM_N).invert();
  function flatHand(n, fd) {
    const f = fd.clone().addScaledVector(n, -fd.dot(n)).normalize();
    return new T.Quaternion().setFromRotationMatrix(basis(f, n).multiply(restB));
  }

  // Höhe eines Punkts (im Raum des Brustkorbs) über der Brustwand. Dieselbe Rechnung steht in tools/modell/muskeln.py und im Shader von muscle3d.js
  function overChest(p) {
    const z = Math.max(-1.3, Math.min(1.05, (p.z - 1230) / 150)), [cy, a, b] = [0, 1, 2].map(i => chest.reduce((s, c, k) => s + c[i] * z ** k, 0));
    const x = p.x, y = p.y - cy, r = Math.hypot(x, y); return r - r / Math.max(Math.hypot(x / a, y / b), 1e-6);
  }
  // Schulterblatt: untere Spitze, Innenrand oben und Mitte der Fläche in Ruhe
  const TIP = V([112, 2, 1208]), EDGE = V([68, 2, 1315]), PLATE = new T.Vector3().crossVectors(TIP.clone().sub(L.gh), EDGE.clone().sub(L.gh)).normalize();
  const rest0 = chest && [overChest(TIP), overChest(EDGE)];
  // Beim Armheben dreht sich das Schulterblatt um die Schulter nach außen und gleitet dabei um die Rippen, statt seitlich abzustehen.
  // up: Drehung nach außen (Bogenmaß), S: Schultergelenk. Zwei Kippwinkel werden so gewählt, dass Spitze und Innenrand auf der Brustwand bleiben
  function glide(Mt, qT, S, up, pro) {
    const inv = Mt.clone().invert(), s = S.clone().applyMatrix4(inv), k = [0, -pro], v = new T.Vector3();
    const turn = (a, b) => qAxis(Z, b).multiply(qAxis(X, a)).multiply(qAxis(PLATE, up * Math.sign(PLATE.y || 1) * -1));
    const gap = (a, b) => { const q = turn(a, b); return [TIP, EDGE].map((p, i) => overChest(v.copy(p).sub(L.gh).applyQuaternion(q).add(s)) - rest0[i]); };
    for (let n = 0; n < 5; n++) {
      const e = 0.01, g = gap(...k), ga = gap(k[0] + e, k[1]), gb = gap(k[0], k[1] + e);
      const a = (ga[0] - g[0]) / e, b = (gb[0] - g[0]) / e, c = (ga[1] - g[1]) / e, d = (gb[1] - g[1]) / e, soft = 400;
      // Gauß-Newton mit Dämpfung, damit es in extremen Haltungen ruhig bleibt
      const A = a * a + c * c + soft, B = a * b + c * d, C = b * b + d * d + soft, r0 = a * g[0] + c * g[1], r1 = b * g[0] + d * g[1], det = A * C - B * B;
      k[0] = Math.max(-0.9, Math.min(0.9, k[0] - (C * r0 - B * r1) / det)); k[1] = Math.max(-1.1, Math.min(1.1, k[1] - (A * r1 - B * r0) / det));
    }
    return rigid(qT.clone().multiply(turn(...k)), L.gh, S);
  }

  // Arm einer Seite in "linkem Raum" lösen (für rechts wird alles gespiegelt übergeben)
  function arm(Mt, qT, spec) {
    const frame = spec.f || 'w';
    // Ziel und Ellbogenrichtung einer Angabe in Weltkoordinaten, dazu die wirksame Unterarmlänge
    const goal = (sp, S) => {
      const t = (sp.f || 'w') === 't', f = sp.flat || 0, len = lenFa + (lenWr - lenFa) * f;
      let W = V(sp.t || O3); if (t) W.applyMatrix4(Mt);
      const pole = V(sp.pole || [1, 0.3, -0.3]); if (t) pole.applyQuaternion(qT);
      // hang: Hand senkrecht unter dem Schultergelenk (Arm hängt gestreckt), [seitlich nach außen, vor(−)/zurück(+)]
      if (sp.hang) {
        const H = S.clone().add(new T.Vector3(sp.hang[0], sp.hang[1], -(lenUa + lenFa - 4)));
        W = sp.t && sp.hw != null ? W.lerp(H, sp.hw) : H;
      }
      // curl: Oberarm bleibt am Körper, nur der Unterarm dreht um den Ellbogen
      if (sp.curl != null) {
        const a = sp.curl * D, E = S.clone().addScaledVector(V([0.17, 0.06, -1]).normalize().applyQuaternion(qT), lenUa);
        W = E.clone().addScaledVector(V([0.1 - 0.075 * (1 - Math.cos(a)), -Math.sin(a), -Math.cos(a)]).normalize().applyQuaternion(qT), len);
        pole.copy(E).sub(S.clone().lerp(W, 0.5));
      }
      if (sp.over) W = S.clone().add(new T.Vector3(sp.over[0], sp.over[1], lenUa + lenFa - 4));
      const P = W.clone();
      if (f) W.addScaledVector(V(sp.palm).normalize(), PALM_H * f).addScaledVector(V(sp.fdir).normalize(), -55 * f);
      return { W, P, pole, len };
    };
    // flat 0…1: Hand liegt flach auf einer Fläche, t ist der Punkt unter der Handfläche
    const fl = spec.flat || 0;
    let nF, dF, qF;
    if (fl) { nF = V(spec.palm).normalize(); dF = V(spec.fdir).normalize(); qF = flatHand(nF, dF); }
    let up = 0.6, o;
    for (let it = 0; it < 4; it++) {
      // Schulterblatt: Hebung folgt der Armhebung (skapulohumeraler Rhythmus), dazu Zusatzwerte aus der Pose
      const elevC = 0.12 * up * 3 + (spec.shrug || 0) / 120;
      const pro = (spec.pro || 0) * D;
      const Mc = Mt.clone().multiply(about(Z, -pro, L.sc)).multiply(about(Y, -elevC, L.sc));
      const Ms = Mc.clone().multiply(about(Y, -up, L.piv));
      const S = L.gh.clone().applyMatrix4(Ms);
      const { W, P, pole, len } = goal(spec, S);
      let two = twoBone(S, W, lenUa, len, pole);
      if (spec.arc) { // freier Arm: im Bogen um die Schulter statt auf gerader Linie (die ginge durch den Körper)
        const [a, b, t] = spec.arc, fr = [a, b].map(sp => {
          if (sp.rel) return { dist: sp.rel.dist, q: qT.clone().multiply(sp.rel.q) }; // Haltung zum Brustkorb, damit der Arm mit dem Rumpf mitgeht
          const g = goal(sp, S), x = twoBone(S, g.W, lenUa, g.len, g.pole), d = x.W.clone().sub(S), dist = d.length(); d.divideScalar(dist);
          return { dist, d, q: frame3(d, x.pp) };
        });
        // Fast gegenüberliegende Richtungen (hängend ↔ über Kopf): der Arm geht vorn am Körper vorbei
        let q;
        if (spec.arc[1].via) {
          const m = frame3(new T.Vector3(0.25, -1, 0).normalize().applyQuaternion(qT), new T.Vector3(1, 0.25, -0.6).applyQuaternion(qT));
          q = t < 0.5 ? fr[0].q.clone().slerp(m, t * 2) : m.slerp(fr[1].q, t * 2 - 1);
        } else q = fr[0].q.clone().slerp(fr[1].q, t);
        const d = X.clone().applyQuaternion(q);
        two = twoBone(S, S.clone().addScaledVector(d, fr[0].dist + (fr[1].dist - fr[0].dist) * t - 4 * t * (1 - t) * (spec.arc[1].tuck || spec.arc[0].tuck || 0)), lenUa, len, Y.clone().applyQuaternion(q));
      }
      const { E, W: Wc, pp } = two;
      const u = E.clone().sub(S).normalize(), l = Wc.clone().sub(E).normalize();
      // Armhebung im Brustkorb-Raum
      const uT = u.clone().applyQuaternion(qT.clone().invert());
      const elev = Math.acos(Math.max(-1, Math.min(1, -uT.z)));
      up = Math.min(0.95, elev / 3);
      const qS = new T.Quaternion().setFromRotationMatrix(Ms);
      const { qU, qL } = limbRot(L.el.clone().sub(L.gh), L.grip.clone().sub(L.el), u, l, pp, false, qS);
      // grip: gewünschte Richtung der Knöchellinie (Faust-x-Achse); daraus die Unterarmdrehung
      let pr = spec.pr ?? (spec.pron || 0) * D;
      const flat = fl > 0, axis = flat ? X.clone().applyQuaternion(qF) : spec.grip && (spec.pr == null || (spec.fist && !spec.loose)) ? V(spec.grip) : null;
      if (axis) {
        if (!flat && frame === 't') axis.applyQuaternion(qT);
        axis.addScaledVector(l, -axis.dot(l));
        const x0 = X.clone().applyQuaternion(qL); x0.addScaledVector(l, -x0.dot(l));
        if (axis.lengthSq() > 1e-4 && x0.lengthSq() > 1e-6) {
          axis.normalize(); x0.normalize();
          const T2 = flat ? 2 * Math.PI : Math.PI; // flache Hand: Daumenseite ist vorgegeben; Griff: Achse ohne Vorzeichen
          const mid = spec.pr ?? (flat ? Math.PI / 2 : PRON_MIN + Math.PI / 2); // sonst: was ein Unterarm kann
          let a = Math.atan2(new T.Vector3().crossVectors(x0, axis).dot(l), x0.dot(axis));
          a -= T2 * Math.round((a - mid) / T2);
          pr = flat && spec.pr != null ? pr + (a - pr) * fl : a;
        }
      }
      // Der Unterarm verdreht sich zum Handgelenk hin: am Ellbogen kaum, am Handgelenk ganz
      const twist = k => rigid(qAxis(l, pr * k).multiply(qL), L.el, E);
      const Mb = chest ? glide(Mt, qT, S, Math.min(1, elev * 0.36), pro) : Ms;
      const Mh = rigid(qU, L.gh, S), Mf = twist(0.12), Md = twist(1);
      const qD = qAxis(l, pr).multiply(qL), wrW = L.wr.clone().applyMatrix4(Md);
      const flex = (spec.wrist || 0) * D, ext = GRIP_EXT * (spec.fist ?? 0);
      const qH = qD.clone().multiply(qAxis(X, ext - flex));
      if (fl) qH.slerp(qF, fl);
      const Mhd = rigid(qH, L.wr, wrW);
      const held = L.grip.clone().applyMatrix4(Md); // Mitte der Faust
      if (flex) held.sub(wrW).applyAxisAngle(X.clone().applyQuaternion(qD), -flex).add(wrW);
      const ib = L.ins.clone().applyMatrix4(Mt), is = L.ins.clone().applyMatrix4(Mb), iw = L.ins.clone().applyMatrix4(Mh);
      o = {
        clav: Mc, scap: Mb, hum: Mh, fore: Mf, fing: twist(0.56), fore2: Md, hand: Mhd,
        latpull: new T.Matrix4().makeTranslation(iw.x - ib.x, iw.y - ib.y, iw.z - ib.z).multiply(Mt),
        scappull: new T.Matrix4().makeTranslation(iw.x - is.x, iw.y - is.y, iw.z - is.z).multiply(Mb),
        pr, rel: { dist: Wc.distanceTo(S), q: qT.clone().invert().multiply(frame3(Wc.clone().sub(S).normalize(), pp)) }, handW: fl ? held.lerp(P, fl) : held,
        fist: spec.fist ?? 0, open: Math.max(spec.open ?? 0, fl),
      };
    }
    return o;
  }
  function leg(Mp, qP, spec) {
    const frame = spec.f || 'w';
    let W = V(spec.t);
    if (spec.swing != null) W.add(new T.Vector3(0, Math.cos(spec.swing * D), Math.sin(spec.swing * D)).multiplyScalar(lenSh - 1));
    if (frame === 'p') W = W.applyMatrix4(Mp);
    const pole = V(spec.pole || [0.1, -1, 0]);
    const S = L.hip.clone().applyMatrix4(Mp);
    const { E, W: Wc, pp } = twoBone(S, W, lenTh, lenSh, frame === 'p' ? pole.applyQuaternion(qP) : pole);
    const u = E.clone().sub(S).normalize(), l = Wc.clone().sub(E).normalize();
    const { qU, qL } = limbRot(L.kn.clone().sub(L.hip), L.an.clone().sub(L.kn), u, l, pp, true, qP);
    const qF = spec.foot ? qEuler(spec.foot) : (spec.footFollow ? qL : new T.Quaternion());
    return { femur: rigid(qU, L.hip, S), tibia: rigid(qL, L.kn, E), foot: rigid(qF, L.an, Wc) };
  }

  // Rumpf
  function trunk(pose) {
    const r = pose.root || {}, qP = qEuler(r.r || [0, 0, 0]);
    // place(): fester Drehpunkt (z. B. Knie am Boden) bleibt auch zwischen zwei Haltungen genau an seinem Ort
    const world = r.world && V(r.world);
    if (r.lever) world.add(V(r.lever).applyQuaternion(qAxis(X, r.tilt * D)));
    const rp = r.rest ? world.sub(pel).sub(V(r.rest).sub(pel).applyQuaternion(qP)) : V(r.p || [0, 0, 0]);
    const Mp = rigid(qP, pel, pel.clone().add(rp));
    const s = pose.spine || [0, 0, 0], n = pose.neck || [0, 0, 0];
    const seg = (M, piv, f, k) => M.clone().multiply(rigid(qEuler([f[0] * k, f[2] * k, -f[1] * k]), piv, piv));
    const Ml = seg(Mp, lp, s, 0.45), Mt = seg(Ml, tp, s, 0.55);
    const Mn = seg(Mt, np_, n, 0.5), Mh = seg(Mn, hp, n, 0.5);
    return { Mp, qP, Ml, Mt, Mn, Mh };
  }

  function solve(pose, BN) {
    const tr = trunk(pose), M = {};
    M.pelvis = tr.Mp; M.lumbar = tr.Ml; M.thorax = tr.Mt; M.neck = tr.Mn; M.head = tr.Mh;
    const qT = new T.Quaternion().setFromRotationMatrix(tr.Mt);
    const out = { hands: {}, feet: {}, grasp: {} };
    for (const sd of ['L', 'R']) {
      const a = (pose.arm || {})[sd] || (pose.arm || {}).L, g = (pose.leg || {})[sd] || (pose.leg || {}).L;
      const R = sd === 'R';
      // rechte Seite: im gespiegelten Raum als linke lösen
      const mv = v => (R ? mirV(v) : v);
      const Mt = R ? mirM(tr.Mt) : tr.Mt, Mp = R ? mirM(tr.Mp) : tr.Mp;
      const qTs = new T.Quaternion().setFromRotationMatrix(Mt), qPs = new T.Quaternion().setFromRotationMatrix(Mp);
      if (a) {
        const own = R && (pose.arm || {}).R; // eigene Angabe für rechts: in den gespiegelten Raum umrechnen
        const spec = own ? mirSpec(a) : { ...a };
        if (own && a.arc) spec.arc = [mirSpec(a.arc[0]), mirSpec(a.arc[1]), a.arc[2]];
        const o = arm(Mt, qTs, spec);
        for (const k of ['clav', 'scap', 'hum', 'fore', 'fing', 'fore2', 'hand', 'latpull', 'scappull']) M[`${k}_${sd}`] = R ? mirM(o[k]) : o[k];
        out.hands[sd] = mv(o.handW); out.grasp[sd] = { fist: o.fist, open: o.open, pr: o.pr, rel: o.rel };
      }
      if (g) {
        const spec = { ...g };
        if (R) Object.assign(spec, (pose.leg || {}).R ? mirSpec(g) : { foot: g.foot && mirR(g.foot) });
        const o = leg(Mp, qPs, spec);
        for (const k of ['femur', 'tibia', 'foot']) M[`${k}_${sd}`] = R ? mirM(o[k]) : o[k];
        out.feet[sd] = mv(L.an.clone().applyMatrix4(o.foot));
      }
    }
    for (const b of BN) if (!M[b]) M[b] = b.startsWith('femur') || b.startsWith('tibia') || b.startsWith('foot') ? tr.Mp : tr.Mt;
    out.M = M;
    return out;
  }
  return { solve, J: L, FLOOR, lens: { lenUa, lenFa, lenTh, lenSh }, pel, rest: { gh: L.gh, hip: L.hip, an: L.an, grip: L.grip } };
}

// Schlüsselbilder mischen (Zahlen und Zahlenlisten linear, mit weicher Kurve)
export function lerpPose(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => lerpPose(x, b[i], t));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = k === 'rel' ? a[k] : k in a && k in b ? lerpPose(a[k], b[k], t) : (k in a ? a[k] : b[k]);
    // Übergang „Arm hängt“ ↔ festes Ziel: Gewicht des Hängens mitgeben
    if (('hang' in a) !== ('hang' in b) && ('t' in a || 't' in b)) o.hw = 'hang' in a ? (a.hw ?? 1) * (1 - t) : (b.hw ?? 1) * t;
    else if ('hw' in a || 'hw' in b) o.hw = lerpPose(a.hw ?? 1, b.hw ?? 1, t);
    return o;
  }
  return t < 0.5 ? a : b;
}
// Fehlende Angaben ausfüllen, sonst übernimmt der Übergang den Wert der anderen Haltung
const fill = p => {
  const o = { ...p, root: { p: O3, r: O3, ...p.root }, spine: p.spine || O3, neck: p.neck || O3 };
  if (p.arm) { const arm = both(p.arm); o.arm = Object.fromEntries(Object.entries(arm).map(([sd, a]) => [sd, { f: 'w', shrug: 0, pro: 0, wrist: 0, fist: 0, open: 0, flat: 0, palm: UP, fdir: FWD, ...a }])); }
  if (p.leg) o.leg = both(p.leg);
  return o;
};
// Rechte Seite ausschreiben (gespiegelt), damit beide Haltungen eines Übergangs gleich aufgebaut sind
const both = o => (o.R ? o : { L: o.L, R: mirSpec(o.L) });
// Einmal je Bewegung: Unterarmdrehung an jedem Schlüsselbild bestimmen. Dazwischen wird sie überblendet, statt in jedem Bild neu
// zwischen zwei gleichwertigen Lösungen zu springen.
export function prepare(rig, mo, bones) {
  const keys = mo.keys.map(k => ({ ...k, pose: fill(k.pose) }));
  if (!keys.every(k => k.pose.arm)) return { ...mo, keys };
  // „Hängt“ rechnet in Weltrichtungen, feste Ziele oft im Brustkorb: für den Übergang beide gleich angeben
  for (const sd of ['L', 'R']) {
    if (!keys.some(k => k.pose.arm[sd].t && k.pose.arm[sd].f === 't')) continue;
    for (const { pose } of keys) {
      const a = pose.arm[sd]; if (!a.hang || a.f === 't') continue;
      const q = new T.Quaternion().setFromRotationMatrix(rig.solve(pose, bones).M.thorax).invert();
      const loc = v => V(v).applyQuaternion(q).toArray();
      pose.arm[sd] = { ...a, f: 't', ...(a.pole && { pole: loc(a.pole) }), ...(a.grip && { grip: loc(a.grip) }) };
    }
  }
  const pr = keys.map(k => rig.solve(k.pose, bones).grasp);
  for (const sd of ['L', 'R']) {
    const a = pr.map(g => g[sd].pr);
    if (keys.every(k => k.pose.arm[sd].fist)) { // Griffachse ohne Vorzeichen: über die ganze Bewegung dieselbe Handseite behalten
      for (let i = 1; i < a.length; i++) a[i] += Math.PI * Math.round((a[i - 1] - a[i]) / Math.PI);
      const cost = m => a.reduce((c, x) => c + Math.max(0, -20 * D - x - m * Math.PI, x + m * Math.PI - 160 * D), 0);
      const m = [-2, -1, 0, 1, 2].sort((x, y) => cost(x) - cost(y))[0];
      a.forEach((x, i) => { a[i] = x + m * Math.PI; });
    }
    keys.forEach((k, i) => {
      const rel = pr[i][sd].rel, dir = g => X.clone().applyQuaternion(g.q);
      Object.assign(k.pose.arm[sd], { pr: a[i], rel, via: dir(rel).dot(dir(pr[(i + keys.length - 1) % keys.length][sd].rel)) < -0.3 });
    });
  }
  return { ...mo, keys };
}
// Arm ohne festen Griff, darf also im Bogen schwingen
const free = a => a.fist < 1 || a.bow;
// Umweg eines Punkts key zwischen den Angaben a und b bei t: in der Mitte am größten, an beiden Enden null
function sidestep(o, a, b, t, key) {
  const d = b?.detour || a?.detour;
  if (d && String(a[key]) !== String(b[key])) o[key] = o[key].map((x, i) => x + 4 * t * (1 - t) * d[i]);
}
// Haltung zwischen a und b. Freie Arme gehen im Bogen statt geradeaus
function blend(a, b, t) {
  const o = lerpPose(a, b, t);
  if (String(a.root.rest) !== String(b.root.rest)) delete o.root.rest;
  sidestep(o.root, a.root, b.root, t, 'world');
  if (o.leg) for (const sd of ['L', 'R']) sidestep(o.leg[sd], a.leg?.[sd], b.leg?.[sd], t, 't');
  if (o.arm) for (const sd of ['L', 'R']) {
    const x = a.arm?.[sd], y = b.arm?.[sd];
    if (!x || !y) continue;
    if (!x.t !== !y.t) o.arm[sd].f = (x.t ? x : y).f; // die hängende Seite hat kein Ziel, also gilt das Bezugssystem der anderen
    if (x !== y && free(x) && free(y) && !(x.flat && y.flat) && String(x.t) !== String(y.t)) o.arm[sd].arc = [x, y, t]; else delete o.arm[sd].arc;
  }
  return o;
}
// Sanft anfahren und abbremsen, x von 0 bis 1
export const ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
// Bewegung: keys = [{ d: Dauer s, label, pose }], wiederholt; Zeit t in [0,1). Während d geht es von der vorigen Haltung in pose dieses Schrittes.
export function sample(motion, t) {
  const ks = motion.keys, tot = ks.reduce((a, k) => a + k.d, 0);
  let x = (t % 1) * tot;
  for (let i = 0; i < ks.length; i++) {
    const k = ks[i], p = ks[(i + ks.length - 1) % ks.length];
    if (x <= k.d) return { pose: blend(fill(p.pose), fill(k.pose), ease(x / k.d)), label: k.label, effort: k.effort ?? 0.5 };
    x -= k.d;
  }
  return { pose: ks[0].pose, label: ks[0].label };
}

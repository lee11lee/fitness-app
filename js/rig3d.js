// Ganzkörper-Skelett für das Muskelmodell (BodyParts3D, Maße in mm, x = links, y = hinten, z = oben).
// Pose-Beschreibung pro Schlüsselbild:
//   root:  { p:[x,y,z] Verschiebung des Beckens, r:[rx,ry,rz] Grad }
//   spine: [Beugung, Seitneigung, Drehung] in Grad (Beugung > 0 = nach vorn)
//   neck:  [Beugung, Seitneigung, Drehung]
//   arm.L / arm.R: { t:[x,y,z] Ziel der Hand, f:'w'|'t'|'p' (Welt, Brustkorb, Becken), pole:[x,y,z] Ellbogenrichtung,
//                    shrug (mm), pro (Schulterblatt vor: + / zurück: −, Grad), pron (Unterarmdrehung, Grad),
//                    hang:[außen, vor/zurück] statt t: Arm hängt senkrecht unter der Schulter,
//                    grip:[x,y,z] Richtung der Knöchellinie (Welt bzw. Brustkorb bei f:'t'), dreht den Unterarm passend }
//   leg.L / leg.R: { t:[x,y,z] Ziel des Sprunggelenks, f:'w'|'p', pole:[...] Knierichtung, foot:[rx,ry,rz] Fußlage in Welt (Grad) }
// Rechte Seite: Ziele werden wie für die linke angegeben (x spiegelt sich automatisch), mit eigener Angabe möglich.
import * as T from './vendor/three.min.js';

const V = a => new T.Vector3(a[0], a[1], a[2]);
const D = Math.PI / 180;
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const qAxis = (ax, a) => new T.Quaternion().setFromAxisAngle(ax, a);
const qEuler = r => new T.Quaternion().setFromEuler(new T.Euler(r[0] * D, r[1] * D, r[2] * D, 'ZYX'));
// Starre Lage: Ruhepunkt pr -> Weltpunkt pw, Drehung q
const rigid = (q, pr, pw) => new T.Matrix4().compose(pw.clone().sub(pr.clone().applyQuaternion(q)), q, new T.Vector3(1, 1, 1));
const about = (ax, a, p) => rigid(qAxis(ax, a), p, p);

export function makeRig(J) {
  const P = k => V(J[k]);
  const pel = P('pelvis'), lp = P('lpiv'), tp = P('tpiv'), np_ = P('npiv'), hp = P('hpiv');
  const L = {
    gh: P('gh_L'), el: P('el_L'), wr: P('wr_L'), sc: P('sc_L'), ac: P('ac_L'), scp: P('scap_L'), ins: P('ins_L'),
    hip: P('hip_L'), kn: P('kn_L'), an: P('an_L'),
  };
  L.piv = L.ac.clone().add(L.scp).multiplyScalar(0.5);
  L.grip = L.wr.clone().addScaledVector(L.wr.clone().sub(L.el).normalize(), 70);
  const lenUa = L.gh.distanceTo(L.el), lenFa = L.el.distanceTo(L.grip), lenTh = L.hip.distanceTo(L.kn), lenSh = L.kn.distanceTo(L.an);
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
    let hd = new T.Vector3().crossVectors(pp, u);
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

  // Arm einer Seite in "linkem Raum" lösen (für rechts wird alles gespiegelt übergeben)
  function arm(Mt, qT, spec) {
    const frame = spec.f || 'w';
    const tgt = V(spec.t || [0, 0, 0]);
    let W = frame === 't' ? tgt.clone().applyMatrix4(Mt) : tgt;
    const pole = V(spec.pole || [1, 0.3, -0.3]);
    const poleW = frame === 't' ? pole.clone().applyQuaternion(qT) : pole;
    let up = 0.6, o;
    for (let it = 0; it < 4; it++) {
      // Schulterblatt: Hebung folgt der Armhebung (skapulohumeraler Rhythmus), dazu Zusatzwerte aus der Pose
      const elevC = 0.12 * up * 3 + (spec.shrug || 0) / 120;
      const pro = (spec.pro || 0) * D;
      const Mc = Mt.clone().multiply(about(Z, -pro, L.sc)).multiply(about(Y, -elevC, L.sc));
      const Ms = Mc.clone().multiply(about(Y, -up, L.piv));
      const S = L.gh.clone().applyMatrix4(Ms);
      // hang: Hand senkrecht unter dem Schultergelenk (Arm hängt gestreckt), [seitlich nach außen, vor(−)/zurück(+)]
      if (spec.hang) {
        const H = S.clone().add(new T.Vector3(spec.hang[0], spec.hang[1], -(lenUa + lenFa - 4)));
        W = spec.t && spec.hw != null ? W.clone().lerp(H, spec.hw) : H;
      }
      const { E, W: Wc, pp } = twoBone(S, W, lenUa, lenFa, poleW);
      const u = E.clone().sub(S).normalize(), l = Wc.clone().sub(E).normalize();
      // Armhebung im Brustkorb-Raum
      const uT = u.clone().applyQuaternion(qT.clone().invert());
      const elev = Math.acos(Math.max(-1, Math.min(1, -uT.z)));
      up = Math.min(0.95, elev / 3);
      const qS = new T.Quaternion().setFromRotationMatrix(Ms);
      const { qU, qL } = limbRot(L.el.clone().sub(L.gh), L.grip.clone().sub(L.el), u, l, pp, false, qS);
      // grip: gewünschte Richtung der Knöchellinie (Faust-x-Achse); daraus die Unterarmdrehung
      let pr = (spec.pron || 0) * D;
      if (spec.grip) {
        const g = V(spec.grip); if (frame === 't') g.applyQuaternion(qT);
        g.sub(l.clone().multiplyScalar(g.dot(l)));
        const x0 = X.clone().applyQuaternion(qL); x0.sub(l.clone().multiplyScalar(x0.dot(l)));
        if (g.lengthSq() > 1e-6 && x0.lengthSq() > 1e-6) {
          g.normalize(); x0.normalize();
          let a = Math.atan2(new T.Vector3().crossVectors(x0, g).dot(l), x0.dot(g));
          if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI; // Achse ohne Vorzeichen: kleinste Drehung
          pr += a;
        }
      }
      const qLp = qAxis(l, pr).multiply(qL);
      const Mh = rigid(qU, L.gh, S), Mf = rigid(qLp, L.el, E);
      const ib = L.ins.clone().applyMatrix4(Mt), is = L.ins.clone().applyMatrix4(Ms), iw = L.ins.clone().applyMatrix4(Mh);
      o = {
        clav: Mc, scap: Ms, hum: Mh, fore: Mf, hand: Mf, fing: Mf,
        latpull: new T.Matrix4().makeTranslation(iw.x - ib.x, iw.y - ib.y, iw.z - ib.z).multiply(Mt),
        scappull: new T.Matrix4().makeTranslation(iw.x - is.x, iw.y - is.y, iw.z - is.z).multiply(Ms),
        handW: L.grip.clone().applyMatrix4(Mf),
      };
    }
    return o;
  }
  function leg(Mp, qP, spec) {
    const frame = spec.f || 'w';
    let W = V(spec.t); if (frame === 'p') W = W.applyMatrix4(Mp);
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
    const r = pose.root || {}, rp = V(r.p || [0, 0, 0]);
    const qP = qEuler(r.r || [0, 0, 0]);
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
    const out = { hands: {}, feet: {} };
    for (const sd of ['L', 'R']) {
      const a = (pose.arm || {})[sd] || (pose.arm || {}).L, g = (pose.leg || {})[sd] || (pose.leg || {}).L;
      const R = sd === 'R';
      // rechte Seite: im gespiegelten Raum als linke lösen
      const mv = v => (R ? mirV(v) : v);
      const Mt = R ? mirM(tr.Mt) : tr.Mt, Mp = R ? mirM(tr.Mp) : tr.Mp;
      const qTs = new T.Quaternion().setFromRotationMatrix(Mt), qPs = new T.Quaternion().setFromRotationMatrix(Mp);
      if (a) {
        const spec = { ...a };
        if (R && !(pose.arm || {}).R) { /* gleiche Angabe wie links, x-Spiegelung ergibt sich aus dem Raum */ }
        else if (R) { if (a.t) spec.t = [-a.t[0], a.t[1], a.t[2]]; if (a.grip) spec.grip = [-a.grip[0], a.grip[1], a.grip[2]]; if (a.pole) spec.pole = [-a.pole[0], a.pole[1], a.pole[2]]; }
        if (!R || !(pose.arm || {}).R) {
          // linke Angabe auf rechts übertragen: Ziel im Welt-/Beckenraum muss gespiegelt werden, wenn die Pose nicht symmetrisch zum Ursprung ist
          if (R && (spec.f || 'w') === 'w') { /* Welt ist bei x=0 gespiegelt: Ziel unverändert lassen */ }
        }
        const o = arm(Mt, qTs, spec);
        for (const k of ['clav', 'scap', 'hum', 'fore', 'hand', 'fing', 'latpull', 'scappull']) M[`${k}_${sd}`] = R ? mirM(o[k]) : o[k];
        out.hands[sd] = mv(o.handW);
      }
      if (g) {
        const spec = { ...g };
        if (R && (pose.leg || {}).R) { spec.t = [-g.t[0], g.t[1], g.t[2]]; if (g.pole) spec.pole = [-g.pole[0], g.pole[1], g.pole[2]]; if (g.foot) spec.foot = [g.foot[0], -g.foot[1], -g.foot[2]]; }
        else if (R && g.foot) spec.foot = [g.foot[0], -g.foot[1], -g.foot[2]];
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
    const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = k in a && k in b ? lerpPose(a[k], b[k], t) : (k in a ? a[k] : b[k]);
    // Übergang „Arm hängt“ ↔ festes Ziel: Gewicht des Hängens mitgeben
    if (('hang' in a) !== ('hang' in b) && ('t' in a || 't' in b)) o.hw = 'hang' in a ? (a.hw ?? 1) * (1 - t) : (b.hw ?? 1) * t;
    else if ('hw' in a || 'hw' in b) o.hw = lerpPose(a.hw ?? 1, b.hw ?? 1, t);
    return o;
  }
  return t < 0.5 ? a : b;
}
// Fehlende Angaben ausfüllen, sonst übernimmt der Übergang den Wert der anderen Haltung
const O3 = [0, 0, 0];
const fill = p => {
  const o = { ...p, root: { p: O3, r: O3, ...p.root }, spine: p.spine || O3, neck: p.neck || O3 };
  if (p.arm) o.arm = Object.fromEntries(Object.entries(p.arm).map(([sd, a]) => [sd, { f: 'w', shrug: 0, pro: 0, ...a }]));
  return o;
};
export const ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
// Bewegung: keys = [{ d: Dauer s, label, pose }], wiederholt; Zeit t in [0,1). Während d geht es von der vorigen Haltung in pose dieses Schrittes.
export function sample(motion, t) {
  const ks = motion.keys, tot = ks.reduce((a, k) => a + k.d, 0);
  let x = (t % 1) * tot;
  for (let i = 0; i < ks.length; i++) {
    const k = ks[i], p = ks[(i + ks.length - 1) % ks.length];
    if (x <= k.d) return { pose: lerpPose(fill(p.pose), fill(k.pose), ease(x / k.d)), label: k.label, effort: k.effort ?? 0.5 };
    x -= k.d;
  }
  return { pose: ks[0].pose, label: ks[0].label };
}

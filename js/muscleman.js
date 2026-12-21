// Muskelmann: hochaufgelöstes Körpermodell (MakeHuman, CC0) ohne Haut, als Muskelkarte mit Faserstruktur.
// Wird mit den Gelenkpositionen aus motions.js gesteuert (Arme und Beine per IK mit den Längen des Modells).
import * as THREE from './vendor/three.min.js';

const COL = {
  muscle: 0x96302a, tendon: 0xd8c8aa, bone: 0xe0d3bb, neck: 0x86302a,
};

export async function loadMuscleman(base = '') {
  const [meta, buf] = await Promise.all([
    fetch(base + 'muscleman.json').then(r => r.json()),
    fetch(base + 'muscleman.bin').then(r => r.arrayBuffer()),
  ]);
  const n = meta.verts, t = meta.tris;
  let o = 0;
  const take = (Type, count) => { const a = new Type(buf, o, count); o += count * Type.BYTES_PER_ELEMENT; return a; };
  const pos = take(Float32Array, n * 3), idx = take(Uint16Array, t * 3);
  if (o % 4) o += 0; // Uint8 folgt, kein Alignment nötig
  const si = take(Uint8Array, n * 4), sw = take(Uint8Array, n * 4), reg = take(Uint8Array, n), edge = take(Uint8Array, n);
  const fib = new Float32Array(buf.slice(o, o + n * 4));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  g.setAttribute('aRegion', new THREE.BufferAttribute(new Float32Array(reg), 1));
  g.userData.reg = reg;
  g.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1, true));
  g.setAttribute('aFib', new THREE.BufferAttribute(fib, 1));
  g.computeVertexNormals();
  g.userData.shared = true;
  return { meta, geometry: g };
}

export function buildMuscleman(scene, { meta, geometry }) {
  const R = meta.regions;
  const bones = meta.bones.map(b => { const x = new THREE.Bone(); x.name = b.n; return x; });
  const head = meta.bones.map(b => new THREE.Vector3(...b.h));
  meta.bones.forEach((b, i) => {
    if (b.p >= 0) { bones[b.p].add(bones[i]); bones[i].position.copy(head[i]).sub(head[b.p]); }
    else bones[i].position.copy(head[i]);
  });
  const skel = new THREE.Skeleton(bones);
  const reg = geometry.userData.reg, nv = reg.length;
  const base = new Float32Array(nv * 3), lvl = new Float32Array(nv * 2);
  const cols = R.map(r => new THREE.Color(r === 'tendon' ? COL.tendon : r === 'bone' ? COL.bone : r === 'neck' ? COL.neck : COL.muscle));
  for (let i = 0; i < nv; i++) cols[reg[i]].toArray(base, i * 3);
  geometry.setAttribute('aBase', new THREE.BufferAttribute(base, 3));
  const lvlAttr = new THREE.BufferAttribute(lvl, 2); geometry.setAttribute('aLvl', lvlAttr);
  const uniforms = { uEffort: { value: 0.5 }, uAccent: { value: new THREE.Color(0xE07A22) } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.0 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aBase; attribute vec2 aLvl; attribute float aEdge; attribute float aFib;
        varying vec3 vBase; varying vec2 vLvl; varying float vEdge; varying float vFib;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBase = aBase; vLvl = aLvl; vEdge = aEdge; vFib = aFib;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uEffort; uniform vec3 uAccent;
        varying vec3 vBase; varying vec2 vLvl; varying float vEdge; varying float vFib;
        float glowAmt() { return vLvl.x * (0.6 + 0.4 * uEffort) + vLvl.y * (0.22 + 0.18 * uEffort); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float f = vFib * 30.0;
        float w = fwidth(f);
        float stripe = 0.5 + 0.5 * sin(f) * (1.0 - smoothstep(0.6, 1.6, w));
        vec3 c = vBase;
        float gl = glowAmt();
        c = mix(c, uAccent, gl);
        c *= 0.72 + 0.4 * stripe;
        c *= 1.0 - 0.72 * vEdge;
        diffuseColor.rgb = c;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uAccent * glowAmt() * 0.35 * (1.0 - 0.6 * vEdge);`);
  };
  const mesh = new THREE.SkinnedMesh(geometry, mat);
  mesh.add(bones[0]);
  mesh.updateMatrixWorld(true);
  mesh.bind(skel);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const bi = Object.fromEntries(meta.bones.map((b, i) => [b.n, i]));
  const H = name => head[bi[name]];
  const T = name => new THREE.Vector3(...meta.bones[bi[name]].t);
  const restDir = (a, b) => new THREE.Vector3().subVectors(b, a).normalize();

  // Ruheausrichtungen
  const REST = {};
  for (const s of ['L', 'R']) {
    REST['ua' + s] = restDir(H('upperarm01.' + s), H('lowerarm01.' + s));
    REST['fa' + s] = restDir(H('lowerarm01.' + s), H('wrist.' + s));
    REST['hd' + s] = restDir(H('wrist.' + s), H('finger3-1.' + s));
    REST['th' + s] = restDir(H('upperleg01.' + s), H('lowerleg01.' + s));
    REST['sh' + s] = restDir(H('lowerleg01.' + s), H('foot.' + s));
    REST['ft' + s] = restDir(H('foot.' + s), T('foot.' + s));
  }
  const hipC = H('upperleg01.L').clone().add(H('upperleg01.R')).multiplyScalar(0.5);
  const lens = {};
  for (const s of ['L', 'R']) {
    lens['ua' + s] = H('upperarm01.' + s).distanceTo(H('lowerarm01.' + s));
    lens['fa' + s] = H('lowerarm01.' + s).distanceTo(H('wrist.' + s));
    lens['th' + s] = H('upperleg01.' + s).distanceTo(H('lowerleg01.' + s));
    lens['sh' + s] = H('lowerleg01.' + s).distanceTo(H('foot.' + s));
  }

  const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
  function frameQ(rd, rr, d, r, q = new THREE.Quaternion()) {
    const b = (y, z) => { y = y.clone().normalize(); z = z.clone().addScaledVector(y, -z.dot(y)).normalize(); const x = new THREE.Vector3().crossVectors(y, z); return [x, y, z]; };
    const [a1, a2, a3] = b(rd, rr), [b1, b2, b3] = b(d, r);
    m1.makeBasis(a1, a2, a3); m2.makeBasis(b1, b2, b3);
    return q.setFromRotationMatrix(m2.multiply(m1.transpose()));
  }
  function ik(a, t, l1, l2, pole) {
    const v = new THREE.Vector3().subVectors(t, a);
    const d = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min(l1 + l2 - 1e-4, v.length()));
    const dir = v.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const p = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    return a.clone().addScaledVector(dir, x).addScaledVector(p, h);
  }

  const wq = bones.map(() => new THREE.Quaternion()), wp = bones.map(() => new THREE.Vector3());
  const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const V = a => new THREE.Vector3(a[0], a[1], a[2]);
  // Setzt Weltrotation eines Knochens und rechnet Position per FK aus dem Elternknochen
  function setW(name, q) {
    const i = bi[name], p = meta.bones[i].p;
    wq[i].copy(q);
    if (p >= 0) wp[i].copy(head[i]).sub(head[p]).applyQuaternion(wq[p]).add(wp[p]);
  }
  const posOf = name => { const i = bi[name], p = meta.bones[i].p; return head[i].clone().sub(head[p]).applyQuaternion(wq[p]).add(wp[p]); };

  function setPose(P) {
    const R = V(P.R), up1 = V(P.up1), up2 = V(P.up2);
    const f1 = new THREE.Vector3().crossVectors(R, up1), f2 = new THREE.Vector3().crossVectors(R, up2);
    const qLow = frameQ(Y, Z, up1, f1), qUp = frameQ(Y, Z, up2, f2);
    const qMid = qLow.clone().slerp(qUp, 0.5);
    // Wurzel so setzen, dass die Hüftgelenke auf P liegen
    const iRoot = bi.root;
    wq[iRoot].copy(qLow);
    wp[iRoot].copy(V(P.P)).sub(hipC.clone().sub(head[iRoot]).applyQuaternion(qLow));
    setW('spine05', qLow); setW('spine04', qLow); setW('spine03', qMid); setW('spine02', qUp); setW('spine01', qUp);
    for (const b of ['neck01', 'neck02', 'neck03', 'head']) setW(b, qUp);
    for (const [k, s] of [[0, 'R'], [1, 'L']]) {
      const out = R.clone().multiplyScalar(k ? 1 : -1);
      // Achtung: im Modell ist L = +x. In motions.js ist Index 1 = +x.
      setW('pelvis.' + s, qLow);
      setW('clavicle.' + s, qUp); setW('shoulder01.' + s, qUp);
      // Arm: Schulter des Modells → Handgelenk aus der Pose
      const sh = posOf('upperarm01.' + s);
      const pole = V(P.elPole[k]);
      const wr = V(P.wr[k]);
      const el = ik(sh, wr, lens['ua' + s], lens['fa' + s], pole);
      const front = pole.clone().negate();
      const thumb = out.clone().negate();
      const qUa = frameQ(REST['ua' + s], Z, new THREE.Vector3().subVectors(el, sh), front);
      setW('upperarm01.' + s, qUa); setW('upperarm02.' + s, qUa);
      const qFa = frameQ(REST['fa' + s], Z, new THREE.Vector3().subVectors(wr, el), thumb);
      setW('lowerarm01.' + s, qFa); setW('lowerarm02.' + s, qFa);
      const qHd = frameQ(REST['hd' + s], Z, new THREE.Vector3().subVectors(V(P.hand[k]), wr), thumb);
      setW('wrist.' + s, qHd);
      for (let f = 1; f <= 5; f++) {
        const restF = restDir(H(`finger${f}-1.${s}`), H(`finger${f}-2.${s}`));
        const axis = new THREE.Vector3().crossVectors(restF, Z).normalize();
        for (let j = 1; j <= 3; j++) {
          const ang = (f === 1 ? 0.35 : 0.95) * j * (s === 'L' ? 1 : 1) * GRIP;
          setW(`finger${f}-${j}.${s}`, qHd.clone().multiply(new THREE.Quaternion().setFromAxisAngle(axis, ang)));
        }
      }
      // Bein: Hüfte des Modells → Knöchel aus der Pose
      const hip = posOf('upperleg01.' + s);
      const an = V(P.an[k]), kp = V(P.knPole[k]);
      const kn = ik(hip, an, lens['th' + s], lens['sh' + s], kp);
      const qTh = frameQ(REST['th' + s], Z, new THREE.Vector3().subVectors(kn, hip), kp);
      setW('upperleg01.' + s, qTh); setW('upperleg02.' + s, qTh);
      const qSh = frameQ(REST['sh' + s], Z, new THREE.Vector3().subVectors(an, kn), kp);
      setW('lowerleg01.' + s, qSh); setW('lowerleg02.' + s, qSh);
      const heel = V(P.feet[k].heel), toe = V(P.feet[k].toe);
      const fd = new THREE.Vector3().subVectors(toe, heel);
      const fu = new THREE.Vector3().subVectors(an, heel.clone().lerp(toe, 0.5));
      setW('foot.' + s, frameQ(REST['ft' + s], Y, fd.clone().addScaledVector(fu, -0.6), fu));
    }
    // In lokale Rotationen umrechnen
    meta.bones.forEach((b, i) => {
      if (b.p < 0) { bones[i].position.copy(wp[i]); bones[i].quaternion.copy(wq[i]); }
      else bones[i].quaternion.copy(wq[b.p]).invert().multiply(wq[i]);
    });
  }
  let GRIP = 1;
  let lastKey = '';
  function setLevels(levels, effort) {
    uniforms.uEffort.value = effort;
    const key = JSON.stringify(levels); if (key === lastKey) return; lastKey = key;
    for (let i = 0; i < nv; i++) { const l = levels[R[reg[i]]] || 0; lvl[i * 2] = l === 2 ? 1 : 0; lvl[i * 2 + 1] = l === 1 ? 1 : 0; }
    lvlAttr.needsUpdate = true;
  }
  return { mesh, setPose, setLevels, lens, setGrip: g => { GRIP = g; } };
}

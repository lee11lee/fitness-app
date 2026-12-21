// 3D-Figur, die eine Übung in sauberer Technik vormacht. Wird erst beim Öffnen einer Übung mit
// Animation geladen (Three.js liegt lokal in js/vendor/, damit es offline geht).
// Die Figur ist aus einfachen Körpern gebaut; die Muskeln sind eigene Formen, die sich je nach
// Beteiligung einfärben (Hauptmuskel kräftig, Hilfsmuskel schwächer) und beim Heben heller werden.
import * as THREE from './vendor/three.min.js';
import { MOTIONS, BAR } from './motions.js';
import { loadMuscleman, buildMuscleman } from './muscleman.js';

// Modell nur einmal laden und zwischen Übungen teilen
let modelP = null;
const getModel = () => (modelP ||= loadMuscleman('models/').catch(e => { modelP = null; throw e; }));

const C = { skin: 0x6f665c, joint: 0x5b534b, accent: 0xB8621B, metal: 0xc9c2b8, plate: 0x1d1b19, pad: 0x26221f, ink: 0xE3CCAE };
const V = a => new THREE.Vector3(a[0], a[1], a[2]);

// Muskelformen: Segment, Lage im Segment (x seitlich nach außen, y entlang des Segments, z nach vorne), Radien
const MUSCLE_SHAPES = [
  ['chest', 'thorax', [0.085, 0.15, 0.085], [0.085, 0.07, 0.04]],
  ['upperback', 'thorax', [0.06, 0.24, -0.065], [0.075, 0.06, 0.035]],
  ['upperback', 'thorax', [0.05, 0.12, -0.085], [0.05, 0.07, 0.03]],
  ['lats', 'thorax', [0.115, 0.04, -0.055], [0.05, 0.12, 0.04]],
  ['abs', 'abdomen', [0.032, 0.13, 0.08], [0.034, 0.12, 0.03]],
  ['obliques', 'abdomen', [0.11, 0.12, 0.035], [0.035, 0.09, 0.055]],
  ['lowerback', 'abdomen', [0.035, 0.13, -0.08], [0.03, 0.11, 0.03]],
  ['glutes', 'abdomen', [0.075, -0.06, -0.07], [0.075, 0.085, 0.06]],
  ['frontdelt', 'ua', [0, 0.03, 0.03], [0.045, 0.06, 0.035]],
  ['sidedelt', 'ua', [0.03, 0.03, 0], [0.035, 0.065, 0.04]],
  ['reardelt', 'ua', [0, 0.03, -0.03], [0.04, 0.06, 0.035]],
  ['biceps', 'ua', [0, 0.15, 0.028], [0.033, 0.09, 0.034]],
  ['triceps', 'ua', [0, 0.14, -0.03], [0.038, 0.1, 0.035]],
  ['forearms', 'fa', [0, 0.08, 0], [0.04, 0.085, 0.035]],
  ['quads', 'thigh', [0.008, 0.21, 0.035], [0.062, 0.17, 0.052]],
  ['hamstrings', 'thigh', [0, 0.23, -0.038], [0.052, 0.16, 0.046]],
  ['adductors', 'thigh', [-0.035, 0.12, 0], [0.04, 0.12, 0.042]],
  ['calves', 'shin', [0, 0.12, -0.035], [0.045, 0.1, 0.045]],
];

const sphere = new THREE.SphereGeometry(1, 24, 16);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 18, 1);
const box = new THREE.BoxGeometry(1, 1, 1);

function mat(color, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...extra }); }

// Glied zwischen a und b, Radien ra (bei a) und rb (bei b)
function limb(material, ra, rb) {
  const g = new THREE.CylinderGeometry(rb, ra, 1, 18, 1);
  const m = new THREE.Mesh(g, material);
  m.userData.place = (a, b) => {
    const d = new THREE.Vector3().subVectors(b, a);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.scale.set(1, d.length(), 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  return m;
}

// Orthonormale Basis: y entlang des Segments, z möglichst Richtung front, x = Seite (nach außen für s = ±1)
const _m = new THREE.Matrix4();
function basis(y, front, out) {
  y = y.clone().normalize();
  const z = front.clone().addScaledVector(y, -front.dot(y));
  if (z.lengthSq() < 1e-6) z.set(0, 0, 1).addScaledVector(y, -y.z);
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return { x, y, z, sx: out && x.dot(out) < 0 ? -1 : 1 }; // sx: Seite nach außen, ohne die Basis zu spiegeln
}
function placeIn(mesh, origin, b, local, radii) {
  mesh.position.copy(origin).addScaledVector(b.x, local[0] * (b.sx || 1)).addScaledVector(b.y, local[1]).addScaledVector(b.z, local[2]);
  _m.makeBasis(b.x, b.y, b.z);
  mesh.quaternion.setFromRotationMatrix(_m);
  mesh.scale.set(radii[0], radii[1], radii[2]);
}

function buildFigure(scene, levels) {
  const skin = mat(C.skin), joint = mat(C.joint);
  const parts = {};
  const add = (k, m) => { scene.add(m); parts[k] = m; return m; };
  add('pelvis', new THREE.Mesh(sphere, skin));
  add('abdomen', new THREE.Mesh(sphere, skin));
  add('thorax', new THREE.Mesh(sphere, skin));
  add('neck', limb(skin, 0.05, 0.045));
  add('head', new THREE.Mesh(sphere, skin));
  add('nose', new THREE.Mesh(sphere, joint));
  for (const s of [0, 1]) {
    add('ua' + s, limb(skin, 0.05, 0.036));
    add('fa' + s, limb(skin, 0.038, 0.027));
    add('hand' + s, new THREE.Mesh(box, joint));
    add('thigh' + s, limb(skin, 0.078, 0.05));
    add('shin' + s, limb(skin, 0.05, 0.034));
    add('foot' + s, new THREE.Mesh(box, joint));
    for (const j of ['shj', 'elj', 'knj', 'anj']) add(j + s, new THREE.Mesh(sphere, joint));
  }
  // Muskeln: ein Material pro Muskel, damit beide Seiten gleich leuchten
  const mats = {};
  const muscles = [];
  for (const [id, seg, pos, rad] of MUSCLE_SHAPES) {
    const lvl = levels[id] || 0;
    mats[id] ||= mat(C.skin, { emissive: new THREE.Color(C.accent), emissiveIntensity: 0 });
    for (const s of [0, 1]) {
      const m = new THREE.Mesh(sphere, mats[id]);
      scene.add(m);
      muscles.push({ m, id, seg, pos, rad, s, lvl });
    }
  }
  return { parts, muscles, mats };
}

function buildProps(scene, props) {
  const metal = mat(C.metal, { metalness: 0.6, roughness: 0.35 }), plate = mat(C.plate, { roughness: 0.55 }), pad = mat(C.pad);
  const out = {};
  if (props.floor) {
    const grid = new THREE.GridHelper(6, 24, C.ink, C.ink);
    grid.material.transparent = true; grid.material.opacity = 0.12;
    scene.add(grid);
  }
  if (props.barbell) {
    const g = new THREE.Group();
    const bar = new THREE.Mesh(cyl, metal); bar.scale.set(0.014, BAR.len, 0.014); bar.rotation.z = Math.PI / 2; g.add(bar);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(cyl, plate); p.scale.set(BAR.plateR, 0.06, BAR.plateR); p.rotation.z = Math.PI / 2; p.position.x = s * BAR.plateX; g.add(p);
      const c = new THREE.Mesh(cyl, metal); c.scale.set(0.03, 0.03, 0.03); c.rotation.z = Math.PI / 2; c.position.x = s * (BAR.plateX - 0.045); g.add(c);
    }
    scene.add(g); out.barbell = g;
  }
  if (props.bench) {
    const b = props.bench, len = b.z1 - b.z0;
    const top = new THREE.Mesh(box, pad); top.scale.set(b.w, 0.07, len); top.position.set(0, b.top - 0.035, (b.z0 + b.z1) / 2); scene.add(top);
    for (const z of [b.z0 + 0.1, b.z1 - 0.1]) {
      const leg = new THREE.Mesh(box, metal); leg.scale.set(0.05, b.top - 0.07, 0.05); leg.position.set(0, (b.top - 0.07) / 2, z); scene.add(leg);
      const foot = new THREE.Mesh(box, metal); foot.scale.set(0.36, 0.03, 0.05); foot.position.set(0, 0.015, z); scene.add(foot);
    }
    for (const s of [-1, 1]) { // Ablage am Kopfende
      const up = new THREE.Mesh(box, metal); up.scale.set(0.04, 1.08, 0.04); up.position.set(s * 0.56, 0.54, b.z0 + 0.12); scene.add(up);
      const hook = new THREE.Mesh(box, metal); hook.scale.set(0.04, 0.03, 0.08); hook.position.set(s * 0.56, 1.06, b.z0 + 0.16); scene.add(hook);
    }
  }
  if (props.pullbar) {
    const p = props.pullbar;
    const bar = new THREE.Mesh(cyl, metal); bar.scale.set(0.016, p.postX * 2 + 0.1, 0.016); bar.rotation.z = Math.PI / 2; bar.position.set(0, p.bar, 0); scene.add(bar);
    for (const s of [-1, 1]) { const post = new THREE.Mesh(box, metal); post.scale.set(0.05, p.bar + 0.05, 0.05); post.position.set(s * p.postX, (p.bar + 0.05) / 2, 0); scene.add(post); }
  }
  return out;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function poseFigure(fig, props, P) {
  const p = fig.parts;
  const Pv = V(P.P), Sv = V(P.S), Nv = V(P.N), R = V(P.R);
  const fwd = V(P.fwd);
  const bLow = basis(V(P.up1), fwd), bUp = basis(V(P.up2), fwd);
  placeIn(p.pelvis, Pv, bLow, [0, -0.02, -0.005], [0.155, 0.095, 0.1]);
  placeIn(p.abdomen, Pv, bLow, [0, 0.13, 0], [0.135, 0.14, 0.088]);
  placeIn(p.thorax, Sv, bUp, [0, 0.12, 0], [0.165, 0.175, 0.105]);
  p.neck.userData.place(Nv.clone().addScaledVector(bUp.y, -0.03), V(P.head));
  placeIn(p.head, V(P.head), bUp, [0, 0, 0.005], [0.088, 0.112, 0.1]);
  placeIn(p.nose, V(P.head), bUp, [0, -0.01, 0.1], [0.016, 0.022, 0.016]); // zeigt, wohin die Figur schaut
  const segs = { thorax: [Sv, bUp], abdomen: [Pv, bLow] };
  for (const i of [0, 1]) {
    const out = R.clone().multiplyScalar(i ? 1 : -1);
    const sh = V(P.sh[i]), el = V(P.el[i]), wr = V(P.wr[i]), hd = V(P.hand[i]);
    const hip = V(P.hip[i]), kn = V(P.kn[i]), an = V(P.an[i]);
    p['ua' + i].userData.place(sh, el); p['fa' + i].userData.place(el, wr);
    p['thigh' + i].userData.place(hip, kn); p['shin' + i].userData.place(kn, an);
    const armFront = V(P.elPole[i]).negate();
    const bUa = basis(_a.subVectors(el, sh), armFront, out), bFa = basis(_b.subVectors(wr, el), armFront, out);
    const legFront = V(P.knPole[i]);
    const bTh = basis(new THREE.Vector3().subVectors(kn, hip), legFront, out);
    const bSh = basis(new THREE.Vector3().subVectors(an, kn), legFront, out);
    segs['ua' + i] = [sh, bUa]; segs['fa' + i] = [el, bFa]; segs['thigh' + i] = [hip, bTh]; segs['shin' + i] = [kn, bSh];
    // Hand als Faust um die Stange, Fuß als flacher Quader von Ferse bis Zehen
    const bH = basis(new THREE.Vector3().subVectors(hd, wr), armFront, out);
    placeIn(p['hand' + i], wr.clone().lerp(hd, 0.55), bH, [0, 0, 0], [0.09, 0.1, 0.05]);
    const heel = V(P.feet[i].heel), toe = V(P.feet[i].toe);
    const fd = new THREE.Vector3().subVectors(toe, heel), fl = fd.length();
    placeIn(p['foot' + i], heel.clone().lerp(toe, 0.5), basis(fd, new THREE.Vector3().subVectors(an, heel)), [0, 0, 0.03], [0.09, fl, 0.06]);
    for (const [k, v, r] of [['shj', sh, 0.052], ['elj', el, 0.04], ['knj', kn, 0.055], ['anj', an, 0.038]]) { p[k + i].position.copy(v); p[k + i].scale.setScalar(r); }
  }
  for (const mu of fig.muscles) {
    const segKey = mu.seg === 'thorax' || mu.seg === 'abdomen' ? mu.seg : mu.seg + mu.s;
    const [o, b] = segs[segKey];
    const isTrunk = mu.seg === 'thorax' || mu.seg === 'abdomen';
    placeIn(mu.m, o, isTrunk ? { ...b, sx: mu.s ? 1 : -1 } : b, mu.pos, mu.rad);
  }
}

function colorMuscles(fig, effort) {
  const base = new THREE.Color(C.skin), acc = new THREE.Color(C.accent);
  const done = new Set();
  for (const mu of fig.muscles) {
    if (done.has(mu.id)) continue; done.add(mu.id);
    const m = fig.mats[mu.id];
    const k = mu.lvl === 2 ? 0.75 + 0.25 * effort : mu.lvl === 1 ? 0.35 + 0.15 * effort : 0;
    m.color.copy(base).lerp(acc, k);
    m.emissiveIntensity = mu.lvl === 2 ? 0.45 * effort : mu.lvl === 1 ? 0.12 * effort : 0;
  }
}

// ---------------------------------------------------------------- Öffentliche API
export async function mount(el, ex, { style = 'muscle' } = {}) {
  const M = MOTIONS[ex.id];
  if (!M) return null;
  const levels = {};
  (ex.secondary || []).forEach(m => { levels[m] = 1; });
  (ex.primary || []).forEach(m => { levels[m] = 2; });

  const stage = el.querySelector('.m3d-stage');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#000';
  renderer.setClearColor(new THREE.Color(bg));
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(new THREE.Color(bg), M.dist + 1.5, M.dist + 5);
  scene.add(new THREE.HemisphereLight(0xfff1e0, 0x1a1410, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(2.5, 4, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xE3CCAE, 1.1); rim.position.set(-3, 2, -3); scene.add(rim);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 30);

  const props = buildProps(scene, M.props);
  let apply;
  if (style === 'muscle') {
    const mm = buildMuscleman(scene, await getModel());
    apply = P => { mm.setPose(P); mm.setLevels(levels, P.effort ?? 0.5); };
  } else {
    const fig = buildFigure(scene, levels);
    apply = P => { poseFigure(fig, props, P); colorMuscles(fig, P.effort ?? 0.5); };
  }

  const st = { t: 0, speed: 0.5, playing: true, az: M.views[0][1], el: M.views[0][2], last: performance.now(), raf: 0, visible: true };
  const target = V(M.target);
  const label = el.querySelector('.m3d-phase');

  function setCam() {
    const az = st.az * Math.PI / 180, elv = st.el * Math.PI / 180;
    const d = M.dist * Math.max(1, 0.8 / camera.aspect); // Hochformat: weiter weg, damit die Geräte drauf bleiben
    camera.position.set(target.x + Math.sin(az) * Math.cos(elv) * d, target.y + Math.sin(elv) * d, target.z + Math.cos(az) * Math.cos(elv) * d);
    camera.lookAt(target);
  }
  function resize() {
    const w = stage.clientWidth || 300, h = stage.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  let lastLabel = '';
  function frame(now) {
    st.raf = 0;
    if (!el.isConnected) return dispose();
    const dt = Math.min(0.1, (now - st.last) / 1000); st.last = now;
    if (st.playing) st.t = (st.t + dt * st.speed / M.duration) % 1;
    const P = M.pose(st.t);
    apply(P);
    if (props.barbell && P.bar) props.barbell.position.copy(V(P.bar.c));
    if (P.label !== lastLabel && label) { label.textContent = P.label || ''; lastLabel = P.label; }
    setCam();
    renderer.render(scene, camera);
    if (st.visible && !document.hidden) st.raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!st.raf) { st.last = performance.now(); st.raf = requestAnimationFrame(frame); } };

  // Drehen per Ziehen (waagrecht). Senkrechtes Wischen bleibt Scrollen.
  let drag = null;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, az: st.az, el: st.el, id: e.pointerId }; });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    st.az = drag.az - (e.clientX - drag.x) * 0.5;
    if (e.pointerType === 'mouse') st.el = Math.max(-10, Math.min(80, drag.el + (e.clientY - drag.y) * 0.3));
    el.querySelectorAll('[data-m3d-view]').forEach(b => b.classList.remove('on'));
    kick();
  });
  const end = () => { drag = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.m3dSpeed) { st.speed = Number(b.dataset.m3dSpeed); el.querySelectorAll('[data-m3d-speed]').forEach(x => x.classList.toggle('on', x === b)); if (!st.playing) toggle(); }
    else if (b.dataset.m3dView != null) { const v = M.views[Number(b.dataset.m3dView)]; st.az = v[1]; st.el = v[2]; el.querySelectorAll('[data-m3d-view]').forEach(x => x.classList.toggle('on', x === b)); }
    else if (b.hasAttribute('data-m3d-play')) toggle();
    kick();
  });
  function toggle() {
    st.playing = !st.playing;
    const b = el.querySelector('[data-m3d-play]'); if (b) b.textContent = st.playing ? 'Pause' : 'Weiter';
  }

  const ro = new ResizeObserver(() => { resize(); kick(); }); ro.observe(stage);
  const io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; if (st.visible) kick(); }); io.observe(stage);
  const vis = () => { if (!document.hidden) kick(); };
  document.addEventListener('visibilitychange', vis);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) toggle();
  resize(); kick();

  function dispose() {
    cancelAnimationFrame(st.raf); ro.disconnect(); io.disconnect();
    document.removeEventListener('visibilitychange', vis);
    renderer.dispose();
    scene.traverse(o => { if (o.material) o.material.dispose?.(); if (o.geometry && ![sphere, cyl, box].includes(o.geometry) && !o.geometry.userData.shared) o.geometry.dispose(); });
  }
  // Für Tests: Zeitpunkt setzen und ein Bild rendern
  return { st, seek(t) { st.t = t; st.playing = false; frame(performance.now()); }, dispose };
}

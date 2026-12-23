// Last- und Kraftarm im 3D-Modell: Rechnung und Anzeige.
// Last = Hantel (bei der Kniebeuge mit Körpergewicht), ruhend gerechnet, ohne Schwung. Alle Punkte linke Körperseite, Maße in mm.
import * as T from './vendor/three.min.js';

const V = a => new T.Vector3(a[0], a[1], a[2]);
const G = 9.81;
// Kraftarm in mm je Gelenkwinkel (Grad): [Winkel, Wert]
// Bizeps: Verlauf nach Murray u. a. 1995, Höhe nach Murray u. a. 2000 (Spitze 47 mm, Mittel 20–120° = 37 mm)
// Patellasehne: MRT-Messung, PubMed 33088867 (0–60°), darüber fortgeschrieben
// Seitlicher Delta: Spitze zwischen 27 mm (genau seitlich) und 33 mm (leicht vor dem Körper), PMC6284439; Verlauf geschätzt
// Großer Gesäßmuskel: grober Schätzwert, nimmt mit der Hüftbeugung ab
const ARMS = {
  biceps: [[0, 18], [20, 24], [50, 36], [90, 47], [120, 41], [145, 32]],
  patella: [[0, 42.6], [20, 39.9], [40, 37.7], [60, 36.2], [90, 34], [130, 31]],
  delta: [[0, 14], [30, 21], [60, 27], [90, 30], [120, 28]],
  glute: [[0, 75], [45, 58], [90, 38], [130, 28]],
};
const curve = (c, x) => { if (x <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (x <= c[i][0]) { const [a, b] = [c[i - 1], c[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return c[c.length - 1][1]; };
const deg = (a, b) => a.angleTo(b) * 180 / Math.PI;

// Anteile am Körpergewicht (Dempster, nach Winter), beide Seiten zusammen: [Anteil, Punkt]
function masses(P) {
  const mid = v => v.clone().setX(0), mix = (a, b, t) => a.clone().lerp(b, t);
  return [[0.081, P.head], [0.497, mix(mid(P.hip), P.neck, 0.45)], [0.056, mix(P.gh, P.el, 0.44)], [0.044, mix(P.el, P.wr, 0.5)], [0.2, mix(P.hip, P.kn, 0.433)]];
}

// Gelenk, Last und Muskelansatz je Übung (Schlüssel: levers in motions3d.js). side: in diese Richtung (vom Gelenk aus) läuft die Zuglinie des Muskels
const LEVERS = {
  db_curl: [{ id: 'elbow', joint: 'Ellbogen', the: 'Der Bizeps', c: 'biceps', org: [[157, -82, 1348], 'scap_L'], at: 'el', ins: [222, -82, 1010], bone: 'fore_L', len: 250,
    angle: P => 180 - deg(P.gh.clone().sub(P.el), P.hand.clone().sub(P.el)), side: P => P.gh.clone().sub(P.el).normalize().add(P.hand.clone().sub(P.el).normalize()), along: P => P.gh.clone().sub(P.el), origin: P => P.gh.clone() }],
  lateral_raise: [{ id: 'shoulder', joint: 'Schulter', the: 'Der seitliche Delta', c: 'delta', org: [[173, -61, 1357], 'scap_L'], at: 'gh', ins: [202, -73, 1220], bone: 'hum_L', len: 170,
    angle: P => deg(P.el.clone().sub(P.gh), V([0, 0, -1])), side: P => { const o = P.hand.clone().sub(P.gh); o.z = 0; o.normalize(); return o.multiplyScalar(0.02).add(new T.Vector3(0, 0, 1)).addScaledVector(o, 1); }, along: P => P.gh.clone().sub(P.el) }],
  back_squat: [
    { id: 'knee', joint: 'Knie', the: 'Der Quadrizeps', c: 'patella', org: [[102, -108, 870], 'pelvis'], at: 'kn', body: 5, dir: 1, ins: [79, -103, 355], bone: 'tibia_L', len: 150,
      angle: P => 180 - deg(P.hip.clone().sub(P.kn), P.an.clone().sub(P.kn)), side: () => V([0, -1, 0]), along: P => P.kn.clone().sub(P.an) },
    { id: 'hip', joint: 'Hüfte', the: 'Der große Gesäßmuskel', c: 'glute', org: [[67, -33, 924], 'pelvis'], at: 'hip', body: 4, dir: -1, ins: [107, -70, 690], bone: 'femur_L', len: 260,
      angle: P => 180 - deg(P.neck.clone().sub(P.hip).setX(0), P.kn.clone().sub(P.hip).setX(0)), side: () => V([0, 1, 0]), along: P => P.hip.clone().sub(P.kn) }],
};

function points(J, sol) {
  const p = (k, b) => V(J[k]).applyMatrix4(sol.M[b]);
  return { gh: p('gh_L', 'hum_L'), el: p('el_L', 'hum_L'), wr: p('wr_L', 'hand_L'), hand: sol.hands.L.clone(), hip: p('hip_L', 'femur_L'), kn: p('kn_L', 'femur_L'), an: p('an_L', 'tibia_L'), neck: p('npiv', 'thorax'), head: p('hpiv', 'head'),
    bar: sol.hands.L.clone().add(sol.hands.R).multiplyScalar(0.5) };
}

// kg: Hantel (Langhantel gesamt bzw. je Kurzhantel), body: Körpergewicht
function compute(d, J, sol, kg, body) {
  const P = points(J, sol), O = P[d.at];
  let load, w = kg, off; // off: waagrechter Weg vom Gelenk zur Wirkungslinie
  if (d.body) {
    let m = kg, y = P.bar.y * kg;
    for (const [f, q] of masses(P).slice(0, d.body)) { m += f * body; y += q.y * f * body; }
    load = new T.Vector3(O.x, y / m, P.bar.z); w = m / 2; // je Bein die Hälfte
    off = new T.Vector3(0, y / m - O.y, 0);
  } else { load = P.hand; off = load.clone().sub(O); off.z = 0; }
  const lever = off.length(), signed = d.dir ? off.y * d.dir : lever;
  const foot = O.clone().add(off), torque = Math.max(0, signed) / 1000 * w * G;
  // Zuglinie: geht durch den Muskelansatz und läuft im Abstand k am Gelenk vorbei
  const k0 = curve(ARMS[d.c], d.angle(P)), I = V(d.ins).applyMatrix4(sol.M[d.bone]), A = I.clone(), U = V(d.org[0]).applyMatrix4(sol.M[d.org[1]]);
  const s = d.side(P), al = d.along(P), n = d.body ? new T.Vector3(1, 0, 0) : new T.Vector3().crossVectors(al, s).normalize();
  I.addScaledVector(n, -I.clone().sub(O).dot(n)); // in die Ebene der Bewegung
  const v = I.clone().sub(O), r = v.length(), kt = Math.min(k0, r * 0.97), a = Math.acos(kt / r), su = s.clone().normalize();
  const cand = [a, -a].map(x => v.clone().applyAxisAngle(n, x).multiplyScalar(kt / r)).sort((x, y) => y.clone().normalize().dot(su) - x.clone().normalize().dot(su));
  const dir = O.clone().add(cand[0]).sub(I); if (dir.lengthSq() < 1) dir.copy(al); dir.normalize();
  // Ab etwa 50° liegt der Muskel nicht mehr am Knochen an: dann zählt die gerade Linie zu seinem Ursprung
  if (d.origin) { const g = d.origin(P).sub(I); g.addScaledVector(n, -g.dot(n)).normalize(); const t = Math.max(0, Math.min(1, (d.angle(P) - 45) / 35)); dir.lerp(g, t * t * (3 - 2 * t)).normalize(); }
  const F = I.clone().addScaledVector(dir, O.clone().sub(I).dot(dir)), k = F.distanceTo(O);
  return { O, load, foot, lever, signed, w, torque, A, U, k, F, I, E: I.clone().addScaledVector(dir, d.len), force: torque / (k / 1000), angle: d.angle(P) };
}

// ---------- Anzeige ----------
const VS = 'varying vec3 n; varying vec3 v; void main(){ n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); v=p.xyz; gl_Position=projectionMatrix*p; }';
const FLAT = 'uniform vec3 c; uniform float a; void main(){ gl_FragColor=vec4(c,a); }';
const GLOW = 'uniform vec3 c; uniform float a; varying vec3 n; varying vec3 v; void main(){ float k=max(dot(normalize(n),normalize(-v)),0.); gl_FragColor=vec4(c,a*k*k*k); }';
const COLORS = { load: '#fbc92f', force: '#6fd3f0', joint: '#ff4f6d' };
const rgb = h => new T.Color(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));

function makeOverlay(scene) {
  const cyl = new T.CylinderGeometry(1, 1, 1, 16), cone = new T.CylinderGeometry(0, 1, 1, 24), sph = new T.SphereGeometry(1, 24, 16), Y = new T.Vector3(0, 1, 0);
  const mats = [], all = [];
  const mk = (g, col, a = 1, fs = FLAT, order = 30) => { const mt = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, transparent: true, depthTest: false, depthWrite: false, uniforms: { c: { value: rgb(col) }, a: { value: a } } }); mats.push(mt); const m = new T.Mesh(g, mt); m.frustumCulled = false; m.renderOrder = order; scene.add(m); all.push(m); return m; };
  const L = COLORS.load, F = COLORS.force, D = '#141416';
  const o = { glow: mk(sph, COLORS.joint, 0.8, GLOW, 20), dash: Array.from({ length: 24 }, () => mk(cyl, '#ffffff', 0.9, FLAT, 21)), loadTip: mk(cone, '#ffffff', 0.95, FLAT, 21), pull: mk(cyl, F, 0.75, FLAT, 21), pullTip: mk(cone, F, 0.95, FLAT, 21),
    lRim: mk(cyl, D, 0.8, FLAT, 24), l: mk(cyl, L, 1, FLAT, 25), q1: mk(cyl, L, 1, FLAT, 25), q2: mk(cyl, L, 1, FLAT, 25), fRim: mk(cyl, D, 0.8, FLAT, 26), f: mk(cyl, F, 1, FLAT, 27), dotRim: mk(sph, D, 0.9, FLAT, 28), dot: mk(sph, '#ffffff', 1, FLAT, 29) };
  const seg = (m, a, b, r) => { const d = b.clone().sub(a), l = d.length(); m.visible = l > 0.5; if (!m.visible) return; m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(r, l, r); m.quaternion.setFromUnitVectors(Y, d.multiplyScalar(1 / l)); };
  const tip = (m, at, dir, r) => { m.visible = true; m.position.copy(at); m.scale.set(r, r * 2.4, r); m.quaternion.setFromUnitVectors(Y, dir); };
  let R = null;
  return {
    set(res, rel) { R = { ...res, rel }; },
    // s: Strichstärke, für die Lupe feiner
    draw(on, s) {
      for (const m of all) m.visible = on && !!R; if (!on || !R) return;
      const { O, load, foot, F: K, I, E, rel, signed } = R, r = 7 * s, down = new T.Vector3(0, 0, -1), works = signed > 0;
      const z1 = Math.max(O.z, load.z) + 30, z0 = Math.min(O.z, load.z) - 170, at = z => foot.clone().setZ(z);
      o.dash.forEach((m, i) => { const h = (z1 - z0) / 24; seg(m, at(z1 - i * h), at(z1 - (i + 0.6) * h), r * 0.5); }); tip(o.loadTip, at(z0), down, r * 2.2);
      seg(o.lRim, O, foot, r * 1.7); seg(o.l, O, foot, r);
      const c = O.clone().sub(foot), q = Math.min(26 * Math.sqrt(s), c.length() * 0.5); c.normalize().multiplyScalar(q);
      seg(o.q1, foot.clone().add(c), foot.clone().add(c).setZ(foot.z - q), r * 0.4); seg(o.q2, foot.clone().add(c).setZ(foot.z - q), foot.clone().setZ(foot.z - q), r * 0.4);
      const dir = E.clone().sub(I).normalize();
      if (works) { seg(o.pull, I, E, r * 0.5); tip(o.pullTip, E, dir, r * 2.2); seg(o.fRim, O, K, r * 1.7); seg(o.f, O, K, r); }
      else for (const m of [o.pull, o.pullTip, o.fRim, o.f]) m.visible = false;
      o.glow.position.copy(O); o.glow.scale.setScalar(30 + 75 * rel); o.glow.material.uniforms.a.value = 0.15 + 0.8 * rel;
      o.dotRim.position.copy(O); o.dotRim.scale.setScalar(r * 1.7); o.dot.position.copy(O); o.dot.scale.setScalar(r * 1.15);
    },
    dispose() { for (const m of all) scene.remove(m); for (const m of mats) m.dispose(); cyl.dispose(); cone.dispose(); sph.dispose(); },
  };
}

const de = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
// Blickwinkel, aus dem man die Hebel sieht, Startgewicht ohne Angabe und Art des Gewichts
const SHOW = { db_curl: { view: 78, kg: 10, what: 'je Hantel' }, lateral_raise: { view: 176, kg: 6, what: 'je Hantel' }, back_squat: { view: 92, kg: 60, what: 'auf der Stange' } };
const N = 60;

// Einblenden in der Übungsansicht. opts: { kg, body } aus Plan und Profil. seek(t): Stelle der Bewegung anfahren
export function mountLevers({ el, stage, sc, key, J, opts, seek }) {
  const list = LEVERS[key], show = SHOW[key], ov = makeOverlay(sc.scene), zoom = new T.PerspectiveCamera(9, 1, 10, 40000);
  const kg = opts.kg || show.kg, body = opts.body || 75;
  const sols = Array.from({ length: N + 1 }, (_, i) => sc.pose(i / N).sol);
  let ji = 0, peak = 1, y = () => 0, on = false, said = '', nums = '';
  const layer = document.createElement('div'); layer.className = 'lv-layer'; layer.hidden = true;
  layer.innerHTML = '<div class="lv-lens"><span></span></div><div class="lv-tag lv-l"></div><div class="lv-tag lv-f"></div><div class="lv-pt">U</div><div class="lv-pt lv-a">A</div>';
  stage.append(layer);
  const [lens, tl, tf, pU, pA] = layer.children, panel = el.querySelector('.lever'), say = el.querySelector('.lv-say');
  panel.innerHTML = `${list.length > 1 ? `<div class="lv-joints">${list.map((d, i) => `<button data-j="${i}">${d.joint}</button>`).join('')}</div>` : ''}
    <div class="lv-plot"><svg aria-hidden="true"></svg><input type="range" min="0" max="1000" value="0" aria-label="Stelle der Bewegung"></div>
    <div class="lv-cap"><span>Drehmoment über eine Wiederholung</span><span></span></div>
    <div class="lv-nums"></div>`;
  const svg = panel.querySelector('svg'), range = panel.querySelector('input'), cap = panel.querySelector('.lv-cap').lastChild, out = panel.querySelector('.lv-nums');
  const calc = sol => compute(list[ji], J, sol, kg, body);
  function plot() {
    const tq = sols.map(s => calc(s).torque), w = svg.clientWidth || 300, h = 64; peak = Math.max(...tq, 1);
    y = v => h - 1 - v / peak * (h - 10);
    const line = tq.map((v, i) => `${i ? 'L' : 'M'}${(i / N * w).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    svg.innerHTML = `<path class="fill" d="${line}L${w} ${h}L0 ${h}Z"/><path class="line" d="${line}"/><line y1="0" y2="${h}"/><circle r="5"/>`;
    cap.textContent = `höchstens ${de(peak)} Nm`;
    panel.querySelectorAll('[data-j]').forEach((b, i) => { b.classList.toggle('on', i === ji); b.setAttribute('aria-pressed', i === ji); });
    lens.firstChild.textContent = `Lupe: ${list[ji].joint}`; lens.classList.toggle('left', list[ji].id === 'hip');
  }
  panel.addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (b) { ji = +b.dataset.j; plot(); } });
  range.addEventListener('input', () => seek(Math.min(0.9999, range.value / 1000)));
  const ro = new ResizeObserver(() => { if (on) plot(); }); ro.observe(panel);
  const at = (m, x, y1) => { m.style.transform = `translate(${x}px,${y1}px)`; }, v3 = new T.Vector3();

  function render(R, cam, sol, t) {
    const W = stage.clientWidth, H = stage.clientHeight, c = calc(sol), d = list[ji], works = c.signed > 0, left = d.id === 'hip';
    const size = Math.round(Math.min(150, W * 0.3, H * 0.36)), up = 58; // Lupe über den Knöpfen
    cam.updateMatrixWorld(); ov.set(c, Math.min(1, c.torque / peak));
    ov.draw(true, 1); R.setViewport(0, 0, W, H); R.render(sc.scene, cam);
    zoom.position.copy(cam.position).sub(c.O).setLength(1900).add(c.O); zoom.up.set(0, 0, 1); zoom.lookAt(c.O);
    ov.draw(true, 0.38);
    const x = left ? 7 : W - size - 7;
    R.setScissorTest(true); R.setScissor(x, up, size, size); R.setViewport(x, up, size, size); R.render(sc.scene, zoom); R.setScissorTest(false); R.setViewport(0, 0, W, H);
    lens.style.width = lens.style.height = size + 'px';
    // Beschriftung: nicht aus dem Bild, nicht unter die Lupe, Lastarm nicht auf den Ansatz
    const scr = v => { v3.copy(v).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };
    const put = (m, px, py) => { const w = m.offsetWidth; py = Math.max(4, Math.min(H - 80, py)); px = Math.max(4, Math.min(W - w - 4, px)); if (py > H - up - size - 40) px = left ? Math.max(px, size + 14) : Math.min(px, W - size - 14 - w); at(m, px, py); };
    tl.textContent = `Lastarm ${de(c.lever / 10)} cm`; tf.textContent = `Kraftarm ${de(c.k / 10, 1)} cm`; tf.hidden = !works;
    const o = scr(c.O), f = scr(c.foot), u = scr(c.U), i = scr(c.A), n = Math.hypot(i[0] - u[0], i[1] - u[1]) || 1, a = [i[0] + (i[0] - u[0]) / n * 14, i[1] + (i[1] - u[1]) / n * 14];
    const lx = (o[0] + f[0]) / 2 - tl.offsetWidth / 2, hit = a[0] > lx - 12 && a[0] < lx + tl.offsetWidth + 12 && a[1] > o[1] && a[1] < o[1] + 44;
    put(tl, lx, !hit ? o[1] + 12 : a[1] + 12 < H - 80 ? a[1] + 12 : Math.min(o[1], u[1]) - 36);
    if (works) put(tf, f[0] < o[0] ? o[0] + 14 : o[0] - tf.offsetWidth - 14, o[1] - 30);
    at(pU, ...u); at(pA, ...a);
    const [ln, dot] = svg.querySelectorAll('line, circle'), px = t * svg.clientWidth;
    ln.setAttribute('x1', px); ln.setAttribute('x2', px); dot.setAttribute('cx', px); dot.setAttribute('cy', y(c.torque));
    if (document.activeElement !== range || Math.abs(range.value / 1000 - t) > 0.002) range.value = t * 1000;
    const html = [['l', 'Lastarm', `${de(c.lever / 10)} cm`], ['f', 'Kraftarm', works ? `${de(c.k / 10, 1)} cm` : '–'], ['m', 'Drehmoment', `${de(c.torque)} Nm`]].map(([k, name, v]) => `<div><b>${v}</b><span><i class="lv-${k}"></i>${name}</span></div>`).join('');
    if (html !== nums) out.innerHTML = nums = html;
    const F = c.force / G, round = F < 100 ? Math.round(F / 5) * 5 : Math.round(F / 10) * 10;
    const text = (works ? `${d.the} müsste hier mit rund ${de(round)} kg ziehen.` : `Die Last liegt hier hinter dem Gelenk und streckt die ${d.joint} von selbst.`)
      + ` Gerechnet mit ${de(kg, kg % 1 ? 1 : 0)} kg ${show.what}${d.body ? ` und ${de(body)} kg Körpergewicht` : ''}, ohne Schwung und als würde der Muskel allein arbeiten. Kraftarme sind Näherungen. U: Ursprung, A: Ansatz.`;
    if (text !== said) say.textContent = said = text;
  }
  function toggle(v) { on = v; layer.hidden = panel.hidden = say.hidden = !v; if (v) plot(); else ov.draw(false); }
  return { render, toggle, view: show.view * Math.PI / 180, dispose() { ro.disconnect(); ov.dispose(); } };
}

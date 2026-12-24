// Last- und Kraftarm im 3D-Modell: Anzeige. Gerechnet wird in hebel-werte.js.
import * as T from './vendor/three.min.js';
import { LEVERS, setup, compute, names, resistance, heavy, explain } from './hebel-werte.js';

const G = 9.81;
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
      const { O, app, dir: ld, foot, F: K, I, E, rel, signed } = R, r = 7 * s, works = signed > 0;
      // Kraftlinie: vom Angriffspunkt bis über den Fußpunkt des Lastarms hinaus
      const ta = app.clone().sub(foot).dot(ld), t0 = Math.min(0, ta) - 30, t1 = Math.max(0, ta) + 170, at = t => foot.clone().addScaledVector(ld, t);
      o.dash.forEach((m, i) => { const h = (t1 - t0) / 24; seg(m, at(t0 + i * h), at(t0 + (i + 0.6) * h), r * 0.5); }); tip(o.loadTip, at(t1), ld, r * 2.2);
      seg(o.lRim, O, foot, r * 1.7); seg(o.l, O, foot, r);
      const c = O.clone().sub(foot), q = Math.min(26 * Math.sqrt(s), c.length() * 0.5); c.normalize().multiplyScalar(q);
      const q1 = foot.clone().add(c), q2 = q1.clone().addScaledVector(ld, q); seg(o.q1, q1, q2, r * 0.4); seg(o.q2, q2, foot.clone().addScaledVector(ld, q), r * 0.4);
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
const N = 60;

const BEHIND = ['rearDelt', 'lats', 'spine', 'glutes', 'cuff'];

// Einblenden in der Übungsansicht. Im Mittelpunkt steht die Form der Widerstandskurve, denn Längen und Nm sind bei jedem Körper anders.
// opts: { kg, body, nums } aus Plan, Profil und Einstellungen, nums: cm und Nm dazu. seek(t): Stelle der Bewegung anfahren.
// look({ az, el }): Blickwinkel setzen, az fehlt, wenn die Hebel am besten von oben zu sehen sind
export function mountLevers({ el, stage, sc, key, J, opts, seek, look }) {
  const entry = LEVERS[key], list = entry.list.map(d => ({ ...d, ...names(d) })), ov = makeOverlay(sc.scene), zoom = new T.PerspectiveCamera(9, 1, 10, 40000);
  const kg = entry.what ? opts.kg || entry.kg || 0 : 0, body = opts.body || 75;
  const sols = Array.from({ length: N + 1 }, (_, i) => sc.pose(Math.min(i / N, 0.9999)).sol), set = setup(entry, J, sols, kg, body);
  let ji = 0, peak = 1, res = null, y = () => 0, on = false, left = false, said = '', nums = '', mean = null;
  const layer = document.createElement('div'); layer.className = 'lv-layer'; layer.hidden = true;
  layer.innerHTML = '<div class="lv-lens"><span></span></div><div class="lv-tag lv-l"></div><div class="lv-tag lv-f"></div><div class="lv-pt">U</div><div class="lv-pt lv-a">A</div>';
  stage.append(layer);
  const [lens, tl, tf, pU, pA] = layer.children, panel = el.querySelector('.lever'), say = el.querySelector('.lv-say');
  panel.innerHTML = `${list.length > 1 ? `<div class="lv-joints">${list.map((d, i) => `<button data-j="${i}">${d.joint}</button>`).join('')}</div>` : ''}
    <div class="lv-title"><b>Widerstandskurve</b><span></span></div>
    <div class="lv-plot"><svg aria-hidden="true"></svg><input type="range" min="0" max="1000" value="0" aria-label="Stelle der Bewegung"></div>
    <div class="lv-cap"><span></span><span></span></div>
    <div class="lv-nums"${opts.nums ? '' : ' hidden'}></div>
    <p class="lv-where"></p><p class="lv-tip"></p>`;
  const svg = panel.querySelector('svg'), range = panel.querySelector('input'), cap = panel.querySelector('.lv-cap').children, title = panel.querySelector('.lv-title span'), where = panel.querySelector('.lv-where'), tip = panel.querySelector('.lv-tip'), out = panel.querySelector('.lv-nums');
  const calc = sol => compute(entry, ji, J, sol, set);
  function plot() {
    const all = sols.map(calc), w = svg.clientWidth || 300, h = 92; res = resistance(entry, ji, J, sols, set); peak = res.peak;
    mean = all.reduce((a, c) => a.add(c.O).add(c.foot).add(c.U), new T.Vector3()).multiplyScalar(1 / 3 / all.length);
    const tq = res.tq, M = tq.length - 1, px = i => (i / M * w).toFixed(1), path = (i0, i1) => tq.slice(i0, i1 + 1).map((v, i) => `${i ? 'L' : 'M'}${px(i0 + i)} ${y(v).toFixed(1)}`).join('');
    y = v => h - 1 - v * (h - 10);
    const [i0, i1] = heavy(tq); // hervorgehoben, nur wenn sich die Kurve überhaupt ändert
    const zone = Math.min(...tq) < 0.85;
    svg.innerHTML = `<path class="fill" d="${path(0, M)}L${w} ${h}L0 ${h}Z"/>${zone ? `<path class="hard" d="${path(i0, i1)}L${px(i1)} ${h}L${px(i0)} ${h}Z"/>` : ''}<path class="line" d="${path(0, M)}"/><line y1="0" y2="${h}"/><circle r="5"/>`;
    title.textContent = opts.nums ? `höchstens ${de(peak)} Nm` : ''; cap[0].textContent = res.hold ? 'Anfang' : 'Muskel lang'; cap[1].textContent = res.hold ? 'Ende' : 'Muskel kurz';
    const ex = explain(key, res); where.textContent = ex.where; tip.textContent = [ex.cam, ex.tip].filter(Boolean).join(' ');
    panel.querySelectorAll('[data-j]').forEach((b, i) => { b.classList.toggle('on', i === ji); b.setAttribute('aria-pressed', i === ji); });
    lens.firstChild.textContent = `Lupe: ${list[ji].joint.replace('Unterer ', '')}`;
  }
  // Hebel sind nur quer zur Drehachse in voller Länge zu sehen: entlang der Achse schauen, bei seitlicher Achse von der arbeitenden Seite
  function face() {
    const n = new T.Vector3(); for (const c of sols.map(calc)) n.addScaledVector(c.n, c.torque + 0.01); n.normalize();
    const d = list[ji], side = entry.side === 'R' ? -1 : 1;
    const flip = Math.abs(n.z) > 0.6 ? n.z < 0 : Math.abs(n.x) > 0.5 ? n.x * side < 0 : BEHIND.includes(d.m) ? n.y < 0 : n.y > 0;
    if (flip) n.negate();
    look({ az: Math.hypot(n.x, n.y) > 0.4 ? Math.atan2(n.x, n.y) : null, el: Math.max(0.1, Math.min(0.95, Math.asin(n.z))) });
  }
  panel.addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (b) { ji = +b.dataset.j; plot(); face(); } });
  range.addEventListener('input', () => seek(Math.min(0.9999, res.time(range.value / 1000))));
  const ro = new ResizeObserver(() => { if (on) plot(); }); ro.observe(panel);
  const at = (m, x, y1) => { m.style.transform = `translate(${x}px,${y1}px)`; }, v3 = new T.Vector3();

  function render(R, cam, sol, t) {
    const W = stage.clientWidth, H = stage.clientHeight, c = calc(sol), d = list[ji], works = c.signed > 0;
    const scr = v => { v3.copy(v).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };
    const size = Math.round(Math.min(150, W * 0.3, H * 0.36)), up = 58; // Lupe über den Knöpfen
    cam.updateMatrixWorld(); ov.set(c, Math.min(1, c.torque / peak));
    ov.draw(true, 1); R.setViewport(0, 0, W, H); R.render(sc.scene, cam);
    zoom.position.copy(cam.position).sub(c.O).setLength(1900).add(c.O); zoom.up.set(0, 0, 1); zoom.lookAt(c.O);
    ov.draw(true, 0.38);
    const mx = scr(mean)[0] / W; if (Math.abs(mx - 0.5) > 0.03) left = mx > 0.5; // Lupe auf die Seite, auf der die Hebel nicht liegen
    lens.classList.toggle('left', left);
    const x = left ? 7 : W - size - 7;
    R.setScissorTest(true); R.setScissor(x, up, size, size); R.setViewport(x, up, size, size); R.render(sc.scene, zoom); R.setScissorTest(false); R.setViewport(0, 0, W, H);
    lens.style.width = lens.style.height = size + 'px';
    // Beschriftung: nicht aus dem Bild, nicht unter die Lupe, nicht auf Ansatz oder Ursprung
    tl.textContent = opts.nums ? `Lastarm ${de(c.lever / 10)} cm` : 'Lastarm'; tf.textContent = opts.nums ? `Kraftarm ${de(c.k / 10, 1)} cm` : 'Kraftarm'; tf.hidden = !works;
    const o = scr(c.O), f = scr(c.foot), u = scr(c.U), i = scr(c.A), n = Math.hypot(i[0] - u[0], i[1] - u[1]) || 1, a = [i[0] + (i[0] - u[0]) / n * 14, i[1] + (i[1] - u[1]) / n * 14];
    const taken = [u, a].map(p => [p[0] - 11, p[1] - 11, 22, 22]), hit = (b, l) => l.some(q => b[0] < q[0] + q[2] && q[0] < b[0] + b[2] && b[1] < q[1] + q[3] && q[1] < b[1] + b[3]);
    const put = (m, spots) => {
      const w = m.offsetWidth, h = m.offsetHeight;
      const fit = spots.map(([px, py]) => { py = Math.max(4, Math.min(H - 80, py - h / 2)); px = Math.max(4, Math.min(W - w - 4, px - w / 2)); if (py > H - up - size - 40) px = left ? Math.max(px, size + 14) : Math.min(px, W - size - 14 - w); return [px, py, w, h]; });
      const b = fit.find(q => !hit(q, taken)) || fit[0]; taken.push(b); at(m, b[0], b[1]);
    };
    // Lastarm neben die Mitte der gelben Linie, Kraftarm auf die Gegenseite des Gelenks
    const lx = f[0] - o[0], ly = f[1] - o[1], ln = Math.hypot(lx, ly) || 1, s = lx < 0 ? -1 : 1, nx = -ly / ln * s, ny = lx / ln * s, mid = [(o[0] + f[0]) / 2, (o[1] + f[1]) / 2];
    const by = (p, q, w) => [p[0] + nx * (q + Math.sign(q) * Math.abs(nx) * w / 2), p[1] + ny * q];
    put(tl, [24, -24, 48, -48, 72, -72, 96, -96].map(q => by(mid, q, tl.offsetWidth)));
    if (works) { const w = tf.offsetWidth / 2 + 14, sd = lx < 0 ? 1 : -1; put(tf, [[sd, -18], [sd, 18], [sd, -44], [sd, 44], [-sd, -44], [-sd, 44], [sd, -70], [sd, 70], [sd, -96], [sd, -122]].map(([q, dy]) => [o[0] + q * w, o[1] + dy])); }
    at(pU, ...u); at(pA, ...a);
    const [ln0, dot] = svg.querySelectorAll('line, circle'), q = t * N, x0 = res.at(Math.floor(q)), xt = x0 + (res.at(Math.min(N, Math.ceil(q))) - x0) * (q % 1), M = res.tq.length - 1, i0 = Math.floor(xt * M), v = res.tq[i0] + ((res.tq[i0 + 1] ?? res.tq[i0]) - res.tq[i0]) * (xt * M - i0), px = xt * svg.clientWidth;
    ln0.setAttribute('x1', px); ln0.setAttribute('x2', px); dot.setAttribute('cx', px); dot.setAttribute('cy', y(v));
    if (document.activeElement !== range || Math.abs(range.value / 1000 - xt) > 0.02) range.value = xt * 1000;
    if (opts.nums) numbers(c, works);
    const text = opts.nums ? numText(c, works, d) : 'Gelb: Lastarm, der Abstand der Last vom Gelenk. Blau: Kraftarm, der Abstand des Muskelzugs vom Gelenk. Je länger der Lastarm, desto schwerer. Deine genauen Maße weichen ab, die Form der Kurve bleibt ähnlich. U: Ursprung, A: Ansatz.';
    if (text !== said) say.textContent = said = text;
  }
  function numbers(c, works) {
    const html = [['l', 'Lastarm', `${de(c.lever / 10)} cm`], ['f', 'Kraftarm', works ? `${de(c.k / 10, 1)} cm` : '–'], ['m', 'Drehmoment', `${de(c.torque)} Nm`]].map(([k, name, v]) => `<div><b>${v}</b><span><i class="lv-${k}"></i>${name}</span></div>`).join('');
    if (html !== nums) out.innerHTML = nums = html;
  }
  function numText(c, works, d) {
    const F = c.force / G, round = F < 100 ? Math.round(F / 5) * 5 : Math.round(F / 10) * 10;
    const load = [kg && `${de(kg, kg % 1 ? 1 : 0)} kg ${entry.what}`, entry.band && `einem angenommenen Bandzug von höchstens ${entry.band} kg`, entry.b && `${de(body)} kg Körpergewicht`].filter(Boolean).join(' und ');
    return (works ? `${d.the} müsste hier mit rund ${de(round)} kg ziehen.` : 'Die Last zieht hier auf der anderen Seite am Gelenk vorbei, der Muskel hat gerade nichts zu halten.')
      + (c.support ? ' Weiße Linie: Gegenkraft von Boden, Griff oder Wand.' : '')
      + ` Gerechnet mit ${load}, ohne Schwung und als würde der Muskel allein arbeiten. Kraftarme sind Näherungen. U: Ursprung, A: Ansatz.`;
  }
  function toggle(v) { on = v; layer.hidden = panel.hidden = say.hidden = !v; if (v) { plot(); face(); } else ov.draw(false); }
  return { render, toggle, dispose() { ro.disconnect(); ov.dispose(); } };
}

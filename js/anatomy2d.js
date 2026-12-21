// 2D-Anatomie in Seitenansicht: einzeln gezeichnete Muskeln mit Faserverlauf, Sehnen und Knochenpunkten.
// Jeder Muskel ist ein "Band" aus Stützpunkten. Jeder Stützpunkt hängt an einem Körpersegment
// (Oberschenkel, Rumpf, Oberarm …), deshalb dehnen und biegen sich Muskeln über Gelenke hinweg mit.
// Die Gelenkpositionen kommen aus motions.js (dieselbe Technik wie bei der 3D-Figur).

// Punkt: [Segment, s (0..1 entlang des Segments), t (Meter, + = vorne), Breite vorne, Breite hinten]
// Segmente: lo = Becken→Brustwirbel, up = Brustwirbel→Halsansatz, hd = Halsansatz→Kopf,
//           th = Oberschenkel, sh = Unterschenkel, ua = Oberarm, fa = Unterarm
const BASE_LEG = [
  { m: 'base', p: [['lo', -0.05, -0.01, 0.07, 0.09], ['th', 0.3, 0.0, 0.075, 0.075], ['th', 0.85, 0.005, 0.058, 0.052], ['th', 1.0, 0.005, 0.048, 0.045]] },
  { m: 'base', p: [['sh', 0.0, 0.0, 0.048, 0.05], ['sh', 0.25, -0.008, 0.045, 0.075], ['sh', 0.7, 0.0, 0.032, 0.04], ['sh', 1.0, 0.0, 0.025, 0.03]] },
];
const BASE_ARM = [
  { m: 'base', p: [['ua', -0.08, 0.0, 0.05, 0.05], ['ua', 0.5, 0.0, 0.047, 0.05], ['ua', 1.0, 0.0, 0.036, 0.036]] },
  { m: 'base', p: [['fa', 0.0, 0.0, 0.04, 0.036], ['fa', 0.4, 0.0, 0.036, 0.03], ['fa', 1.0, 0.0, 0.022, 0.022]] },
];
const BASE_TORSO = [
  { m: 'base', p: [['lo', -0.15, 0.0, 0.08, 0.09], ['lo', 0.5, 0.005, 0.098, 0.1], ['up', 0.2, 0.01, 0.115, 0.105], ['up', 0.75, 0.0, 0.12, 0.1], ['up', 1.05, -0.01, 0.06, 0.07]] },
  { m: 'base', p: [['up', 0.95, -0.01, 0.05, 0.06], ['hd', 0.6, -0.01, 0.045, 0.05]] },
];
const LEG = [
  // Gesäß (mittlerer, dann großer Gesäßmuskel)
  { m: 'glutes', p: [['lo', 0.38, -0.01, 0.03, 0.03], ['lo', 0.18, -0.025, 0.045, 0.04], ['th', 0.06, -0.01, 0.025, 0.02], ['th', 0.16, 0.0, 0.008, 0.008]], ten: [0, 0.85] },
  { m: 'tfl', p: [['lo', 0.28, 0.065, 0.012, 0.012], ['lo', 0.08, 0.05, 0.022, 0.02], ['th', 0.22, 0.02, 0.01, 0.01]], ten: [0, 0.8] },
  { m: 'glutes', p: [['lo', 0.36, -0.075, 0.025, 0.02], ['lo', 0.16, -0.1, 0.05, 0.035], ['lo', -0.04, -0.09, 0.05, 0.05], ['th', 0.12, -0.04, 0.04, 0.03], ['th', 0.26, -0.01, 0.01, 0.01]], ten: [0, 0.9] },
  // Oberschenkel
  { m: 'hamstrings', p: [['lo', -0.12, -0.06, 0.012, 0.012], ['th', 0.18, -0.05, 0.028, 0.03], ['th', 0.5, -0.045, 0.034, 0.032], ['th', 0.82, -0.04, 0.022, 0.02], ['sh', 0.07, -0.03, 0.008, 0.008]], ten: [0.08, 0.86] },
  { m: 'quads', p: [['th', 0.1, 0.01, 0.03, 0.03], ['th', 0.42, 0.012, 0.05, 0.045], ['th', 0.75, 0.015, 0.045, 0.035], ['th', 0.97, 0.03, 0.018, 0.015]], ten: [0, 0.9] },
  { m: 'quads', p: [['lo', -0.02, 0.07, 0.008, 0.008], ['th', 0.12, 0.06, 0.018, 0.015], ['th', 0.45, 0.062, 0.024, 0.02], ['th', 0.82, 0.055, 0.016, 0.015], ['th', 0.98, 0.05, 0.01, 0.01]], ten: [0.1, 0.88] },
  { m: 'tendon', p: [['lo', 0.05, 0.005, 0.005, 0.005], ['th', 0.35, -0.014, 0.004, 0.004], ['th', 0.95, -0.006, 0.006, 0.006], ['sh', 0.07, 0.008, 0.005, 0.005]] },
  // Unterschenkel
  { m: 'calves', p: [['sh', 0.25, -0.025, 0.015, 0.02], ['sh', 0.55, -0.03, 0.022, 0.024], ['sh', 0.82, -0.03, 0.01, 0.012]], ten: [0, 0.9] },
  { m: 'other', p: [['sh', 0.08, 0.0, 0.014, 0.014], ['sh', 0.5, -0.003, 0.016, 0.014], ['sh', 0.9, -0.008, 0.004, 0.004]], ten: [0, 0.75] },
  { m: 'other', p: [['sh', 0.05, 0.035, 0.014, 0.014], ['sh', 0.35, 0.032, 0.02, 0.018], ['sh', 0.7, 0.03, 0.01, 0.01], ['sh', 0.97, 0.04, 0.003, 0.003]], ten: [0, 0.8] },
  { m: 'calves', p: [['th', 0.9, -0.03, 0.016, 0.012], ['sh', 0.08, -0.042, 0.03, 0.022], ['sh', 0.25, -0.048, 0.034, 0.032], ['sh', 0.48, -0.042, 0.02, 0.024], ['sh', 0.66, -0.038, 0.006, 0.008]], ten: [0.04, 1] },
  { m: 'tendon', p: [['sh', 0.62, -0.04, 0.006, 0.008], ['sh', 0.85, -0.04, 0.006, 0.006], ['sh', 1.02, -0.045, 0.007, 0.007]] },
];
const ARM = [
  { m: 'other', p: [['ua', 0.5, 0.0, 0.012, 0.012], ['ua', 0.88, 0.003, 0.018, 0.018], ['fa', 0.1, 0.006, 0.008, 0.008]], ten: [0, 0.85] },
  { m: 'triceps', p: [['up', 0.98, -0.03, 0.01, 0.01], ['ua', 0.1, -0.028, 0.016, 0.016], ['ua', 0.45, -0.032, 0.022, 0.022], ['ua', 0.82, -0.026, 0.016, 0.016], ['fa', 0.0, -0.024, 0.008, 0.008]], ten: [0.06, 0.82] },
  { m: 'biceps', p: [['ua', 0.12, 0.024, 0.008, 0.008], ['ua', 0.5, 0.026, 0.022, 0.02], ['ua', 0.82, 0.022, 0.012, 0.012], ['fa', 0.1, 0.016, 0.005, 0.005]], ten: [0.12, 0.8] },
  { m: 'forearms', p: [['fa', 0.04, -0.014, 0.014, 0.014], ['fa', 0.4, -0.014, 0.018, 0.016], ['fa', 0.88, -0.01, 0.007, 0.007]], ten: [0, 0.72] },
  { m: 'forearms', p: [['ua', 0.74, 0.012, 0.01, 0.01], ['fa', 0.15, 0.016, 0.025, 0.02], ['fa', 0.5, 0.01, 0.017, 0.017], ['fa', 0.92, 0.004, 0.007, 0.007]], ten: [0, 0.7] },
  // Deltamuskel: hinten, vorne, seitlich obenauf
  { m: 'reardelt', p: [['up', 0.88, -0.055, 0.014, 0.014], ['ua', 0.02, -0.038, 0.02, 0.018], ['ua', 0.28, -0.02, 0.016, 0.014], ['ua', 0.44, -0.004, 0.005, 0.005]], ten: [0, 0.9] },
  { m: 'frontdelt', p: [['up', 0.95, 0.045, 0.014, 0.014], ['ua', 0.04, 0.036, 0.02, 0.02], ['ua', 0.28, 0.02, 0.015, 0.016], ['ua', 0.44, 0.004, 0.005, 0.005]], ten: [0, 0.9] },
  { m: 'sidedelt', p: [['ua', -0.1, 0.0, 0.026, 0.026], ['ua', 0.16, 0.0, 0.03, 0.03], ['ua', 0.46, 0.0, 0.006, 0.006]], ten: [0, 0.9] },
];
const TORSO = [
  { m: 'lowerback', p: [['lo', -0.05, -0.07, 0.018, 0.018], ['lo', 0.5, -0.085, 0.024, 0.018], ['up', 0.05, -0.09, 0.02, 0.016], ['up', 0.55, -0.095, 0.01, 0.01]] },
  { m: 'obliques', p: [['lo', 0.32, 0.025, 0.055, 0.065], ['lo', 0.75, 0.02, 0.07, 0.075], ['up', 0.12, 0.015, 0.075, 0.065], ['up', 0.32, 0.02, 0.055, 0.04]], ten: [0, 1] },
  { m: 'other', p: [['up', 0.28, 0.035, 0.008, 0.008], ['up', 0.3, 0.085, 0.014, 0.014]] },
  { m: 'other', p: [['up', 0.38, 0.03, 0.008, 0.008], ['up', 0.4, 0.085, 0.014, 0.014]] },
  { m: 'other', p: [['up', 0.48, 0.03, 0.008, 0.008], ['up', 0.5, 0.08, 0.012, 0.012]] },
  { m: 'abs', p: [['lo', 0.0, 0.08, 0.008, 0.008], ['lo', 0.45, 0.098, 0.014, 0.014], ['up', 0.0, 0.104, 0.016, 0.016], ['up', 0.32, 0.112, 0.015, 0.015], ['up', 0.48, 0.118, 0.012, 0.012]], bands: [0.42, 0.6, 0.78], ten: [0.06, 1] },
  { m: 'lats', p: [['lo', 0.5, -0.085, 0.025, 0.012], ['up', 0.05, -0.075, 0.045, 0.02], ['up', 0.42, -0.06, 0.05, 0.028], ['up', 0.78, -0.035, 0.025, 0.02], ['ua', 0.14, 0.004, 0.01, 0.01]], ten: [0, 0.9] },
  { m: 'upperback', p: [['up', 0.42, -0.098, 0.01, 0.01], ['up', 0.78, -0.085, 0.03, 0.022], ['up', 1.02, -0.05, 0.03, 0.02], ['ua', -0.04, 0.0, 0.016, 0.016]], ten: [0, 0.92] },
  { m: 'upperback', p: [['up', 0.92, -0.06, 0.02, 0.02], ['hd', 0.35, -0.055, 0.02, 0.018], ['hd', 0.62, -0.065, 0.012, 0.012]], ten: [0, 0.9] },
  { m: 'other', p: [['hd', 0.66, -0.025, 0.009, 0.009], ['hd', 0.3, 0.0, 0.013, 0.013], ['up', 1.0, 0.055, 0.009, 0.009]], ten: [0, 0.9] },
  { m: 'chest', p: [['up', 0.42, 0.1, 0.028, 0.03], ['up', 0.68, 0.112, 0.036, 0.036], ['up', 0.9, 0.08, 0.03, 0.026], ['ua', 0.16, 0.018, 0.012, 0.01]], ten: [0, 0.9] },
];

const COLORS = {
  muscle: ['#d65a4a', '#a8362c', '#661a14'], other: ['#bf4d45', '#8f3029', '#561611'], tendon: '#e6d9bf', bone: '#efe4cc',
  line: 'rgba(30,6,4,.9)', fiberLight: 'rgba(255,220,200,.2)', fiberDark: 'rgba(50,8,6,.25)',
  act: ['#ffc07a', '#f5832e', '#b24d16'], sec: ['#f2946a', '#cc5a3c', '#86301f'],
};

// ---------------------------------------------------------------- Geometrie
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len2 = a => Math.hypot(a[0], a[1]);

function frames(P, proj, k) {
  // k = 0 oder 1 (welche Körperseite)
  const seg = (a, b, front) => {
    const A = proj(a), B = proj(b);
    const d = sub2(B, A), L = len2(d) || 1e-6, u = [d[0] / L, d[1] / L];
    let n = [-u[1], u[0]];
    const f = proj([a[0] + front[0], a[1] + front[1], a[2] + front[2]]);
    const fv = sub2(f, A);
    if (n[0] * fv[0] + n[1] * fv[1] < 0) n = [-n[0], -n[1]];
    return { o: A, u, n, L };
  };
  const neg = v => [-v[0], -v[1], -v[2]];
  return {
    lo: seg(P.P, P.S, P.fwd), up: seg(P.S, P.N, P.fwd), hd: seg(P.N, P.head, P.fwd),
    th: seg(P.hip[k], P.kn[k], P.knPole[k]), sh: seg(P.kn[k], P.an[k], P.knPole[k]),
    ua: seg(P.sh[k], P.el[k], neg(P.elPole[k])), fa: seg(P.el[k], P.wr[k], neg(P.elPole[k])),
  };
}
// Einheit: s läuft in Segmentlänge, t und Breiten in Metern → mit scale in Pixel
const WS = 1.4; // Muskeln kräftiger als die Messwerte (trainierter Körper)
function pt(F, sc, [seg, s, t, wf, wb], ws = WS) {
  const f = F[seg];
  return { c: [f.o[0] + f.u[0] * s * f.L + f.n[0] * t * sc, f.o[1] + f.u[1] * s * f.L + f.n[1] * t * sc], n: f.n, wf: wf * sc * ws, wb: wb * sc * ws };
}
// Catmull-Rom-Unterteilung der Mittellinie samt Breiten
function sample(ps, per = 8) {
  const out = [];
  for (let i = 0; i < ps.length - 1; i++) {
    const p0 = ps[Math.max(0, i - 1)], p1 = ps[i], p2 = ps[i + 1], p3 = ps[Math.min(ps.length - 1, i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      const lin = (a, b) => a + (b - a) * t;
      out.push({ c: [cr(p0.c[0], p1.c[0], p2.c[0], p3.c[0]), cr(p0.c[1], p1.c[1], p2.c[1], p3.c[1])], wf: lin(p1.wf, p2.wf), wb: lin(p1.wb, p2.wb), nn: [lin(p1.n[0], p2.n[0]), lin(p1.n[1], p2.n[1])] });
    }
  }
  const l = ps[ps.length - 1];
  out.push({ c: l.c, wf: l.wf, wb: l.wb, nn: l.n });
  // Normale senkrecht zur Mittellinie, Richtung "vorne" vom Segment übernehmen
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 1)].c, b = out[Math.min(out.length - 1, i + 1)].c;
    const d = sub2(b, a), L = len2(d) || 1;
    let n = [-d[1] / L, d[0] / L];
    if (n[0] * out[i].nn[0] + n[1] * out[i].nn[1] < 0) n = [-n[0], -n[1]];
    out[i].n = n;
  }
  // Enden abrunden
  return out;
}
const edge = (q, k) => [q.c[0] + q.n[0] * (k >= 0 ? q.wf * k : q.wb * k), q.c[1] + q.n[1] * (k >= 0 ? q.wf * k : q.wb * k)];

function ribbonPath(ctx, S, a = 0, b = S.length - 1) {
  ctx.beginPath();
  for (let i = a; i <= b; i++) { const e = edge(S[i], 1); i === a ? ctx.moveTo(e[0], e[1]) : ctx.lineTo(e[0], e[1]); }
  // runde Spitze am Ende
  const end = S[b], dirE = sub2(S[b].c, S[Math.max(a, b - 1)].c), le = len2(dirE) || 1;
  const capE = Math.max(end.wf, end.wb) * 0.9;
  const ee1 = edge(end, -1), ee0 = edge(end, 1);
  ctx.quadraticCurveTo(end.c[0] + dirE[0] / le * capE * 1.4, end.c[1] + dirE[1] / le * capE * 1.4, ee1[0], ee1[1]);
  void ee0;
  for (let i = b - 1; i >= a; i--) { const e = edge(S[i], -1); ctx.lineTo(e[0], e[1]); }
  const st = S[a], dirS = sub2(S[a].c, S[Math.min(b, a + 1)].c), ls = len2(dirS) || 1;
  const capS = Math.max(st.wf, st.wb) * 0.9;
  const s1 = edge(st, 1);
  ctx.quadraticCurveTo(st.c[0] + dirS[0] / ls * capS * 1.4, st.c[1] + dirS[1] / ls * capS * 1.4, s1[0], s1[1]);
  ctx.closePath();
}

const LIGHT = [-0.45, -0.89]; // Licht von oben links
function drawRibbon(ctx, spec, F, sc, lvl, effort) {
  const S = sample(spec.p.map(p => pt(F, sc, p, spec.m === 'base' ? 1.12 : WS)));
  const N = S.length - 1;
  const isT = spec.m === 'tendon';
  if (spec.m === 'base') {
    ctx.save();
    ribbonPath(ctx, S);
    ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = '#120403'; ctx.stroke();
    ctx.fillStyle = '#3a110d'; ctx.fill(); ctx.restore();
    return;
  }
  const [ta, tb] = spec.ten || [0, 1];
  const ia = Math.round(ta * N), ib = Math.round(tb * N);
  ctx.save();
  ctx.lineJoin = 'round';
  // Sehnenanteil
  if (isT || ia > 0 || ib < N) {
    ribbonPath(ctx, S);
    const m = S[Math.round(N / 2)];
    const tg = ctx.createLinearGradient(...edge(m, 1), ...edge(m, -1));
    tg.addColorStop(0, '#f4ead6'); tg.addColorStop(1, '#bfae8e');
    ctx.fillStyle = tg; ctx.fill();
    ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(70,50,35,.7)'; ctx.stroke();
  }
  if (!isT && ib > ia) {
    const a = Math.max(0, ia), b = Math.min(N, ib);
    const mid = S[Math.round((a + b) / 2)];
    const lit = mid.n[0] * LIGHT[0] + mid.n[1] * LIGHT[1] >= 0 ? 1 : -1;
    const g = ctx.createLinearGradient(...edge(mid, lit), ...edge(mid, -lit));
    const pal = lvl === 2 ? COLORS.act : lvl === 1 ? COLORS.sec : spec.m === 'other' ? COLORS.other : COLORS.muscle;
    g.addColorStop(0, pal[0]); g.addColorStop(0.45, pal[1]); g.addColorStop(1, pal[2]);
    if (lvl === 2) { ctx.shadowColor = 'rgba(255,150,60,.85)'; ctx.shadowBlur = 14 * (0.35 + 0.65 * effort); }
    ribbonPath(ctx, S, a, b);
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0;
    // Fasern
    ctx.save(); ribbonPath(ctx, S, a, b); ctx.clip();
    const wmax = Math.max(...S.slice(a, b + 1).map(q => q.wf + q.wb));
    const nf = Math.max(3, Math.round(wmax / 3.2));
    ctx.lineWidth = 0.7;
    for (let f = 1; f < nf; f++) {
      const k = -1 + 2 * f / nf;
      ctx.beginPath();
      for (let i = a; i <= b; i++) { const e = edge(S[i], k); i === a ? ctx.moveTo(e[0], e[1]) : ctx.lineTo(e[0], e[1]); }
      ctx.strokeStyle = f % 2 ? COLORS.fiberLight : COLORS.fiberDark; ctx.stroke();
    }
    // Glanzlicht auf der beleuchteten Seite
    ctx.beginPath();
    for (let i = a; i <= b; i++) { const e = edge(S[i], 0.5 * lit); i === a ? ctx.moveTo(e[0], e[1]) : ctx.lineTo(e[0], e[1]); }
    ctx.strokeStyle = lvl ? 'rgba(255,240,215,.32)' : 'rgba(255,215,195,.14)'; ctx.lineWidth = Math.max(1.5, (lit > 0 ? mid.wf : mid.wb) * 0.45); ctx.lineCap = 'round'; ctx.stroke();
    // Sehnenquerstreifen (z. B. Sixpack)
    for (const q of spec.bands || []) {
      const s = S[Math.round(a + (b - a) * q)];
      const e0 = edge(s, 1.3), e1 = edge(s, -1.3);
      ctx.beginPath(); ctx.moveTo(e0[0], e0[1]); ctx.lineTo(e1[0], e1[1]); ctx.strokeStyle = '#e6d9bf'; ctx.lineWidth = 1.8; ctx.stroke();
    }
    ctx.restore();
    ribbonPath(ctx, S, a, b);
    ctx.lineWidth = 1; ctx.strokeStyle = COLORS.line; ctx.stroke();
  }
  ctx.restore();
}

function bone(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.bone; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(90,70,50,.7)'; ctx.stroke();
}

function drawHead(ctx, F, sc) {
  const f = F.hd;
  const c = [f.o[0] + f.u[0] * f.L, f.o[1] + f.u[1] * f.L];
  const at = (s, t) => [c[0] + f.u[0] * s * sc + f.n[0] * t * sc, c[1] + f.u[1] * s * sc + f.n[1] * t * sc];
  const ang = Math.atan2(f.u[1], f.u[0]) + Math.PI / 2;
  ctx.save();
  ctx.lineJoin = 'round';
  // Schädelprofil: Hinterkopf, Stirn, Nasenbein, Oberkiefer, Kinn, Kieferwinkel
  const prof = [[0.0, -0.085], [0.06, -0.06], [0.095, -0.005], [0.085, 0.05], [0.045, 0.082], [0.022, 0.088], [0.0, 0.098], [-0.03, 0.09], [-0.05, 0.092], [-0.075, 0.084], [-0.105, 0.078], [-0.122, 0.06], [-0.118, 0.03], [-0.09, -0.005], [-0.06, -0.02], [-0.045, -0.06]];
  const pts = prof.map(([s, t]) => at(s, t));
  ctx.beginPath(); ctx.moveTo(...pts[0]);
  for (let i = 1; i <= pts.length; i++) { const p0 = pts[i - 1], p1 = pts[i % pts.length]; ctx.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2); }
  ctx.closePath();
  const g = ctx.createLinearGradient(...at(0.08, 0.06), ...at(-0.08, -0.06));
  g.addColorStop(0, '#f6eddb'); g.addColorStop(1, '#bba98a');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(60,44,30,.85)'; ctx.stroke();
  // Kaumuskel und Schläfenmuskel (Muskelfarbe), Augenhöhle, Jochbogen, Zähne
  ctx.beginPath(); ctx.ellipse(...at(0.02, 0.062), 0.02 * sc, 0.017 * sc, ang, 0, Math.PI * 2); ctx.fillStyle = '#3b2a20'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(...at(-0.005, 0.075)); ctx.lineTo(...at(-0.01, -0.02)); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(230,215,190,.9)'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(...at(-0.06, 0.088)); ctx.lineTo(...at(-0.075, 0.085)); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(60,44,30,.7)'; ctx.stroke();
  ctx.restore();
}

function drawLimbBones(ctx, P, proj, k, sc) {
  const kn = proj(P.kn[k]), an = proj(P.an[k]);
  const F = frames(P, proj, k);
  const pat = pt(F, sc, ['th', 1.0, 0.058, 0, 0]).c;
  bone(ctx, pat[0], pat[1], 0.022 * sc, 0.028 * sc, Math.atan2(F.th.u[1], F.th.u[0]));
  bone(ctx, kn[0], kn[1], 0.03 * sc, 0.03 * sc);
  // Fuß
  const heel = proj(P.feet[k].heel), toe = proj(P.feet[k].toe);
  ctx.beginPath();
  ctx.moveTo(an[0] - (toe[0] - heel[0]) * 0.1, an[1]);
  ctx.quadraticCurveTo(heel[0] - 0.02 * sc * Math.sign(toe[0] - heel[0] || 1), heel[1] - 0.02 * sc, heel[0], heel[1] + 0.01 * sc);
  ctx.lineTo(toe[0], toe[1] + 0.01 * sc);
  ctx.quadraticCurveTo(toe[0], toe[1] - 0.025 * sc, (an[0] + toe[0]) / 2, an[1] + (toe[1] - an[1]) * 0.4 - 0.02 * sc);
  ctx.closePath();
  ctx.fillStyle = COLORS.tendon; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(90,70,50,.7)'; ctx.stroke();
  bone(ctx, an[0], an[1], 0.02 * sc, 0.02 * sc);
}
function drawHand(ctx, P, proj, k, sc) {
  const w = proj(P.wr[k]), h = proj(P.hand[k]);
  bone(ctx, (w[0] + h[0]) / 2, (w[1] + h[1]) / 2, 0.045 * sc, 0.038 * sc, Math.atan2(h[1] - w[1], h[0] - w[0]));
  bone(ctx, w[0], w[1], 0.018 * sc, 0.018 * sc);
}

// ---------------------------------------------------------------- Geräte
function drawProps(ctx, M, P, proj, sc, W, H) {
  const pr = M.props;
  ctx.save();
  const floor = proj([0, 0, 0])[1];
  if (pr.floor) {
    ctx.strokeStyle = 'rgba(227,204,174,.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, floor); ctx.lineTo(W, floor); ctx.stroke();
  }
  ctx.fillStyle = '#2a2724'; ctx.strokeStyle = 'rgba(227,204,174,.55)';
  if (pr.bench) {
    const b = pr.bench;
    const a = proj([0, b.top, b.z0]), c = proj([0, b.top - 0.07, b.z1]);
    ctx.fillRect(Math.min(a[0], c[0]), a[1], Math.abs(c[0] - a[0]), c[1] - a[1]);
    for (const z of [b.z0 + 0.1, b.z1 - 0.1]) { const p = proj([0, b.top - 0.07, z]); ctx.fillRect(p[0] - 0.02 * sc, p[1], 0.04 * sc, floor - p[1]); }
  }
  ctx.restore();
}
function drawPlate(ctx, P, proj, sc, front) {
  if (!P.bar) return;
  const c = proj(P.bar.c);
  ctx.save();
  if (front) {
    // Hantelscheibe vorne: halbtransparent, damit die Figur sichtbar bleibt
    ctx.beginPath(); ctx.arc(c[0], c[1], 0.225 * sc, 0, Math.PI * 2); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(227,204,174,.4)'; ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(c[0], c[1], 0.016 * sc, 0, Math.PI * 2); ctx.fillStyle = '#d6d0c6'; ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- Zeichnen
export function makeAnatomy2D(canvas, M, levels) {
  const ctx = canvas.getContext('2d');
  const off = document.createElement('canvas'), oc = off.getContext('2d');
  // Bildausschnitt über den ganzen Ablauf bestimmen (Seitenansicht: z → rechts, y → oben)
  let box = [1e9, 1e9, -1e9, -1e9];
  for (let i = 0; i <= 24; i++) {
    const P = M.pose(i / 24);
    const pts = [P.P, P.S, P.N, P.head, ...P.sh, ...P.el, ...P.wr, ...P.hip, ...P.kn, ...P.an, ...P.feet.flatMap(f => [f.heel, f.toe])];
    if (P.bar) pts.push([0, P.bar.c[1] + 0.23, P.bar.c[2] - 0.23], [0, P.bar.c[1] - 0.23, P.bar.c[2] + 0.23]);
    if (M.props.pullbar) pts.push([0, M.props.pullbar.bar + 0.05, 0]);
    if (!M.props.pullbar) pts.push([0, 0, 0]);
    pts.push(...[[0.13, 0.13], [-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13]].map(([a, b]) => [0, P.head[1] + a, P.head[2] + b]));
    for (const p of pts) { box[0] = Math.min(box[0], p[2]); box[1] = Math.min(box[1], p[1]); box[2] = Math.max(box[2], p[2]); box[3] = Math.max(box[3], p[1] + (p === P.head ? 0.13 : 0)); }
  }
  return function draw(P, effort) {
    const W = canvas.width, H = canvas.height, pad = 0.04;
    const sc = Math.min(W / ((box[2] - box[0]) * (1 + pad * 2)), H / ((box[3] - box[1]) * (1 + pad * 2)));
    const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
    const proj = p => [W / 2 + (p[2] - cx) * sc, H / 2 - (p[1] - cy) * sc];
    ctx.clearRect(0, 0, W, H);
    drawProps(ctx, M, P, proj, sc, W, H);
    drawPlate(ctx, P, proj, sc, false);
    const lv = m => levels[m] || 0;
    // Index 1 = hintere Körperseite (gedimmt), Index 0 = vordere
    const far = frames(P, proj, 1), near = frames(P, proj, 0);
    ctx.save();
    ctx.restore();
    // Hintere Körperseite auf eigener Ebene zeichnen und abdunkeln
    if (off.width !== W || off.height !== H) { off.width = W; off.height = H; }
    oc.clearRect(0, 0, W, H);
    const groupOn = (c, list, F) => list.forEach(r => drawRibbon(c, r, F, sc, lv(r.m), effort));
    drawHand(oc, P, proj, 1, sc);
    groupOn(oc, BASE_ARM, far); groupOn(oc, ARM, far);
    drawLimbBones(oc, P, proj, 1, sc);
    groupOn(oc, BASE_LEG, far); groupOn(oc, LEG, far);
    oc.globalCompositeOperation = 'source-atop'; oc.fillStyle = 'rgba(12,4,3,.5)'; oc.fillRect(0, 0, W, H); oc.globalCompositeOperation = 'source-over';
    ctx.drawImage(off, 0, 0);
    const group = (list, F) => groupOn(ctx, list, F);
    group(BASE_TORSO, near); group(TORSO, near);
    drawHead(ctx, near, sc);
    drawLimbBones(ctx, P, proj, 0, sc);
    group(BASE_LEG, near); group(LEG, near);
    group(BASE_ARM, near); group(ARM, near);
    drawHand(ctx, P, proj, 0, sc);
    drawPlate(ctx, P, proj, sc, true);
    if (M.props.pullbar) {
      const c = proj([0, M.props.pullbar.bar, 0]);
      ctx.beginPath(); ctx.arc(c[0], c[1], 0.022 * sc, 0, Math.PI * 2); ctx.fillStyle = '#d6d0c6'; ctx.fill();
    }
  };
}

// ---------------------------------------------------------------- Einbau in die Übungsansicht
// Gleiche Bedienelemente wie die 3D-Ansicht (Pause, Tempo); Kamerawinkel gibt es hier nicht.
export function mount2d(el, ex, M) {
  const levels = {};
  (ex.secondary || []).forEach(m => { levels[m] = 1; });
  (ex.primary || []).forEach(m => { levels[m] = 2; });
  const stage = el.querySelector('.m3d-stage');
  const cv = document.createElement('canvas');
  stage.prepend(cv);
  const draw = makeAnatomy2D(cv, M, levels);
  const label = el.querySelector('.m3d-phase');
  const st = { t: 0, speed: 0.5, playing: true, last: performance.now(), raf: 0 };
  let lastLabel = '';
  function size() {
    const r = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round((stage.clientWidth || 300) * r); cv.height = Math.round((stage.clientHeight || 300) * r);
  }
  function frame(now) {
    st.raf = 0;
    if (!el.isConnected) return;
    const dt = Math.min(0.1, (now - st.last) / 1000); st.last = now;
    if (st.playing) st.t = (st.t + dt * st.speed / M.duration) % 1;
    const P = M.pose(st.t);
    draw(P, P.effort ?? 0.5);
    if (P.label !== lastLabel && label) { label.textContent = P.label || ''; lastLabel = P.label; }
    if (!document.hidden) st.raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!st.raf) { st.last = performance.now(); st.raf = requestAnimationFrame(frame); } };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.m3dSpeed) { st.speed = Number(b.dataset.m3dSpeed); el.querySelectorAll('[data-m3d-speed]').forEach(x => x.classList.toggle('on', x === b)); if (!st.playing) toggle(); }
    else if (b.hasAttribute('data-m3d-play')) toggle();
    kick();
  });
  function toggle() { st.playing = !st.playing; const b = el.querySelector('[data-m3d-play]'); if (b) b.textContent = st.playing ? 'Pause' : 'Weiter'; }
  new ResizeObserver(() => { size(); kick(); }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  size(); kick();
  return { st, seek(t) { st.t = t; st.playing = false; frame(performance.now()); } };
}

// Baut models/figur4.bin aus den Rohdaten in daten/: node tools/modell/bauen.mjs
// Muskeln und Knochen kommen aus muskeln.py (muskeln.bin), die glatte Körperform aus huelle.py (huelle.bin).
// Mit „roh <Ordner>“ schreibt es stattdessen die Einzelteile, aus denen huelle.py die Körperform baut. Nur dafür sind muscles.bin, bones.bin und hand.bin da.
// Nach jeder Änderung an den Rohdaten oder am Zusammenbau hier neu ausführen und der Datei einen neuen Namen geben (Offline-Speicher), dann js/muscle3d.js anpassen.
// Prüft am Ende, dass js/modell.js wieder dasselbe auspackt.
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as T from '../../js/vendor/three.min.js';
import { walk, unpack, quant, NEW, SKIP, SEED, FAR, NEAR } from '../../js/modell.js';
const dir = new URL('daten/', import.meta.url), bin = f => { const b = fs.readFileSync(new URL(f, dir)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, json = f => JSON.parse(fs.readFileSync(new URL(f, dir)));
const meta = json('muscles.json'), buf = bin('muscles.bin'), sb = bin('muscles-skin.bin'), hb = bin('hand.bin'), bm = json('bones.json'), bb = bin('bones.bin');

// ---------------------------------------------------------------- Zusammenbau
// Gewicht t (0 = a, 1 = b) auf a, Halbweg-Knochen und b verteilen
function viaHalf(si, sw, v, a, half, b, t) {
  const f = t < 0.5 ? t * 2 : t * 2 - 1;
  si[v * 4] = t < 0.5 ? a : half; si[v * 4 + 1] = t < 0.5 ? half : b; sw[v * 4] = 1 - f; sw[v * 4 + 1] = f;
}
// Unterarm-Muskeln: Drehung nimmt vom Ellbogen (fore) über die Mitte (fing) zum Handgelenk (fore2) zu
function twistWeights(bones, J, pos, si, sw) {
  for (const sd of ['L', 'R']) {
    const id = n => bones.indexOf(`${n}_${sd}`), F = [id('fore'), id('fing'), id('hand')], out = [id('fore'), id('fing'), id('fore2')];
    const z0 = J[`el_${sd}`][2] - 40, z1 = J[`wr_${sd}`][2] + 10;
    for (let v = 0; v < pos.length / 3; v++) {
      let w = 0, keep = [];
      for (let k = 0; k < 4; k++) { const x = sw[v * 4 + k]; if (!x) continue; if (F.includes(si[v * 4 + k])) w += x; else keep.push([si[v * 4 + k], x]); }
      if (!w) continue;
      const s = Math.max(0, Math.min(1, (z0 - pos[v * 3 + 2]) / (z0 - z1))) * 2, i = s < 1 ? 0 : 1, f = s - i;
      keep = [...keep.sort((a, b) => b[1] - a[1]).slice(0, 2), [out[i], w * (1 - f)], [out[i + 1], w * f]];
      const sum = keep.reduce((a, x) => a + x[1], 0);
      for (let k = 0; k < 4; k++) { si[v * 4 + k] = keep[k]?.[0] ?? 0; sw[v * 4 + k] = (keep[k]?.[1] ?? 0) / sum; }
    }
  }
}
// Knochen, Hals, Kopf, Füße und Achillessehne (models/bones.bin). Seitengleiche Teile liegen einmal in der Datei und werden gespiegelt.
const PART = { footskin: 'skin', head: 'skin', tendon: 'tendon', throat: 'throat' }; // sonst Knochen
function boneParts(list, buf, bones, J) {
  const out = []; let o = 0;
  for (const m of list) {
    const P = new Int16Array(buf, o, m.nv * 3), I = new Uint16Array(buf, o + m.nv * 6, m.ni), W = new Uint8Array(buf, o + m.nv * 6 + m.ni * 2, m.nv * 3);
    o += m.nv * 9 + m.ni * 2; o += o % 2;
    for (const side of m.mirror ? [1, -1] : [1]) {
      const pos = new Float32Array(P.length), si = new Float32Array(m.nv * 4), sw = new Float32Array(m.nv * 4); let idx = I.slice();
      const map = bones.map(b => (side < 0 ? bones.indexOf(b.replace(/_L$/, '_R')) : bones.indexOf(b)));
      for (let i = 0; i < P.length; i++) pos[i] = P[i] / 10 * (i % 3 ? 1 : side);
      if (side < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
      for (let i = 0; i < m.nv; i++) { const w = W[m.nv * 2 + i] / 255; si[i * 4] = map[W[i]]; si[i * 4 + 1] = map[W[m.nv + i]]; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w; }
      if (m.g === 'footskin' || m.g === 'tendon') { const h = bones.indexOf(side < 0 ? 'foot2_R' : 'foot2_L'); for (let i = 0; i < m.nv; i++) viaHalf(si, sw, i, map[W[i]], h, map[W[m.nv + i]], W[m.nv * 2 + i] / 255); }
      if (m.g === 'limb') { // Speichen- und Ellenende am Handgelenk weglassen: Dort liegt die Haut dicht darüber
        const end = v => /^fore/.test(bones[si[v * 4 + (sw[v * 4 + 1] > 0.5 ? 1 : 0)]]) && pos[v * 3 + 2] < J.wr_L[2] + 30, a = [];
        for (let i = 0; i < idx.length; i += 3) if (!end(idx[i])) a.push(idx[i], idx[i + 1], idx[i + 2]);
        idx = Uint16Array.from(a); twistWeights(bones, J, pos, si, sw);
      }
      const g = new T.BufferGeometry(); g.setIndex(new T.BufferAttribute(idx, 1)); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.computeVertexNormals();
      g.setAttribute('sIdx', new T.BufferAttribute(si, 4)); g.setAttribute('sW', new T.BufferAttribute(sw, 4));
      out.push({ name: m.g, g: PART[m.g] || 'bone', geo: g });
    }
  }
  return out;
}
// Hand mit Fingern (BodyParts3D-Haut, an den Fingerknochen gebeugt): locker, dazu die Formen „gestreckt“ und „Faust“
function handGeo(hb, J, bones, sd) {
  const [nv, ni] = new Uint32Array(hb, 0, 2), P = new Int16Array(hb, 8, nv * 9), idx = new Uint16Array(hb, 8 + nv * 18, ni).slice(), W = new Uint8Array(hb, 8 + nv * 18 + ni * 2, nv);
  const m = sd === 'R' ? -1 : 1, wr = J.wr_L;
  if (m < 0) for (let i = 0; i < ni; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
  const g = new T.BufferGeometry(); g.setIndex(new T.BufferAttribute(idx, 1));
  ['Rest', 'Open', 'Fist'].forEach((n, k) => {
    const a = new Float32Array(nv * 3);
    for (let v = 0; v < nv; v++) for (let c = 0; c < 3; c++) a[v * 3 + c] = (P[(k * nv + v) * 3 + c] / 100 + wr[c]) * (c ? 1 : m);
    g.setAttribute('position', new T.BufferAttribute(a, 3)); g.computeVertexNormals();
    if (k) { g.setAttribute('p' + n, g.getAttribute('position')); g.setAttribute('n' + n, g.getAttribute('normal')); } else { g.userData = { p: g.getAttribute('position'), n: g.getAttribute('normal') }; }
    g.deleteAttribute('normal');
  });
  g.setAttribute('position', g.userData.p); g.setAttribute('normal', g.userData.n);
  const si = new Float32Array(nv * 4), sw = new Float32Array(nv * 4), h = bones.indexOf('hand_' + sd), f = bones.indexOf('fore2_' + sd);
  for (let v = 0; v < nv; v++) viaHalf(si, sw, v, h, bones.indexOf('hand2_' + sd), f, W[v] / 255);
  g.setAttribute('sIdx', new T.BufferAttribute(si, 4)); g.setAttribute('sW', new T.BufferAttribute(sw, 4));
  return g;
}

const bones = [...meta.bones, 'fore2_L', 'fore2_R', 'foot2_L', 'foot2_R', 'hand2_L', 'hand2_R'];
const nv = meta.parts.reduce((a, p) => a + p.nv, 0);
const Q = new Int16Array(buf, 0, nv * 3), IDX = new Uint16Array(buf, nv * 6);
const SI = new Uint8Array(sb, 0, nv * 4), SW = new Uint8Array(sb, nv * 4, nv * 4);
const parts = [];
let vo = 0, io = 0;
for (const p of meta.parts) {
  const at = { vo, io }; vo += p.nv; io += p.ni;
  if (['fascia', 'bone', 'skin'].includes(p.g)) continue; // Knochen und Haut kommen aus bones.bin und hand2.bin
  const pos = new Float32Array(p.nv * 3);
  for (let i = 0; i < p.nv * 3; i++) pos[i] = Q[at.vo * 3 + i] * meta.scale;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  let idx = IDX.slice(at.io, at.io + p.ni);
  // Sehnen enden knapp über Handgelenk und Knöchel unter der Haut, sonst stechen sie bei abgeknicktem Gelenk heraus
  const end = p.g === 'forearms' ? meta.joints.wr_L[2] + 26 : p.g === 'shin' || p.g === 'calves' ? meta.joints.an_L[2] + 30 : 0;
  if (end) idx = idx.filter((_, i) => { const t = i - i % 3; return Math.min(pos[idx[t] * 3 + 2], pos[idx[t + 1] * 3 + 2], pos[idx[t + 2] * 3 + 2]) > end; });
  g.setIndex(new T.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const si = new Float32Array(p.nv * 4), sw = new Float32Array(p.nv * 4);
  for (let i = 0; i < p.nv * 4; i++) { si[i] = SI[at.vo * 4 + i]; sw[i] = SW[at.vo * 4 + i] / 255; }
  twistWeights(bones, meta.joints, pos, si, sw);
  g.setAttribute('sIdx', new T.BufferAttribute(si, 4));
  g.setAttribute('sW', new T.BufferAttribute(sw, 4));
  parts.push({ name: p.name, g: p.g, geo: g });
}
const extra = boneParts(bm, bb, bones, meta.joints);
const hands = ['L', 'R'].map(sd => ({ name: 'hand', g: 'skin', sd, geo: handGeo(hb, meta.joints, bones, sd) }));
parts.push(...extra, ...hands);

// ---------------------------------------------------------------- Einzelteile für huelle.py
if (process.argv[2] === 'roh') {
  const bufs = [], list = []; let off = 0; const put = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); bufs.push(b); off += b.length; };
  for (const p of parts) {
    const at = n => p.geo.getAttribute(n).array;
    list.push({ name: p.name, g: p.g, sd: p.sd, nv: at('position').length / 3, ni: p.geo.index.array.length, off });
    put(Float32Array.from(at('position'))); put(Uint32Array.from(p.geo.index.array)); put(Float32Array.from(at('sIdx'))); put(Float32Array.from(at('sW')));
    if (p.sd) { put(at('pOpen')); put(at('pFist')); }
  }
  fs.writeFileSync(process.argv[3] + '/parts.bin', Buffer.concat(bufs)); fs.writeFileSync(process.argv[3] + '/parts.json', JSON.stringify({ bones, joints: meta.joints, parts: list }));
  process.exit();
}

// ---------------------------------------------------------------- Muskeln und Knochen
// Alles aus muskeln.py, nur die linke Seite. Felder: siehe dort
const mm = json('muskeln.json'), mb = bin('muskeln.bin'); let mo = 0;
const next = (Type, n) => { const a = new Type(mb, mo, n); mo += a.byteLength; mo += -mo & 3; return a; };
bones.splice(0, bones.length, ...mm.bones); parts.length = 0;
for (const p of mm.parts) {
  const g = new T.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new T.BufferAttribute(Float32Array.from(a), k));
  set('position', next(Int16Array, p.nv * 3).map(x => x), 3); g.getAttribute('position').array.forEach((x, i, a) => { a[i] = x / 10; });
  set('fib', Array.from(next(Int16Array, p.nv * 3), x => x / 10), 3); set('hold', next(Int16Array, p.nv * 3), 3);
  g.setIndex(new T.BufferAttribute(next(Uint16Array, p.ni), 1));
  set('sIdx', next(Uint8Array, p.nv * 4), 4); set('sW', Array.from(next(Uint8Array, p.nv * 4), x => x / 255), 4);
  set('high', next(Int8Array, p.nv), 1); set('ten', Array.from(next(Uint8Array, p.nv), x => x / 255), 1); g.computeVertexNormals();
  parts.push({ name: p.name, g: p.g, band: p.band, layer: p.layer, over: p.over, twin: 1, geo: g });
}

// ---------------------------------------------------------------- Schatten
// Vertiefungen zwischen den Muskeln: je Eckpunkt, wie viel ringsum von anderen Flächen verdeckt ist.
// Muskeln, die über einem liegen, zählen nicht mit: Sie sind ausgeblendet, wenn er trainiert wird
function cavities(parts, S) {
  const key = (x, y, z) => ((x + 512) << 20) | ((y + 512) << 10) | (z + 512);
  const owners = new Map();
  parts.forEach(({ geo }, o) => { const P = geo.getAttribute('position').array; for (let i = 0; i < P.length; i += 3) for (const m of [1, -1]) { const k = key(Math.round(m * P[i] / S), Math.round(P[i + 1] / S), Math.round(P[i + 2] / S)); if (!owners.has(k)) owners.set(k, new Set()); owners.get(k).add(o); } });
  const D = []; for (let i = 0; i < 20; i++) { const z = 1 - (2 * i + 1) / 20, a = i * 2.39996, q = Math.sqrt(1 - z * z); D.push([q * Math.cos(a), q * Math.sin(a), z]); }
  parts.forEach(({ geo, over }) => {
    const skip = new Set(Object.keys(over || {}).map(Number)), hitAt = k => { const o = owners.get(k); if (!o) return false; for (const x of o) if (!skip.has(x)) return true; return false; };
    const P = geo.getAttribute('position').array, N = geo.getAttribute('normal').array, n = P.length / 3; let ao = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let hit = 0, all = 0; const j = i * 3;
      for (const d of D) {
        const w = d[0] * N[j] + d[1] * N[j + 1] + d[2] * N[j + 2]; if (w < 0.15) continue; all += w;
        for (let k = 2; k < 7; k++) if (hitAt(key(Math.round((P[j] + N[j] * S * 0.7 + d[0] * k * S) / S), Math.round((P[j + 1] + N[j + 1] * S * 0.7 + d[1] * k * S) / S), Math.round((P[j + 2] + N[j + 2] * S * 0.7 + d[2] * k * S) / S)))) { hit += w * (1 - (k - 2) / 7); break; }
      }
      ao[i] = all ? hit / all : 0;
    }
    // glätten, sonst sieht man einzelne Dreiecke
    const I = geo.index.array; for (let q = 0; q < 4; q++) { const s = ao.slice(), c = new Float32Array(n).fill(1); for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], e = I[i + 2], m = ao[a] + ao[b] + ao[e]; for (const v of [a, b, e]) { s[v] += m; c[v] += 3; } } for (let i = 0; i < n; i++) ao[i] = s[i] / c[i]; }
    geo.setAttribute('cav', new T.BufferAttribute(ao, 1));
  });
}
cavities(parts.filter(p => !['bone', 'core'].includes(p.g)), 7);
for (const p of parts) if (['bone', 'core'].includes(p.g)) p.geo.setAttribute('cav', new T.BufferAttribute(new Float32Array(p.geo.getAttribute('position').count), 1));
// Brustwand und Schulterblatt liegen in Ruhe eng beieinander und wären bei erhobenem Arm fast schwarz
for (const p of parts) if (/serratus anterior|rhomboid|subscap/.test(p.name)) { const a = p.geo.getAttribute('cav').array; for (let i = 0; i < a.length; i++) a[i] = Math.min(a[i], 0.3); }

// ---------------------------------------------------------------- Glatte Körperform
// Sie ersetzt Haut und Hände. Im Feld für die Schatten steht bei ihr die Nummer der Muskelgruppe, die dort außen liegt.
const hj = json('huelle.json'), hl = bin('huelle.bin'), shell = new T.BufferGeometry();
{
  const n = hj.nv;
  ['position', 'pOpen', 'pFist'].forEach((a, k) => shell.setAttribute(a, new T.BufferAttribute(Float32Array.from(new Int16Array(hl, k * n * 6, n * 3), x => x / 10), 3)));
  shell.setIndex(new T.BufferAttribute(new Uint16Array(hl, n * 18, hj.ni), 1));
  shell.setAttribute('sIdx', new T.BufferAttribute(Float32Array.from(next(Uint8Array, n * 4)), 4)); shell.setAttribute('sW', new T.BufferAttribute(Float32Array.from(next(Uint8Array, n * 4), x => x / 255), 4)); shell.setAttribute('cav', new T.BufferAttribute(Float32Array.from(next(Uint8Array, n), x => x / 63), 1));
}
parts.push({ name: 'huelle', g: 'huelle', geo: shell });

// ---------------------------------------------------------------- Unterarm
// Drehung auf sechs Knochen verteilen statt auf drei (fore, tw1 bis tw4, fore2), sonst schnürt sich das Handgelenk ein. Lage der tw-Knochen: js/muscle3d.js
const TW = 4;
for (const { geo } of parts) {
  const P = geo.getAttribute('position').array, I = geo.getAttribute('sIdx').array, W = geo.getAttribute('sW').array, z0 = meta.joints.el_L[2] - 15, z1 = meta.joints.wr_L[2] + 22;
  for (const sd of ['L', 'R']) {
    const id = n => bones.indexOf(`${n}_${sd}`), F = ['fore', 'fing', 'fore2'].map(id), chain = ['fore', ...Array.from({ length: TW }, (_, k) => `tw${k + 1}`), 'fore2'].map(id);
    for (let v = 0; v < P.length / 3; v++) {
      let w = 0, keep = [];
      for (let k = 0; k < 4; k++) { const x = W[v * 4 + k], b = I[v * 4 + k]; if (!x) continue; if (F.includes(b)) w += x; else keep.push([b, x]); }
      if (!w) continue;
      const s = Math.max(0, Math.min(1, (z0 - P[v * 3 + 2]) / (z0 - z1))) * (TW + 1), i = Math.min(TW, Math.floor(s)), f = s - i;
      keep = [...keep.sort((a, b) => b[1] - a[1]).slice(0, 2), [chain[i], w * (1 - f)], [chain[i + 1], w * f]];
      const sum = keep.reduce((a, x) => a + x[1], 0);
      for (let k = 0; k < 4; k++) { I[v * 4 + k] = keep[k]?.[0] ?? 0; W[v * 4 + k] = (keep[k]?.[1] ?? 0) / sum; }
    }
  }
}

// ---------------------------------------------------------------- Packen
const zag = v => (v < 0 ? -2 * v - 1 : 2 * v);
function pack(p) {
  const g = p.geo, forms = [g.getAttribute('position'), g.getAttribute('pOpen'), g.getAttribute('pFist')].filter(Boolean).map(a => Int16Array.from(a.array, quant));
  const I = g.index.array, nt = I.length / 3, open = new Map(), used = new Uint8Array(nt), num = new Map(), old = [];
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const e = I[t * 3 + k] * 65536 + I[t * 3 + (k + 1) % 3]; if (!open.has(e)) open.set(e, []); open.get(e).push(t); }
  // Zusatzfelder der Muskeln: Faserlage und Haltepunkt in 2 mm, Höhe in mm, Sehne in 63 Stufen
  const at = n => g.getAttribute(n).array, more = p.twin ? [...[0, 1, 2].map(x => i => Math.round(at('fib')[i * 3 + x] / 2)), ...[0, 1, 2].map(x => i => at('hold')[i * 3 + x]), i => at('high')[i], i => Math.round(at('ten')[i] * 63)] : [], mres = more.map(() => []);
  const ops = [], fars = [], tri = [], res = forms.map(() => [[], [], []]), dc = [], cq = []; let seed = 0, cur = null, left = nt;
  const code = v => { let c = NEW; if (num.has(v)) { const i = walk.near.indexOf(num.get(v)); c = i < 0 ? FAR : i + NEAR; if (i < 0) fars.push(num.get(v)); } else { num.set(v, old.length); old.push(v); } ops.push(c); return c; };
  let farAt = 0;
  walk(e => {
    if (e === null) { if (!left) return -1; while (used[seed]) seed++; used[seed] = 1; left--; cur = seed; ops.push(SEED); return SEED; }
    if (typeof e === 'number') return code(I[cur * 3 + e]);
    const a = old[e[0]], b = old[e[1]], t = open.get(a * 65536 + b)?.find(t => !used[t]);
    if (t === undefined) { ops.push(SKIP); return SKIP; }
    used[t] = 1; left--;
    let k = 0; while (I[t * 3 + k] !== a || I[t * 3 + (k + 1) % 3] !== b) k++;
    return code(I[t * 3 + (k + 2) % 3]);
  }, () => fars[farAt++], (v, a, b, c) => {
    const O = old[v];
    forms.forEach((Q, k) => { for (let x = 0; x < 3; x++) { const P = q => Q[old[q] * 3 + x]; res[k][x].push(zag(Q[O * 3 + x] - (v ? P(a) + P(b) - P(c) : 0))); } });
    more.forEach((q, k) => mres[k].push(zag(q(O) - (v ? q(old[a]) + q(old[b]) - q(old[c]) : 0))));
    cq[v] = Math.round(Math.min(1, g.getAttribute('cav').array[O]) * 63); dc.push(zag(cq[v] - (v ? (cq[a] + cq[b]) >> 1 : 0)));
  }, (...t) => tri.push(t));
  const nv = old.length, B = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4), si = g.getAttribute('sIdx').array, sw = g.getAttribute('sW').array;
  old.forEach((o, v) => {
    if (p.band) { // Plätze 0 und 1 gehören zum Knochen, auf dem er liegt, 2 und 3 zum anderen Ende: nicht sortieren
      const q = [0, 1, 2, 3].map(k => Math.round(sw[o * 4 + k] * 255)); q[q.indexOf(Math.max(...q))] += 255 - q.reduce((a, b) => a + b);
      q.forEach((w, k) => { B[k * nv + v] = si[o * 4 + k]; W[k * nv + v] = w; }); return;
    }
    const by = new Map(); for (let k = 0; k < 4; k++) if (sw[o * 4 + k] > 0.002) by.set(si[o * 4 + k], (by.get(si[o * 4 + k]) || 0) + sw[o * 4 + k]);
    const L = [...by].sort((a, b) => a[0] - b[0]).map(([b, w]) => [b, Math.round(w * 255)]); L.reduce((m, x) => (x[1] > m[1] ? x : m))[1] += 255 - L.reduce((n, x) => n + x[1], 0);
    L.forEach(([b, w], k) => { B[k * nv + v] = b; W[k * nv + v] = w; });
  });
  const R = res.flat(2), X = mres.flat(); if (R.some(r => r > 65535) || X.some(r => r > 65535)) throw new Error('Abweichung zu groß');
  const u8 = (n, f) => Uint8Array.from({ length: n }, (_, i) => f(i));
  return { head: { name: p.name, g: p.g, twin: p.twin, layer: p.layer, over: p.over, more: more.length, nv, nt, ops: ops.length, fars: fars.length, forms: forms.length },
    data: [u8(ops.length, i => ops[i]), u8(fars.length, i => fars[i] & 255), u8(fars.length, i => fars[i] >> 8), u8(R.length, i => R[i] & 255), u8(R.length, i => R[i] >> 8), Uint8Array.from(dc), B, W, u8(X.length, i => X[i] & 255), u8(X.length, i => X[i] >> 8)], old, tri };
}
// Muskeln und Knochen stehen nur für die linke Seite in der Datei, die rechte entsteht beim Auspacken
const todo = parts;
const done = todo.map(pack);
let head = JSON.stringify({ bones, joints: meta.joints, groups: mm.groups, chest: mm.chest, parts: done.map(d => d.head) }); head += ' '.repeat(-Buffer.byteLength(head) & 3);
const size = Buffer.alloc(4); size.writeUInt32LE(Buffer.byteLength(head));
const file = Buffer.concat([size, Buffer.from(head), ...done.flatMap(d => d.data.map(x => Buffer.from(x)))]);
fs.writeFileSync(new URL('../../models/figur4.bin', import.meta.url), file);
console.log('models/figur4.bin', (file.length / 1e3).toFixed(0), 'kB, übertragen etwa', (zlib.gzipSync(file, { level: 6 }).length / 1e3).toFixed(0), 'kB');
const sum = k => zlib.gzipSync(Buffer.concat(done.map(d => Buffer.from(d.data[k])))).length / 1e3 | 0; console.log('Anteile', ['Ablauf', 'fern', 'fern', 'Lage', 'Lage', 'Schatten', 'Knochen', 'Gewichte', 'Fasern', 'Fasern'].map((n, k) => `${n} ${sum(k)}`).join(', '));

// ---------------------------------------------------------------- Prüfen
const t0 = performance.now(), back = unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)); console.log('ausgepackt in', (performance.now() - t0).toFixed(0), 'ms,', back.parts.length, 'Teile');
let worst = 0; if (back.parts.length !== parts.length * 2 - 1) throw new Error('Teile fehlen');
const single = back.parts.filter(p => p.side !== 'R');
single.forEach((p, i) => {
  const src = todo[i], P = src.geo.getAttribute('position').array, d = done[i];
  if (p.idx.length !== src.geo.index.array.length) throw new Error('Dreiecke fehlen: ' + p.name);
  d.old.forEach((o, v) => { for (let x = 0; x < 3; x++) worst = Math.max(worst, Math.abs(p.pos[0][v * 3 + x] - P[o * 3 + x])); });
  d.tri.flat().forEach((v, k) => { if (p.idx[k] !== v) throw new Error('Dreieck falsch: ' + p.name); });
});
console.log('größte Abweichung', worst.toFixed(3), 'mm'); if (worst > 0.11) throw new Error('zu ungenau');

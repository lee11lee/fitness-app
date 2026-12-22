// Schatten in den Vertiefungen vorab berechnen: node tools/modell/cav.mjs → models/cav.bin
// Nach jeder Änderung an models/*.bin oder an der Reihenfolge der Teile in js/muscle3d.js neu ausführen.
import fs from 'node:fs';
const dir = new URL('../../models/', import.meta.url), bin = f => { const b = fs.readFileSync(new URL(f, dir)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, json = f => JSON.parse(fs.readFileSync(new URL(f, dir)));
globalThis.localStorage = { getItem() { }, setItem() { } };
globalThis.MUSCLE_DATA = { meta: json('muscles.json'), buf: bin('muscles.bin'), sb: bin('muscles-skin.bin'), hb: bin('hand2.bin'), bm: json('bones.json'), bb: bin('bones.bin'), hk: bin('handbones.bin'), cv: new ArrayBuffer(0) };
const T = await import('../../js/vendor/three.min.js'), { loadModel } = await import('../../js/muscle3d.js');
const { parts } = await loadModel();

// Vertiefungen zwischen den Muskeln: je Eckpunkt, wie viel ringsum von anderen Flächen verdeckt ist 
function cavities(parts, body, S) {
  const key = (x, y, z) => ((x + 512) << 20) | ((y + 512) << 10) | (z + 512);
  const vox = new Set(); for (const { geo } of body) { const P = geo.getAttribute('position').array; for (let i = 0; i < P.length; i += 3) vox.add(key(Math.round(P[i] / S), Math.round(P[i + 1] / S), Math.round(P[i + 2] / S))); }
  const D = []; for (let i = 0; i < 20; i++) { const z = 1 - (2 * i + 1) / 20, a = i * 2.39996, q = Math.sqrt(1 - z * z); D.push([q * Math.cos(a), q * Math.sin(a), z]); }
  for (const { geo } of parts) {
    const P = geo.getAttribute('position').array, N = geo.getAttribute('normal').array, n = P.length / 3, ao = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let hit = 0, all = 0; const j = i * 3;
      for (const d of D) {
        const w = d[0] * N[j] + d[1] * N[j + 1] + d[2] * N[j + 2]; if (w < 0.15) continue; all += w;
        for (let k = 2; k < 7; k++) if (vox.has(key(Math.round((P[j] + N[j] * S * 0.7 + d[0] * k * S) / S), Math.round((P[j + 1] + N[j + 1] * S * 0.7 + d[1] * k * S) / S), Math.round((P[j + 2] + N[j + 2] * S * 0.7 + d[2] * k * S) / S)))) { hit += w * (1 - (k - 2) / 7); break; }
      }
      ao[i] = all ? hit / all : 0;
    }
    // glätten, sonst sieht man einzelne Dreiecke
    const I = geo.index.array; for (let q = 0; q < 2; q++) { const s = ao.slice(), c = new Float32Array(n).fill(1); for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], e = I[i + 2], m = ao[a] + ao[b] + ao[e]; for (const v of [a, b, e]) { s[v] += m; c[v] += 3; } } for (let i = 0; i < n; i++) ao[i] = s[i] / c[i]; }
    geo.setAttribute('cav', new T.BufferAttribute(ao, 1));
  }
}
// Muskeln untereinander, Haut an Händen und Füßen feiner, Knochen nur mit Knochen (sonst wären sie ohne Muskeln zu dunkel)
const flesh = parts.filter(p => p.g !== 'bone' && p.g !== 'skin' || p.name === 'skin'), of = f => parts.filter(f);
cavities(flesh, flesh, 7);
cavities(of(p => p.name === 'footskin'), of(p => p.name === 'footskin'), 4);
const skel = of(p => p.g === 'bone' && !p.sd); cavities(skel, skel, 6);
for (const p of of(p => p.sd)) cavities([p], [p], 3);
const out = Buffer.concat(parts.map(p => Buffer.from(Uint8Array.from(p.geo.getAttribute('cav').array, x => Math.round(Math.min(1, x) * 255)))));
fs.writeFileSync(new URL('cav.bin', dir), out); console.log('models/cav.bin', out.length);

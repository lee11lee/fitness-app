// Figur auspacken (models/figur4.bin, gepackt von tools/modell/bauen.mjs).
// Dreiecke werden Kante an Kante durchlaufen: Jeder neue Eckpunkt lässt sich aus dem Nachbardreieck vorhersagen, gespeichert ist nur die Abweichung.
// So schrumpft der Download auf weniger als die Hälfte. Anpacken und Auspacken müssen genau gleich laufen, darum steht der Durchlauf nur hier.
export const NEW = 0, SKIP = 1, SEED = 2, FAR = 255, NEAR = 3;
const STEP = 0.2; // Raster in mm

// next(edge) liefert je Schritt ein Zeichen; onNew(Kante) meldet einen neuen Eckpunkt, far() eine weit entfernte Nummer
export function walk(next, far, onNew, onTri) {
  const st = [], near = []; let n = 0;
  const seen = v => { const i = near.indexOf(v); if (i >= 0) near.splice(i, 1); else if (near.length >= FAR - NEAR) near.pop(); near.unshift(v); return v; };
  const vertex = (c, a, b, o) => { if (c === NEW) { onNew(n, a, b, o); return seen(n++); } return seen(c === FAR ? far() : near[c - NEAR]); };
  walk.near = near;
  for (;;) {
    if (!st.length) {
      if (next(null) !== SEED) return n; // Ende
      const p = n - 1, a = vertex(next(0), p, p, p), b = vertex(next(1), a, a, a), c = vertex(next(2), b, b, b);
      onTri(a, b, c); st.push([a, b, c], [b, c, a], [c, a, b]);
      continue;
    }
    const [a, b, o] = st.pop(), c = next([b, a]);
    if (c === SKIP) continue;
    const v = vertex(c, a, b, o);
    onTri(b, a, v); st.push([v, b, a], [a, v, b]);
  }
}

// Holt das Vorzeichen zurück: 0, 1, 2, 3 … wird 0, -1, 1, -2 …
const zig = v => (v & 1 ? -(v + 1) / 2 : v / 2);
// → { bones, joints, chest, parts: [{ id, name, g, side, layer, over, pos: [eine oder drei Formen], idx, bone, weight, cav, fib, hold, high, ten }] }
// over: { Nummer: Anteil }, welche Muskeln diesen verdecken. Was die Felder bedeuten, steht in tools/modell/muskeln.py
export function unpack(buf) {
  const len = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), D = new Uint8Array(buf);
  let o = 4 + len; const take = n => { o += n; return D.subarray(o - n, o); };
  const parts = []; let id = -1;
  for (const { name, g, twin, layer, over, more, nv, nt, ops, fars, forms } of head.parts) {
    id++;
    const op = take(ops), fr = take(fars * 2), lo = take(nv * 3 * forms), hi = take(nv * 3 * forms), dc = take(nv), B = take(nv * 4), W = take(nv * 4), xl = take(nv * more), xh = take(nv * more);
    const Q = new Int16Array(nv * 3 * forms), idx = new Uint16Array(nt * 3), cav = new Float32Array(nv), cq = new Uint8Array(nv), X = new Int16Array(nv * more);
    let i = 0, f = 0, t = 0;
    walk(() => (i < ops ? op[i++] : -1), () => fr[f] | fr[fars + f++] << 8, (v, a, b, c) => {
      for (let k = 0; k < forms; k++) for (let x = 0; x < 3; x++) {
        const s = (k * nv) * 3 + x, j = (k * nv + v) * 3 + x, r = (k * 3 + x) * nv + v; // Abweichungen liegen je Achse hintereinander
        Q[j] = zig(lo[r] | hi[r] << 8) + (v ? Q[s + a * 3] + Q[s + b * 3] - Q[s + c * 3] : 0);
      }
      for (let k = 0; k < more; k++) { const s = k * nv, r = s + v; X[r] = zig(xl[r] | xh[r] << 8) + (v ? X[s + a] + X[s + b] - X[s + c] : 0); }
      cq[v] = zig(dc[v]) + (v ? (cq[a] + cq[b]) >> 1 : 0); cav[v] = cq[v] / 63;
    }, (a, b, c) => { idx[t++] = a; idx[t++] = b; idx[t++] = c; });
    const pos = Array.from({ length: forms }, (_, k) => Float32Array.from(Q.subarray(k * nv * 3, (k + 1) * nv * 3), q => q * STEP));
    const bone = new Float32Array(nv * 4), weight = new Float32Array(nv * 4);
    for (let v = 0; v < nv; v++) for (let k = 0; k < 4; k++) { bone[v * 4 + k] = B[k * nv + v]; weight[v * 4 + k] = W[k * nv + v] / 255; }
    // Faserlage und Haltepunkt in 2 mm, Höhe in mm, Sehne in 63 Stufen
    const three = (from, m) => { const a = new Float32Array(nv * 3); for (let k = 0; k < 3; k++) for (let v = 0; v < nv; v++) a[v * 3 + k] = X[(from + k) * nv + v] * m; return a; };
    const extra = more ? { fib: three(0, 2), hold: three(3, 2), high: Float32Array.from(X.subarray(6 * nv, 7 * nv)), ten: Float32Array.from(X.subarray(7 * nv), x => x / 63) } : {};
    parts.push({ id, name, g, side: twin ? 'L' : undefined, layer, over, pos, idx, bone, weight, cav, ...extra });
    if (twin) { // Gegenseite: spiegeln
      const other = head.bones.map(b => head.bones.indexOf(/_L$/.test(b) ? b.replace(/_L$/, '_R') : b)), turned = idx.slice(), flip = a => a.map((x, i) => (i % 3 ? x : -x));
      for (let i = 0; i < idx.length; i += 3) { turned[i] = idx[i + 1]; turned[i + 1] = idx[i]; }
      parts.push({ id, name, g, side: 'R', layer, over, pos: pos.map(flip), idx: turned, bone: bone.map(b => other[b]), weight, cav, ...extra, hold: flip(extra.hold), fib: flip(extra.fib) });
    }
  }
  return { bones: head.bones, joints: head.joints, groups: head.groups, chest: head.chest, parts };
}
// Rundet eine Länge auf ganze Schritte der Modelldatei
export const quant = x => Math.round(x / STEP);

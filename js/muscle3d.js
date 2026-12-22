// 3D-Muskelmodell in der Übungsansicht.
// Modell: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan (Muskeln und Knochen, vereinfacht).
// Jeder Eckpunkt hängt mit bis zu vier Gewichten an Knochen des Skeletts (rig3d.js); die Haltung kommt aus motions3d.js.
import { braceFor } from './safety.js';
import * as T from './vendor/three.min.js';
import { makeRig, sample, prepare } from './rig3d.js';
import { MOTIONS3D } from './motions3d.js';
import { motionFor } from './motions3d-coach.js';
import './hands3d.js'; // Handhaltung je Bewegung (lädt auch Yoga und Surf)

export { MOTIONS3D };

const BASE = new URL('../models/', import.meta.url);
let modelP = null;
// Modell einmal laden und die Geometrien für alle späteren Ansichten aufheben
export function loadModel() {
  if (!modelP) modelP = (async () => {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 25000); // hängende Verbindung abbrechen
    const get = async (f, type) => { const r = await fetch(new URL(f, BASE), { signal: stop.signal }); if (!r.ok) throw new Error(f + ': ' + r.status); return type === 'json' ? r.json() : r.arrayBuffer(); };
    // Dateien liegen im Offline-Speicher: Passt eine geänderte Datei nicht mehr zum älteren Code, bekommt sie einen neuen Namen
    // Testseiten können die Daten direkt mitgeben (globalThis.MUSCLE_DATA = { meta, buf, sb })
    const pre = globalThis.MUSCLE_DATA;
    const [meta, buf, sb, hb, bm, bb, hk, cv] = pre ? [pre.meta, pre.buf, pre.sb, pre.hb, pre.bm, pre.bb, pre.hk, pre.cv] : await Promise.all([get('muscles.json', 'json'), get('muscles.bin'), get('muscles-skin.bin'), get('hand2.bin'), get('bones.json', 'json'), get('bones.bin'), get('handbones.bin'), get('cav.bin')]);
    clearTimeout(timer);
    const bones = [...meta.bones, 'fore2_L', 'fore2_R', ...HALF.flatMap(([b]) => [`${b}_L`, `${b}_R`])];
    const nv = meta.parts.reduce((a, p) => a + p.nv, 0);
    const Q = new Int16Array(buf, 0, nv * 3), IDX = new Uint16Array(buf, nv * 6);
    const SI = new Uint8Array(sb, 0, nv * 4), SW = new Uint8Array(sb, nv * 4, nv * 4);
    const parts = [];
    let vo = 0, io = 0;
    for (const p of meta.parts) {
      const at = { vo, io }; vo += p.nv; io += p.ni;
      if (p.g === 'fascia' || p.g === 'bone') continue;
      const pos = new Float32Array(p.nv * 3);
      for (let i = 0; i < p.nv * 3; i++) pos[i] = Q[at.vo * 3 + i] * meta.scale;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      let idx = IDX.slice(at.io, at.io + p.ni);
      if (p.g === 'skin') idx = idx.filter((_, i) => !/^(hand|fing|foot)/.test(bones[SI[(at.vo + idx[i - i % 3]) * 4]])); // nur der Kopf: Hände kommen aus hand2.bin, Füße aus bones.bin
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
    const hands = ['L', 'R'].map(sd => ({ name: 'hand', g: 'skin', sd, view: 'body', geo: handGeo(hb, meta.joints, bones, sd) }));
    const handBones = ['L', 'R'].map(sd => ({ name: 'handbones', g: 'bone', sd, view: 'bones', geo: handGeo(hk, meta.joints, bones, sd) }));
    parts.push(...extra, ...hands, ...handBones);
    fibres(parts);
    // Schatten in den Vertiefungen, vorab berechnet (tools/modell/cav.mjs), ein Byte je Eckpunkt in der Reihenfolge von parts
    let at = 0; const all = new Uint8Array(cv);
    for (const { geo } of parts) { const n = geo.getAttribute('position').count; geo.setAttribute('cav', new T.BufferAttribute(Float32Array.from(all.subarray(at, at + n), x => x / 255), 1)); at += n; }
    if (all.length && at !== all.length) console.warn('models/cav.bin passt nicht zum Modell');
    return { meta, bones, parts, rig: makeRig(meta.joints) };
  })().catch(e => { modelP = null; throw e; });
  return modelP;
}

// Halbweg-Knochen an Knöchel und Handgelenk: halb so weit gedreht, damit die Haut sich rund biegt statt zu knicken. [Name, Anfang, Ende, Gelenk]
const HALF = [['foot2', 'tibia', 'foot', 'an'], ['hand2', 'fore2', 'hand', 'wr']];
const qa = new T.Quaternion(), qb = new T.Quaternion(), hj = new T.Vector3(), hr = new T.Vector3(), one = new T.Vector3(1, 1, 1);
function halfBones(M, J) {
  for (const [b, from, to, j] of HALF) for (const sd of ['L', 'R']) {
    const A = M[`${from}_${sd}`], B = M[`${to}_${sd}`]; if (!B) continue;
    qa.setFromRotationMatrix(A).slerp(qb.setFromRotationMatrix(B), 0.5);
    hj.fromArray(J[`${j}_${sd}`]); hr.copy(hj).applyQuaternion(qa); hj.applyMatrix4(B).sub(hr);
    M[`${b}_${sd}`] = new T.Matrix4().compose(hj, qa, one);
  }
}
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
// Skelett, Füße und Achillessehne (models/bones.bin). Seitengleiche Teile liegen einmal in der Datei und werden gespiegelt.
// view: 'bones' = nur in der Knochenansicht, 'body' = nur in der Muskelansicht, sonst immer
const BONE_VIEW = { skull: 'bones', foot: 'bones', footskin: 'body', tendon: 'body' };
function boneParts(list, buf, bones, J) {
  const out = []; let o = 0;
  for (const m of list) {
    const P = new Int16Array(buf, o, m.nv * 3), I = new Uint16Array(buf, o + m.nv * 6, m.ni), W = new Uint8Array(buf, o + m.nv * 6 + m.ni * 2, m.nv * 3);
    o += m.nv * 9 + m.ni * 2; o += o % 2;
    for (const side of m.mirror ? [1, -1] : [1]) {
      const pos = new Float32Array(P.length), si = new Float32Array(m.nv * 4), sw = new Float32Array(m.nv * 4), idx = I.slice();
      const map = bones.map(b => (side < 0 ? bones.indexOf(b.replace(/_L$/, '_R')) : bones.indexOf(b)));
      for (let i = 0; i < P.length; i++) pos[i] = P[i] / 10 * (i % 3 ? 1 : side);
      if (side < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
      for (let i = 0; i < m.nv; i++) { const w = W[m.nv * 2 + i] / 255; si[i * 4] = map[W[i]]; si[i * 4 + 1] = map[W[m.nv + i]]; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w; }
      if (m.g === 'footskin' || m.g === 'tendon') { const h = bones.indexOf(side < 0 ? 'foot2_R' : 'foot2_L'); for (let i = 0; i < m.nv; i++) viaHalf(si, sw, i, map[W[i]], h, map[W[m.nv + i]], W[m.nv * 2 + i] / 255); }
      let body = m.ni;
      if (m.g === 'limb') { // Speichen- und Ellenende am Handgelenk nach hinten sortieren: In der Muskelansicht bleiben sie weg, dort liegt die Haut dicht darüber
        const end = v => /^fore/.test(bones[si[v * 4 + (sw[v * 4 + 1] > 0.5 ? 1 : 0)]]) && pos[v * 3 + 2] < J.wr_L[2] + 30, a = [], b = [];
        for (let i = 0; i < idx.length; i += 3) (end(idx[i]) ? b : a).push(idx[i], idx[i + 1], idx[i + 2]);
        body = a.length; idx.set(a.concat(b)); twistWeights(bones, J, pos, si, sw);
      }
      const g = new T.BufferGeometry(); g.setIndex(new T.BufferAttribute(idx, 1)); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.computeVertexNormals();
      g.setAttribute('sIdx', new T.BufferAttribute(si, 4)); g.setAttribute('sW', new T.BufferAttribute(sw, 4));
      out.push({ name: m.g, g: m.g === 'footskin' ? 'skin' : m.g === 'tendon' ? 'tendon' : 'bone', view: BONE_VIEW[m.g], body, geo: g });
    }
  }
  return out;
}
// Faserverlauf: Längsachse jedes Muskels (Hauptachse der Punktwolke). fib = Lage quer dazu, daraus zeichnet der Shader Stränge
function fibres(parts) {
  const ax = new T.Vector3(), u = new T.Vector3(), v = new T.Vector3(), p = new T.Vector3();
  for (const { geo, g } of parts) {
    const P = geo.getAttribute('position').array, n = P.length / 3, out = new Float32Array(n * 3);
    if (g !== 'skin' && g !== 'bone') {
      const c = [0, 0, 0]; for (let i = 0; i < P.length; i++) c[i % 3] += P[i] / n;
      const C = [0, 0, 0, 0, 0, 0]; // xx xy xz yy yz zz
      for (let i = 0; i < n; i++) { const x = P[i * 3] - c[0], y = P[i * 3 + 1] - c[1], z = P[i * 3 + 2] - c[2]; C[0] += x * x; C[1] += x * y; C[2] += x * z; C[3] += y * y; C[4] += y * z; C[5] += z * z; }
      ax.set(0.3, 0.2, 1); for (let k = 0; k < 24; k++) ax.set(C[0] * ax.x + C[1] * ax.y + C[2] * ax.z, C[1] * ax.x + C[3] * ax.y + C[4] * ax.z, C[2] * ax.x + C[4] * ax.y + C[5] * ax.z).normalize();
      u.set(Math.abs(ax.x) < 0.8 ? 1 : 0, Math.abs(ax.x) < 0.8 ? 0 : 1, 0).cross(ax).normalize(); v.crossVectors(ax, u);
      for (let i = 0; i < n; i++) { p.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); out[i * 3] = p.dot(u); out[i * 3 + 1] = p.dot(v); out[i * 3 + 2] = 1; }
    }
    geo.setAttribute('fib', new T.BufferAttribute(out, 3));
  }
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

// Matte, elfenbeinfarbene Figur auf dunklem Grund, wie die Vorschaubilder (von Lee gewählt)
const FS = `uniform vec3 uCol; varying vec3 vN; varying vec3 vP; varying vec3 vF; varying float vC;
float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
float nz(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y); }
void main(){ vec3 n=normalize(vN), v=normalize(-vP), L=normalize(vec3(-.42,.70,.58));
 float fine=clamp(1.3-length(fwidth(vF.xy))*.22,0.,1.)*vF.z, h=0.;
 if(fine>0.) h=(nz(vF.xy*.16)*.65+nz(vF.xy*.38+7.)*.35-.5)*fine;
 float k=clamp((dot(n,L)+.35)/1.35,0.,1.), e=1.-max(dot(n,v),0.), ao=1.-.62*smoothstep(.10,.8,vC);
 vec3 c=uCol*(.40+.60*k+.10*(n.y*.5+.5))*(1.-.24*e*e*e)*ao*(1.+h*.30);
 gl_FragColor=vec4(c,1.);}`;
const BG_VS = 'varying vec2 u; void main(){ u=position.xy; gl_Position=vec4(position.xy*2.,1.,1.); }';
const BG_FS = 'varying vec2 u; void main(){ float d=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5; vec3 c=mix(vec3(.265,.265,.285),vec3(.095,.095,.105),smoothstep(0.,.82,length((u-vec2(0.,.06))*vec2(1.,.9)))); gl_FragColor=vec4(c+d/200.,1.); }';
// Bodenschatten: Körperteile und Geräte als Strecken (Anfang, Ende, Dicke). Je höher über dem Boden, desto weicher und schwächer.
// Wird direkt im Boden gerechnet, ohne zusätzliche Zwischenbilder, damit es auch auf dem Handy flüssig bleibt.
const NSEG = 26;
const SH_VS = 'varying vec2 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xy; gl_Position=projectionMatrix*viewMatrix*p; }';
const SH_FS = `uniform vec4 uA[${NSEG}]; uniform vec4 uE[${NSEG}]; varying vec2 w;
void main(){ float l=1.; for(int i=0;i<${NSEG};i++){ vec4 a=uA[i], e=uE[i]; if(a.w>0.){ vec2 d=e.xy-a.xy; float t=clamp(dot(w-a.xy,d)/max(dot(d,d),1.),0.,1.);
 float h=max(mix(a.z,e.z,t),0.), s=30.+a.w*.35+h*.28, x=max(length(w-a.xy-d*t)-a.w*.75,0.)/s; l*=1.-.62*exp(-x*x)/(1.+h/330.); } }
 gl_FragColor=vec4(0.,0.,0.,(1.-l)*.7); }`;
const PVS = `varying vec3 vN; varying vec3 vP; varying vec3 vF; varying float vC; void main(){vF=vec3(0.);vC=0.;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}`;

const OFF_ABS = -12;
const COL = { hot: [0.878, 0.412, 0.169], soft: [0.867, 0.69, 0.549], tense: [0.373, 0.525, 0.639], base: [0.863, 0.831, 0.78], bone: [0.9, 0.872, 0.81], skin: [0.863, 0.831, 0.78] };

// Szene mit Körper und Geräten für eine Bewegung. Wird auch von Testseiten benutzt.
export function buildScene(model, mo, { primary = [], secondary = [], brace = [] } = {}) {
  const { meta, bones, parts, rig } = model;
  mo = prepare(rig, mo, bones);
  const NB = bones.length;
  const uB = { value: Array.from({ length: NB }, () => new T.Matrix4()) };
  const SK = `attribute vec4 sIdx; attribute vec4 sW; uniform mat4 uB[${NB}];
mat4 skinM(){ return uB[int(sIdx.x)]*sW.x + uB[int(sIdx.y)]*sW.y + uB[int(sIdx.z)]*sW.z + uB[int(sIdx.w)]*sW.w; }`;
  const uIn = { value: 0 }, none = { value: 0 }; // Knochen in der Muskelansicht etwas dünner, damit sie nicht durch die Haut stoßen
  const VS = SK + `uniform float uIn; attribute vec3 fib; attribute float cav; varying vec3 vN; varying vec3 vP; varying vec3 vF; varying float vC; void main(){ vF=fib; vC=cav; mat4 m=skinM(); vec4 wp=m*vec4(position,1.); wp.xyz-=normalize(mat3(m)*normal)*uIn; vN=normalize(normalMatrix*mat3(m)*normal); vec4 p=viewMatrix*wp; vP=p.xyz; gl_Position=projectionMatrix*p; }`;
  // Hände: zwischen locker, gestreckt und Faust überblenden
  const HND = `attribute vec3 pOpen; attribute vec3 nOpen; attribute vec3 pFist; attribute vec3 nFist; uniform vec3 uG;
vec3 hP(){ return position+(pOpen-position)*uG.x+(pFist-position)*uG.y; } vec3 hN(){ return normal+(nOpen-normal)*uG.x+(nFist-normal)*uG.y; }`;
  const asHand = src => HND + src.replace(/vec4\(position,1\.\)/g, 'vec4(hP(),1.)').replace(/\*normal\)/g, '*hN())');
  const uG = { L: { value: new T.Vector3() }, R: { value: new T.Vector3() } };
  const S = new T.Scene();
  const hot = new Set(primary), soft = new Set(secondary), tense = new Set(brace); // brace: zum Schutz anspannen
  const mats = {};
  const matFor = (key, col, off) => {
    const k = key + off;
    if (!mats[k]) {
      const m = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uCol: { value: new T.Color(...col) }, uB, uIn: key === 'bone' ? uIn : none } });
      if (off) { m.polygonOffset = true; m.polygonOffsetFactor = off * 2; m.polygonOffsetUnits = off * 4; }
      mats[k] = m;
    }
    return mats[k];
  };
  const handMats = [], shown = []; // shown: [Netz, Ansicht, Rolle]
  for (const p of parts) {
    if (p.sd) {
      const u = { uB, uIn: none, uG: uG[p.sd] };
      const a = new T.ShaderMaterial({ vertexShader: asHand(VS), fragmentShader: FS, uniforms: { ...u, uCol: { value: new T.Color(...COL[p.g]) } } });
      const m = new T.Mesh(p.geo, a); m.frustumCulled = false; S.add(m); handMats.push(a); shown.push([m, p.view, p.g]);
      continue;
    }
    const key = p.g === 'skin' || p.g === 'bone' ? p.g : hot.has(p.g) ? 'hot' : tense.has(p.g) ? 'tense' : soft.has(p.g) ? 'soft' : 'base';
    const off = /trapezius|deltoid/.test(p.name) ? -1 : /latissimus/.test(p.name) ? 1 : /rectus abdominis/.test(p.name) ? OFF_ABS : 0; // gerader Bauch liegt im Modell unter der Sehnenplatte der seitlichen Bauchmuskeln
    const m = new T.Mesh(p.geo, matFor(key, COL[key], off)); m.frustumCulled = false; S.add(m); shown.push([m, p.view, key, p.body]);
  }
  // Knochenansicht: Skelett, dazu nur die Muskeln, um die es geht
  function skeleton(on) {
    uIn.value = on ? 0 : 2.5;
    for (const [m, , , body] of shown) if (body) m.geometry.setDrawRange(0, on ? Infinity : body);
    for (const [m, view, role] of shown) m.visible = on ? view !== 'body' && !['base', 'skin'].includes(role) : view !== 'bones';
  }
  skeleton(false);
  const floor = new T.Mesh(new T.PlaneGeometry(4000, 4000), new T.ShaderMaterial({ vertexShader: SH_VS, fragmentShader: SH_FS, transparent: true, depthWrite: false,
    uniforms: { uA: { value: new Float32Array(NSEG * 4) }, uE: { value: new Float32Array(NSEG * 4) } } }));
  floor.position.z = rig.FLOOR - 1; S.add(floor);
  const bg = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ vertexShader: BG_VS, fragmentShader: BG_FS, depthTest: false, depthWrite: false }));
  bg.renderOrder = -1; bg.frustumCulled = false; S.add(bg);
  const props = makeProps(S, mo.props || [], rig);
  const disposables = [...Object.values(mats), ...handMats, floor.geometry, floor.material, bg.geometry, bg.material, ...props.disposables];
  // Strecken für den Bodenschatten: [Knochen, Gelenk, Knochen, Gelenk, Dicke]
  const LIMBS = [['head', 'hpiv', 'head', 'hpiv', 85], ['thorax', 'npiv', 'lumbar', 'lpiv', 130], ['lumbar', 'lpiv', 'pelvis', 'pelvis', 135]];
  for (const s of ['_L', '_R']) LIMBS.push([`hum${s}`, `gh${s}`, `hum${s}`, `el${s}`, 45], [`fore${s}`, `el${s}`, `hand${s}`, `wr${s}`, 32], [`femur${s}`, `hip${s}`, `femur${s}`, `kn${s}`, 70], [`tibia${s}`, `kn${s}`, `tibia${s}`, `an${s}`, 42]);
  const pt = new T.Vector3(), q0 = new T.Vector3();
  function shadow(sol) {
    const { uA, uE } = floor.material.uniforms, F = rig.FLOOR; let n = 0;
    const put = (a, b, r) => { if (n >= NSEG) return; uA.value.set([a.x, a.y, a.z - F - r, r], n * 4); uE.value.set([b.x, b.y, b.z - F - r, r], 4 * n++); };
    for (const [b1, k1, b2, k2, r] of LIMBS) put(pt.fromArray(meta.joints[k1]).applyMatrix4(sol.M[b1]), q0.fromArray(meta.joints[k2]).applyMatrix4(sol.M[b2]), r);
    for (const s of ['_L', '_R']) { // Ferse bis Zehen
      const an = meta.joints[`an${s}`]; if (!sol.M[`foot${s}`]) continue;
      put(pt.set(an[0], an[1] + 35, 20).applyMatrix4(sol.M[`foot${s}`]), q0.set(an[0] * 1.15, an[1] - 160, 5).applyMatrix4(sol.M[`foot${s}`]), 38);
    }
    props.segments(put);
    while (n < NSEG) uA.value[4 * n++ + 3] = 0;
  }
  function pose(t) {
    const st = sample(mo, t);
    const sol = rig.solve(st.pose, bones); halfBones(sol.M, meta.joints);
    for (const sd of ['L', 'R']) if (sol.grasp[sd]) uG[sd].value.set(sol.grasp[sd].open * (1 - sol.grasp[sd].fist), sol.grasp[sd].fist, 0);
    bones.forEach((b, i) => uB.value[i].copy(sol.M[b]));
    props.update(sol); shadow(sol);
    return { ...st, sol };
  }
  // Bereich, den Körper und Geräte über die ganze Bewegung einnehmen (für die Kamera)
  function bounds() {
    const mn = new T.Vector3(1e9, 1e9, 1e9), mx = new T.Vector3(-1e9, -1e9, -1e9);
    const pts = [];
    const add = v => { mn.min(v); mx.max(v); pts.push(v.clone()); };
    const J = meta.joints, JP = [['head', 'hpiv', 140], ['thorax', 'tpiv', 170], ['pelvis', 'pelvis', 150]];
    for (let i = 0; i < 16; i++) {
      const { sol } = pose(i / 16);
      const hc = new T.Vector3(...J.hpiv).applyMatrix4(sol.M.head);
      for (const a of ['x', 'y', 'z']) for (const s of [140, -140]) { const v = hc.clone(); v[a] += s; add(v); }
      for (const sd of ['L', 'R']) if (sol.M[`foot_${sd}`]) add(new T.Vector3(J[`an_${sd}`][0], J[`an_${sd}`][1] - 190, 0).applyMatrix4(sol.M[`foot_${sd}`])); // Zehen, auch wenn sie nach hinten zeigen
      for (const [b, k, r] of JP) { const c = new T.Vector3(...J[k]).applyMatrix4(sol.M[b]); add(c.clone().addScalar(r)); add(c.clone().addScalar(-r)); }
      for (const sd of ['L', 'R']) {
        if (sol.hands[sd]) { add(sol.hands[sd].clone().addScalar(60)); add(sol.hands[sd].clone().addScalar(-60)); }
        for (const [b, k] of [[`hum_${sd}`, `el_${sd}`], [`tibia_${sd}`, `kn_${sd}`]]) add(new T.Vector3(...J[k]).applyMatrix4(sol.M[b]));
        if (sol.feet[sd]) { add(sol.feet[sd].clone().add(new T.Vector3(80, 60, -70))); add(sol.feet[sd].clone().add(new T.Vector3(-80, -200, 0))); }
      }
      for (const v of props.extent()) add(v);
    }
    return { mn, mx, pts };
  }
  return { scene: S, pose, bounds, skeleton, dispose: () => disposables.forEach(d => d.dispose()) };
}

// Scheibe mit abgerundetem Rand, vertiefter Fläche und Nabe, flat: Kopf einer Kurzhantel. Gleiche Maße wie der Zylinder (Radius 1, Höhe 1)
function disc(flat) {
  const half = flat ? [[0.7, 0.45], [0.78, 0.5], [0.86, 0.5], [0.95, 0.46], [0.99, 0.4], [1, 0.34]] : [[0.2, 0.5], [0.22, 0.42], [0.24, 0.26], [0.3, 0.22], [0.66, 0.22], [0.74, 0.28], [0.78, 0.44], [0.82, 0.5], [0.93, 0.5], [0.975, 0.44], [1, 0.3]];
  const prof = [[0, half[0][1]], ...half, ...half.slice().reverse().map(([r, y]) => [r, -y]), [0, -half[0][1]]], N = 64, M = prof.length;
  const pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; for (const [r, y] of prof) pos.push(Math.sin(a) * r, y, Math.cos(a) * r); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(idx), 1)); g.computeVertexNormals();
  const no = g.getAttribute('normal').array; for (let k = 0; k < M * 3; k++) { const e = N * M * 3 + k; no[k] = no[e] = no[k] + no[e]; } // Naht: Anfang und Ende gleich beleuchten, der Shader normiert
  return g;
}

// Salbeigrün ist, was man greift oder bewegt (Griffe heller); Bänke, Kästen, Pfosten und Seile bleiben grau.
// Geräte: Langhantel, Kurzhanteln, Kettlebell, Bauchroller, Bank/Kasten, Stange, Kabelzug, Band
function makeProps(S, list, rig) {
  const mat = c => new T.ShaderMaterial({ vertexShader: PVS, fragmentShader: FS, uniforms: { uCol: { value: new T.Color(...c) } } });
  const steel = mat([0.635, 0.616, 0.584]), pad = mat([0.412, 0.404, 0.416]), gear = mat([0.553, 0.69, 0.541]), grip = mat([0.788, 0.839, 0.761]);
  const disposables = [steel, pad, gear, grip];
  const cylG = new T.CylinderGeometry(1, 1, 1, 48), boxG = new T.BoxGeometry(1, 1, 1), sphG = new T.SphereGeometry(1, 40, 28), discG = disc(), headG = disc(true); // Hantelscheibe, Kurzhantelkopf
  disposables.push(cylG, boxG, sphG, discG, headG);
  const Yax = new T.Vector3(0, 1, 0);
  const seg = (m, a, b, r) => { const d = b.clone().sub(a), l = d.length(); m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(r, Math.max(l, 0.01), r); if (l > 1e-6) m.quaternion.setFromUnitVectors(Yax, d.multiplyScalar(1 / l)); m.visible = true; };
  const add = (g, m) => { const x = new T.Mesh(g, m); x.frustumCulled = false; S.add(x); all.push(x); return x; };
  const V = a => new T.Vector3(a[0], a[1], a[2]);
  const ups = [], ext = [], all = [];
  // Wand oder Rückenlehne: wird durchsichtig, sobald sie beim Drehen vor dem Körper steht
  const seeThrough = (m, y, thick) => {
    const n = y < -92 ? 1 : -1, face = y + n * thick / 2; // Seite, die zum Körper zeigt
    m.material = new T.ShaderMaterial({ vertexShader: PVS, fragmentShader: 'uniform float uA; ' + FS.replace('vec4(c,1.)', 'vec4(c,uA)'), transparent: true, uniforms: { uCol: pad.uniforms.uCol, uA: { value: 1 } } });
    disposables.push(m.material);
    m.onBeforeRender = (r, s, cam, g, mt) => {
      const k = Math.max(0, Math.min(1, n * (cam.position.y - face) / cam.position.distanceTo(m.position) / 0.12)), a = 0.3 + 0.7 * k * k * (3 - 2 * k);
      if (mt.uniforms?.uA) mt.uniforms.uA.value = a; else mt.opacity = a;
      mt.depthWrite = a > 0.95;
    };
  };
  const handAxis = (sol, sd) => new T.Vector3(1, 0, 0).transformDirection(sol.M[`hand_${sd}`]).multiplyScalar(sd === 'R' ? -1 : 1);
  for (const p of list) {
    if (p.k === 'box') { // feste Kiste/Bank: box [[x0,y0,z0],[x1,y1,z1]], optional rx (Neigung um x, Grad) um die Kante bei y0
      const [a, b] = p.box; const m = add(boxG, pad);
      m.scale.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (p.rx) { const piv = new T.Group(); piv.position.set(0, p.pivot ? p.pivot[0] : a[1], p.pivot ? p.pivot[1] : b[2]); piv.rotation.x = p.rx * Math.PI / 180; S.remove(m); piv.add(m); S.add(piv); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - piv.position.y, (a[2] + b[2]) / 2 - piv.position.z); piv.updateMatrixWorld(true); }
      else m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      if (b[2] > 1200) seeThrough(m, (a[1] + b[1]) / 2, b[1] - a[1]);
      ext.push(() => [V(a), V(b)]);
    } else if (p.k === 'slab') { // Polster/Platte: Mitte c, Größe [x, y, z], gekippt um x (Grad)
      const m = add(boxG, pad); m.position.set(...p.c); m.scale.set(...p.size); m.rotation.x = (p.rx || 0) * Math.PI / 180;
      if (p.wall) seeThrough(m, p.c[1], p.size[1]);
      const hs = p.size.map(x => x / 2); ext.push(() => [V(p.c).add(V(hs)), V(p.c).sub(V(hs))]);
    } else if (p.k === 'goblet') { // eine Kurzhantel senkrecht mit beiden Händen
      const h = add(cylG, grip), e = [add(headG, gear), add(headG, gear)];
      ups.push(sol => {
        const c = sol.hands.L.clone().add(sol.hands.R).multiplyScalar(0.5);
        const ax = new T.Vector3(0, 0, 1).transformDirection(sol.M.thorax);
        const top = c.clone().addScaledVector(ax, -20);
        seg(h, top.clone().addScaledVector(ax, -230), top.clone().addScaledVector(ax, 10), 16);
        seg(e[0], top.clone().addScaledVector(ax, -10), top.clone().addScaledVector(ax, 50), p.r || 70);
        seg(e[1], top.clone().addScaledVector(ax, -290), top.clone().addScaledVector(ax, -220), p.r || 70);
      });
    } else if (p.k === 'bar') { // feste Stange von a nach b
      const post = p.a[2] !== p.b[2] || p.r >= 40; // Pfosten und Fußpolster greift man nicht
      const m = add(cylG, post ? steel : gear); seg(m, V(p.a), V(p.b), p.r || 16); ext.push(() => [V(p.a), V(p.b)]);
    } else if (p.k === 'barbell') { // Langhantel in beiden Händen
      const bar = add(cylG, grip), pl = [add(discG, gear), add(discG, gear)], plates = p.plates !== false;
      let last = [];
      ups.push(sol => {
        const a = sol.hands.L, b = sol.hands.R, dir = a.clone().sub(b).normalize(), c = a.clone().add(b).multiplyScalar(0.5);
        seg(bar, c.clone().addScaledVector(dir, -1100), c.clone().addScaledVector(dir, 1100), 14);
        [1, -1].forEach((s, i) => { if (plates) seg(pl[i], c.clone().addScaledVector(dir, s * 760), c.clone().addScaledVector(dir, s * 840), p.r || 225); else pl[i].visible = false; });
        last = [];
        for (const s2 of [1, -1]) for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) last.push(c.clone().addScaledVector(dir, s2 * 840).add(new T.Vector3(0, dx * 225, dz * 225)));
      });
      ext.push(() => last);
    } else if (p.k === 'dumbbell') { // Kurzhantel in jeder (oder einer) Hand
      for (const sd of p.side ? [p.side] : ['L', 'R']) {
        const h = add(cylG, grip), e = [add(headG, gear), add(headG, gear)];
        ups.push(sol => {
          if (!sol.hands[sd]) return;
          const c = sol.hands[sd], ax = handAxis(sol, sd);
          seg(h, c.clone().addScaledVector(ax, -75), c.clone().addScaledVector(ax, 75), 15);
          [1, -1].forEach((s, i) => seg(e[i], c.clone().addScaledVector(ax, s * 70), c.clone().addScaledVector(ax, s * 140), p.r || 55));
        });
      }
    } else if (p.k === 'wheel') { // Bauchroller: Rad zwischen den Händen
      const w = add(cylG, gear), h = add(cylG, grip);
      ups.push(sol => {
        const a = sol.hands.L, b = sol.hands.R, d = a.clone().sub(b).normalize(), c = a.clone().add(b).multiplyScalar(0.5);
        seg(w, c.clone().addScaledVector(d, -28), c.clone().addScaledVector(d, 28), p.r || 95);
        seg(h, a.clone().addScaledVector(d, 55), b.clone().addScaledVector(d, -55), 14);
      });
    } else if (p.k === 'kettlebell') { // Kettlebell mit beiden Händen (oder einer)
      const bell = add(sphG, gear), hd = add(cylG, grip);
      ups.push(sol => {
        const hs = (p.side ? [p.side] : ['L', 'R']).map(s => sol.hands[s]).filter(Boolean);
        const c = hs.reduce((a, v) => a.add(v), new T.Vector3()).multiplyScalar(1 / hs.length);
        const el = new T.Vector3(...(p.side === 'R' ? [-rig.J.el.x, rig.J.el.y, rig.J.el.z] : [rig.J.el.x, rig.J.el.y, rig.J.el.z])).applyMatrix4(sol.M[`fore_${p.side || 'L'}`]);
        const dn = c.clone().sub(el).normalize();
        if (p.rack) bell.position.copy(c).addScaledVector(new T.Vector3(0, 1, 0).transformDirection(sol.M[`hand_${p.side || 'L'}`]), 95).addScaledVector(dn, -45); // über Kopf: Kugel liegt hinten am Unterarm
        else bell.position.copy(c).addScaledVector(dn, 150);
        bell.scale.setScalar(p.r || 105); bell.visible = true;
        const ax = handAxis(sol, p.side || 'L'); seg(hd, c.clone().addScaledVector(ax, -70), c.clone().addScaledVector(ax, 70), 12);
      });
    } else if (p.k === 'cable') { // Kabelzug: Seil vom Umlenkpunkt; mode 'bar' (Stange), 'mid' (Griff zwischen den Händen), 'rope' (Seil), 'grip' (ein Griff, mit side), sonst je Hand
      const sides = p.side ? [p.side] : ['L', 'R'];
      const line = add(cylG, steel), l2 = add(cylG, steel), handle = add(cylG, gear), r1 = add(cylG, gear), r2 = add(cylG, gear);
      const an = V(p.anchor);
      const pulley = add(sphG, pad); pulley.position.copy(an); pulley.scale.setScalar(45);
      ext.push(() => [an.clone().addScalar(60), an.clone().addScalar(-60)]);
      ups.push(sol => {
        const hs = sides.map(s => sol.hands[s]);
        const mid = hs.reduce((a, v) => a.add(v), new T.Vector3()).multiplyScalar(1 / hs.length);
        [l2, handle, r1, r2].forEach(m => { m.visible = false; });
        if (p.mode === 'bar' && hs.length === 2) {
          const d = hs[0].clone().sub(hs[1]).normalize(), w = (p.w || 500) / 2;
          seg(line, an, mid, 3); seg(handle, mid.clone().addScaledVector(d, w), mid.clone().addScaledVector(d, -w), 13);
        } else if (p.mode === 'rope' && hs.length === 2) {
          const j = mid.clone().lerp(an, 0.2); seg(line, an, j, 3); seg(r1, j, hs[0], 10); seg(r2, j, hs[1], 10);
        } else if (p.mode === 'mid') {
          seg(line, an, mid, 3);
          if (hs.length === 2) { const d = hs[0].clone().sub(hs[1]); const l = d.length(); d.normalize(); seg(handle, mid.clone().addScaledVector(d, l / 2 + 50), mid.clone().addScaledVector(d, -l / 2 - 50), 13); }
        } else {
          seg(line, an, hs[0], 3); if (hs[1]) seg(l2, an, hs[1], 3);
          if (p.mode === 'grip') { const ax = handAxis(sol, sides[0]); seg(handle, hs[0].clone().addScaledVector(ax, -62), hs[0].clone().addScaledVector(ax, 62), 14); }
        }
      });
    } else if (p.k === 'band') { // Widerstandsband zwischen den Händen, von der linken Hand zu anchor oder von jeder Hand zu anchors [links, rechts]
      const m = add(cylG, gear);
      if (p.anchors) {
        const m2 = add(cylG, gear), [a, b] = p.anchors.map(V);
        ups.push(sol => { seg(m, sol.hands.L, a, 9); seg(m2, sol.hands.R, b, 9); });
        ext.push(() => [a, b]);
      } else ups.push(sol => seg(m, sol.hands.L, p.anchor ? V(p.anchor) : sol.hands.R, 9));
    } else if (p.k === 'roller') { // Polster an den Unterschenkeln (Beinstrecker/-beuger), an Knöchel gebunden
      const m = add(cylG, gear);
      ups.push(sol => {
        const aL = sol.feet.L, aR = sol.feet.R; if (!aL || !aR) return;
        const tL = rig.J.kn.clone().applyMatrix4(sol.M.tibia_L);
        const sh = aL.clone().sub(tL).normalize(); // Schienbein-Richtung
        const n = new T.Vector3(1, 0, 0).transformDirection(sol.M.tibia_L).cross(sh).normalize();
        const c = aL.clone().add(aR).multiplyScalar(0.5).addScaledVector(sh, -(p.up || 60)).addScaledVector(n, p.side === 'back' ? 95 : -95);
        seg(m, c.clone().setX(-260), c.clone().setX(260), 50);
      });
    } else if (p.k === 'platform') { // Fußplatte (Beinpresse), an den Füßen ausgerichtet
      const m = add(boxG, gear);
      ups.push(sol => {
        const a = sol.feet.L, b = sol.feet.R; if (!a || !b) return;
        const c = a.clone().add(b).multiplyScalar(0.5);
        const q = new T.Quaternion().setFromRotationMatrix(sol.M.foot_L);
        const sole = new T.Vector3(0, 0, -1).applyQuaternion(q);
        m.position.copy(c).addScaledVector(sole, 75).add(new T.Vector3(0, 0, 0)); m.quaternion.copy(q); m.scale.set(700, 380, 30);
      });
    }
  }
  return {
    disposables,
    // Geräte als Strecken für den Bodenschatten (Wände und dünne Seile nicht)
    segments(put) {
      const a = new T.Vector3(), b = new T.Vector3();
      for (const m of all) {
        if (!m.visible || m.material.transparent) continue;
        const s = m.scale, cyl = m.geometry === cylG || m.geometry === discG || m.geometry === headG;
        if (cyl && s.x < 9) continue;
        m.updateWorldMatrix(true, false);
        const along = cyl ? 'y' : s.x > s.y ? 'x' : 'y', half = cyl ? s.y / 2 : m.geometry === sphG ? 0 : Math.abs(s.x - s.y) / 2, r = cyl ? s.x : m.geometry === sphG ? s.x : Math.min(s.x, s.y) / 2;
        a.set(0, 0, m.geometry === boxG ? -0.5 : 0); b.copy(a); const k = half / s[along]; a[along] = k; b[along] = -k;
        a.applyMatrix4(m.matrixWorld); b.applyMatrix4(m.matrixWorld);
        if (m.geometry === boxG) { a.z += r; b.z += r; } // put() rechnet ab Unterkante
        put(a, b, r);
      }
    },
    update: sol => ups.forEach(u => u(sol)),
    extent: () => ext.flatMap(f => f()),
  };
}

// Kamera so setzen, dass die ganze Bewegung (inkl. Geräte) im Bild bleibt – unabhängig vom Drehwinkel
export function makeView({ mn, mx, pts }, mo) {
  const ctr = mn.clone().add(mx).multiplyScalar(0.5);
  const rel = pts.map(p => p.clone().sub(ctr));
  const f = new T.Vector3(), r = new T.Vector3(), u = new T.Vector3(), Z = new T.Vector3(0, 0, 1), c = new T.Vector3();
  let cur = 0;
  return {
    az: (mo.view ?? 90) * Math.PI / 180, el: (mo.el ?? 10) * Math.PI / 180,
    place(cam, az, el, smooth = false) {
      f.set(Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)); // Richtung zur Kamera
      r.crossVectors(Z, f).normalize(); u.crossVectors(f, r);
      const tv = Math.tan(cam.fov * Math.PI / 360), th = tv * cam.aspect;
      // Bildmitte = Mitte der projizierten Punkte, Abstand so, dass alle Punkte hineinpassen
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of rel) { const x = p.dot(r), y = p.dot(u); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      c.copy(ctr).addScaledVector(r, (x0 + x1) / 2).addScaledVector(u, (y0 + y1) / 2);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      let d = 0;
      for (const p of rel) { const z = p.dot(f); d = Math.max(d, z + Math.abs(p.dot(r) - cx) / th, z + Math.abs(p.dot(u) - cy) / tv); }
      d *= 1.06;
      cur = smooth && cur ? cur + (d - cur) * 0.15 : d;
      cam.position.copy(c).addScaledVector(f, cur);
      cam.up.set(0, 0, 1); cam.lookAt(c);
    },
  };
}

let showBones = false; // Knochenansicht gilt für alle Übungen, bis die App neu startet
// In der Übungsansicht einhängen. el enthält .m3d-stage, .m3d-phase und die Knöpfe.
export async function mount3d(el, ex, onFail, alive = () => true) {
  const mo = motionFor(ex);
  if (!mo) return null;
  const stage = el.querySelector('.m3d-stage'), phase = el.querySelector('.m3d-phase');
  stage.innerHTML = '<div class="m3d-hint">Lädt …</div>';
  const model = await loadModel();
  if (!el.isConnected || !alive()) return null;
  stage.innerHTML = '<div class="m3d-hint">Ziehen zum Drehen</div>';
  const R = new T.WebGLRenderer({ antialias: true });
  R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  R.setClearColor(0x2c2c30);
  stage.prepend(R.domElement);
  // Grafikfehler sichtbar machen, statt eine leere Fläche zu zeigen
  let shaderError = false, stopped = false;
  R.debug.onShaderError = (gl, prog) => { console.warn('3D-Shader', gl.getProgramInfoLog(prog)); shaderError = true; };
  R.domElement.addEventListener('webglcontextlost', () => { if (!stopped) { dispose(); onFail?.('Grafikkontext verloren'); } });
  const sc = buildScene(model, mo, { ...ex, brace: braceFor(ex).groups });
  const cam = new T.PerspectiveCamera(22, 1, 10, 40000);
  const view = makeView(sc.bounds(), mo);
  let az = view.az, el0 = view.el, speed = 0.5, playing = true, tt = 0, last = performance.now();
  function fit() {
    const w = stage.clientWidth || 300, h = stage.clientHeight || 300;
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  const place = () => view.place(cam, az, el0, true);
  const ro = new ResizeObserver(fit); ro.observe(stage); fit();
  // Drehen per Ziehen (waagrecht), senkrechtes Wischen scrollt die Seite weiter
  let drag = null;
  stage.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, az, el0]; });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    az = drag[2] - (e.clientX - drag[0]) * 0.01;
    if (e.pointerType === 'mouse') el0 = Math.max(-0.2, Math.min(0.9, drag[3] + (e.clientY - drag[1]) * 0.005));
  });
  const end = () => { drag = null; };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  let lastLabel = '';
  function frame(now) {
    if (stopped) return;
    if (!el.isConnected) { dispose(); return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (el.classList.contains('off') || el.closest('[hidden]')) { requestAnimationFrame(frame); return; } // umgeschaltet: nicht rechnen
    if (playing) tt = (tt + dt * speed / mo.keys.reduce((a, k) => a + k.d, 0)) % 1;
    const st = sc.pose(tt);
    if (st.label !== lastLabel) { lastLabel = st.label; phase.textContent = st.label; }
    place();
    R.render(sc.scene, cam);
    if (shaderError) { dispose(); onFail?.('Shader'); return; }
    requestAnimationFrame(frame);
  }
  function dispose() {
    stopped = true; ro.disconnect(); sc.dispose(); R.dispose(); R.forceContextLoss?.(); R.domElement.remove();
  }
  requestAnimationFrame(frame);
  // Knöpfe im Bild: Pause, Tempo (reihum), Erklärung ein und aus
  const pb = el.querySelector('[data-m3d-play]'), sb = el.querySelector('[data-m3d-speed]'), ib = el.querySelector('[data-m3d-info]'), info = el.querySelector('.m3d-info');
  const SPEEDS = [[0.25, '¼×'], [0.5, '½×'], [1, '1×']];
  const setPlaying = on => { playing = on; pb.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="${on ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5v14l11-7z'}"/></svg>`; pb.setAttribute('aria-label', on ? 'Pause' : 'Weiter'); };
  setPlaying(true);
  const kb = el.querySelector('[data-m3d-bones]');
  const setBones = on => { showBones = on; sc.skeleton(on); kb.classList.toggle('on', on); kb.setAttribute('aria-pressed', on); };
  setBones(showBones); kb.onclick = () => setBones(!showBones);
  pb.onclick = () => setPlaying(!playing);
  sb.onclick = () => { const [v, t] = SPEEDS[(SPEEDS.findIndex(x => x[0] === speed) + 1) % SPEEDS.length]; speed = v; sb.textContent = t; setPlaying(true); };
  ib.onclick = () => { info.hidden = !info.hidden; ib.classList.toggle('on', !info.hidden); ib.setAttribute('aria-expanded', !info.hidden); };
  return { dispose, seek(t) { tt = t; setPlaying(false); } };
}

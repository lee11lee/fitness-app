// 3D-Muskelmodell in der Übungsansicht.
// Modell: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan (Muskeln und Knochen, vereinfacht).
// Jeder Eckpunkt hängt mit bis zu vier Gewichten an Knochen des Skeletts (rig3d.js); die Haltung kommt aus motions3d.js.
import { braceFor } from './safety.js';
import * as T from './vendor/three.min.js';
import { unpack } from './modell.js';
import { makeRig, sample, prepare } from './rig3d.js';
import { MOTIONS3D } from './motions3d.js';
import { motionFor } from './motions3d-coach.js';
import { rolesFor } from './muscle-focus.js';
import './hands3d.js'; // Handhaltung je Bewegung (lädt auch Yoga und Surf)

export { MOTIONS3D };

const BASE = new URL('../models/', import.meta.url);
let modelP = null;
// Modell einmal laden und die Geometrien für alle späteren Ansichten aufheben
export function loadModel() {
  if (!modelP) modelP = (async () => {
    // Der Offline-Speicher prüft nur den Namen: Eine geänderte Figur bekommt einen neuen (tools/modell/bauen.mjs)
    const r = await fetch(new URL('figur4.bin', BASE), { signal: AbortSignal.timeout(25000) }); // hängende Verbindung abbrechen
    if (!r.ok) throw new Error('Figur: ' + r.status);
    const { bones, joints, groups, chest, parts } = unpack(await r.arrayBuffer());
    for (const p of parts) {
      const g = p.geo = new T.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new T.BufferAttribute(a, k));
      g.setIndex(new T.BufferAttribute(p.idx, 1));
      // Die Körperform hat drei Handformen: locker, gestreckt, Faust
      p.pos.forEach((a, k) => { set('position', a, 3); g.deleteAttribute('normal'); g.computeVertexNormals(); if (k) { set(['', 'pOpen', 'pFist'][k], a, 3); g.setAttribute(['', 'nOpen', 'nFist'][k], g.getAttribute('normal')); } else p.first = [g.getAttribute('position'), g.getAttribute('normal')]; });
      g.setAttribute('position', p.first[0]); g.setAttribute('normal', p.first[1]);
      set('sIdx', p.bone, 4); set('sW', p.weight, 4); set('cav', p.cav, 1);
      if (p.fib) { set('fib', p.fib, 3); set('hold', p.hold, 3); set('ht', pairs(p.high, p.ten), 2); }
    }
    const shell = parts.pop(); // glatte Körperform; ihr Schattenfeld trägt die Nummer der Muskelgruppe, die dort außen liegt
    shell.group = Array.from(shell.cav, x => groups[Math.round(x * 63)]);
    shell.geo.setAttribute('bare', new T.BufferAttribute(spread(shell.idx, Float32Array.from(shell.group, g => (g === 'skin' ? 1 : 0)), 1), 1));
    const [frame, core] = ['bone', 'core'].map(g => parts.filter(p => p.g === g)), muscles = parts.filter(p => !frame.includes(p) && !core.includes(p));
    return { meta: { joints }, bones, parts: muscles, frame, core, shell, chest, all: together(muscles, 16), skeleton: together(frame, 0), rig: makeRig(joints, chest) };
  })().catch(e => { modelP = null; throw e; });
  return modelP;
}

// Zwei Werte je Punkt abwechselnd in ein Feld
const pairs = (a, b) => { const o = new Float32Array(a.length * 2); for (let i = 0; i < a.length; i++) { o[i * 2] = a[i]; o[i * 2 + 1] = b[i]; } return o; };

// Werte an den Eckpunkten mit den Nachbarn mitteln, damit Farbzonen weich auslaufen (k Werte je Punkt)
function spread(idx, a, k) {
  for (let it = 0; it < 4; it++) {
    const s = a.slice(), n = new Float32Array(a.length / k).fill(1);
    for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { const i = idx[t + e], j = idx[t + (e + 1) % 3]; n[i]++; for (let x = 0; x < k; x++) s[i * k + x] += a[j * k + x]; }
    a = s.map((x, i) => x / n[i / k | 0]);
  }
  return a;
}

// Halbweg-Knochen an Knöchel, Handgelenk, Knie und Ellbogen: halb so weit gedreht, damit Haut und Muskeln sich rund biegen statt zu knicken. Am Knie trägt er die Kniescheibe. [Name, Anfang, Ende, Gelenk]
const HALF = [['foot2', 'tibia', 'foot', 'an'], ['hand2', 'fore2', 'hand', 'wr'], ['knee', 'femur', 'tibia', 'kn'], ['elbow', 'hum', 'fore', 'el']];
const qa = new T.Quaternion(), qb = new T.Quaternion(), hj = new T.Vector3(), hr = new T.Vector3(), va = new T.Vector3(), vb = new T.Vector3(), one = new T.Vector3(1, 1, 1);
// Unterarm: vier Zwischenknochen tw1 bis tw4 verteilen die Drehung, die Mittellinie Ellbogen–Handgelenk bleibt gerade (Gewichte: tools/modell/bauen.mjs)
const TWIST = 4;
// Stellt die Zwischenknochen aus den Lagen M der echten Knochen. J: Gelenkpunkte in Ruhe
export function halfBones(M, J) {
  for (const sd of ['L', 'R']) {
    const A = M[`fore_${sd}`], B = M[`fore2_${sd}`]; if (!B) continue;
    for (let k = 1; k <= TWIST; k++) {
      const s = k / (TWIST + 1); qa.setFromRotationMatrix(A).slerp(qb.setFromRotationMatrix(B), s);
      va.fromArray(J[`el_${sd}`]).applyMatrix4(A).lerp(vb.fromArray(J[`wr_${sd}`]).applyMatrix4(B), s);
      hj.fromArray(J[`el_${sd}`]).lerp(hr.fromArray(J[`wr_${sd}`]), s).applyQuaternion(qa);
      M[`tw${k}_${sd}`] = new T.Matrix4().compose(va.sub(hj), qa, one);
    }
  }
  for (const [b, from, to, j] of HALF) for (const sd of ['L', 'R']) {
    const A = M[`${from}_${sd}`], B = M[`${to}_${sd}`]; if (!B) continue;
    qa.setFromRotationMatrix(A).slerp(qb.setFromRotationMatrix(B), 0.5);
    hj.fromArray(J[`${j}_${sd}`]); hr.copy(hj).applyQuaternion(qa); hj.applyMatrix4(B).sub(hr);
    M[`${b}_${sd}`] = new T.Matrix4().compose(hj, qa, one);
  }
}
// Felder der Muskeln und Knochen im Shader (siehe tools/modell/muskeln.py)
const FIELDS = [['position', 3], ['normal', 3], ['fib', 3], ['hold', 3], ['ht', 2], ['sIdx', 4], ['sW', 4], ['cav', 1]];
// Alle Teile in einem Netz mit gröberen Dreiecken, für die durchscheinende Schicht: ein Zeichenaufruf statt rund 150 und viel weniger zu rechnen.
// Punkte im selben Würfel (size in mm, 0 = nichts zusammenfassen), die in dieselbe Richtung zeigen, fallen auf einen zusammen. p.coarse = Dreiecke eines Teils im gemeinsamen Netz
function together(parts, size) {
  const keep = []; let base = 0;
  for (const p of parts) {
    const P = p.geo.getAttribute('position').array, N = p.geo.getAttribute('normal').array, n = P.length / 3, seen = new Map(), to = new Uint32Array(n), pick = [], out = [];
    for (let i = 0; i < n; i++) {
      let key = i; if (size) { key = 0; for (let x = 0; x < 3; x++) key = key * 1024 + Math.round(P[i * 3 + x] / size) + 512; key = key * 8 + (N[i * 3] > 0) + 2 * (N[i * 3 + 1] > 0) + 4 * (N[i * 3 + 2] > 0); }
      if (!seen.has(key)) { seen.set(key, base + pick.length); pick.push(i); } to[i] = seen.get(key);
    }
    for (let t = 0; t < p.idx.length; t += 3) { const a = to[p.idx[t]], b = to[p.idx[t + 1]], c = to[p.idx[t + 2]]; if (a !== b && b !== c && c !== a) out.push(a, b, c); }
    p.coarse = out; keep.push(pick); base += pick.length;
  }
  const all = new T.BufferGeometry();
  for (const [n, k] of FIELDS) {
    const o = new Float32Array(base * k); let at = 0;
    parts.forEach((p, q) => { const a = p.geo.getAttribute(n).array; for (const i of keep[q]) for (let x = 0; x < k; x++) o[at++] = a[i * k + x]; });
    all.setAttribute(n, new T.BufferAttribute(o, k));
  }
  return all;
}
// Beanspruchte Muskeln matt und mit Fasern, der übrige Körper aus Milchglas, auf dunklem Grund wie die Vorschaubilder (von Lee gewählt)
// uA: Deckkraft, 0 = nur Tiefe. Alle Schichten teilen sich so dasselbe Shader-Programm, das Übersetzen kostet beim ersten Bild am meisten
// uFine: Feinheit der Fasern, 0 = keine (Geräte, Unbeteiligtes), 0.5 = angedeutet, 1 = Zielmuskel mit feinen Bündeln. vF = Lage quer zur Faser, vT = 1 an Sehnen
const FS = `uniform vec3 uCol; uniform float uA; uniform float uFine; varying vec3 vN; varying vec3 vP; varying vec3 vF; varying float vC; varying float vT;
float hs(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5); }
float nz(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 o=vec2(0.,1.);
 return mix(mix(mix(hs(i),hs(i+o.yxx),f.x),mix(hs(i+o.xyx),hs(i+o.yyx),f.x),f.y),mix(mix(hs(i+o.xxy),hs(i+o.yxy),f.x),mix(hs(i+o.xyy),hs(i+o.yyy),f.x),f.y),f.z); }
void main(){ if(uA<=0.){ gl_FragColor=vec4(0.); return; } vec3 n=normalize(vN), v=normalize(-vP), L=normalize(vec3(-.42,.70,.58)); float back=uFine>.3 && !gl_FrontFacing ? 1. : 0.; if(back>0.) n=-n; // Rückseite dünner Muskeln wie die Vorderseite
 float h=0., t=vT*step(.3,uFine);
 if(uFine>.3){ float w=length(fwidth(vF)); h=(nz(vF*.20)-.5)*.55*clamp(1.4-w*.25,0.,1.);
  if(uFine>.9) h+=(nz(vF*.55+7.)-.5)*.6*clamp(1.3-w*.5,0.,1.)+(nz(vF*1.4+3.)-.5)*.6*clamp(1.2-w*.9,0.,1.);
  h*=uFine*(1.-.55*t);
  vec3 dx=dFdx(vP), dy=dFdy(vP); vec3 r1=cross(dy,n), r2=cross(n,dx); float d=dot(dx,r1); vec3 g=(dFdx(h)*r1+dFdy(h)*r2)*sign(d); g*=.55/max(abs(d),1e-6); n=normalize(n-g*min(1.,.7/max(length(g),1e-4))); } // begrenzt, sonst entstehen schwarze Punkte an Dreieckskanten
 float k=clamp((dot(n,L)+.35)/1.35,0.,1.), e=1.-max(dot(n,v),0.), ao=1.-.62*(1.-back)*smoothstep(.10,.8,vC);
 vec3 c=mix(uCol,vec3(.93,.89,.82),t*.86)*(.40+.60*k+.10*(n.y*.5+.5))*(1.-.24*e*e*e)*ao*(1.+h*.34);
 gl_FragColor=vec4(c,uA);}`;
// Milchglas: glatte Körperform, in der Mitte fast klar, am Rand dicht. vK = 1 über beanspruchten Muskeln (dort klarer), vB = 1 an Kopf, Händen und Füßen (dort dichter)
const GLASS_FS = `uniform float uA; varying vec3 vN; varying vec3 vP; varying float vK; varying float vB;
void main(){ if(uA<=0.){ gl_FragColor=vec4(0.); return; } vec3 n=normalize(vN), v=normalize(-vP), L=normalize(vec3(-.42,.70,.58)); if(dot(n,v)<0.) n=-n;
 float k=clamp((dot(n,L)+.45)/1.45,0.,1.), r=pow(1.-max(dot(n,v),0.),1.6);
 vec3 c=mix(vec3(.80,.80,.79)*(.45+.65*k),vec3(.98,.97,.95)*(.6+.5*k),r);
 gl_FragColor=vec4(c,mix((.20+.18*vB)*(1.-.85*vK),.85,r)); }`;
const BG_VS = 'varying vec2 u; void main(){ u=position.xy; gl_Position=vec4(position.xy*2.,1.,1.); }';
const BG_FS = 'varying vec2 u; uniform vec3 uMid; uniform vec3 uRim; void main(){ float d=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5; vec3 c=mix(uMid,uRim,smoothstep(0.,.82,length((u-vec2(0.,.06))*vec2(1.,.9)))); gl_FragColor=vec4(c+d/200.,1.); }';
// Bodenschatten: Körperteile und Geräte als Strecken (Anfang, Ende, Dicke). Je höher über dem Boden, desto weicher und schwächer.
// Wird direkt im Boden gerechnet, ohne zusätzliche Zwischenbilder, damit es auch auf dem Handy flüssig bleibt.
const NSEG = 26;
const SH_VS = 'varying vec2 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xy; gl_Position=projectionMatrix*viewMatrix*p; }';
const SH_FS = `uniform vec4 uA[${NSEG}]; uniform vec4 uE[${NSEG}]; varying vec2 w;
void main(){ float l=1.; for(int i=0;i<${NSEG};i++){ vec4 a=uA[i], e=uE[i]; if(a.w>0.){ vec2 d=e.xy-a.xy; float t=clamp(dot(w-a.xy,d)/max(dot(d,d),1.),0.,1.);
 float h=max(mix(a.z,e.z,t),0.), s=30.+a.w*.35+h*.28, x=max(length(w-a.xy-d*t)-a.w*.75,0.)/s; l*=1.-.62*exp(-x*x)/(1.+h/330.); } }
 gl_FragColor=vec4(0.,0.,0.,(1.-l)*.7); }`;
const PVS = `varying vec3 vN; varying vec3 vP; varying vec3 vF; varying float vC; varying float vT; void main(){vF=vec3(0.);vC=0.;vT=0.;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}`;

// Farben je Design (js/ui/design.js): beanspruchte, helfende und angespannte Muskeln, übriger Körper, bewegtes Gerät und Griffe,
// Hintergrund in der Mitte und am Rand, Polster und Kästen, Farbe vor dem ersten Bild. Ab Design 2 steht die Figur auf der „Nachtbühne“: kräftigeres Orange und Blau vor dunklem Grund, in Mint (3) grün, in Taubenblau (4) fast schwarzblau, damit sich Blau abhebt
const LOOKS = {
  1: { hot: [0.878, 0.412, 0.169], soft: [0.867, 0.69, 0.549], tense: [0.373, 0.525, 0.639], rest: [0.863, 0.831, 0.78], gear: [0.553, 0.69, 0.541], grip: [0.788, 0.839, 0.761], mid: [0.265, 0.265, 0.285], rim: [0.095, 0.095, 0.105], pad: [0.412, 0.404, 0.416], clear: 0x2c2c30 },
  2: { hot: [0.95, 0.5, 0.3], soft: [0.9, 0.74, 0.62], tense: [0.33, 0.66, 0.95], rest: [0.8, 0.84, 0.92], gear: [0.56, 0.72, 0.66], grip: [0.78, 0.87, 0.83], mid: [0.231, 0.267, 0.345], rim: [0.118, 0.137, 0.176], pad: [0.47, 0.52, 0.63], clear: 0x2c3342 },
  3: { hot: [0.95, 0.5, 0.3], soft: [0.9, 0.74, 0.62], tense: [0.33, 0.66, 0.95], rest: [0.8, 0.84, 0.92], gear: [0.56, 0.72, 0.66], grip: [0.78, 0.87, 0.83], mid: [0.306, 0.416, 0.4], rim: [0.165, 0.231, 0.22], pad: [0.47, 0.52, 0.63], clear: 0x3a504c },
  4: { hot: [0.95, 0.5, 0.3], soft: [0.9, 0.74, 0.62], tense: [0.33, 0.66, 0.95], rest: [0.8, 0.84, 0.92], gear: [0.56, 0.72, 0.66], grip: [0.78, 0.87, 0.83], mid: [0.227, 0.294, 0.345], rim: [0.102, 0.141, 0.173], pad: [0.47, 0.52, 0.63], clear: 0x2a3741 },
};
// Farben des gewählten Designs
export const look = () => LOOKS[document.documentElement.dataset.design] || LOOKS[1]; // Werkzeuge haben kein Design

// Werte von three.js, die im verkleinerten Paket keinen Namen haben: beide Seiten zeichnen (dünne Muskeln falten sich in der Bewegung), Schablone „ungleich“ und „ersetzen“
const BOTH_SIDES = 2, NOT_EQUAL = 517, REPLACE = 7681;
// Ab diesem Anteil gilt ein Zielmuskel als verdeckt. Dann verschwindet der Muskel darüber oder wird durchscheinend
const COVERED = 0.2;
// Welche Muskeln verdecken die Zielmuskeln? parts: linke Seite, role: Rolle je Teil → Menge der Nummern (Platz in der Modelldatei)
function coversOf(parts, role) {
  const left = parts.filter(p => p.side === 'L'), hot = new Set(left.filter(p => role(p).key === 'hot').map(p => p.id));
  const open = left.filter(p => role(p).main && !Object.entries(p.over).some(([q, f]) => hot.has(+q) && f > 0.3)), sum = new Map(); let total = 0;
  for (const p of open) { total += p.idx.length; for (const [q, f] of Object.entries(p.over)) if (!hot.has(+q)) sum.set(+q, (sum.get(+q) || 0) + f * p.idx.length); }
  return new Set([...sum].filter(([, x]) => x / total >= COVERED).map(([q]) => q));
}

// Szene mit Körper und Geräten für eine Bewegung. Wird auch von Testseiten benutzt.
// ex: Übung (oder nur primary, secondary, brace). layers({ solo, over }) schaltet „Nur Zielmuskel“ und die durchscheinende Schicht darüber
export function buildScene(model, mo, ex = {}) {
  const { meta, bones, parts, frame, core, shell, all, skeleton, chest, rig } = model;
  const colors = look();
  mo = prepare(rig, mo, bones);
  const NB = bones.length;
  const uB = { value: Array.from({ length: NB }, () => new T.Matrix4()) }, uChest = { value: chest.map(c => new T.Vector3(...c)) }, TH = bones.indexOf('thorax');
  const SK = `attribute vec4 sIdx; attribute vec4 sW; uniform mat4 uB[${NB}];
mat4 skinM(){ return uB[int(sIdx.x)]*sW.x + uB[int(sIdx.y)]*sW.y + uB[int(sIdx.z)]*sW.z + uB[int(sIdx.w)]*sW.w; }`;
  // Muskeln liegen auf einem Knochen (Plätze 0 und 1) und gehen mit ihm mit, das andere Ende (2 und 3) zieht am Haltepunkt der Faser. hold = 0: nur Gelenkgewichte.
  // Danach zurück auf ihre Höhe über der Brustwand, falls sie eingesunken sind
  const VS = SK + `uniform vec3 uChest[4]; attribute vec3 fib; attribute vec3 hold; attribute vec2 ht; attribute float cav; varying vec3 vN; varying vec3 vP; varying vec3 vF; varying float vC; varying float vT;
void main(){ vF=fib; vC=cav; vT=ht.y; float t=sW.z+sW.w; mat4 m; mat3 nm; vec4 wp;
 if(dot(hold,hold)<1.){ m=skinM(); nm=mat3(m); wp=m*vec4(position,1.); }
 else { vec4 a=vec4(hold,1.); m=(uB[int(sIdx.x)]*sW.x+uB[int(sIdx.y)]*sW.y)/(1.-t); wp=m*vec4(position,1.); nm=mat3(m); if(t>0.){ mat4 e=(uB[int(sIdx.z)]*sW.z+uB[int(sIdx.w)]*sW.w)*2.; wp+=e*a-m*a*2.*t; nm=nm*(1.-2.*t)+mat3(e); } wp.w=1.; }
 if(ht.x>-100.){ mat3 R=mat3(uB[${TH}]); vec3 o=uB[${TH}][3].xyz, q=(wp.xyz-o)*R; float z=clamp((q.z-1230.)/150.,-1.3,1.05); vec3 c=uChest[0]+z*(uChest[1]+z*(uChest[2]+z*uChest[3]));
  vec2 d=vec2(q.x,q.y-c.x); float r=length(d), s=r/max(length(d/c.yz),1e-4), need=s+ht.x-r; if(need>0.) q.xy+=d/max(r,1.)*need; wp.xyz=R*q+o; }
 vN=normalize(normalMatrix*nm*normal); vec4 p=viewMatrix*wp; vP=p.xyz; gl_Position=projectionMatrix*p; }`;
  // Hände der Körperform: zwischen locker, gestreckt und Faust überblenden, links und rechts getrennt. Sie liegt 4 mm nach außen versetzt, an den Händen kaum
  const uG = { L: { value: new T.Vector3() }, R: { value: new T.Vector3() } };
  const GLASS_VS = SK + `attribute vec3 pOpen; attribute vec3 nOpen; attribute vec3 pFist; attribute vec3 nFist; attribute float on; attribute float bare; uniform vec3 uGL; uniform vec3 uGR; varying vec3 vN; varying vec3 vP; varying float vK; varying float vB;
void main(){ vK=on; vB=bare; vec3 g=position.x>0.?uGL:uGR, n=normal+(nOpen-normal)*g.x+(nFist-normal)*g.y, q=position+(pOpen-position)*g.x+(pFist-position)*g.y;
 float hand=step(195.,abs(position.x))*step(position.z,894.); mat4 m=skinM(); vN=normalize(normalMatrix*mat3(m)*n);
 vec4 p=viewMatrix*m*vec4(q+normalize(n)*(4.-3.2*hand),1.); vP=p.xyz; gl_Position=projectionMatrix*p; }`;
  const S = new T.Scene();
  const role = rolesFor(ex), covers = coversOf(parts, role), mats = {}, FINE = { hot: 1, tense: 0.5, soft: 0.5, rest: 0, bone: 0 };
  // Durchscheinendes zeichnet erst nur die Tiefe, dann die Farbe: So ist nur die vorderste Schicht zu sehen
  // ref: eigene Nummer je Schicht im Schablonenpuffer. So färbt eine Schicht jeden Bildpunkt nur einmal, sonst gäbe es helle Flecken, wo zwei Flächen genau aufeinander liegen
  const layered = (o, a, ref) => [0, a].map(uA => new T.ShaderMaterial({ ...o, uniforms: { ...o.uniforms, uA: { value: uA } }, colorWrite: !!uA, depthWrite: !uA, transparent: true, ...(uA ? { stencilWrite: true, stencilRef: ref, stencilFunc: NOT_EQUAL, stencilZPass: REPLACE } : {}) }));
  // off: im Tiefenvergleich vor (minus) oder hinter Nachbarmuskeln
  const muscle = (key, off = 0) => ({ vertexShader: VS, fragmentShader: FS, uniforms: { uCol: { value: new T.Color(...(colors[key] || colors.rest)) }, uA: { value: 1 }, uFine: { value: FINE[key] }, uB, uChest }, side: FINE[key] > 0.3 ? BOTH_SIDES : 0, polygonOffset: !!off, polygonOffsetFactor: off * 0.5, polygonOffsetUnits: off * 12 });
  const matFor = (key, off) => mats[`${key}${off}`] ||= new T.ShaderMaterial(muscle(key, off));
  const add = (geo, mat, order = 0) => { const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; S.add(m); return m; };
  // Die Körperform gilt bis etwa 25 mm vor der Oberfläche als vorn, sonst schauen gewölbte Muskeln fleckig heraus
  const rest = layered(muscle('rest'), 0.3, 1), glass = layered({ vertexShader: GLASS_VS, fragmentShader: GLASS_FS, uniforms: { uB, uGL: uG.L, uGR: uG.R }, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -60 }, 1, 3), bony = layered(muscle('bone'), 0.55, 1);
  // Netz aus ausgewählten Teilen eines gemeinsamen Netzes
  const chosen = from => { const g = new T.BufferGeometry(); for (const n in from.attributes) g.setAttribute(n, from.getAttribute(n)); return g; };
  const fillWith = (g, list) => g.setIndex(new T.BufferAttribute(Uint32Array.from(list.flatMap(p => p.coarse)), 1));
  const quiet = chosen(all), bonesGeo = chosen(skeleton), ghosts = {}, shown = [];
  const quietMesh = rest.map((m, i) => add(quiet, m, 2 + i)), boneMesh = bony.map((m, i) => add(bonesGeo, m, 2 + i));
  for (const p of parts) {
    const { key } = role(p); if (!key) continue;
    shown.push({ p, key, over: covers.has(p.id), mesh: add(p.geo, matFor(key, -p.layer)) });
  }
  const knee = add(frame.find(p => /patella/.test(p.name) && p.side === 'L').geo, matFor('bone', 0)), knee2 = add(frame.find(p => /patella/.test(p.name) && p.side === 'R').geo, matFor('bone', 0));
  // Rumpf unter den Muskeln als geschlossener Körper. Ohne ihn sähe man von vorn durch Brust und Bauch auf die Rückenmuskeln
  const inner = new T.ShaderMaterial(muscle('bone')), cores = core.map(p => add(p.geo, inner)); inner.uniforms.uCol = { value: new T.Color(...colors.rest).multiplyScalar(0.78) };
  const overMesh = [];
  // solo: nur die Zielmuskeln, dazu blasse Knochen. over: was die Zielmuskeln verdeckt, durchscheinend darüber legen
  function layers({ solo = false, over = false } = {}) {
    const plain = parts.filter(p => !role(p).key);
    for (const x of shown) x.mesh.visible = x.key === 'hot' || (!solo && !x.over);
    // Was fast ganz unter anderen Muskeln liegt, sieht man nicht: weglassen spart Rechenzeit. Es bleibt, wenn der Muskel darüber gerade fehlt
    const hidden = p => Object.entries(p.over).reduce((sum, [q, f]) => sum + (covers.has(+q) ? 0 : f), 0) > 0.75;
    fillWith(quiet, solo ? [] : plain.filter(p => !covers.has(p.id) && !hidden(p)));
    for (const m of quietMesh) m.visible = !solo;
    for (const m of cores) m.visible = !solo;
    fillWith(bonesGeo, solo ? frame : []); for (const m of boneMesh) m.visible = solo;
    knee.visible = knee2.visible = !solo && shown.some(x => x.p.g === 'quads');
    for (const m of overMesh.splice(0)) S.remove(m);
    if (over) for (const p of parts) if (covers.has(p.id)) {
      const key = role(p).key || 'rest', pair = ghosts[key] ||= layered(muscle(key, -p.layer), key === 'rest' ? 0.3 : 0.38, 2);
      pair.forEach((m, i) => overMesh.push(add(p.geo, m, 4 + i)));
    }
  }
  layers();
  const body = shell.geo.clone(), used = new Set(shown.map(x => x.p.g));
  body.setAttribute('on', new T.BufferAttribute(spread(shell.idx, Float32Array.from(shell.group, g => (used.has(g) ? 1 : 0)), 1), 1));
  glass.forEach((m, i) => add(body, m, 7 + i));
  const floor = new T.Mesh(new T.PlaneGeometry(4000, 4000), new T.ShaderMaterial({ vertexShader: SH_VS, fragmentShader: SH_FS, transparent: true, depthWrite: false,
    uniforms: { uA: { value: new Float32Array(NSEG * 4) }, uE: { value: new Float32Array(NSEG * 4) } } }));
  floor.position.z = rig.FLOOR - 1; S.add(floor);
  const bg = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ vertexShader: BG_VS, fragmentShader: BG_FS, uniforms: { uMid: { value: new T.Color(...colors.mid) }, uRim: { value: new T.Color(...colors.rim) } }, depthTest: false, depthWrite: false }));
  bg.renderOrder = -1; bg.frustumCulled = false; S.add(bg);
  const props = makeProps(S, mo.props || [], rig);
  const disposables = [...Object.values(mats), ...rest, quiet, ...bony, bonesGeo, inner, ...glass, body, floor.geometry, floor.material, bg.geometry, bg.material, ...props.disposables];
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
  // Knochenlagen zum Zeitpunkt t, ohne sie zu zeigen
  function solve(t) {
    const st = sample(mo, t);
    const sol = rig.solve(st.pose, bones); halfBones(sol.M, meta.joints);
    return { ...st, sol };
  }
  // Zeigt diese Knochenlagen. withProps = false blendet Hanteln, Bänder und Kästen aus
  function show(sol, withProps = true) {
    for (const sd of ['L', 'R']) if (sol.grasp[sd]) uG[sd].value.set(sol.grasp[sd].open * (1 - sol.grasp[sd].fist), sol.grasp[sd].fist, 0);
    bones.forEach((b, i) => uB.value[i].copy(sol.M[b]));
    props.update(sol); props.visible(withProps); shadow(sol);
  }
  function pose(t) {
    const st = solve(t);
    show(st.sol);
    return st;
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
  return { scene: S, motion: mo, pose, solve, show, bounds, layers, covered: covers.size > 0, dispose: () => [...disposables, ...Object.values(ghosts).flat()].forEach(d => d.dispose()) };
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
  const mat = c => new T.ShaderMaterial({ vertexShader: PVS, fragmentShader: FS, uniforms: { uCol: { value: new T.Color(...c) }, uA: { value: 1 }, uFine: { value: 0 } } });
  const steel = mat([0.635, 0.616, 0.584]), pad = mat(look().pad), gear = mat(look().gear), grip = mat(look().grip);
  const disposables = [steel, pad, gear, grip];
  const cylG = new T.CylinderGeometry(1, 1, 1, 48), boxG = new T.BoxGeometry(1, 1, 1), sphG = new T.SphereGeometry(1, 40, 28), discG = disc(), headG = disc(true); // Hantelscheibe, Kurzhantelkopf
  disposables.push(cylG, boxG, sphG, discG, headG);
  const Yax = new T.Vector3(0, 1, 0);
  const seg = (m, a, b, r) => { const d = b.clone().sub(a), l = d.length(); m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(r, Math.max(l, 0.01), r); if (l > 1e-6) m.quaternion.setFromUnitVectors(Yax, d.multiplyScalar(1 / l)); m.visible = true; };
  const add = (g, m) => { const x = new T.Mesh(g, m); x.frustumCulled = false; S.add(x); all.push(x); return x; };
  const V = a => new T.Vector3(a[0], a[1], a[2]);
  const ups = [], ext = [], all = [], hidden = new Set();
  // Wand oder Rückenlehne: wird durchsichtig, sobald sie beim Drehen vor dem Körper steht
  const seeThrough = (m, y, thick) => {
    const n = y < -92 ? 1 : -1, face = y + n * thick / 2; // Seite, die zum Körper zeigt
    m.material = new T.ShaderMaterial({ vertexShader: PVS, fragmentShader: FS, transparent: true, uniforms: { uCol: pad.uniforms.uCol, uA: { value: 1 }, uFine: { value: 0 } } });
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
        seg(e[0], top.clone().addScaledVector(ax, -10), top.clone().addScaledVector(ax, 64), p.r || 70);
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
    } else if (p.k === 'landmine') { // Langhantel, ein Ende am Boden im Drehpunkt pivot, das andere in der Hand side
      const bar = add(cylG, grip), plate = add(discG, gear), foot = add(cylG, steel), a = V(p.pivot);
      seg(foot, a.clone().setZ(-14), a.clone().setZ(a.z + 25), 45);
      ups.push(sol => {
        const c = sol.hands[p.side]; if (!c) return;
        const d = c.clone().sub(a).normalize();
        seg(bar, a, c.clone().addScaledVector(d, 60), 16);
        seg(plate, c.clone().addScaledVector(d, -260), c.clone().addScaledVector(d, -190), p.r || 170);
      });
      ext.push(() => [a]);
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
    } else if (p.k === 'roller') { // Polster an den Unterschenkeln (Beinstrecker/-beuger), an Knöchel gebunden; one: nur ans linke Bein
      const m = add(cylG, gear);
      ups.push(sol => {
        const aL = sol.feet.L, aR = p.one ? aL : sol.feet.R; if (!aL || !aR) return;
        const tL = rig.J.kn.clone().applyMatrix4(sol.M.tibia_L);
        const sh = aL.clone().sub(tL).normalize(); // Schienbein-Richtung
        const n = new T.Vector3(1, 0, 0).transformDirection(sol.M.tibia_L).cross(sh).normalize();
        const c = aL.clone().add(aR).multiplyScalar(0.5).addScaledVector(sh, -(p.up || 60)).addScaledVector(n, p.side === 'back' ? 95 : -95);
        seg(m, c.clone().setX(-260), c.clone().setX(260), 50);
      });
    } else if (p.k === 'platform') { // Fußplatte (Beinpresse), an den Füßen ausgerichtet, mit side nur an einem
      const m = add(boxG, gear);
      ups.push(sol => {
        if (p.side) { // ein Bein: Platte bleibt mittig und folgt nur diesem Fuß
          const f = sol.feet[p.side], M = sol.M[`foot_${p.side}`]; if (!f) return;
          const x = new T.Vector3(1, 0, 0), z = new T.Vector3(0, 0, 1).transformDirection(M).setX(0).normalize();
          m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, new T.Vector3().crossVectors(z, x), z));
          m.position.copy(f).setX(0).addScaledVector(z, -75); m.scale.set(700, 380, 30); return;
        }
        const a = sol.feet.L, b = sol.feet.R; if (!a || !b) return;
        const c = a.clone().add(b).multiplyScalar(0.5);
        const q = new T.Quaternion().setFromRotationMatrix(sol.M.foot_L).slerp(new T.Quaternion().setFromRotationMatrix(sol.M.foot_R), 0.5); // Mitte aus beiden Füßen, die Zehen zeigen nach außen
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
    // Aus- und wieder einblenden. Bewegte Geräte stellt update() selbst wieder her, feste merken sich hier ihren Stand
    visible(on) {
      if (!on) for (const m of all) { if (m.visible) hidden.add(m); m.visible = false; }
      else { for (const m of hidden) m.visible = true; hidden.clear(); }
    },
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
    // Bildmitte und Abstand der letzten Einstellung, damit die geführte Figur zwischen zwei Übungen schwenken kann
    get framing() { return { center: c.clone(), distance: cur }; },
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

// Gewählte Muskelschichten, gelten bis zum Schließen der App für alle Übungen
const layerView = { solo: false, over: false };

// Einhängen: el enthält .m3d-stage und in der Übungsansicht .m3d-phase und die Knöpfe.
// idle: Funktion, die sagt, ob die Figur gerade stillstehen soll (Training). Damit gibt es weder Knöpfe noch Drehen und höchstens 30 Bilder je Sekunde.
// lever: { kg, body, on, save(on) }, wenn Last- und Kraftarm in den Einstellungen eingeschaltet sind
export async function mount3d(el, ex, onFail, alive = () => true, idle = null, lever = null) {
  const mo = motionFor(ex);
  if (!mo) return null;
  const stage = el.querySelector('.m3d-stage'), phase = el.querySelector('.m3d-phase');
  const model = await loadModel();
  if (!el.isConnected || !alive()) return null;
  stage.innerHTML = idle ? '' : '<div class="m3d-hint">Ziehen zum Drehen</div>';
  const R = new T.WebGLRenderer({ antialias: true, stencil: true });
  R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  R.setClearColor(look().clear);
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
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); crop();
  }
  const place = () => view.place(cam, az, el0, true);
  const ro = new ResizeObserver(fit);
  // Drehen per Ziehen (waagrecht), senkrechtes Wischen scrollt die Seite weiter.
  // Im Vollbild kippt senkrechtes Ziehen die Figur, zwei Finger, Mausrad oder Doppeltippen zoomen. zoom: Vergrößerung und linke obere Ecke des Ausschnitts
  let drag = null, full = false, lastTap = null; const zoom = { k: 1, x: 0, y: 0 }, fingers = new Map();
  function crop() {
    const w = stage.clientWidth || 300, h = stage.clientHeight || 300, max = (v, s) => Math.max(0, Math.min(s - s / zoom.k, v));
    zoom.x = max(zoom.x, w); zoom.y = max(zoom.y, h);
    if (zoom.k > 1) cam.setViewOffset(w, h, zoom.x, zoom.y, w / zoom.k, h / zoom.k); else if (cam.view?.enabled) cam.clearViewOffset();
  }
  // Auf k zoomen; was vorher bei (x0, y0) zu sehen war, liegt danach bei (x, y)
  function zoomTo(k, x, y, x0 = x, y0 = y) {
    const fx = zoom.x + x0 / zoom.k, fy = zoom.y + y0 / zoom.k;
    zoom.k = Math.max(1, Math.min(6, k)); zoom.x = fx - x / zoom.k; zoom.y = fy - y / zoom.k; crop();
  }
  const spot = e => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const pinch = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  const grab = e => { drag = [e.clientX, e.clientY, az, el0]; };
  stage.addEventListener('pointerdown', e => { fingers.set(e.pointerId, spot(e)); if (fingers.size > 1) { drag = null; lastTap = null; } else grab(e); });
  stage.addEventListener('pointermove', e => {
    if (full && fingers.size === 2 && fingers.has(e.pointerId)) {
      const a = pinch(); fingers.set(e.pointerId, spot(e)); const b = pinch();
      zoomTo(zoom.k * b.d / a.d, b.x, b.y, a.x, a.y); return;
    }
    if (!drag) return;
    az = drag[2] - (e.clientX - drag[0]) * 0.01;
    if (full || e.pointerType === 'mouse') el0 = Math.max(-0.2, Math.min(0.95, drag[3] + (e.clientY - drag[1]) * 0.005));
  });
  const end = e => {
    const tap = e.type === 'pointerup' && drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 8;
    fingers.delete(e.pointerId); drag = null;
    if (!full || !tap) { lastTap = null; return; }
    const [x, y] = spot(e);
    if (lastTap && e.timeStamp - lastTap[2] < 320 && Math.hypot(x - lastTap[0], y - lastTap[1]) < 40) { zoomTo(zoom.k > 1 ? 1 : 2.5, x, y); lastTap = null; } else lastTap = [x, y, e.timeStamp];
  };
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) stage.addEventListener(t, end);
  stage.addEventListener('wheel', e => { if (!full) return; e.preventDefault(); zoomTo(zoom.k * Math.exp(-e.deltaY * 0.002), ...spot(e)); }, { passive: false });
  ro.observe(stage); fit();
  let lastLabel = '', lev = null, levOn = false;
  function frame(now) {
    if (stopped) return;
    if (!el.isConnected) { dispose(); return; }
    const still = idle?.();
    if (idle && now - last < (still ? 480 : 30)) { requestAnimationFrame(frame); return; }
    const dt = still ? 0 : Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; // das erste Bild kann vor dem Startzeitpunkt liegen
    if (el.classList.contains('off') || el.closest('[hidden]')) { requestAnimationFrame(frame); return; } // umgeschaltet: nicht rechnen
    if (playing) tt = (tt + dt * speed / mo.keys.reduce((a, k) => a + k.d, 0)) % 1;
    const st = sc.pose(tt);
    if (st.label !== lastLabel) { lastLabel = st.label; if (phase) phase.textContent = st.label; }
    place();
    if (levOn) lev.render(R, cam, st.sol, tt); else R.render(sc.scene, cam);
    if (shaderError) { dispose(); onFail?.('Shader'); return; }
    requestAnimationFrame(frame);
  }
  function dispose() {
    stopped = true; ro.disconnect(); removeEventListener('keydown', esc, true); el.classList.remove('full'); lev?.dispose(); sc.dispose(); R.dispose(); R.forceContextLoss?.(); R.domElement.remove();
  }
  function esc(e) { if (full && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setFull(false); } } // schließt nur das Vollbild, nicht die Übung
  requestAnimationFrame(frame);
  if (idle) return { dispose };
  // Knöpfe im Bild: Pause, Tempo (reihum), Erklärung ein und aus
  const pb = el.querySelector('[data-m3d-play]'), sb = el.querySelector('[data-m3d-speed]'), ib = el.querySelector('[data-m3d-info]'), info = el.querySelector('.m3d-info');
  const SPEEDS = [[0.25, '¼×'], [0.5, '½×'], [1, '1×']];
  const setPlaying = on => { playing = on; pb.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="${on ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5v14l11-7z'}"/></svg>`; pb.setAttribute('aria-label', on ? 'Pause' : 'Weiter'); };
  setPlaying(true);
  pb.onclick = () => setPlaying(!playing);
  sb.onclick = () => { const [v, t] = SPEEDS[(SPEEDS.findIndex(x => x[0] === speed) + 1) % SPEEDS.length]; speed = v; sb.textContent = t; setPlaying(true); };
  ib.onclick = () => { info.hidden = !info.hidden; ib.classList.toggle('on', !info.hidden); ib.setAttribute('aria-expanded', !info.hidden); };
  // Vollbild über CSS, denn iPhones kennen es nur für Videos
  const fb = el.querySelector('[data-m3d-full]'), hint = stage.querySelector('.m3d-hint');
  const setFull = on => {
    full = on; el.classList.toggle('full', on); zoomTo(1, 0, 0); fingers.clear(); drag = null; if (!on && !levOn) el0 = view.el;
    fb.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="${on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'}"/></svg>`;
    fb.setAttribute('aria-label', on ? 'Vollbild schließen' : 'Vollbild'); fb.classList.toggle('on', on);
    if (hint) { hint.textContent = on ? 'Zwei Finger oder Doppeltippen: Zoomen' : 'Ziehen zum Drehen'; hint.style.animation = 'none'; void hint.offsetWidth; hint.style.animation = ''; }
  };
  setFull(false); fb.onclick = () => setFull(!full);
  addEventListener('keydown', esc, true);
  // Muskelschichten (Expertenmodus): nur die Zielmuskeln, und was sie verdeckt durchscheinend darüber
  const yb = el.querySelector('[data-m3d-layers]'), ybox = el.querySelector('.m3d-layers');
  if (yb && ybox) {
    const only = ybox.querySelector('[data-m3d-solo]'), above = ybox.querySelector('[data-m3d-over]');
    const paint = () => { sc.layers(layerView); only.setAttribute('aria-pressed', layerView.solo); above.setAttribute('aria-pressed', layerView.over && sc.covered); yb.classList.toggle('on', layerView.solo || (layerView.over && sc.covered)); };
    above.disabled = !sc.covered; // bei dieser Übung liegt nichts über dem Zielmuskel
    yb.onclick = () => { ybox.hidden = !ybox.hidden; yb.setAttribute('aria-expanded', !ybox.hidden); };
    only.onclick = () => { layerView.solo = !layerView.solo; paint(); };
    above.onclick = () => { layerView.over = !layerView.over; paint(); };
    paint();
  }
  // Last- und Kraftarm: Legende mit Knopf, Kurve und Werte unter dem Bild
  const lb = el.querySelector('[data-m3d-lever]');
  if (lb && lever) import('./hebel.js').then(({ mountLevers }) => {
    if (stopped) return;
    lev = mountLevers({ el, stage, sc, key: mo.levers, J: model.meta.joints, opts: lever, seek(t) { tt = t; setPlaying(false); }, look(v) { az = v.az ?? view.az; el0 = v.el; } });
    const set = v => { levOn = v; lev.toggle(v); if (!v) el0 = view.el; };
    set(lever.on);
    lb.onclick = () => { set(!levOn); lever.save(levOn); };
  }).catch(e => console.warn('Hebel', e));
  return { dispose, seek(t) { tt = t; setPlaying(false); } };
}

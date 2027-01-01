// Sportgeräte für die Vorschaubilder: Bretter, Bälle, Rad, Pferd, Wasser … aus einfachen Flächen, im Licht der App-Figur.
import * as T from '../../js/vendor/three.min.js';

export const C = {
  gear: [0.553, 0.69, 0.541], grip: [0.788, 0.839, 0.761], pad: [0.412, 0.404, 0.416], steel: [0.635, 0.616, 0.584], dark: [0.2, 0.2, 0.215],
};
const V = a => (a.isVector3 ? a.clone() : new T.Vector3(...a));
const VS = 'varying vec3 vN,vP,vO; void main(){ vO=normal; vN=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*p; }';
// Licht wie in js/muscle3d.js. pat: Nähte und Felder auf Bällen (1 Fußball, 2 Basketball, 3 Tennisball, 4 Volleyball)
const FS = `uniform vec3 uCol, uCol2; uniform float pat; varying vec3 vN,vP,vO;
float line(float d,float w){ return 1.-smoothstep(w,w+.02,abs(d)); }
void main(){ vec3 n=normalize(vN), v=normalize(-vP), L=normalize(vec3(-.42,.70,.58)); if(dot(n,v)<0.) n=-n; vec3 o=normalize(vO), c=uCol; float m=0.;
 if(pat>.5&&pat<1.5){ float g=1.618034,b=0.,s=0.; for(int i=0;i<12;i++){ float a=mod(float(i),2.)*2.-1., q=mod(floor(float(i)/2.),2.)*2.-1.; vec3 k=i<4?vec3(0.,a,q*g):i<8?vec3(a,q*g,0.):vec3(q*g,0.,a); float d=dot(o,normalize(k)); if(d>b){s=b;b=d;}else if(d>s)s=d; } m=max(smoothstep(.925,.935,b),line(b-s,.012)*(1.-step(.935,b))); }
 else if(pat>1.5&&pat<2.5) m=max(max(line(o.x,.022),line(o.z,.022)),line(abs(o.y)-.62-.25*o.z*o.z,.022));
 else if(pat>3.5){ vec3 a=abs(o); float x=a.x>a.y&&a.x>a.z?o.y/a.x:a.y>a.z?o.z/a.y:o.x/a.z, y=a.x>a.y&&a.x>a.z?o.z/a.x:a.y>a.z?o.x/a.y:o.y/a.z; m=max(line(abs(x)-.34,.03),line(max(abs(x),abs(y))-1.,.03)); }
 else if(pat>2.5) m=line(o.x*.8-(o.y*o.y-o.z*o.z)*.75,.05);
 c=mix(uCol,uCol2,m); float k=clamp((dot(n,L)+.35)/1.35,0.,1.), e=1.-max(dot(n,v),0.);
 gl_FragColor=vec4(c*(.40+.60*k+.10*(n.y*.5+.5))*(1.-.24*e*e*e),1.); }`;
// Wasser und Schnee: runde Fläche, läuft zum Rand hin aus
const AREA_VS = 'varying vec3 w; varying vec3 vP; varying vec2 u; void main(){ u=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; p=viewMatrix*p; vP=p.xyz; gl_Position=projectionMatrix*p; }';
const WATER_FS = `varying vec3 w; varying vec3 vP; varying vec2 u; uniform float uK;
void main(){ vec2 q=w.xy*.001; float a=sin(q.x*9.+sin(q.y*7.)*1.4)+sin(q.y*13.+sin(q.x*8.+1.)*1.7)+.5*sin((q.x+q.y)*24.+sin(q.y*11.)*2.); float r=length(u-.5)*2.;
 vec3 c=mix(vec3(.17,.25,.27),vec3(.42,.54,.55),smoothstep(-.6,2.3,a)*.55); c=mix(c,vec3(.86,.91,.9),smoothstep(1.75,2.35,a)*.55);
 gl_FragColor=vec4(c,uK*(1.-smoothstep(.45,1.,r))); }`;
const SNOW_FS = `varying vec3 w; varying vec3 vP; varying vec2 u; uniform float uK;
void main(){ float r=length(u-.5)*2.; vec2 q=w.xy*.001; float a=sin(q.x*3.+sin(q.y*2.))*.5+.5; gl_FragColor=vec4(vec3(.60,.62,.64)*(.9+.1*a),uK*(1.-smoothstep(.25,1.,r))); }`;

export function makeKit(scene, sol) {
  const kit = { T, C, V, sol, shadows: [] };
  const mat = (col, pat = 0, col2 = C.dark) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: 2, uniforms: { uCol: { value: new T.Color(...(C[col] || col)) }, uCol2: { value: new T.Color(...(C[col2] || col2)) }, pat: { value: pat } } });
  const put = (geo, m, o = {}) => { const x = new T.Mesh(geo, m); x.frustumCulled = false; if (o.m) { x.matrixAutoUpdate = false; x.matrix.copy(o.m); } if (o.order != null) x.renderOrder = o.order; x.userData.loose = !!o.loose; scene.add(x); return x; };
  // Fläche aus Punkten p(u, v) mit u, v in 0…1. ring: v läuft im Kreis (Naht glätten)
  const grid = (p, nu, nv, col, o = {}) => {
    const pos = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...V(p(i / nu, j / nv)).toArray());
    const W = nv + 1; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * W + j, b = a + W; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(idx), 1)); g.computeVertexNormals();
    if (o.ring) { const N = g.getAttribute('normal').array; for (let i = 0; i <= nu; i++) for (let k = 0; k < 3; k++) { const a = i * W * 3 + k, b = a + nv * 3; N[a] = N[b] = N[a] + N[b]; } }
    return put(g, o.mat || mat(col), o);
  };
  // Weiche Linie durch Punkte (Catmull-Rom)
  const curve = (P, closed) => { const n = P.length, at = i => P[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]; return t => { const x = t * (closed ? n : n - 1), i = Math.min(Math.floor(x), closed ? n : n - 2), f = x - i, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return a.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); }; };
  // Schlauch entlang der Punkte, r: Dicke oder Liste je Punkt, flat: Verhältnis der Breiten
  kit.tube = (pts, r, col, o = {}) => {
    const P = pts.map(p => V(p).toArray()), rs = Array.isArray(r) ? r : P.map(() => r), f = curve(P.map((p, i) => [...p, rs[i]]), o.closed), n = o.n || Math.max(10, P.length * 8);
    const frames = []; let up = V(o.up || [0.13, 0.21, 0.97]);
    for (let i = 0; i <= n; i++) { const c = f(i / n), a = f(Math.max(0, i / n - 0.002)), b = f(Math.min(1, i / n + 0.002)), d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = new T.Vector3().crossVectors(d, up).normalize(), t = new T.Vector3().crossVectors(s, d); if (!o.up) up = t.clone(); frames.push([c, s, t]); }
    if (!o.closed && o.round !== false) { frames.unshift([[...frames[0][0].slice(0, 3), 0.01], frames[0][1], frames[0][2]]); frames.push([[...frames[frames.length - 1][0].slice(0, 3), 0.01], frames[frames.length - 1][1], frames[frames.length - 1][2]]); }
    const N = frames.length - 1;
    return grid((u, v) => { const [c, s, t] = frames[Math.round(u * N)], a = v * Math.PI * 2; return new T.Vector3(c[0], c[1], c[2]).addScaledVector(s, Math.cos(a) * c[3]).addScaledVector(t, Math.sin(a) * c[3] * (o.flat || 1)); }, N, o.seg || 20, col, { ...o, ring: true });
  };
  kit.rod = (a, b, r, col, o) => { a = V(a); b = V(b); return kit.tube([a, a.clone().lerp(b, 0.5), b], r, col, { n: 2, seg: 24, ...o }); };
  // Kreis um c in der Ebene senkrecht zu axis
  kit.ring = (c, axis, R, r, col, o = {}) => { const a = V(axis).normalize(), s = (Math.abs(a.x) < 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)); s.addScaledVector(a, -s.dot(a)).normalize(); const t = new T.Vector3().crossVectors(a, s); c = V(c); const pts = []; for (let i = 0; i < 24; i++) { const w = i / 24 * Math.PI * 2; pts.push(c.clone().addScaledVector(s, Math.cos(w) * R).addScaledVector(t, Math.sin(w) * R * (o.oval || 1))); } return kit.tube(pts, r, col, { closed: true, n: 96, up: a, ...o }); };
  kit.ell = (c, s, col, o = {}) => { const q = new T.Matrix4().makeRotationFromEuler(new T.Euler(...(o.rot || [0, 0, 0]).map(x => x * Math.PI / 180), 'ZYX')), m = new T.Matrix4().makeTranslation(...V(c).toArray()).multiply(q); if (o.m) m.premultiply(o.m); const e = o.box || 1; const p = x => Math.sign(x) * Math.abs(x) ** e; return grid((u, v) => { const a = u * Math.PI, b = v * Math.PI * 2; return [s[0] * p(Math.sin(a)) * p(Math.cos(b)), s[1] * p(Math.sin(a)) * p(Math.sin(b)), s[2] * p(Math.cos(a))]; }, 28, 40, col, { ...o, m, ring: true }); };
  kit.ball = (c, r, col, pat = 0, o = {}) => { const x = put(new T.SphereGeometry(1, 64, 44), mat(col, pat, o.col2), o); x.position.copy(V(c)); x.scale.setScalar(r); x.rotation.set(...(o.rot || [0.5, 0.4, 0.3])); kit.shadow(c, c, r); return x; };
  kit.box = (c, s, col, o = {}) => { const x = put(new T.BoxGeometry(...s), mat(col), o); const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...(o.rot || [0, 0, 0]).map(k => k * Math.PI / 180), 'ZYX')).setPosition(...V(c).toArray()); if (o.m) m.premultiply(o.m); x.matrixAutoUpdate = false; x.matrix.copy(m); return x; };
  // Brett entlang y, Mitte c, Oberseite bei z = 0. w(k): Breite, bend(k): Aufbiegung, k = −1 (vorn) … 1 (hinten)
  kit.board = ({ len, width, thick, shape, bend = () => 0, col = 'gear', ...o }) => grid((u, v) => { const k = -Math.cos(u * Math.PI), a = v * Math.PI * 2, w = Math.max(0.5, width / 2 * shape(k)), t = thick / 2 * Math.min(1, 0.25 + shape(k)); const p = x => Math.sign(x) * Math.abs(x) ** 0.7; return [w * p(Math.cos(a)), k * len / 2, -thick / 2 + t * p(Math.sin(a)) + bend(k)]; }, 60, 32, col, { ...o, ring: true });
  kit.grid = grid;
  kit.at = (pos, rot = [0, 0, 0], base) => { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot.map(k => k * Math.PI / 180), 'ZYX')).setPosition(...pos); return base ? m.premultiply(base) : m; };
  // Punkt am Körper: Knochen und Ruhelage
  kit.on = (bone, p) => V(p).applyMatrix4(sol.M[bone]);
  kit.shadow = (a, b, r) => kit.shadows.push([V(a), V(b), r]);
  const area = fs => (z, R, k, c = [0, 0], order) => { const m = put(new T.PlaneGeometry(R * 2, R * 2), new T.ShaderMaterial({ vertexShader: AREA_VS, fragmentShader: fs, transparent: true, depthWrite: false, side: 2, uniforms: { uK: { value: k } } }), { order }); m.position.set(c[0], c[1], z); m.userData.area = true; return m; };
  kit.water = (z = 0, R = 1900, k = 0.72, c) => { kit.noShadow = true; return area(WATER_FS)(z, R, k, c, 9); };
  kit.wave = (p, k = 0.8) => { const m = grid(p, 60, 60, 'pad', { order: 9, mat: new T.ShaderMaterial({ vertexShader: AREA_VS, fragmentShader: WATER_FS, transparent: true, depthWrite: false, side: 2, uniforms: { uK: { value: k } } }) }); const uv = []; for (let i = 0; i <= 60; i++) for (let j = 0; j <= 60; j++) uv.push(i / 60, j / 60); m.geometry.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); m.userData.area = true; return m; };
  kit.snow = (R = 2100, k = 0.9, c) => area(SNOW_FS)(-19, R, k, c, -0.5);
  // Stiefel um den Fuß, der Schaft folgt dem Schienbein bis zur Höhe high
  kit.boot = (sd, col, high = 230, wide = 62) => { const x = sd === 'L' ? 1 : -1, F = sol.M[`foot_${sd}`], f = p => V(p).applyMatrix4(F), t = z => kit.on(`tibia_${sd}`, [x * (93 - (z - 54) * 0.05), -48, z]); kit.ell([x * 98, -108, 34], [wide, 172, 56], col, { m: F, box: 0.72, rot: [0, 0, x * 4] }); kit.tube([f([x * 94, -56, 22]), t(75), t(80 + (high - 80) / 2), t(high)], [62, 62, 64, 74], col, { n: 24, seg: 32 }); kit.tube([t(high - 14), t(high + 8)], [77, 77], 'grip', { n: 4, seg: 32 }); };
  return kit;
}

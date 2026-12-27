// 3D-Figur für den geführten Teil im Training: gleitet ohne Schnitt von einer Übung in die nächste, bleibt bei gehaltenen
// Übungen in der Zielhaltung und zeigt die zweite Körperseite gespiegelt. Körper, Geräte und Licht kommen aus muscle3d.js.
import * as T from './vendor/three.min.js';
import { loadModel, buildScene, makeView, halfBones, look } from './muscle3d.js';
import { motionFor } from './motions3d-coach.js';
import { braceFor } from './safety.js';
import { ease } from './rig3d.js';

const SPEED = 0.5; // wie im übrigen Training: halbes Tempo der Bewegung
const GLIDE = 2.8; // Sekunden von einer Übung in die nächste
const GLIDE_FAR = 4.2; // wenn sich der Körper dabei weit dreht, etwa vom Liegen in den Stand
const FRAME_MS = 30; // höchstens etwa 30 Bilder je Sekunde, schont den Akku

// ---------------------------------------------------------------- Übergang zwischen zwei Haltungen
// Knochen -> [woran er hängt, um welches Gelenk er dreht]. Reihenfolge von der Mitte nach außen, _S = Körperseite
const TREE = [
  ['lumbar', 'pelvis', 'lpiv'], ['thorax', 'lumbar', 'tpiv'], ['neck', 'thorax', 'npiv'], ['head', 'neck', 'hpiv'],
  ...['L', 'R'].flatMap(sd => [
    ['clav', 'thorax', 'sc'], ['scap', 'clav', 'ac'], ['hum', 'thorax', 'gh'], ['latpull', 'thorax', 'ins'], ['scappull', 'scap', 'ins'],
    ['fore', 'hum', 'el'], ['fing', 'fore', 'el'], ['fore2', 'fore', 'el'], ['hand', 'fore2', 'wr'],
    ['femur', 'pelvis', 'hip'], ['tibia', 'femur', 'kn'], ['foot', 'tibia', 'an'],
  ].map(([bone, parent, joint]) => [`${bone}_${sd}`, /pelvis|thorax/.test(parent) ? parent : `${parent}_${sd}`, `${joint}_${sd}`])),
];
// Was den Boden berühren kann: [Knochen, Gelenk, Dicke in mm]
const CONTACTS = [
  ['head', 'hpiv', 100], ['pelvis', 'pelvis', 110], ['thorax', 'tpiv', 110],
  ...['L', 'R'].flatMap(sd => [[`foot_${sd}`, `an_${sd}`, 60], [`hand_${sd}`, `wr_${sd}`, 35], [`tibia_${sd}`, `kn_${sd}`, 55], [`hum_${sd}`, `el_${sd}`, 45]]),
];
// Wert zwischen a und b
const lerp = (a, b, k) => a + (b - a) * k;
const ONE = new T.Vector3(1, 1, 1);
// Drehung einer Knochenlage
const rotation = matrix => new T.Quaternion().setFromRotationMatrix(matrix);
// Gelenkpunkt in der Welt
const jointAt = (matrix, joint) => new T.Vector3().fromArray(joint).applyMatrix4(matrix);
// Lage eines Knochens, der um q gedreht ist und dessen Gelenk bei point liegt
const placeBone = (q, joint, point) => new T.Matrix4().compose(point.clone().sub(new T.Vector3().fromArray(joint).applyQuaternion(q)), q, ONE);
// Höhe des tiefsten Körperteils
const lowest = (M, J) => Math.min(...CONTACTS.map(([bone, joint, radius]) => jointAt(M[bone], J[joint]).z - radius));
// Wie weit sich das Becken zwischen zwei Haltungen dreht, im Bogenmaß
export const turnBetween = (a, b) => rotation(a.pelvis).angleTo(rotation(b.pelvis));

// Haltung zwischen a und b, k von 0 bis 1: Jedes Gelenk dreht sich für sich, die Knochen behalten so ihre Länge.
// Der tiefste Körperteil bleibt dabei am Boden. a, b: Knochenlagen wie sol.M, J: Gelenkpunkte in Ruhe
export function blendBones(a, b, k, J) {
  const M = { pelvis: placeBone(rotation(a.pelvis).slerp(rotation(b.pelvis), k), J.pelvis, jointAt(a.pelvis, J.pelvis).lerp(jointAt(b.pelvis, J.pelvis), k)) };
  for (const [bone, parent, joint] of TREE) {
    if (!a[bone] || !b[bone]) continue;
    const relA = a[parent].clone().invert().multiply(a[bone]);
    const relB = b[parent].clone().invert().multiply(b[bone]);
    const rel = placeBone(rotation(relA).slerp(rotation(relB), k), J[joint], jointAt(relA, J[joint]).lerp(jointAt(relB, J[joint]), k));
    M[bone] = M[parent].clone().multiply(rel);
  }
  const lift = lowest(a, J) * (1 - k) + lowest(b, J) * k - lowest(M, J);
  const up = new T.Matrix4().makeTranslation(0, 0, lift);
  for (const bone in M) M[bone].premultiply(up);
  halfBones(M, J);
  return M;
}

const FLIP = new T.Matrix4().makeScale(-1, 1, 1);
// Derselbe Knochen auf der anderen Seite
const otherSide = name => name.replace(/_([LR])$/, (_, sd) => (sd === 'L' ? '_R' : '_L'));
// Punkt auf der anderen Seite
const flipPoint = v => v && new T.Vector3(-v.x, v.y, v.z);
// Dieselbe Haltung auf der anderen Körperseite
export function mirrored(sol) {
  const swap = (pair, change = x => x) => ({ L: change(pair.R), R: change(pair.L) });
  return {
    M: Object.fromEntries(Object.entries(sol.M).map(([bone, m]) => [otherSide(bone), FLIP.clone().multiply(m).multiply(FLIP)])),
    hands: swap(sol.hands, flipPoint),
    feet: swap(sol.feet, flipPoint),
    grasp: swap(sol.grasp),
  };
}
// Handform zwischen zwei Haltungen
const blendGrasp = (a, b, k) => Object.fromEntries(['L', 'R'].filter(sd => b[sd]).map(sd => [sd, {
  fist: lerp(a[sd]?.fist ?? 0, b[sd].fist, k), open: lerp(a[sd]?.open ?? 0, b[sd].open, k),
}]));

// Zeitpunkt (0 bis 1), an dem eine gehaltene Übung stehen bleibt: Mitte des längsten Schritts, in dem sich nichts bewegt
export function holdPoint(motion) {
  const { keys } = motion;
  const total = keys.reduce((sum, key) => sum + key.d, 0);
  let begin = 0;
  let best = null;
  let longest = 0;
  keys.forEach((key, i) => {
    const before = keys[(i + keys.length - 1) % keys.length];
    if (i && key.d > longest && JSON.stringify(key.pose) === JSON.stringify(before.pose)) {
      longest = key.d;
      best = (begin + key.d / 2) / total;
    }
    begin += key.d;
  });
  return best;
}

// ---------------------------------------------------------------- Anzeige
// Eine Figur in einem Rahmen, die nacheinander mehrere Übungen zeigt
export class FlowFigure {
  #stage;
  #renderer = null;
  #camera = new T.PerspectiveCamera(22, 1, 10, 40000);
  #model = null;
  #current = null; // { scene, view, total, stop, time, mirror }
  #from = null; // Haltung und Bild zu Beginn eines Übergangs
  #glide = 1; // 0 bis 1, 1 = angekommen
  #glideSeconds = GLIDE;
  #widen = 0; // so viel weiter weg steht die Kamera auf halbem Weg
  #last = 0;
  #stopped = false;
  #resize = null;
  #wanted = 0; // zählt die Aufrufe von show(), nur der letzte gilt
  paused = false;

  // onFail(Fehler): Figur geht nicht, etwa ohne 3D-Grafik
  constructor(stage, onFail) {
    this.#stage = stage;
    this.onFail = onFail;
  }

  // Zeigt die Übung. isHold: in der Zielhaltung bleiben
  async show(ex, isHold) {
    const call = ++this.#wanted;
    try {
      this.#model = await loadModel();
      if (this.#stopped || call !== this.#wanted) return;
      this.#renderer || this.#start();
      const motion = motionFor(ex);
      const scene = buildScene(this.#model, motion, { ...ex, brace: braceFor(ex).groups });
      const before = this.#current;
      if (before) this.#rememberPose();
      this.#current = {
        scene,
        view: makeView(scene.bounds(), motion),
        total: motion.keys.reduce((sum, key) => sum + key.d, 0),
        stop: isHold ? holdPoint(motion) : null,
        time: 0,
        mirror: false,
        canMirror: !motion.props?.length,
      };
      if (before) {
        const isFar = turnBetween(this.#from.sol.M, scene.solve(0).sol.M) > 1.2;
        this.#beginGlide(isFar);
        before.scene.dispose();
      }
    } catch (e) {
      if (!this.#stopped && call === this.#wanted) this.#fail(e);
    }
  }
  // Zeigt die andere Körperseite
  switchSide() {
    if (!this.#current?.canMirror) return;
    this.#rememberPose();
    this.#current.mirror = !this.#current.mirror;
    this.#beginGlide(false);
  }
  // Räumt Grafikspeicher frei
  dispose() {
    this.#stopped = true;
    this.#resize?.disconnect();
    this.#current?.scene.dispose();
    this.#renderer?.dispose();
    this.#renderer?.forceContextLoss?.();
    this.#renderer?.domElement.remove();
  }

  // Legt die Zeichenfläche an und beginnt zu zeichnen
  #start() {
    this.#renderer = new T.WebGLRenderer({ antialias: true });
    this.#renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.#renderer.setClearColor(look().clear);
    const canvas = this.#renderer.domElement;
    canvas.addEventListener('webglcontextlost', () => { if (!this.#stopped) this.#fail(new Error('Grafikkontext verloren')); });
    this.#stage.replaceChildren(canvas);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(this.#stage);
    this.#fit();
    this.#last = performance.now();
    requestAnimationFrame(now => this.#frame(now));
  }
  // Passt das Bild an die Größe des Rahmens an
  #fit() {
    const width = this.#stage.clientWidth || 300;
    const height = this.#stage.clientHeight || 300;
    this.#renderer.setSize(width, height, false);
    this.#camera.aspect = width / height;
    this.#camera.updateProjectionMatrix();
  }
  // Räumt auf und meldet, dass die Figur nicht geht
  #fail(error) {
    this.dispose();
    this.onFail(error);
  }

  // Haltung der laufenden Übung, ohne Übergang
  #targetPose() {
    const { scene, time, mirror } = this.#current;
    const { sol } = scene.solve(time);
    return mirror ? mirrored(sol) : sol;
  }
  // Haltung, wie sie gerade zu sehen ist
  #visiblePose() {
    const target = this.#targetPose();
    if (this.#glide >= 1) return target;
    const k = ease(this.#glide);
    return {
      ...target,
      M: blendBones(this.#from.sol.M, target.M, k, this.#model.meta.joints),
      grasp: blendGrasp(this.#from.sol.grasp, target.grasp, k),
    };
  }
  // Merkt sich Haltung und Bildausschnitt als Beginn des nächsten Übergangs
  #rememberPose() {
    this.#from = { sol: this.#visiblePose(), shot: this.#shot() };
  }
  // Beginnt den Übergang. isFar: Der Körper dreht sich weit und braucht unterwegs mehr Platz im Bild
  #beginGlide(isFar) {
    this.#glide = 0;
    this.#glideSeconds = isFar ? GLIDE_FAR : GLIDE;
    this.#widen = isFar ? 0.55 : 0.12;
  }

  // Bildausschnitt: Blickrichtung, Mitte und Abstand
  #shot() {
    const { view } = this.#current;
    view.place(this.#camera, view.az, view.el);
    const target = { az: view.az, el: view.el, ...view.framing };
    if (this.#glide >= 1) return target;
    const { shot } = this.#from;
    const k = ease(this.#glide);
    const turn = Math.atan2(Math.sin(target.az - shot.az), Math.cos(target.az - shot.az)); // kürzester Weg
    return {
      az: shot.az + turn * k,
      el: lerp(shot.el, target.el, k),
      center: shot.center.clone().lerp(target.center, k),
      distance: lerp(shot.distance, target.distance, k) * (1 + this.#widen * Math.sin(Math.PI * k)),
    };
  }
  // Stellt die Kamera auf diesen Ausschnitt
  #placeCamera({ az, el, center, distance }) {
    const toCamera = new T.Vector3(Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el));
    this.#camera.position.copy(center).addScaledVector(toCamera, distance);
    this.#camera.up.set(0, 0, 1);
    this.#camera.lookAt(center);
  }

  // Zeit weiterstellen: erst der Übergang, dann die Bewegung bis zur Zielhaltung oder in Schleife
  advance(seconds) {
    const current = this.#current;
    if (this.#glide < 1) {
      this.#glide = Math.min(1, this.#glide + seconds / this.#glideSeconds);
      return;
    }
    const next = current.time + (seconds * SPEED) / current.total;
    if (current.stop === null) current.time = next % 1;
    else current.time = Math.min(current.stop, next);
  }
  // Zeichnet den jetzigen Stand
  draw() {
    this.#current.scene.show(this.#visiblePose(), this.#glide >= 1);
    this.#placeCamera(this.#shot());
    this.#renderer.render(this.#current.scene.scene, this.#camera);
  }
  // Ein Bild der laufenden Anzeige
  #frame(now) {
    if (this.#stopped) return;
    if (!this.#stage.isConnected) return this.dispose();
    if (now - this.#last >= FRAME_MS) {
      const seconds = Math.min(0.1, (now - this.#last) / 1000);
      this.#last = now;
      if (!this.paused) this.advance(seconds);
      this.draw();
    }
    requestAnimationFrame(later => this.#frame(later));
  }
}

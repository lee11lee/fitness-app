// Handhaltung je Bewegung: Faust um ein Gerät, flach auf Boden oder Wand, sonst locker oder gestreckt.
// Läuft einmal über alle Schlüsselbilder aus motions3d.js, motions3d-extra.js, motions3d-coach.js, motions3d-flow.js und motions3d-single.js.
import { MOTIONS3D } from './motions3d.js';
import { COACH3D } from './motions3d-coach.js';
import './motions3d-single.js'; // lädt auch motions3d-flow.js

const FLOOR_Z = -14;
const HOLD = /^(barbell|landmine|dumbbell|goblet|kettlebell|cable|band|bar|wheel)$/;
const NO_GRIP = /nordic|chest_stretch|wall/;                       // Stange hält hier die Füße oder ist ein Türrahmen
const GRIP_EXTRA = { leg_press: 1, leg_ext: 1, leg_curl: 1, yoga_happy_baby: 0.6, yoga_seated_fold: 0.3 }; // Haltegriffe, Füße greifen
const WALL = /^(achilles_iso|achilles_slow_straight|achilles_slow_bent|knee_to_wall)$/;
const OPEN = /yoga_(warrior|triangle|tree|chair|low_lunge|boat|forward|seated)|surf_(ytw|paddle|stance|popup)|wall_angel|bird_dog|superman|open_book|side_plank|hollow|dead_bug|chest_stretch|copenhagen/;
const ONE_HAND = { achilles_eccentric: 'L', pallof: null };

// Ergänzt die Bewegung mo der Übung id einmalig um Fingerhaltungen: Faust an Geräten, sonst offene oder aufgestützte Hand
function dress(id, mo) {
  if (mo.dressed) return; mo.dressed = true;
  const holds = !NO_GRIP.test(id) && (mo.props || []).some(p => HOLD.test(p.k));
  const fist = holds ? 1 : GRIP_EXTRA[id] || 0;
  const side = (mo.props || []).find(p => /^(dumbbell|kettlebell|landmine)$/.test(p.k) && p.side)?.side || ONE_HAND[id];
  const shared = (mo.props || []).some(p => /^(barbell|goblet|kettlebell|bar|wheel)$/.test(p.k) || (p.k === 'cable' && p.mode && !/rope|grip/.test(p.mode)));
  const seen = new Map();
  for (const k of mo.keys) {
    const arm = k.pose.arm; if (!arm) continue;
    if (seen.has(arm)) { k.pose = { ...k.pose, arm: seen.get(arm) }; continue; }
    const out = {};
    for (const sd of Object.keys(side ? { L: 1, R: 1 } : arm)) {
      const a = arm[sd]; if (!a) continue;
      const o = { ...a };
      if (a.t && (a.f || 'w') === 'w' && a.t[2] <= 46) Object.assign(o, { flat: 1, t: [a.t[0], a.t[1], FLOOR_Z] });
      else if (WALL.test(id)) Object.assign(o, { flat: 1, palm: [0, 1, 0], fdir: [0, 0, 1] });
      else if (fist && !a.flat && (!side || side === sd)) { o.fist = fist; if (!shared) o.loose = 1; }
      else if (OPEN.test(id)) o.open = 0.8;
      out[sd] = o;
    }
    seen.set(arm, out); k.pose = { ...k.pose, arm: out };
  }
}
for (const [id, mo] of Object.entries(COACH3D)) dress(id, mo);
for (const [id, mo] of Object.entries(MOTIONS3D)) dress(id, mo);

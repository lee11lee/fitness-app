// Merkmale jeder Übung für Reihenfolge, Ziele und Ersatz: Bewegungsmuster, Gelenke, Nervensystem, Technik.
// Haupt- und Hilfsmuskeln stehen als primary und secondary bei der Übung selbst (exercises.js).
// Die Einstufung in hoch, mittel und niedrig ist Trainingskonvention, dafür gibt es keinen Messwert.

export const MOVES = {
  knee: 'Kniedominant (Squat)', hip: 'Hüftdominant (Hinge)', hpush: 'Push horizontal', hpull: 'Pull horizontal',
  vpush: 'Push vertikal', vpull: 'Pull vertikal', core: 'Rumpf', iso: 'Isolation',
};
export const BASICS = ['knee', 'hip', 'hpush', 'vpush', 'hpull', 'vpull']; // die sechs Grundmuster
export const GRADE = { 3: 'hoch', 2: 'mittel', 1: 'niedrig' };

// id: 'M' mehrgelenkig oder 'E' eingelenkig, Nervensystem 1-3, Technik 1-3, danach frei: x = explosiv,
// s = verträgt wenige schwere Wiederholungen (Maximalkraft). Rumpfübungen zählen als Rumpf, egal wie viele Gelenke arbeiten.
const TABLE = {
  goblet_squat: 'M21', back_squat: 'M33s', leg_press: 'M21s', front_squat: 'M33s',
  rdl: 'M22s', deadlift: 'M33s', hip_thrust: 'M22s', kb_swing: 'M23x', back_ext: 'E11',
  bulgarian: 'M22', reverse_lunge: 'M12', step_up: 'M11', surf_cossack: 'M12', surf_sl_rdl: 'M12', surf_stance: 'M11',
  leg_curl: 'E11', leg_ext: 'E11', calf_raise: 'E11', nordic_curl: 'E22', copenhagen_plank: 'E12', tibialis_raise: 'E11',
  achilles_iso: 'E11', achilles_slow_straight: 'E11', achilles_slow_bent: 'E11', achilles_eccentric: 'E11',
  bench_press: 'M32s', db_bench: 'M22s', incline_db: 'M22s', pushup: 'M11', dips: 'M22s', cable_fly: 'E11',
  ohp: 'M32s', db_ohp: 'M22s', lateral_raise: 'E11',
  pullup: 'M22s', lat_pulldown: 'M21s', chinup: 'M22s', surf_band_pull: 'M11',
  bb_row: 'M22s', db_row: 'M21s', cable_row: 'M21s', inverted_row: 'M12', band_row: 'M11',
  face_pull: 'E11', band_pull_apart: 'E11', reverse_fly: 'E11', surf_ytw: 'E11', surf_band_er: 'E11', surf_scap_pushup: 'E11',
  db_curl: 'E11', hammer_curl: 'E11', triceps_pushdown: 'E11', oh_triceps: 'E11',
  plank: 'E11', side_plank: 'E11', dead_bug: 'E12', pallof: 'E11', hanging_leg_raise: 'E12', ab_wheel: 'E22', bird_dog: 'E11', yoga_boat: 'E11',
  surf_russian_twist: 'E11', surf_hollow: 'E12', surf_mountain_climber: 'M11', superman: 'E11', surf_paddle: 'E11',
  farmers_walk: 'M21', dead_hang: 'E11', turkish_getup: 'M23',
  surf_popup: 'M22x', surf_squat_jump: 'M32x', surf_skater: 'M22x',
};
const MOVE = { squat: 'knee', lunge: 'knee', hinge: 'hip', hpush: 'hpush', vpush: 'vpush', hpull: 'hpull', vpull: 'vpull', antiext: 'core', antirot: 'core', carry: 'core' };
// Wo das Muster der Balance nichts sagt oder etwas anderes meint
const SPECIAL = { copenhagen_plank: 'iso', surf_stance: 'knee', surf_popup: 'hpush', superman: 'core', surf_paddle: 'core' };

export const inTable = id => Object.hasOwn(TABLE, id);
// { move, multi, cns, skill, explosive, heavy }. Eigene Übungen und Coach-Übungen werden aus Muster und Gerät geschätzt.
export function traits(ex) {
  const move = SPECIAL[ex.id] || MOVE[ex.pattern] || 'iso', t = Object.hasOwn(TABLE, ex.id) ? TABLE[ex.id] : null;
  if (t) return { move, multi: t[0] === 'M', cns: +t[1], skill: +t[2], explosive: t.includes('x'), heavy: t.includes('s') };
  const multi = BASICS.includes(move), gear = ex.equipment || '', bar = /langhantel/i.test(gear), free = /körpergewicht|matte|wand|boden|band/i.test(gear);
  return { move, multi, cns: !multi || free ? 1 : bar ? 3 : 2, skill: /fortgeschr/i.test(ex.level || '') ? 3 : multi && !free ? 2 : 1, explosive: false, heavy: multi && !free && !!gear };
}
// Gleichwertiger Ersatz: gleiches Muster, gleiche Gelenkbeteiligung, ähnlich anstrengend fürs Nervensystem. Er kann an derselben Stelle stehen bleiben.
export function equal(a, b) {
  const x = traits(a), y = traits(b);
  if (x.move !== y.move || x.multi !== y.multi || Math.abs(x.cns - y.cns) > 1 || !!a.stretch !== !!b.stretch) return false;
  return x.move !== 'iso' || (a.primary || []).some(m => (b.primary || []).includes(m)); // Isolation: auch derselbe Muskel
}

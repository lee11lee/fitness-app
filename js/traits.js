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
  db_fly: 'E11', db_pullover: 'E12', straight_arm_pulldown: 'E11', shrug: 'E11', front_raise: 'E11', cable_lateral_raise: 'E11', incline_curl: 'E11',
  skullcrusher: 'E12', wrist_curl: 'E11', reverse_wrist_curl: 'E11', reverse_nordic: 'E12', slide_leg_curl: 'E12', clamshell: 'E11', donkey_kick: 'E11',
  side_leg_raise: 'E11', adductor_raise: 'E11', crunch: 'E11', reverse_crunch: 'E11', side_bend: 'E11',
  goblet_squat: 'M21', back_squat: 'M33s', leg_press: 'M21s', front_squat: 'M33s',
  rdl: 'M22s', deadlift: 'M33s', hip_thrust: 'M22s', kb_swing: 'M23x', back_ext: 'E11',
  bulgarian: 'M22', reverse_lunge: 'M12', step_up: 'M11', surf_cossack: 'M12', surf_sl_rdl: 'M12', surf_stance: 'M11',
  leg_curl: 'E11', leg_ext: 'E11', calf_raise: 'E11', nordic_curl: 'E22', glute_bridge: 'E11', wall_sit: 'M11', copenhagen_plank: 'E12', tibialis_raise: 'E11',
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
  walking_lunge: 'M12', step_down: 'M11', pistol_squat: 'M23', skater_squat: 'M12', sl_leg_press: 'M21s', lateral_lunge: 'M12',
  sl_hip_thrust: 'M12', sl_glute_bridge: 'E11', sl_slide_curl: 'E12s', hip_hike: 'E11',
  sl_calf_raise: 'E11', sl_calf_raise_bent: 'E11', sl_tibialis_raise: 'E11',
  sl_calf_hold: 'E11', sl_calf_hold_bent: 'E11', sl_leg_press_hold: 'M11', sl_leg_ext_hold: 'E11', split_squat_hold: 'M11', sl_bridge_hold: 'E11',
  sa_db_bench: 'M22', sa_db_ohp: 'M22', landmine_press: 'M21', sa_cable_press: 'M12', sa_cable_row: 'M12', sa_lat_pulldown: 'M21s', sa_cable_er: 'E11',
  suitcase_carry: 'M21', overhead_carry: 'M22', cable_chop: 'M12',
  sl_pogo: 'E12x', sl_box_jump: 'M33x', bounding: 'M33x', sl_drop_landing: 'M22x',
};
const MOVE = { squat: 'knee', lunge: 'knee', hinge: 'hip', hpush: 'hpush', vpush: 'vpush', hpull: 'hpull', vpull: 'vpull', antiext: 'core', antirot: 'core', carry: 'core' };
// Wo das Muster der Balance nichts sagt oder etwas anderes meint
const SPECIAL = { copenhagen_plank: 'iso', surf_stance: 'knee', surf_popup: 'hpush', bounding: 'hip', superman: 'core', surf_paddle: 'core' };

// Ist die Übung eingestuft?
export const inTable = id => Object.hasOwn(TABLE, id);
// { move, multi, cns, skill, explosive, heavy }. Eigene Übungen und Coach-Übungen werden aus Muster und Gerät geschätzt.
export function traits(ex) {
  const move = SPECIAL[ex.id] || MOVE[ex.pattern] || 'iso';
  if (!inTable(ex.id)) return guessTraits(ex, move);
  const code = TABLE[ex.id];
  return { move, multi: code[0] === 'M', cns: Number(code[1]), skill: Number(code[2]), explosive: code.includes('x'), heavy: code.includes('s') };
}
// Schätzt die Merkmale einer Übung, die nicht in der Tabelle steht
function guessTraits(ex, move) {
  const multi = BASICS.includes(move);
  const gear = ex.equipment || '';
  const isLoaded = multi && !/körpergewicht|matte|wand|boden|band/i.test(gear);
  let cns = 1;
  if (isLoaded) cns = /langhantel/i.test(gear) ? 3 : 2;
  let skill = isLoaded ? 2 : 1;
  if (/fortgeschr/i.test(ex.level || '')) skill = 3;
  return { move, multi, cns, skill, explosive: false, heavy: isLoaded && !!gear };
}
// Isolationsübung: ein Gelenk, höchstens zwei Hauptmuskeln. Übungen, bei denen der ganze Rumpf nur ruhig hält, gehören nicht dazu
const STEADY = new Set(['plank', 'side_plank', 'dead_bug', 'pallof', 'ab_wheel', 'bird_dog', 'yoga_boat', 'surf_hollow', 'surf_scap_pushup']);
export const isIsolation = ex => !ex.stretch && !STEADY.has(ex.id) && !!ex.primary?.length && ex.primary.length <= 2 && !traits(ex).multi;
// Gleichwertiger Ersatz: gleiches Muster, gleiche Gelenkbeteiligung, ähnlich anstrengend fürs Nervensystem.
// Er kann an derselben Stelle stehen bleiben.
export function equal(a, b) {
  const x = traits(a);
  const y = traits(b);
  if (x.move !== y.move || x.multi !== y.multi || Math.abs(x.cns - y.cns) > 1 || !!a.stretch !== !!b.stretch) return false;
  const sharesMuscle = (a.primary || []).some(muscle => (b.primary || []).includes(muscle));
  return x.move !== 'iso' || sharesMuscle; // Isolation: auch derselbe Muskel
}

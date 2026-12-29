// Was passt zu „Über dich“? Beschwerden, Erfahrung, Ziele und Zeit für die Vorschläge und den Wochenplaner der App.
// Alles sind einfache Trainingsregeln, keine Diagnose. Wer Schmerzen hat, soll das abklären lassen.
import { get, isFav } from './store.js';
import { traits } from './traits.js';

const SPLIT = '; '; // trennt mehrere Angaben unter „Über dich“
const profileText = (...keys) => keys.map(key => get().profile[key] || '').join(SPLIT);

// ---------------------------------------------------------------- Beschwerden
// Diese Übungen schlägt die App bei Beschwerden an der Stelle nicht von selbst vor. Die Namen stehen in js/profile.js (PAINS)
const JUMPS = ['surf_squat_jump', 'surf_skater', 'sl_pogo', 'sl_box_jump', 'bounding', 'sl_drop_landing'];
export const AVOID = {
  'Unterer Rücken': ['suitcase_carry', 'cable_chop', 'overhead_carry', 'sl_bridge_hold', 'deadlift', 'rdl', 'kb_swing', 'bb_row', 'back_squat', 'front_squat', 'ohp', 'back_ext', 'surf_squat_jump', 'ab_wheel', 'hanging_leg_raise', 'surf_russian_twist', 'surf_hollow', 'superman', 'surf_paddle', 'side_bend', 'crunch', 'yoga_boat', 'yoga_cobra', 'yoga_forward_fold'],
  'Oberer Rücken': ['deadlift', 'bb_row', 'back_squat'],
  'Nacken': ['overhead_carry', 'sa_db_ohp', 'shrug', 'crunch', 'ohp', 'db_ohp', 'back_squat', 'front_squat', 'turkish_getup', 'surf_hollow', 'superman', 'surf_paddle', 'yoga_cobra'],
  'Schulter': ['overhead_carry', 'sa_db_ohp', 'sa_db_bench', 'landmine_press', 'db_fly', 'db_pullover', 'front_raise', 'cable_lateral_raise', 'incline_curl', 'ohp', 'db_ohp', 'dips', 'bench_press', 'incline_db', 'lateral_raise', 'cable_fly', 'turkish_getup', 'surf_popup', 'pullup', 'chinup', 'dead_hang', 'hanging_leg_raise', 'back_squat', 'chest_stretch', 'yoga_downdog'],
  'Ellbogen': ['skullcrusher', 'incline_curl', 'wrist_curl', 'reverse_wrist_curl', 'dips', 'pullup', 'chinup', 'oh_triceps', 'triceps_pushdown', 'db_curl', 'hammer_curl'],
  'Handgelenk': ['wrist_curl', 'reverse_wrist_curl', 'donkey_kick', 'pushup', 'surf_popup', 'surf_mountain_climber', 'surf_scap_pushup', 'front_squat', 'bench_press', 'ohp', 'turkish_getup', 'bird_dog', 'yoga_downdog', 'yoga_cobra', 'yoga_cat_cow'],
  'Finger': ['suitcase_carry', 'wrist_curl', 'shrug', 'pullup', 'chinup', 'dead_hang', 'hanging_leg_raise', 'farmers_walk', 'deadlift', 'hammer_curl'],
  'Hüfte': ['pistol_squat', 'lateral_lunge', 'bulgarian', 'deadlift', 'surf_cossack', 'copenhagen_plank', 'kb_swing', 'yoga_pigeon', ...JUMPS],
  'Leiste': ['lateral_lunge', 'walking_lunge', 'adductor_raise', 'copenhagen_plank', 'surf_cossack', 'bulgarian', 'yoga_low_lunge', 'yoga_pigeon', ...JUMPS],
  'Oberschenkel hinten': ['sl_slide_curl', 'sl_bridge_hold', 'slide_leg_curl', 'nordic_curl', 'deadlift', 'rdl', 'kb_swing', 'surf_sl_rdl', 'leg_curl', 'yoga_forward_fold', 'yoga_triangle', ...JUMPS],
  'Knie': ['pistol_squat', 'skater_squat', 'step_down', 'walking_lunge', 'lateral_lunge', 'sl_leg_press_hold', 'sl_leg_ext_hold', 'split_squat_hold', 'reverse_nordic', 'leg_ext', 'bulgarian', 'back_squat', 'front_squat', 'reverse_lunge', 'surf_cossack', 'step_up', 'surf_popup', 'nordic_curl', 'yoga_low_lunge', 'yoga_pigeon', 'yoga_child', ...JUMPS],
  'Schienbein': ['sl_tibialis_raise', 'tibialis_raise', ...JUMPS],
  'Wade': ['sl_calf_raise', 'sl_calf_raise_bent', 'sl_calf_hold', 'sl_calf_hold_bent', 'calf_raise', 'achilles_eccentric', ...JUMPS],
  'Achillessehne': ['sl_calf_raise', 'sl_calf_raise_bent', 'sl_calf_hold', 'sl_calf_hold_bent', 'achilles_eccentric', 'calf_raise', ...JUMPS],
  'Sprunggelenk': ['pistol_squat', 'lateral_lunge', 'surf_cossack', 'surf_sl_rdl', ...JUMPS],
  'Fuß': ['sl_calf_raise', 'sl_calf_raise_bent', 'surf_sl_rdl', 'calf_raise', ...JUMPS],
};
// Stellen mit Beschwerden: angekreuzt oder im freien Text genannt
export function pains() {
  const { pains: ticked = '', limits = '' } = get().profile;
  const key = ticked + SPLIT + limits;
  if (known.key !== key) known = { key, parts: findPains(ticked.toLowerCase(), limits.toLowerCase()) };
  return known.parts;
}
let known = { key: '', parts: [] }; // letzte Auswertung, wird beim Planen sehr oft gebraucht
// Wie die Stellen im freien Text heißen können. „Fußball“ ist kein Fuß und „Kniebeuge“ kein Knie
const WORDS = {
  'Unterer Rücken': /rücken|lws|lenden|bandscheib|ischias|hexenschuss/,
  'Oberer Rücken': /ober\S* rücken|bws|brustwirbel/,
  'Nacken': /nacken|hws|halswirbel|\bhals\b/,
  'Schulter': /schulter/,
  'Ellbogen': /ell(en)?bogen|tennisarm/,
  'Handgelenk': /handgelenk/,
  'Finger': /finger/,
  'Hüfte': /hüft/,
  'Leiste': /leiste\b|leisten(schmerz|bruch|zerrung)/,
  'Oberschenkel hinten': /oberschenkel ?-?(hinten|rück)|hintere\S* oberschenkel|beinbeuger/,
  'Knie': /knie(?!beug)/,
  'Schienbein': /schienbein/,
  'Wade': /wade/,
  'Achillessehne': /achilles/,
  'Sprunggelenk': /sprunggelenk|fußgelenk|knöchel/,
  'Fuß': /fuß(?!ball|gelenk)|füße|ferse/,
};
// ticked: angekreuzte Stellen, own: eigene Worte, beides klein geschrieben
function findPains(ticked, own) {
  const isMeant = part => WORDS[part].test(part === 'Unterer Rücken' ? own.replace(/ober\S* rücken/g, '') : own);
  return Object.keys(AVOID).filter(part => ticked.includes(part.toLowerCase()) || isMeant(part));
}
// Verträgt sich die Übung mit den angegebenen Beschwerden?
export const isGentle = ex => !pains().some(part => AVOID[part].includes(ex.id));

// ---------------------------------------------------------------- Erfahrung
const RANK = { Einsteiger: 1, Mittel: 2, Fortgeschritten: 3 };
// 1 = Einsteiger, 2 = Mittel, 3 = Fortgeschritten
export function experience() {
  const level = profileText('level');
  if (/^(Fortgeschritten|Sehr erfahren)/.test(level)) return 3;
  return /Mittel/.test(level) ? 2 : 1;
}
// Schon trainiert? Dann ist die Übung vertraut, egal wie schwer sie eingestuft ist
export const isFamiliar = ex => get().log.some(entry => entry.exId === ex.id);
// Technisch zu früh? Vertraute Übungen und Favoriten sind immer in Ordnung
export function isTooHard(ex) {
  return (RANK[ex.level] || 1) > Math.max(2, experience()) && !isFamiliar(ex) && !isFav(ex.id);
}

// ---------------------------------------------------------------- Zeit und Tage
const firstNumber = text => parseInt(/\d+/.exec(text)?.[0]) || 0;
// Minuten pro Training, 0 = keine feste Angabe
export function ownMinutes() {
  const text = profileText('minutes').replace(',', '.');
  const number = parseFloat(/\d+(\.\d+)?/.exec(text)?.[0]) || 0;
  const unit = /\d\s*(min|h\b|std|stunde)/i.exec(text)?.[1] || 'min'; // „1,5 Stunden“ sind 90 Minuten
  return Math.round(/min/i.test(unit) ? number : number * 60);
}
// Gewünschte Trainingstage pro Woche, 0 = keine feste Angabe
export const ownDays = () => Math.min(7, firstNumber(profileText('days')));

// ---------------------------------------------------------------- Ziele
// when: Angaben unter „Über dich“, die dazu passen. moves, muscles, ids: was dafür hilft. why: Begründung am Vorschlag
const WISHES = [
  { when: /klimmzug|klimmzüge|muscle-up/i, moves: ['vpull'], ids: ['band_row', 'inverted_row', 'db_curl'], why: 'Hilft dir auf dem Weg zu deinen Klimmzügen.' },
  { when: /liegestütz/i, moves: ['hpush'], ids: ['plank'], why: 'Bringt dich deinem Ziel bei den Liegestützen näher.' },
  { when: /erster dip/i, moves: ['hpush'], muscles: ['triceps'], why: 'Macht dich stärker für den ersten Dip.' },
  { when: /kniebeuge|pistol/i, moves: ['knee'], why: 'Zahlt auf dein Ziel bei der Kniebeuge ein.' },
  { when: /kreuzheben/i, moves: ['hip'], why: 'Zahlt auf dein Ziel beim Kreuzheben ein.' },
  { when: /bankdrücken/i, moves: ['hpush'], why: 'Zahlt auf dein Ziel beim Bankdrücken ein.' },
  { when: /handstand/i, moves: ['vpush'], why: 'Macht deine Schultern stark für den Handstand.' },
  { when: /besser klettern/i, moves: ['vpull'], muscles: ['forearms'], why: 'Gibt dir Zugkraft fürs Klettern.' },
  { when: /surfen/i, ids: ['surf_paddle', 'surf_ytw', 'surf_popup', 'lat_pulldown', 'band_row'], why: 'Hilft dir beim Paddeln und Surfen.' },
  { when: /laufen/i, ids: ['surf_sl_rdl', 'calf_raise', 'step_up', 'reverse_lunge', 'achilles_slow_straight'], why: 'Macht deine Beine fit fürs Laufen.' },
  { when: /rücken ohne beschwerden/i, ids: ['bird_dog', 'dead_bug', 'side_plank', 'hip_thrust'], why: 'Kräftigt den Rumpf und damit deinen Rücken.' },
  { when: /haltung|sitzen/i, moves: ['hpull'], muscles: ['reardelt', 'glutes'], why: 'Gleicht das Sitzen aus und hilft deiner Haltung.' },
  { when: /rumpf|plank/i, moves: ['core'], why: 'Passt zu deinem Ziel, den Rumpf zu stärken.' },
  { when: /gleichgewicht/i, ids: ['surf_sl_rdl', 'reverse_lunge', 'step_up', 'bulgarian', 'bird_dog'], why: 'Schult nebenbei dein Gleichgewicht.' },
  { when: /vorbeugen|nach einer verletzung/i, ids: ['side_plank', 'face_pull', 'surf_ytw', 'bird_dog', 'copenhagen_plank', 'surf_sl_rdl'], why: 'Kräftigt, was bei vielen schwach ist.' },
];
// Das erste Ziel, dem die Übung hilft, sonst undefined
export function wishFor(ex) {
  const text = profileText('target', 'goal', 'work');
  const { move } = traits(ex);
  return WISHES.find(({ when, moves = [], muscles = [], ids = [] }) =>
    when.test(text) && (ids.includes(ex.id) || moves.includes(move) || muscles.includes(ex.primary?.[0])));
}

// Was die App berücksichtigt, als kurzer Satz. Leer, wenn nichts angegeben ist
export function respectedText() {
  const parts = [
    pains().length && `Beschwerden (${pains().join(', ')})`,
    ownMinutes() && `${ownMinutes()} Minuten Zeit`,
    `Erfahrung: ${['Einsteiger', 'Mittel', 'Fortgeschritten'][experience() - 1]}`,
  ].filter(Boolean);
  return `Beachtet: ${parts.join(' · ')}`;
}

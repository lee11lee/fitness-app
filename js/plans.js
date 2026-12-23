// Fertige Startpläne. Übung: [ID, Sätze, Wiederholungen, Pause, Aufwärmsätze, Notiz]
// Ganzkörpertage: immer squat, hinge, hpush, vpush, hpull und vpull. Schwere Mehrgelenksübungen zuerst und mit
// Aufwärmsatz, danach Einbeiniges und Rumpf. tests/statisch.mjs prüft das.
import { exById, newItem, DAYS } from './store.js';

const NO_WEIGHT = 'Ohne Gewicht, Arme nach vorn strecken';

export const PLANS = [
  { id: 'gk2', name: 'Ganzkörper 2×', info: 'Fitnessstudio · Einsteiger · rund 50 Minuten', about: 'Zwei Tage, jeder mit Kniebeuge, Hüftbeuge, Drücken und Ziehen, nach vorn und über Kopf. Die schweren Übungen kommen zuerst, mit einem leichten Aufwärmsatz davor.', days: {
    mo: ['Ganzkörper A', [['goblet_squat', 3, '10-12', 90, 1], ['rdl', 3, '8-10', 120, 1], ['db_bench', 3, '8-12', 90, 1], ['cable_row', 3, '10-12', 90, 1], ['db_ohp', 2, '8-12', 75], ['lat_pulldown', 2, '10-12', 75], ['plank', 2, '30-45 Sek', 45]]],
    do: ['Ganzkörper B', [['leg_press', 3, '10-12', 120, 1], ['hip_thrust', 3, '8-12', 90, 1], ['db_ohp', 3, '8-12', 90, 1], ['lat_pulldown', 3, '10-12', 90, 1], ['incline_db', 2, '8-12', 75], ['db_row', 2, '10 pro Seite', 60], ['pallof', 2, '10 pro Seite', 45]]] } },
  { id: 'gk3', name: 'Ganzkörper 3×', info: 'Fitnessstudio · Einsteiger bis Mittel · rund 50 Minuten', about: 'Drei Tage mit je einem Tag Pause dazwischen. Jeder Tag hat Kniebeuge, Hüftbeuge, Drücken und Ziehen, nach vorn und über Kopf, das Schwerste zuerst und mit Aufwärmsatz. Neu an der Langhantel? Dann nimm am Montag statt der Kniebeuge mit Langhantel den Goblet Squat.', days: {
    mo: ['Ganzkörper A', [['back_squat', 3, '6-8', 150, 1], ['hip_thrust', 2, '8-12', 90, 1], ['db_bench', 3, '8-12', 90, 1], ['cable_row', 3, '10-12', 90, 1], ['db_ohp', 2, '8-12', 75], ['lat_pulldown', 2, '10-12', 75], ['plank', 2, '30-45 Sek', 45]]],
    mi: ['Ganzkörper B', [['rdl', 3, '8-10', 120, 1], ['goblet_squat', 2, '10-12', 90, 1], ['db_ohp', 3, '8-12', 90, 1], ['lat_pulldown', 3, '10-12', 90, 1], ['incline_db', 2, '8-12', 75], ['cable_row', 2, '10-12', 75], ['pallof', 2, '10 pro Seite', 45]]],
    fr: ['Ganzkörper C', [['leg_press', 3, '10-12', 120, 1], ['back_ext', 2, '12-15', 60, 1], ['incline_db', 3, '8-12', 90, 1], ['db_row', 3, '10 pro Seite', 75, 1], ['db_ohp', 2, '8-12', 75], ['lat_pulldown', 2, '10-12', 75], ['reverse_lunge', 2, '10 pro Bein', 60]]] } },
  { id: 'ul4', name: 'Oberkörper / Unterkörper 4×', info: 'Fitnessstudio · Mittel · rund 55 Minuten', about: 'Vier Tage, im Wechsel oben und unten. Für alle, die schon ein paar Monate trainieren.', days: {
    mo: ['Oberkörper A', [['bench_press', 4, '6-8', 150, 1], ['bb_row', 3, '8-10', 120, 1], ['db_ohp', 3, '8-12', 90], ['lat_pulldown', 3, '10-12', 90], ['face_pull', 3, '15', 60]]],
    di: ['Unterkörper A', [['back_squat', 4, '5-8', 150, 1], ['rdl', 3, '8-10', 120, 1], ['bulgarian', 3, '8-10 pro Bein', 90], ['calf_raise', 3, '12-15', 60], ['plank', 3, '30-45 Sek', 45]]],
    do: ['Oberkörper B', [['pullup', 3, '5-8', 150, 1], ['incline_db', 3, '8-12', 120, 1], ['cable_row', 3, '10-12', 90], ['lateral_raise', 3, '12-15', 60], ['db_curl', 3, '10-12', 60], ['triceps_pushdown', 3, '12-15', 60]]],
    fr: ['Unterkörper B', [['leg_press', 3, '10-12', 120, 1], ['hip_thrust', 3, '8-12', 120, 1], ['leg_curl', 3, '10-12', 75], ['copenhagen_plank', 2, '15-25 Sek pro Seite', 60], ['pallof', 3, '10 pro Seite', 45]]] } },
  { id: 'home', name: 'Zu Hause ohne Geräte', info: 'Nur eine Matte · Einsteiger · rund 35 Minuten', about: 'Drei Tage mit dem eigenen Körpergewicht, jeder mit Kniebeuge, Hüfte, Drücken, oberem Rücken und Rumpf. Richtiges Ziehen und Drücken über Kopf geht ohne Stange, Band oder Hanteln kaum, das ist die Schwachstelle dieses Plans.', body: true, days: {
    mo: ['Zu Hause A', [['goblet_squat', 3, '12-15', 60, 0, NO_WEIGHT], ['yoga_bridge', 3, '30 s', 30], ['pushup', 3, '8-12', 75], ['superman', 3, '12', 45], ['side_plank', 3, '20-30 Sek pro Seite', 45]]],
    mi: ['Zu Hause B', [['surf_cossack', 3, '6-8 pro Seite', 60], ['surf_sl_rdl', 3, '8 pro Seite', 60], ['pushup', 3, '8-12', 75], ['surf_ytw', 3, '6-8', 45], ['dead_bug', 3, '8 pro Seite', 45]]],
    fr: ['Zu Hause C', [['goblet_squat', 3, '12-15', 60, 0, NO_WEIGHT], ['surf_sl_rdl', 3, '8 pro Seite', 60], ['pushup', 3, '8-12', 75], ['superman', 3, '12', 45], ['plank', 3, '30-45 Sek', 45]]] } },
  { id: 'yogasurf', name: 'Yoga und Surf', info: 'Nur eine Matte · alle Niveaus · 20 bis 35 Minuten', about: 'Zwei ruhige Yoga-Tage und ein Tag Kraft fürs Surfen.', body: true, days: {
    di: ['Yoga: Hüfte und Rücken', [['yoga_cat_cow', 2, '8-10', 15], ['yoga_downdog', 2, '30-45 s', 15], ['yoga_low_lunge', 2, '30-45 s pro Seite', 15], ['yoga_warrior2', 2, '30-45 s pro Seite', 15], ['yoga_pigeon', 2, '30-45 s pro Seite', 15], ['yoga_child', 2, '30-45 s', 15]]],
    do: ['Surf-Kraft', [['surf_popup', 4, '6-8', 60], ['surf_paddle', 3, '30-45 s', 45], ['surf_ytw', 3, '6-8', 45], ['surf_cossack', 3, '6-8 pro Seite', 60], ['surf_hollow', 3, '15-30 s', 45]]],
    sa: ['Yoga: Beine und Balance', [['yoga_bridge', 2, '30-45 s', 15], ['yoga_triangle', 2, '30-45 s pro Seite', 15], ['yoga_tree', 2, '30-45 s pro Seite', 15], ['yoga_seated_fold', 2, '30-45 s', 15], ['yoga_happy_baby', 2, '30-45 s', 15]]] } },
];

// Startplan passend zu den Angaben unter „Über dich“, null = zu wenig bekannt oder keiner passt
export function planFor(p) {
  const goals = String(p.goal || '').split('; ').filter(Boolean), gear = String(p.equipment || '').split('; ').filter(Boolean), gym = gear.includes('Fitnessstudio');
  if (goals.includes('Beweglicher werden') && goals.every(g => ['Beweglicher werden', 'Stress abbauen', 'Besseres Gleichgewicht'].includes(g))) return 'yogasurf';
  if (!gym && gear.length && gear.every(g => g === 'Nur Körpergewicht' || g === 'Matte')) return 'home';
  const days = parseInt(p.days);
  if (!gym || !days) return null;
  return days >= 4 && /^(Mittel|Fortgeschritten|Sehr erfahren)/.test(p.level) ? 'ul4' : days >= 3 ? 'gk3' : 'gk2';
}

// Vorsichtiges Startgewicht: etwa die Hälfte der üblichen Empfehlung, die Langhantelstange wiegt schon 20 kg
export function startWeight(ex) {
  const w = Number(ex?.defaults?.weight) || 0;
  if (!w) return 0;
  const half = w >= 40 ? Math.round(w / 2 / 2.5) * 2.5 : Math.max(1, Math.round(w / 2));
  return /^Langhantel/.test(ex.equipment || '') ? Math.max(20, half) : half;
}
export function planDays(p) {
  const days = {};
  for (const { key } of DAYS) {
    const [title, list] = p.days[key] || ['Ruhetag', []];
    days[key] = { title, warmup: [], items: list.map(([id, sets, reps, rest, warm = 0, note = '']) => ({ ...newItem(id), sets, reps, rest, warm, note, weight: p.body ? 0 : startWeight(exById(id)) })) };
  }
  return days;
}

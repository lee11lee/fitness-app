// Fertige Startpläne. Übung: ID allein (Sätze, Wiederholungen, Pause und Aufwärmsätze rechnet goals.js aus dem Ziel)
// oder fest vorgegeben: [ID, Sätze, Wiederholungen, Pause, Notiz]. Die Reihenfolge ordnet sortItems(), die Liste hier bestimmt den Schwerpunkt.
// Ganzkörpertage: immer alle sechs Grundmuster mit einer mehrgelenkigen Übung, Knie- und Hüftschwerpunkt im Wechsel.
// Unterkörpertage: immer knie- und hüftdominant. tests/statisch.mjs prüft das.
import { exById, newItem, DAYS } from './store.js';
import { sortItems, goalValues, DEFAULT_GOAL } from './goals.js';

const NO_WEIGHT = 'Ohne Gewicht, Arme nach vorn strecken';

export const PLANS = [
  { id: 'gk2', name: 'Ganzkörper 2×', info: 'Fitnessstudio · Einsteiger · rund 55 Minuten', about: 'Zwei Tage, jeder mit allen sechs Grundmustern: Kniebeuge, Hüftbeuge, Drücken und Ziehen, nach vorn und über Kopf. Tag A hat den Schwerpunkt Knie, Tag B Hüfte.', days: {
    mo: ['Ganzkörper A', ['goblet_squat', 'rdl', 'db_bench', 'cable_row', 'db_ohp', 'lat_pulldown', 'plank']],
    do: ['Ganzkörper B', ['hip_thrust', 'leg_press', 'db_ohp', 'lat_pulldown', 'incline_db', 'db_row', 'pallof']] } },
  { id: 'gk3', name: 'Ganzkörper 3×', info: 'Fitnessstudio · Einsteiger bis Mittel · rund 55 Minuten', about: 'Drei Tage mit je einem Tag Pause dazwischen, jeder mit allen sechs Grundmustern. Der Schwerpunkt wechselt: Knie, Hüfte, Knie. Neu an der Langhantel? Dann nimm am Montag statt der Kniebeuge mit Langhantel den Goblet Squat.', days: {
    mo: ['Ganzkörper A', ['back_squat', 'hip_thrust', 'db_bench', 'cable_row', 'db_ohp', 'lat_pulldown', 'plank']],
    mi: ['Ganzkörper B', ['rdl', 'goblet_squat', 'db_ohp', 'lat_pulldown', 'incline_db', 'cable_row', 'pallof']],
    fr: ['Ganzkörper C', ['leg_press', 'hip_thrust', 'db_row', 'incline_db', 'lat_pulldown', 'db_ohp', 'reverse_lunge']] } },
  { id: 'ul4', name: 'Oberkörper / Unterkörper 4×', info: 'Fitnessstudio · Mittel · rund 50 Minuten', about: 'Vier Tage, im Wechsel oben und unten. Oben immer Drücken und Ziehen nach vorn und über Kopf, unten immer Knie und Hüfte. Für alle, die schon ein paar Monate trainieren.', days: {
    mo: ['Oberkörper A', ['bench_press', 'bb_row', 'db_ohp', 'lat_pulldown', 'face_pull']],
    di: ['Unterkörper A', ['back_squat', 'rdl', 'bulgarian', 'calf_raise', 'plank']],
    do: ['Oberkörper B', ['pullup', 'incline_db', 'cable_row', 'db_ohp', 'db_curl', 'triceps_pushdown']],
    fr: ['Unterkörper B', ['hip_thrust', 'leg_press', 'leg_curl', 'copenhagen_plank', 'pallof']] } },
  { id: 'home', name: 'Zu Hause ohne Geräte', info: 'Nur eine Matte · Einsteiger · rund 35 Minuten', about: 'Drei Tage mit dem eigenen Körpergewicht, jeder mit Kniebeuge, Hüfte, Drücken, oberem Rücken und Rumpf. Richtiges Ziehen und Drücken über Kopf geht ohne Stange, Band oder Hanteln kaum, das ist die Schwachstelle dieses Plans.', body: true, days: {
    mo: ['Zu Hause A', [['goblet_squat', 3, '12-15', 60, NO_WEIGHT], ['surf_sl_rdl', 3, '8 pro Seite', 60], ['pushup', 3, '8-12', 75], ['superman', 3, '12', 45], ['side_plank', 3, '20-30 Sek pro Seite', 45]]],
    mi: ['Zu Hause B', [['surf_sl_rdl', 3, '8 pro Seite', 60], ['surf_cossack', 3, '6-8 pro Seite', 60], ['pushup', 3, '8-12', 75], ['surf_ytw', 3, '6-8', 45], ['dead_bug', 3, '8 pro Seite', 45]]],
    fr: ['Zu Hause C', [['goblet_squat', 3, '12-15', 60, NO_WEIGHT], ['surf_sl_rdl', 3, '8 pro Seite', 60], ['pushup', 3, '8-12', 75], ['superman', 3, '12', 45], ['plank', 3, '30-45 Sek', 45]]] } },
  { id: 'yogasurf', name: 'Yoga und Surf', info: 'Nur eine Matte · alle Niveaus · 20 bis 35 Minuten', about: 'Zwei ruhige Yoga-Tage und ein Tag Kraft fürs Surfen.', body: true, noGoal: true, days: {
    di: ['Yoga: Hüfte und Rücken', [['yoga_cat_cow', 2, '8-10', 15], ['yoga_downdog', 2, '30-45 s', 15], ['yoga_low_lunge', 2, '30-45 s pro Seite', 15], ['yoga_warrior2', 2, '30-45 s pro Seite', 15], ['yoga_pigeon', 2, '30-45 s pro Seite', 15], ['yoga_child', 2, '30-45 s', 15]]],
    do: ['Surf-Kraft', [['surf_popup', 4, '6-8', 60], ['surf_cossack', 3, '6-8 pro Seite', 60], ['surf_ytw', 3, '6-8', 45], ['surf_paddle', 3, '30-45 s', 45], ['surf_hollow', 3, '15-30 s', 45]]],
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
// goal: gewähltes Ziel, easy: Einstiegswochen des Programms
export function planDays(p, want = DEFAULT_GOAL, easy = false) {
  const days = {};
  for (const { key } of DAYS) {
    const [title, list] = p.days[key] || ['Ruhetag', []], goal = list.length && !p.noGoal ? want : undefined;
    const order = p.noGoal ? x => x : sortItems, items = order(list.map(x => {
      const [id, sets, reps, rest, note = ''] = [].concat(x), it = { ...newItem(id), warm: 0, note, weight: p.body ? 0 : startWeight(exById(id)) };
      return sets ? { ...it, sets, reps, rest } : it;
    }));
    if (goal && (!p.body || goal !== DEFAULT_GOAL)) goalValues(items, goal, easy).forEach((v, i) => Object.assign(items[i], v));
    days[key] = { title, warmup: [], items, goal };
  }
  return days;
}

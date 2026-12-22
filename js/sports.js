// Sport neben dem Krafttraining (Bouldern, Schwimmen …). Steht im Wochenplan, zählt im Balance-Check mit
// und sagt dem Coach, was schon belastet ist.
import { MUSCLES } from './exercises.js';
import { get, uid, DAYS } from './store.js';

// load: grob geschätzte Belastung je Stunde bei mittlerer Intensität, umgerechnet in Kraftsätze. Keine Messwerte.
// pull/push: davon Ziehen und Drücken. help: Ausgleichsübungen, wichtigste zuerst.
export const SPORTS = [
  { id: 'boulder', name: 'Bouldern', also: 'klettern climbing bouldering', load: { lats: 4, forearms: 5, biceps: 3, upperback: 3, abs: 1.5, obliques: 1 }, pull: 5, push: 0,
    why: 'Bouldern zieht viel und drückt kaum. Drücken und Außenrotation halten Schultern und Ellbogen im Gleichgewicht.', help: ['pushup', 'surf_band_er', 'face_pull', 'db_ohp', 'chest_stretch'] },
  { id: 'swim', name: 'Schwimmen', also: 'swimming kraulen', load: { lats: 4, upperback: 1.5, frontdelt: 1.5, reardelt: 1, triceps: 2, abs: 1, glutes: 1 }, pull: 4, push: 0,
    why: 'Der Armzug dreht die Schultern nach innen. Außenrotation, hintere Schulter und eine bewegliche Brustwirbelsäule gleichen das aus, dazu Kraft für die Beine.', help: ['surf_band_er', 'face_pull', 'open_book', 'goblet_squat', 'rdl'] },
  { id: 'surf', name: 'Surfen', also: 'surfing wellenreiten', load: { lats: 3, upperback: 2, lowerback: 2, triceps: 1.5, reardelt: 1, quads: 1, glutes: 1 }, pull: 3, push: 1,
    why: 'Langes Paddeln belastet Schultern und unteren Rücken in Streckung. Vorderer Rumpf, Außenrotation und Hüftbeweglichkeit helfen dagegen.', help: ['surf_band_er', 'dead_bug', 'open_book', 'surf_cossack', 'yoga_child'] },
  { id: 'run', name: 'Laufen', also: 'joggen running', load: { calves: 4, quads: 2, hamstrings: 2, glutes: 2, shin: 1 }, pull: 0, push: 0,
    why: 'Laufen fordert die Beine immer in derselben Richtung. Einbeinige Kraft, Gesäß und kräftige Waden helfen Knien und Achillessehne.', help: ['surf_sl_rdl', 'bulgarian', 'calf_raise', 'side_plank', 'tibialis_raise'] },
  { id: 'bike', name: 'Radfahren', also: 'fahrrad cycling rennrad mountainbike spinning', load: { quads: 4, glutes: 2, calves: 1.5, hamstrings: 1 }, pull: 0, push: 0,
    why: 'Auf dem Rad bleibt der Rücken rund und die Hüfte gebeugt. Rudern, Beinrückseite und Hüftstreckung gleichen das aus.', help: ['rdl', 'hip_thrust', 'cable_row', 'yoga_low_lunge', 'open_book'] },
  { id: 'hike', name: 'Wandern', also: 'hiking bergsteigen trekking', load: { quads: 1.5, glutes: 1.5, calves: 1.5, hamstrings: 0.5 }, pull: 0, push: 0,
    why: 'Bergab bremsen vor allem die Oberschenkel. Kontrolliertes Absteigen und stabile Hüften schonen die Knie.', help: ['step_up', 'reverse_lunge', 'calf_raise', 'side_plank'] },
  { id: 'ball', name: 'Fußball', also: 'soccer fussball basketball handball', load: { quads: 2.5, hamstrings: 2.5, adductors: 2, calves: 2.5, glutes: 2 }, pull: 0, push: 0,
    why: 'Sprints und Richtungswechsel belasten Beinrückseite und Leiste. Genau die lassen sich gezielt kräftigen.', help: ['nordic_curl', 'copenhagen_plank', 'surf_sl_rdl', 'side_plank', 'pushup'] },
  { id: 'racket', name: 'Tennis / Padel', also: 'badminton squash paddle', load: { forearms: 2, frontdelt: 1.5, obliques: 2, quads: 2, calves: 2, glutes: 1.5 }, pull: 0, push: 1,
    why: 'Schläger-Sport ist einseitig. Hintere Schulter, Außenrotation und Übungen gegen Verdrehen bringen beide Seiten ins Gleichgewicht.', help: ['surf_band_er', 'face_pull', 'pallof', 'db_row', 'reverse_lunge'] },
  { id: 'volley', name: 'Volleyball', also: 'beachvolleyball', load: { quads: 3, calves: 2.5, glutes: 2, frontdelt: 1.5, triceps: 1, abs: 1 }, pull: 0, push: 1,
    why: 'Sprünge und Schläge fordern Knie und Schlagschulter. Außenrotation, Rudern und Beinrückseite geben Halt.', help: ['surf_band_er', 'cable_row', 'rdl', 'copenhagen_plank', 'tibialis_raise'] },
  { id: 'yogaclass', name: 'Yoga-Stunde', also: 'pilates', load: { abs: 1, obliques: 1, glutes: 1, quads: 1, frontdelt: 1 }, pull: 0, push: 1,
    why: 'Yoga stützt und drückt, zieht aber fast nie. Rudern und Klimmzüge ergänzen das.', help: ['cable_row', 'lat_pulldown', 'face_pull', 'rdl'] },
];
export const LEVELS = { 1: 'leicht', 2: 'mittel', 3: 'hart' };
const FACTOR = { 1: 0.5, 2: 1, 3: 1.5 };

export const allSports = () => [...SPORTS, ...get().sports.map(s => ({ ...s, custom: true, also: '', load: Object.fromEntries(s.muscles.map(m => [m, 3])), pull: 0, push: 0, why: '', help: [] }))];
export const sportById = id => allSports().find(s => s.id === id);
export const sportName = id => sportById(id)?.name || 'Sport';
export const newSport = (id, min = 60, level = 2) => ({ uid: uid(), id, min, level });
export const sportText = a => `${sportName(a.id)}, ${a.min} Min, ${LEVELS[a.level]}`;
// Name aus einer Nachricht an den Coach auf eine bekannte Sportart abbilden
export function findSport(name) {
  const n = String(name || '').toLowerCase().trim();
  return n && allSports().find(s => s.id === n || s.name.toLowerCase() === n || s.also.split(' ').includes(n) || s.name.toLowerCase().split(' / ').includes(n)) || null;
}

// Summe einer Woche: { sets: Muskel -> geschätzte Sätze, pull, push, min, sports: [Sportarten] }
export function weekLoad(days) {
  const out = { sets: Object.fromEntries(Object.keys(MUSCLES).map(m => [m, 0])), pull: 0, push: 0, min: 0, count: 0, sports: [] };
  for (const d of DAYS) for (const a of days[d.key]?.sport || []) {
    const s = sportById(a.id);
    if (!s) continue;
    const f = Math.min(a.min, 180) / 60 * FACTOR[a.level]; // sehr lange Einheiten nicht endlos hochrechnen
    for (const [m, n] of Object.entries(s.load)) out.sets[m] += n * f;
    out.pull += s.pull * f; out.push += s.push * f; out.min += a.min; out.count++;
    if (!out.sports.includes(s)) out.sports.push(s);
  }
  return out;
}

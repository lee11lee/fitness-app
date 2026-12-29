// Einseitige Übungen: welche Übung je Seite trainiert und wie links und rechts getrennt im Verlauf stehen.
// Ein Satz mit beiden Seiten hat { sides: { L: { reps, weight }, R: { reps, weight } } }. reps und weight im Eintrag selbst
// sind immer die der schwächeren Seite. So zählt ein Satz nur einmal, und Steigerung und Bestwerte richten sich nach ihr.

export const SIDES = { L: 'Links', R: 'Rechts' };
// Auswahl im Filter der Übungen
export const SIDE_FILTER = { uni: 'Einseitig', bi: 'Beidseitig' };

// Einseitige Übungen, die schon vor dem Feld unilateral in der Bibliothek standen. Neue tragen das Feld selbst
const UNILATERAL = new Set([
  'bulgarian', 'reverse_lunge', 'step_up', 'copenhagen_plank', 'db_row', 'side_plank', 'dead_bug', 'pallof', 'bird_dog', 'turkish_getup',
  'chest_stretch', 'open_book', 'cable_lateral_raise', 'clamshell', 'donkey_kick', 'side_leg_raise', 'adductor_raise', 'side_bend',
  'achilles_eccentric', 'yoga_warrior1', 'yoga_warrior2', 'yoga_triangle', 'yoga_tree', 'yoga_low_lunge', 'yoga_pigeon',
  'surf_stance', 'surf_skater', 'surf_cossack', 'surf_sl_rdl',
]);
const AFFECTED_SIDE = new Set(['achilles_eccentric']); // wird nur auf der Seite mit Beschwerden gemacht
const PER_SIDE = /pro (seite|bein|arm)|je (seite|bein|arm)|einbein|einarm|einseitig/i;

// Trainiert die Übung eine Seite nach der anderen? Eigene Übungen werden nach Name und Wiederholungen eingeschätzt
export const isUnilateral = ex => ex.unilateral ?? (UNILATERAL.has(ex.id) || (!!ex.custom && PER_SIDE.test(`${ex.name} ${ex.defaults?.reps}`)));
// Werden links und rechts getrennt aufgeschrieben? Beim Dehnen gibt es nichts zu vergleichen
export const tracksSides = ex => !!ex && !ex.stretch && !AFFECTED_SIDE.has(ex.id) && isUnilateral(ex);
// Passt die Übung zur Auswahl 'uni' oder 'bi'? Leer = alle
export const fitsSide = (ex, choice) => !choice || isUnilateral(ex) === (choice === 'uni');

// ---------------------------------------------------------------- Ein Satz mit zwei Seiten
// Wie viel eine Seite geleistet hat: geschätztes Maximum nach Epley, ohne Gewicht die Wiederholungen oder Sekunden
function power({ reps, weight }, isLoaded) {
  const n = parseFloat(reps) || 0;
  return isLoaded ? Number(weight) * (1 + Math.min(n, 15) / 30) : n;
}
// Leistung beider Seiten als { L, R }
function powers({ L, R }) {
  const isLoaded = Number(L.weight) > 0 || Number(R.weight) > 0;
  return { L: power(L, isLoaded), R: power(R, isLoaded) };
}
// Felder eines Eintrags aus beiden Seiten: { reps, weight, sides }
export function sideFields(L, R) {
  const { L: left, R: right } = powers({ L, R });
  return { ...(right < left ? R : L), sides: { L, R } };
}
// Beide Seiten eines Eintrags. Ältere Einträge haben nur eine Angabe, sie gilt für beide
export const sidesOf = entry => entry.sides || { L: { reps: entry.reps, weight: entry.weight }, R: { reps: entry.reps, weight: entry.weight } };
// Gleich viel auf beiden Seiten?
export const isEven = ({ L, R }) => String(L.reps) === String(R.reps) && Number(L.weight) === Number(R.weight);

// Vergleich über mehrere Sätze: { side: stärkere Seite, percent: um wie viel }, null = keine getrennten Angaben
export function compareSides(entries) {
  const both = entries.filter(entry => entry.sides).map(entry => powers(entry.sides));
  if (!both.length) return null;
  const total = side => both.reduce((sum, set) => sum + set[side], 0);
  const [L, R] = [total('L'), total('R')];
  const weaker = Math.min(L, R);
  if (!weaker) return null;
  return { side: L > R ? 'L' : 'R', percent: Math.round((Math.max(L, R) / weaker - 1) * 100) };
}

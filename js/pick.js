// Die passende Übung für eine Aufgabe im Trainingstag: „etwas zum Rudern“, „etwas für die Waden“. Beachtet Geräte und
// „Über dich“ (js/fit.js). Genutzt vom Wochenplaner und beim Umstellen eines Tages auf „ohne Geräte“.
import { allExercises, exById, isFav, newItem } from './store.js';
import { lastLog } from './log.js';
import { needsNoGear, withOwnGear } from './alternatives.js';
import { groupsOf } from './exercises.js';
import { traits } from './traits.js';
import { startWeight } from './plans.js';
import { experience, isFamiliar, isGentle, isTooHard, wishFor } from './fit.js';

// Ersatzmuskel, wenn es für eine Bewegung nichts Passendes gibt: Rudern geht ohne Geräte nicht, der obere Rücken schon
const MUSCLE_OF = { knee: 'quads', hip: 'glutes', hpush: 'chest', hpull: 'upperback', vpush: 'frontdelt', vpull: 'lats', core: 'abs' };
// Reha-Übungen und schweres Halten mit festen Vorgaben, Trage- und Griffübungen schlägt die App nicht von selbst vor
const NOT_ALONE = /^achilles_(iso|slow_bent|eccentric)|^dead_hang$|^farmers_walk$|^turkish_getup$|^surf_stance$|_hold(_bent)?$|_carry$/;

// Mit dem vollen eigenen Gewicht: für Einsteiger meist noch zu schwer
const FULL_BODYWEIGHT = /^(pullup|chinup|dips|nordic_curl)$/;
// Kann man die Übung schon? Vertrautes und Favoriten immer
const isPossible = ex => !isTooHard(ex) && (experience() > 1 || !FULL_BODYWEIGHT.test(ex.id) || isFamiliar(ex) || isFav(ex.id));

// Eine Kraftübung, die man frei einplanen kann?
function isPlannable(ex) {
  return !ex.stretch && !NOT_ALONE.test(ex.id) && !traits(ex).explosive && !['yoga', 'mobility'].includes(groupsOf(ex)[0]);
}
// Alle Übungen, die in Frage kommen. bare: ganz ohne Geräte. Hat „Über dich“ keine Geräte, gelten mit Geräten alle
export function candidates(bare) {
  const all = allExercises().filter(ex => isPlannable(ex) && isGentle(ex) && isPossible(ex));
  if (bare) return all.filter(needsNoGear);
  return withOwnGear(all);
}

// Wie gern man die Übung hier nimmt. isMain: eine der schweren am Anfang, used: diese Woche schon eingeplant
function appeal(ex, { bare, isMain, used, avoid, tired, sportHelp }) {
  const { cns, skill, move } = traits(ex);
  const level = experience();
  let score = 0;
  if (isMain) score += level > 1 ? cns * 0.3 : -skill * 0.3;
  else score -= cns * 0.2;
  if (level === 1 && ex.level === 'Mittel') score -= 0.5;
  if (isFav(ex.id)) score += 0.6;
  if (isFamiliar(ex)) score += 0.5; // Dranbleiben bringt mehr als Abwechslung
  if (wishFor(ex)) score += 0.4;
  if (sportHelp?.has(ex.id)) score += 0.3;
  if (used?.has(ex.id)) score -= 0.7;
  if (avoid?.has(ex.id)) score -= 2;
  if (ex.primary?.some(muscle => tired?.has(muscle))) score -= 0.4;
  if (groupsOf(ex)[0] === 'surf') score -= 0.3;
  if (!bare && move !== 'core' && needsNoGear(ex)) score -= 0.8; // Geräte sind da, also nutzen
  return score;
}
// Beste Übung für eine Aufgabe oder undefined. slot: { move } oder { muscle }, taken: stehen am Tag schon
export function pickFor(slot, taken, options) {
  const open = candidates(options.bare).filter(ex => !taken.includes(ex.id));
  const best = list => list.map(ex => ({ ex, score: appeal(ex, options) })).sort((a, b) => b.score - a.score)[0]?.ex;
  const trains = muscle => open.filter(ex => ex.primary?.includes(muscle));
  if (slot.muscle) { // am liebsten gezielt, sonst irgendeine, die ihn trifft
    const all = trains(slot.muscle);
    return best(all.filter(ex => traits(ex).move === 'iso')) || best(all);
  }
  const same = open.filter(ex => traits(ex).move === slot.move);
  return best(same.filter(ex => traits(ex).multi || slot.move === 'core')) || best(same) || best(trains(MUSCLE_OF[slot.move]));
}
// Eintrag für den Plan mit einem Gewicht, das passt: zuletzt benutzt oder vorsichtig geschätzt, ohne Geräte keins
export function freshItem(ex, bare) {
  const weight = bare ? 0 : Number(lastLog(ex.id)?.weight) || startWeight(ex);
  return { ...newItem(ex.id), weight, warm: 0 };
}
// Kommt der Eintrag ganz ohne Geräte aus?
export const isBareItem = it => !Number(it.weight) && needsNoGear(exById(it.exId));

// Kurzer Ausgleich: ein paar leichte Übungen und Dehnungen, die der Woche oder dem Sport etwas entgegensetzen.
// Er steht mit extra: 1 bei den Übungen eines Tages, zählt in Balance und Verlauf, läuft aber nicht im Programm weiter.
import { exById, newItem } from './store.js';
import { keyOf, mondayOf } from './dates.js';
import { TARGET, analyze, countMuscles } from './analysis.js';
import { daysAround, shownDays } from './weeks.js';
import { mainItems } from './today.js';
import { activeSport, sportById, sportLoad } from './sports.js';
import { ownGear } from './warmup.js';
import { traits } from './traits.js';
import { isGentle } from './fit.js';

// Kräftigend, schnell aufgebaut und ohne hohe Last. need: braucht dieses Gerät
const STRENGTH = [
  ...['pushup', 'surf_scap_pushup', 'surf_ytw', 'superman', 'wall_sit', 'glute_bridge', 'surf_cossack', 'achilles_slow_straight', 'tibialis_raise', 'dead_bug', 'bird_dog', 'side_plank'].map(id => ({ id })),
  ...['band_row', 'band_pull_apart', 'surf_band_er'].map(id => ({ id, need: 'band' })),
  { id: 'dead_hang', need: 'bar' },
  ...['reverse_lunge', 'surf_sl_rdl', 'db_row', 'lateral_raise', 'hammer_curl'].map(id => ({ id, need: 'db' })),
];
const STRETCH = ['chest_stretch', 'open_book', 'yoga_downdog', 'yoga_child', 'yoga_cobra', 'yoga_cat_cow', 'yoga_low_lunge', 'yoga_pigeon', 'yoga_forward_fold', 'yoga_happy_baby', 'yoga_triangle'];
export const COUNTER_IDS = [...STRENGTH.map(entry => entry.id), ...STRETCH]; // für tests/statisch.mjs

const SETS = 2;
const MAX_REST = 45;
const TIRED = 2; // ab so vielen Sätzen am selben Tag gilt ein Muskel als müde
const HELP_BONUS = 0.3; // Ausgleichsübung der Sportart (help in js/sports.js)
const LEAST = 0.02; // darunter bringt eine Übung nichts mehr

// Geräte für den Vorschlag: keine oder die aus dem Profil. Steht dort nichts Passendes, gelten alle, denn man hat ja welche gewählt
function gearFor(withGear) {
  if (!withGear) return {};
  const own = ownGear();
  return own.band || own.bar || own.db ? own : { band: true, bar: true, db: true };
}
// Eintrag für den Plan: wenige Sätze, kurze Pausen, ohne Kurzhanteln auch kein Gewicht
export function counterItem(id, withGear) {
  const it = newItem(id);
  const weight = gearFor(withGear).db ? it.weight : 0;
  return { ...it, sets: SETS, rest: Math.min(it.rest, MAX_REST), weight, extra: 1 };
}

// Die Tage rund um ein Datum samt ungeplant Gemachtem und zusätzlichen Übungen an einem Datum, ohne etwas zu speichern
export function weekWith(date, items) {
  const days = daysAround(date);
  const key = keyOf(date);
  return { ...days, [key]: { ...days[key], items: [...days[key].items, ...items] } };
}

// Wie stark eine Übung einen Muskel trifft: Hauptmuskel 1, Hilfsmuskel 0,5
const effects = ex => [...ex.primary.map(muscle => [muscle, 1]), ...(ex.secondary || []).map(muscle => [muscle, 0.5])];

// Was die Woche braucht und was am Tag schon müde ist
function situation(date, have) {
  const day = daysAround(date)[keyOf(date)];
  const result = analyze(weekWith(date, have.map(id => counterItem(id))));
  const sets = Object.fromEntries(result.muscles.map(muscle => [muscle.key, muscle.sets]));
  const tired = countMuscles(mainItems(day).map(it => [exById(it.exId), Number(it.sets)]));
  const fromSport = sportLoad(day.sport).sets;
  for (const muscle in tired) tired[muscle] += fromSport[muscle];
  const active = activeSport(day);
  const sports = active.length ? active.map(entry => sportById(entry.id)).filter(Boolean) : result.sport.sports;
  return {
    sets, tired,
    help: new Set(sports.flatMap(sport => sport.help)),
    push: result.push + result.sport.push,
    pull: result.pull + result.sport.pull,
    inDay: day.items.map(it => it.exId),
  };
}

// Wie viel eine kräftigende Übung der Woche bringt: Anteil am Richtwert, den sie auffüllt. Müde Muskeln zählen kaum,
// Drücken zählt mehr, wenn das Ziehen überwiegt, und umgekehrt
function strengthScore(ex, { sets, tired, help, push, pull }) {
  let score = 0;
  for (const [muscle, share] of effects(ex)) {
    if (!(muscle in TARGET)) continue;
    const filled = Math.min(SETS * share, Math.max(0, TARGET[muscle] - sets[muscle]));
    score += (filled / TARGET[muscle]) * (tired[muscle] >= TIRED ? 0.2 : 1);
  }
  const { move } = traits(ex);
  if (/push$/.test(move) && pull > push * 1.5) score *= 1.5;
  if (/pull$/.test(move) && push > pull * 1.25) score *= 1.5;
  return score + (help.has(ex.id) ? HELP_BONUS : 0);
}
// Wie gut eine Dehnung passt: an Tagen mit Belastung für die müden Muskeln, sonst für die meistgeforderten der Woche
function stretchScore(ex, { sets, tired, help }, stretched) {
  const isTired = Object.values(tired).some(n => n >= TIRED);
  const load = muscle => (isTired ? tired[muscle] : sets[muscle] || 0) / (TARGET[muscle] || 6);
  const score = effects(ex).reduce((sum, [muscle, share]) => sum + (load(muscle) * share) / (1 + (stretched[muscle] || 0)), 0);
  return score + (help.has(ex.id) ? HELP_BONUS : 0);
}

// Kräftigende Übungen, die noch frei sind, die nützlichste zuerst: [{ id, score }]. have: schon gewählte.
// Was zu Beschwerden aus „Über dich“ nicht passt, fehlt
function rankStrength(date, have, withGear) {
  const now = situation(date, have);
  const gear = gearFor(withGear);
  const open = STRENGTH.filter(({ id, need }) => (!need || gear[need]) && !have.includes(id) && !now.inDay.includes(id));
  return ranked(open.map(({ id }) => id), ex => strengthScore(ex, now));
}
// Dehnungen, die noch frei sind, die passendste zuerst: [{ id, score }]. Was am Tag schon gedehnt wird, zählt weniger
function rankStretch(date, have) {
  const now = situation(date, []);
  const stretched = {};
  const planned = [...now.inDay, ...have].map(exById).filter(ex => ex?.stretch);
  for (const [muscle, share] of planned.flatMap(effects)) stretched[muscle] = (stretched[muscle] || 0) + 2 * share;
  const open = STRETCH.filter(id => !have.includes(id) && !now.inDay.includes(id));
  return ranked(open, ex => stretchScore(ex, now, stretched));
}
// IDs mit Punktzahl, die höchste zuerst
function ranked(ids, scoreOf) {
  return ids.map(exById).filter(isGentle).map(ex => ({ id: ex.id, score: scoreOf(ex) })).sort((a, b) => b.score - a.score);
}

// Die nächstbeste kräftigende Übung oder undefined, wenn keine mehr etwas bringt. avoid: nicht vorschlagen
function nextStrength(date, have, avoid, withGear) {
  return rankStrength(date, have, withGear).find(({ id, score }) => score >= LEAST && !avoid.includes(id))?.id;
}
// Die nächstbeste Dehnung oder undefined
function nextStretch(date, have, avoid) {
  return rankStretch(date, have).find(({ id }) => !avoid.includes(id))?.id;
}

// Steht an dem Tag schon ein kurzer Ausgleich?
export const hasCounter = date => shownDays(mondayOf(date))[keyOf(date)].items.some(it => it.extra);

// Vorschlag für ein Datum: Liste von IDs. withGear: auch Übungen mit Band, Stange oder Kurzhanteln.
// onlyStretch: nur Dehnen, sonst zwei kräftigende Übungen und zwei Dehnungen, etwa eine Viertelstunde.
// Steht dort schon ein Ausgleich, sind es zum Erweitern halb so viele. more: so viele hat man zusätzlich verlangt
export function suggestCounter(date, { onlyStretch, withGear, more = { strength: 0, stretch: 0 } }) {
  const ids = [];
  const each = hasCounter(date) ? 1 : 2;
  const add = (count, next) => {
    for (let i = 0; i < count; i++) {
      const id = next(date, ids, [], withGear);
      if (id) ids.push(id);
    }
  };
  const strength = onlyStretch ? 0 : each + more.strength;
  add(strength, nextStrength);
  add(onlyStretch ? 2 * each + more.stretch : each + more.stretch + strength - ids.length, nextStretch); // fehlt es an Kraftübungen, füllen Dehnungen auf
  return ids;
}
// Noch eine Übung dazu: die nächstbeste kräftigende oder Dehnung. undefined, wenn nichts mehr passt
export function moreCounter(date, ids, { stretch, withGear }) {
  return (stretch ? nextStretch : nextStrength)(date, ids, [], withGear);
}
// Alles, was man noch dazunehmen kann, zum Selbstaussuchen: { strength, stretch }, je IDs, das Nützlichste zuerst
export function counterChoices(date, ids, withGear) {
  const idsOf = list => list.map(({ id }) => id);
  return { strength: idsOf(rankStrength(date, ids, withGear)), stretch: idsOf(rankStretch(date, ids)) };
}
// Fügt eine Übung an: Kräftigendes kommt vor die Dehnungen
export function withExercise(ids, id) {
  const at = exById(id).stretch ? -1 : ids.findIndex(other => exById(other).stretch);
  return at < 0 ? [...ids, id] : [...ids.slice(0, at), id, ...ids.slice(at)];
}
// Ersatz derselben Art für eine Übung aus der Liste oder undefined. avoid: schon gezeigte
export function swapCounter(date, ids, id, avoid, withGear) {
  const have = ids.filter(other => other !== id);
  return (exById(id).stretch ? nextStretch : nextStrength)(date, have, [id, ...avoid], withGear);
}

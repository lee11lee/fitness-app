// Inhalt des Testplans: ein laufendes Programm in Woche 6 mit fünf trainierten Wochen davor. Heute ist immer ein Trainingstag.
import { get, exById } from './store.js';
import { emptyWeek, uid } from './validate.js';
import { DAYS, addDays, mondayOf, trainDay } from './dates.js';
import { PLANS, planDays } from './plans.js';
import { newSport } from './sports.js';
import { suggestWarmup } from './warmup.js';
import { repsUnit } from './format.js';

// Kurzer Tag für den geführten Teil: Aufwärmen, eine Kraftübung, dann Yoga vom Stand bis ins Liegen
const GUIDED_WARMUP = ['yoga_cat_cow', 'yoga_downdog', 'yoga_low_lunge'];
const GUIDED_ITEMS = [['pushup', '8'], ['yoga_warrior2', '20 s pro Seite'], ['yoga_forward_fold', '20 s'], ['yoga_child', '20 s'], ['yoga_bridge', '20 s'], ['yoga_happy_baby', '20 s']];
// Der Tag als Eintrag im Plan
const guidedDay = day => ({
  ...day,
  title: 'Geführt testen',
  warmup: [...GUIDED_WARMUP],
  items: GUIDED_ITEMS.map(([exId, reps]) => ({ uid: uid(), exId, sets: 1, reps, weight: 0, rest: 15, note: '' })),
});

const PAST_WEEKS = 5;
const START_PLAN = 'gk3';
const FEELINGS = [2, 1, 2, 3, 2]; // „Wie schwer war's?“ im Wechsel

// Unabhängige Kopie
const copy = value => JSON.parse(JSON.stringify(value));
// Datum eines Wochentags in der Woche ab monday
const dateIn = (monday, key) => addDays(monday, DAYS.findIndex(d => d.key === key));

// Die Woche mit drei Trainingstagen (heute, vor zwei und vor vier Tagen) und Bouldern gestern
function makeWeek(todayDate) {
  const todayIndex = DAYS.findIndex(d => dateIn(mondayOf(todayDate), d.key) === todayDate);
  const keyBefore = days => DAYS[(todayIndex - days + 7) % 7].key;
  const trainingKeys = [0, 2, 4].map(keyBefore);
  const week = emptyWeek();
  const plan = Object.values(planDays(PLANS.find(p => p.id === START_PLAN))).filter(day => day.items.length);
  DAYS.filter(d => trainingKeys.includes(d.key)).forEach(({ key }, i) => { week[key] = { ...week[key], ...plan[i] }; });
  week[keyBefore(0)].warmup = suggestWarmup(week[keyBefore(0)]);
  week[keyBefore(1)].sport = [newSport('boulder', 90, 2)];
  return week;
}

// Dieselbe Woche mit neuen uids und dem Gewicht von vor weeksAgo Wochen
function earlierWeek(week, weeksAgo) {
  const days = copy(week);
  for (const day of Object.values(days)) {
    for (const it of day.items) {
      it.uid = uid();
      if (it.weight) it.weight = Math.max(1, Math.round(it.weight * (1 - 0.05 * weeksAgo)));
    }
    for (const entry of day.sport) entry.uid = uid();
  }
  return days;
}

// Alle Sätze einer Übung an einem Datum. n: laufende Nummer, damit nicht jedes Training gleich aussieht
function loggedSets(it, day, date, n) {
  const [low, high = low] = it.reps.match(/\d+/g).map(Number);
  const unit = repsUnit(it.reps);
  return Array.from({ length: it.sets }, (_, i) => ({
    id: uid(), date, day, uid: it.uid, exId: it.exId, set: i + 1,
    reps: String(n % 3 ? Math.max(low, high - i) : high), // jedes dritte Mal alles geschafft, dann schlägt die App mehr Gewicht vor
    weight: it.weight,
    feel: FEELINGS[(n + i) % FEELINGS.length],
    ...(unit !== 'Wdh.' && { unit }),
  }));
}

// Der ganze Zustand für den Testplan. Einstellungen, Profil, eigene Übungen und Favoriten kommen als Kopie mit.
// isGuided: Heute steht der kurze geführte Tag im Plan, „Geführt“ ist eingeschaltet
export function testState(isGuided = false) {
  const now = trainDay();
  const monday = mondayOf(now);
  const days = makeWeek(now);
  const weeks = {};
  for (let ago = PAST_WEEKS; ago > 0; ago--) weeks[addDays(monday, -7 * ago)] = earlierWeek(days, ago);

  const log = [];
  const sportLog = [];
  Object.entries({ ...weeks, [monday]: days }).forEach(([start, week], weekIndex) => {
    for (const { key } of DAYS) {
      const date = dateIn(start, key);
      if (date >= now) continue; // heute ist noch alles offen
      week[key].items.filter(it => exById(it.exId)).forEach((it, i) => log.push(...loggedSets(it, key, date, weekIndex + i)));
      sportLog.push(...week[key].sport.map(entry => ({ ...entry, date })));
    }
  });

  if (isGuided) {
    const { key } = DAYS.find(d => dateIn(monday, d.key) === now);
    days[key] = guidedDay(days[key]);
  }

  const { settings, profile, custom, sports, favs, favSports, videos, clips } = copy(get());
  return {
    days, weeks, log, sportLog, weekOf: monday,
    program: { name: 'Testplan', start: addDays(monday, -7 * PAST_WEEKS), weeks: 8, ease: false },
    settings: { ...settings, welcomed: true, ...(isGuided && { guided: true }) }, profile, custom, sports, favs, favSports, videos, clips,
  };
}

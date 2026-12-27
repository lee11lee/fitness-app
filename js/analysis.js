// Balance-Check: Wochensätze pro Muskelgruppe, abgedeckte Bewegungsmuster und was dem Plan fehlt
import { MUSCLES, PATTERNS, EXERCISES } from './exercises.js';
import { exById } from './store.js';
import { isGentle } from './fit.js';
import { withOwnGear } from './alternatives.js';
import { DAYS, addDays, dayWithDate, trainDay } from './dates.js';
import { mainItems, planned, partner } from './today.js';
import { dayTitle, weekLoad, sportText } from './sports.js';
import { traits, BASICS, MOVES } from './traits.js';
import { GOALS, fullBody, missingBasics } from './goals.js';
import { fmt, fmtHalf } from './format.js';

// Richtwerte für harte Sätze pro Woche (Einsteiger bis Mittel). Nur diese Muskeln zählen in der Bewertung, das Schienbein
// nicht. Kleine Muskeln brauchen weniger direkte Arbeit.
export const TARGET = {
  chest: 8, lats: 8, upperback: 8, frontdelt: 4, sidedelt: 6, reardelt: 6, biceps: 6, triceps: 6, forearms: 2,
  quads: 8, hamstrings: 8, glutes: 8, adductors: 3, calves: 6, abs: 6, obliques: 4, lowerback: 3,
};

// Zähler für jeden Schlüssel, alle auf 0
const zeros = keys => Object.fromEntries(keys.map(key => [key, 0]));

// Sätze je Muskel aus [[Übung, Anzahl], …]: Hauptmuskel ganz, Hilfsmuskel halb. Dehnungen und Haltungen sind keine Kraftsätze.
export function countMuscles(list) {
  const sets = zeros(Object.keys(MUSCLES));
  const add = (muscles = [], n) => {
    for (const muscle of muscles) if (muscle in sets) sets[muscle] += n;
  };
  for (const [ex, n] of list) {
    if (!ex || ex.stretch) continue;
    add(ex.primary, n);
    add(ex.secondary, n * 0.5);
  }
  return sets;
}

// Bewertet die Tage einer Woche. Wie gut das insgesamt ist, sagt rating.js. Übungen zum Aussuchen (gaps, suggestions, sportHelp)
// entstehen erst beim Lesen, denn der Wochenplaner bewertet hunderte Wochen und braucht sie nicht
export function analyze(days) {
  const planDays = DAYS.map(d => days[d.key]).filter(Boolean);
  const trainingDays = planDays.filter(day => mainItems(day).length).length;
  const work = planDays.flatMap(day => day.items).map(planned).map(it => [exById(it.exId), Number(it.sets) || 0]).filter(([ex]) => ex && !ex.stretch); // Kraftübungen
  const { patterns, basics } = countMoves(work);
  const sport = weekLoad(days); // geschätzt, zählt bei den Muskeln mit, aber nicht als Kraftsatz oder Bewegungsmuster
  const sets = countMuscles(work);
  for (const muscle in sets) sets[muscle] += sport.sets[muscle];
  const muscles = Object.keys(TARGET).map(key => rateMuscle(key, sets[key], sport.sets[key]));
  const missingPatterns = Object.keys(PATTERNS).filter(key => !patterns[key] && key !== 'carry');
  const push = patterns.hpush + patterns.vpush;
  const pull = patterns.hpull + patterns.vpull;
  return {
    patterns, basics, muscles, missingPatterns, push, pull, sport,
    trainingDays,
    totalSets: work.reduce((sum, [, n]) => sum + n, 0),
    warnings: findWarnings({ push, pull, sport, sets, basics, trainingDays }),
    get gaps() { return findGaps(days); },
    get suggestions() { return suggest(missingPatterns, muscles); },
    get sportHelp() { return balanceForSport(days, sport.sports); },
  };
}

// Sätze je Bewegungsmuster. Bei den Grundmustern zählen nur mehrgelenkige Übungen
function countMoves(work) {
  const patterns = zeros(Object.keys(PATTERNS));
  const basics = zeros(BASICS);
  for (const [ex, n] of work) {
    const { move, multi } = traits(ex);
    if (multi && move in basics) basics[move] += n;
    if (ex.pattern in patterns) patterns[ex.pattern] += n;
  }
  return { patterns, basics };
}

// Vergleicht die Sätze eines Muskels mit dem Richtwert
export function rateMuscle(key, sets, sportSets) {
  const target = TARGET[key];
  const ratio = sets / target;
  let status = 'ok';
  if (ratio < 0.4) status = 'missing';
  else if (ratio < 0.8) status = 'low';
  else if (ratio > 2.5) status = 'high';
  return { key, name: MUSCLES[key], sets, sport: sportSets, target, ratio, status };
}

// Übungen aus list zum Aussuchen: nie gegen Beschwerden, wenn möglich mit der eigenen Ausstattung
function choices(list) {
  const gentle = list.filter(isGentle);
  const own = withOwnGear(gentle);
  return (own.length ? own : gentle).map(ex => ex.id);
}

// Hinweise: [{ text, brief }]. brief ist die Kurzform bei einem Ungleichgewicht. Jeder Eintrag: Bedingung, Text, Kurzform
function findWarnings({ push, pull, sport, sets, basics, trainingDays }) {
  const allPush = push + sport.push;
  const allPull = pull + sport.pull;
  const { knee, hip } = basics;
  const enoughLegs = knee + hip >= 6;
  const enoughQuads = sets.quads >= 6; // eine Stunde Radfahren allein ist kein Grund für einen Hinweis
  const pullSports = sport.sports.filter(s => s.pull).map(s => s.name).join(' und ');
  return [
    [(push > 0 || sport.push >= 3) && allPull / allPush < 0.8, `Du drückst mehr als du ziehst (${fmtHalf(allPush)} Sätze Drücken vs. ${fmtHalf(allPull)} Sätze Ziehen). Für gesunde Schultern und gute Haltung sollte Ziehen mindestens gleich viel sein.`, 'Du drückst mehr, als du ziehst'],
    [sport.pull >= 3 && allPush < allPull * 0.5, `Mit ${pullSports} ziehst du viel mehr als du drückst (etwa ${Math.round(allPull)} zu ${Math.round(allPush)} Sätze). Plane Drücken ein, zum Beispiel Liegestütze oder Schulterdrücken.`, 'Du ziehst viel mehr, als du drückst'],
    [enoughQuads && sets.hamstrings / sets.quads < 0.6, `Die Oberschenkel-Rückseite bekommt deutlich weniger als die Vorderseite (${fmtHalf(sets.hamstrings)} vs. ${fmtHalf(sets.quads)} Sätze). Das ist ein typischer Grund für Knie- und Zerrungsprobleme.`, 'Die Beinrückseite bekommt viel weniger als die Vorderseite'],
    [sets.reardelt < 3 && push > 6, 'Die hintere Schulter wird kaum trainiert, obwohl du viel drückst. Face Pulls oder Band Pull-Aparts helfen gegen nach vorne gezogene Schultern.', 'Die hintere Schulter kommt neben dem vielen Drücken zu kurz'],
    [trainingDays === 1, 'Mit nur einem Trainingstag pro Woche ist jeder Muskel nur einmal dran. Zwei bis vier Tage bringen deutlich mehr.'],
    [enoughLegs && hip < knee * 0.5, `Kniedominante Übungen überwiegen (${fmt(knee)} Sätze gegenüber ${fmt(hip)} hüftdominanten). Plane mehr Hüftbeuge ein, zum Beispiel Rumänisches Kreuzheben oder Hip Thrust.`, 'Kniebeugen überwiegen, die Hüfte kommt zu kurz'],
    [enoughLegs && knee < hip * 0.5, `Hüftdominante Übungen überwiegen (${fmt(hip)} Sätze gegenüber ${fmt(knee)} kniedominanten). Plane mehr Kniebeugen ein, zum Beispiel Goblet Squat oder Beinpresse.`, 'Hüftübungen überwiegen, Kniebeugen kommen zu kurz'],
    [allPull > allPush * 1.5 && push > 0 && sport.pull < 3, `Du ziehst deutlich mehr als du drückst (${fmtHalf(allPull)} zu ${fmtHalf(allPush)} Sätzen). Etwa gleich viel ist ein guter Richtwert.`, 'Du ziehst deutlich mehr, als du drückst'],
  ].filter(([applies]) => applies).map(([, text, brief]) => ({ text, brief }));
}

// Ganzkörpertage brauchen alle sechs Grundmuster, Unterkörpertage beide Beinmuster
function findGaps(days) {
  const missingOn = ({ title, items }) => {
    if (/ganzk/i.test(title) || fullBody(items)) return missingBasics(items);
    return /unterk|bein/i.test(title) ? missingBasics(items, ['knee', 'hip']) : [];
  };
  const optionsFor = move => choices(EXERCISES.filter(ex => {
    const t = traits(ex);
    return t.move === move && t.multi && !t.explosive;
  })).slice(0, 3);
  return DAYS.filter(d => days[d.key] && mainItems(days[d.key]).length)
    .map(d => ({
      name: d.name,
      title: days[d.key].title,
      missing: missingOn({ ...days[d.key], items: mainItems(days[d.key]) }).map(move => ({ name: MOVES[move], options: optionsFor(move) })),
    }))
    .filter(gap => gap.missing.length);
}

// Übungen für fehlende Bewegungsmuster und für Muskeln, die sie nicht schon mit abdecken
function suggest(missingPatterns, muscles) {
  const firstFour = test => choices(EXERCISES.filter(test)).slice(0, 4);
  const suggestions = missingPatterns.map(key => ({
    title: PATTERNS[key].name,
    why: PATTERNS[key].why,
    options: firstFour(ex => ex.pattern === key),
  })).filter(({ options }) => options.length);
  for (const { key, name, sets, target } of muscles.filter(muscle => muscle.ratio < 0.6)) {
    const isCovered = suggestions.some(({ options }) => options.some(id => exById(id).primary.includes(key)));
    const options = isCovered ? [] : firstFour(ex => !ex.stretch && ex.primary.includes(key));
    if (options.length) suggestions.push({ title: name, why: `Nur ${fmtHalf(sets)} von etwa ${target} empfohlenen Sätzen pro Woche.`, options });
  }
  return suggestions;
}

// Ausgleich zum eigenen Sport: was davon noch nicht im Plan steht
function balanceForSport(days, sports) {
  const inPlan = new Set(Object.values(days).flatMap(day => day.items.map(it => it.exId)));
  return sports.map(sport => ({ sport, help: choices(sport.help.map(exById).filter(Boolean)) })).filter(({ help }) => help.length).map(({ sport, help }) => ({
    title: sport.name,
    why: sport.why,
    options: help.filter(id => !inPlan.has(id)).slice(0, 4),
  }));
}

// ---------------------------------------------------------------- Plan als Text
// Für den Coach und seine Vorschläge
export function planAsText(days, start) {
  const nameOf = (d, i) => (start ? dayWithDate(addDays(start, i)) : d.name);
  return DAYS.flatMap((d, i) => (days[d.key] ? dayAsText(nameOf(d, i), days[d.key]) : [])).join('\n');
}
// Zeilen für einen Tag
function dayAsText(name, day) {
  const sport = (day?.sport || []).map(entry => `  - Sport: ${sportText(entry)}`);
  if (!day?.items?.length) {
    const ownTitle = day?.title && day.title !== 'Ruhetag' ? `${day.title} (ohne Übungen)` : '';
    return [`${name}: ${ownTitle || (sport.length ? 'kein Krafttraining' : 'Ruhetag')}`, ...sport];
  }
  const goal = day.goal ? ` (Ziel ${GOALS[day.goal].name})` : '';
  const warmup = (day.warmup || []).map(id => exById(id)?.name).filter(Boolean);
  return [
    `${name}: ${dayTitle(day)}${goal}`,
    ...sport,
    ...(day.warmup?.length ? [`  - Aufwärmen: ${warmup.join(', ')}`] : []),
    ...day.items.map((it, i) => itemAsText(it, partner(day.items, i) === i + 1)),
  ];
}
// Zeile für eine Übung. isPaired: Supersatz mit der nächsten. Nur heute Getauschtes steht so da, wie es heute dran ist
export function itemAsText(entry, isPaired) {
  const isSwapped = entry.swap?.date === trainDay();
  const it = isSwapped ? entry : planned(entry);
  const details = [
    `${it.sets} x ${it.reps}`,
    it.weight ? it.weight + ' kg' : 'Körpergewicht',
    `Pause ${it.rest}s`,
    it.warm && `davor ${it.warm} Aufwärmsätze`,
    isPaired && 'Supersatz mit der nächsten Übung',
    it.extra && 'kurzer Ausgleich, nur dieses Mal',
    isSwapped && `nur heute statt ${exById(entry.swap.exId)?.name || 'der geplanten Übung'}`,
  ].filter(Boolean).join(', ');
  return `  - ${exById(it.exId)?.name || it.exId}: ${details}${it.note ? ` (${it.note})` : ''}`;
}

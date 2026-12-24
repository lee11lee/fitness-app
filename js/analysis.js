// Balance-Check: Wochensätze pro Muskelgruppe und abgedeckte Bewegungsmuster.
import { MUSCLES, PATTERNS, EXERCISES } from './exercises.js';
import { planned, DAYS, exById, partner } from './store.js';
import { weekLoad, sportText } from './sports.js';
import { traits, BASICS, MOVES } from './traits.js';
import { GOALS, fullBody, missingBasics } from './goals.js';

// Richtwerte für harte Sätze pro Woche (Einsteiger bis Mittel). Nur diese Muskeln zählen in der Bewertung, das Schienbein nicht. Kleine Muskeln brauchen weniger direkte Arbeit.
export const TARGET = {
  chest: 8, lats: 8, upperback: 8, frontdelt: 4, sidedelt: 6, reardelt: 6, biceps: 6, triceps: 6, forearms: 2,
  quads: 8, hamstrings: 8, glutes: 8, adductors: 3, calves: 6, abs: 6, obliques: 4, lowerback: 3,
};

// Sätze je Muskel aus [Übung, Anzahl]: Hauptmuskel ganz, Hilfsmuskel halb. Dehnungen und Haltungen sind keine Kraftsätze.
export function countMuscles(list) {
  const sets = Object.fromEntries(Object.keys(MUSCLES).map(k => [k, 0]));
  for (const [ex, n] of list) {
    if (!ex || ex.stretch) continue;
    (ex.primary || []).forEach(m => { if (m in sets) sets[m] += n; });
    (ex.secondary || []).forEach(m => { if (m in sets) sets[m] += n * 0.5; });
  }
  return sets;
}

export function analyze(days) {
  const sets = countMuscles(DAYS.flatMap(d => (days[d.key]?.items || []).map(it => [exById(it.exId), Number(it.sets) || 0])));
  const patterns = Object.fromEntries(Object.keys(PATTERNS).map(k => [k, 0]));
  const basics = Object.fromEntries(BASICS.map(k => [k, 0])); // nur mehrgelenkige Übungen
  let trainingDays = 0, totalSets = 0;
  for (const d of DAYS) {
    const items = days[d.key]?.items || [];
    if (items.length) trainingDays++;
    for (const it of items) {
      const ex = exById(it.exId);
      if (!ex || ex.stretch) continue;
      const n = Number(it.sets) || 0;
      totalSets += n;
      const t = traits(ex);
      if (t.multi && t.move in basics) basics[t.move] += n;
      if (ex.pattern && ex.pattern in patterns) patterns[ex.pattern] += n;
    }
  }

  const sport = weekLoad(days); // geschätzt, zählt bei den Muskeln mit, aber nicht als Kraftsatz oder Bewegungsmuster
  for (const m in sets) sets[m] += sport.sets[m];

  const muscles = Object.keys(TARGET).map(k => {
    const ratio = sets[k] / TARGET[k];
    const status = ratio < 0.4 ? 'missing' : ratio < 0.8 ? 'low' : ratio > 2.5 ? 'high' : 'ok';
    return { key: k, name: MUSCLES[k], sets: sets[k], sport: sport.sets[k], target: TARGET[k], ratio, status };
  });

  const missingPatterns = Object.keys(PATTERNS).filter(p => patterns[p] === 0 && p !== 'carry');

  const push = patterns.hpush + patterns.vpush;
  const pull = patterns.hpull + patterns.vpull;
  const warnings = [];
  if (push > 0 && (pull + sport.pull) / (push + sport.push) < 0.8) warnings.push(`Du drückst mehr als du ziehst (${fmt(push + sport.push)} Sätze Drücken vs. ${fmt(pull + sport.pull)} Sätze Ziehen). Für gesunde Schultern und gute Haltung sollte Ziehen mindestens gleich viel sein.`);
  if (sport.pull >= 3 && push + sport.push < (pull + sport.pull) * 0.5) warnings.push(`Mit ${sport.sports.filter(s => s.pull).map(s => s.name).join(' und ')} ziehst du viel mehr als du drückst (etwa ${fmt(Math.round(pull + sport.pull))} zu ${fmt(Math.round(push + sport.push))} Sätze). Plane Drücken ein, zum Beispiel Liegestütze oder Schulterdrücken.`);
  if (sets.quads > 0 && sets.hamstrings / sets.quads < 0.6) warnings.push(`Die Oberschenkel-Rückseite bekommt deutlich weniger als die Vorderseite (${fmt(Math.round(sets.hamstrings * 2) / 2)} vs. ${fmt(Math.round(sets.quads * 2) / 2)} Sätze). Das ist ein typischer Grund für Knie- und Zerrungsprobleme.`);
  if (sets.reardelt < 3 && push > 6) warnings.push('Die hintere Schulter wird kaum trainiert, obwohl du viel drückst. Face Pulls oder Band Pull-Aparts helfen gegen nach vorne gezogene Schultern.');
  if (trainingDays > 0 && trainingDays < 2) warnings.push('Mit nur einem Trainingstag pro Woche ist jeder Muskel nur einmal dran. Zwei bis vier Tage bringen deutlich mehr.');

  const legs = basics.knee + basics.hip;
  if (legs >= 6 && basics.hip < basics.knee * 0.5) warnings.push(`Kniedominante Übungen überwiegen (${fmt(basics.knee)} Sätze gegenüber ${fmt(basics.hip)} hüftdominanten). Plane mehr Hüftbeuge ein, zum Beispiel Rumänisches Kreuzheben oder Hip Thrust.`);
  if (legs >= 6 && basics.knee < basics.hip * 0.5) warnings.push(`Hüftdominante Übungen überwiegen (${fmt(basics.hip)} Sätze gegenüber ${fmt(basics.knee)} kniedominanten). Plane mehr Kniebeugen ein, zum Beispiel Goblet Squat oder Beinpresse.`);
  if (pull + sport.pull > (push + sport.push) * 1.5 && push > 0 && sport.pull < 3) warnings.push(`Du ziehst deutlich mehr als du drückst (${fmt(pull)} zu ${fmt(push)} Sätzen). Etwa gleich viel ist ein guter Richtwert.`);
  // Ganzkörpertage brauchen alle sechs Grundmuster, Unterkörpertage beide Beinmuster
  const gaps = DAYS.map(d => {
    const day = days[d.key], items = day?.items || [], legDay = /unterk|bein/i.test(day?.title || '');
    const miss = !items.length ? [] : /ganzk/i.test(day.title) || fullBody(items) ? missingBasics(items) : legDay ? missingBasics(items, ['knee', 'hip']) : [];
    return { key: d.key, name: d.name, title: day?.title, missing: miss.map(b => ({ key: b, name: MOVES[b], options: EXERCISES.filter(e => { const t = traits(e); return t.move === b && t.multi && !t.explosive; }).slice(0, 3).map(e => e.id) })) };
  }).filter(g => g.missing.length);

  const suggestions = [];
  for (const p of missingPatterns) {
    suggestions.push({ type: 'pattern', key: p, title: PATTERNS[p].name, why: PATTERNS[p].why, options: EXERCISES.filter(e => e.pattern === p).slice(0, 4).map(e => e.id) });
  }
  for (const m of muscles.filter(m => m.ratio < 0.6)) {
    if (suggestions.some(s => s.options.some(id => (exById(id)?.primary || []).includes(m.key)))) continue;
    const opts = EXERCISES.filter(e => !e.stretch && e.primary.includes(m.key)).slice(0, 4).map(e => e.id);
    if (opts.length) suggestions.push({ type: 'muscle', key: m.key, title: m.name, why: `Nur ${fmt(Math.round(m.sets * 2) / 2)} von etwa ${m.target} empfohlenen Sätzen pro Woche.`, options: opts });
  }

  // Ausgleich zum eigenen Sport: was davon noch nicht im Plan steht
  const planned = new Set(DAYS.flatMap(d => (days[d.key]?.items || []).map(it => it.exId)));
  const sportHelp = sport.sports.filter(s => s.help.length).map(s => ({ title: s.name, why: s.why, options: s.help.filter(id => exById(id) && !planned.has(id)).slice(0, 4) }));

  const okCount = muscles.filter(m => m.status === 'ok' || m.status === 'high').length;
  const score = Math.round(100 * (okCount / muscles.length) * 0.6 + 100 * (1 - missingPatterns.length / (Object.keys(PATTERNS).length - 1)) * 0.4);

  return { sets, patterns, basics, gaps, muscles, missingPatterns, warnings, suggestions, score, trainingDays, totalSets, push, pull, sport, sportHelp };
}

export function fmt(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }

export function planAsText(days) {
  const lines = [];
  for (const d of DAYS) {
    const day = days[d.key];
    const sport = (day?.sport || []).map(a => `  - Sport: ${sportText(a)}`);
    if (!day?.items?.length) { lines.push(`${d.name}: ${sport.length ? 'kein Krafttraining' : 'Ruhetag'}`, ...sport); continue; }
    lines.push(`${d.name}: ${day.title}${day.goal ? ` (Ziel ${GOALS[day.goal].name})` : ''}`, ...sport);
    if (day.warmup?.length) lines.push(`  - Aufwärmen: ${day.warmup.map(id => exById(id)?.name).filter(Boolean).join(', ')}`);
    for (const [i, it] of day.items.map(planned).entries()) {
      const ex = exById(it.exId);
      lines.push(`  - ${ex?.name || it.exId}: ${it.sets} x ${it.reps}, ${it.weight ? it.weight + ' kg' : 'Körpergewicht'}, Pause ${it.rest}s${it.warm ? `, davor ${it.warm} Aufwärmsätze` : ''}${partner(day.items, i) === i + 1 ? ', Supersatz mit der nächsten Übung' : ''}${it.note ? ' (' + it.note + ')' : ''}`);
    }
  }
  return lines.join('\n');
}

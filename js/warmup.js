// Aufwärmen: (1) kurze Übungsliste für einen Tag im Wochenplan, passend zu den Muskeln, die dran sind,
// (2) leichtere Aufwärmsätze direkt vor einer Übung. Steht nur Sport am Tag, passt die Liste zur Sportart
// und kommt ganz ohne Geräte aus (SPORT_WARM). Beides zählt weder in der Balance noch im Verlauf.
import { get, exById } from './store.js';
import { sportById } from './sports.js';
import { repsUnit } from './format.js';

// amt: kurz halten, langes Dehnen vor Kraft bringt nichts. for: wie gut es welchen Muskel vorbereitet. need: braucht Gerät
// sport: nur vor Sport, nicht vor Krafttraining
export const POOL = [
  { id: 'yoga_cat_cow', amt: '8 ×', for: { lowerback: 3, upperback: 1.5, abs: 1, glutes: 0.5 } },
  { id: 'open_book', amt: '6 × pro Seite', for: { chest: 2, upperback: 2, obliques: 1.5, frontdelt: 1, lats: 1 } },
  { id: 'surf_scap_pushup', amt: '10 ×', for: { chest: 3, frontdelt: 2.5, triceps: 1.5, upperback: 1 } },
  { id: 'band_pull_apart', amt: '15 ×', need: 'band', for: { reardelt: 3, upperback: 2, chest: 1.5, sidedelt: 1.5, frontdelt: 1 } },
  { id: 'surf_band_er', amt: '12 × pro Seite', need: 'band', for: { reardelt: 2, frontdelt: 2, sidedelt: 2, lats: 1.5, chest: 1 } },
  { id: 'surf_ytw', amt: '5 × je Buchstabe', for: { reardelt: 2.5, upperback: 2, sidedelt: 1.5, lats: 1.5 } },
  { id: 'dead_hang', amt: '20 Sek.', need: 'bar', for: { lats: 3, forearms: 3, biceps: 1.5 } },
  { id: 'yoga_downdog', amt: '20 Sek., Fersen im Wechsel', for: { calves: 3, hamstrings: 2, lats: 1.5, frontdelt: 1 } },
  { id: 'yoga_low_lunge', amt: '20 Sek. pro Seite', for: { quads: 2, glutes: 2, hamstrings: 1 } },
  { id: 'surf_cossack', amt: '5 × pro Seite', for: { adductors: 3, quads: 2, glutes: 1.5 } },
  { id: 'yoga_bridge', amt: '10 ×, oben kurz halten', for: { glutes: 3, hamstrings: 2.5, lowerback: 1 } },
  { id: 'reverse_lunge', amt: '6 × pro Bein ohne Gewicht', for: { quads: 2.5, glutes: 2, calves: 0.5 } },
  { id: 'dead_bug', amt: '6 × pro Seite', for: { abs: 3, obliques: 1.5, lowerback: 1.5 } },
  { id: 'bird_dog', amt: '6 × pro Seite', for: { lowerback: 3, abs: 1.5, glutes: 1 } },
  { id: 'tibialis_raise', amt: '12 ×', need: 'wall', for: { shin: 3, calves: 2 } },
  { id: 'surf_sl_rdl', sport: true, amt: '5 × pro Bein ohne Gewicht', for: { hamstrings: 3, glutes: 2, calves: 1 } },
  { id: 'achilles_slow_straight', sport: true, amt: '10 × mit beiden Beinen', for: { calves: 3 } },
  { id: 'surf_stance', sport: true, amt: '5 × pro Seite', for: { quads: 2, glutes: 1.5, obliques: 1.5 } },
  { id: 'pushup', sport: true, amt: '6 ×, bei Bedarf auf den Knien', for: { chest: 3, triceps: 2, frontdelt: 1.5 } },
  { id: 'surf_mountain_climber', sport: true, amt: '20 Sek., ruhiges Tempo', for: { abs: 2, frontdelt: 1, quads: 1 } },
  { id: 'surf_popup', sport: true, amt: '4 ×, erst langsam', for: { chest: 1, triceps: 1, quads: 1 } },
  { id: 'surf_skater', sport: true, amt: '5 × pro Seite, klein anfangen', for: { glutes: 2, quads: 1.5, adductors: 1 } },
  { id: 'surf_squat_jump', sport: true, amt: '5 ×, klein anfangen', for: { quads: 2, glutes: 1.5, calves: 1.5 } },
];
// Aufwärmen vor Sport, ohne Geräte. go: locker in Bewegung kommen, end: leichter Einstieg in den Sport selbst,
// ids: wichtigste zuerst, die ersten vier werden vorgeschlagen, der Rest kommt beim Tauschen. Sprünge nur bei Sport mit Sprüngen oder Sprints.
export const SPORT_WARM = {
  boulder: { go: 'Geh 2 Minuten zügig, dann Arme groß kreisen, Handgelenke kreisen und die Finger 20 × öffnen und schließen.', end: 'Klettere zuerst 3 bis 5 sehr leichte Boulder an großen Griffen, bevor es schwerer wird.', ids: ['surf_scap_pushup', 'yoga_downdog', 'surf_cossack', 'surf_mountain_climber', 'yoga_cat_cow', 'yoga_low_lunge', 'surf_ytw'] },
  climb: { go: 'Geh 2 Minuten zügig, dann Arme groß kreisen, Handgelenke kreisen und die Finger 20 × öffnen und schließen.', end: 'Klettere zuerst 1 bis 2 Routen deutlich unter deinem Niveau.', ids: ['surf_scap_pushup', 'yoga_downdog', 'surf_cossack', 'achilles_slow_straight', 'yoga_cat_cow', 'yoga_low_lunge', 'surf_ytw'] },
  swim: { go: 'Kreise 1 bis 2 Minuten die Arme, vorwärts und rückwärts, erst klein, dann groß.', end: 'Schwimm die ersten 100 bis 200 Meter ganz locker.', ids: ['surf_scap_pushup', 'yoga_cat_cow', 'yoga_downdog', 'yoga_low_lunge', 'surf_ytw', 'open_book', 'dead_bug'] },
  surf: { go: 'Lauf 2 Minuten locker am Strand, dann Arme groß kreisen und den Oberkörper locker drehen.', end: 'Paddle die ersten Minuten ruhig, bevor du die erste Welle nimmst.', ids: ['yoga_cat_cow', 'surf_scap_pushup', 'surf_cossack', 'surf_popup', 'surf_stance', 'yoga_low_lunge', 'surf_ytw'] },
  run: { go: 'Geh 2 bis 3 Minuten zügig und schwing dann jedes Bein 10 × locker vor und zurück.', end: 'Lauf die ersten 5 bis 10 Minuten so langsam, dass du dich noch unterhalten kannst.', ids: ['achilles_slow_straight', 'reverse_lunge', 'surf_sl_rdl', 'yoga_low_lunge', 'surf_cossack', 'yoga_downdog'] },
  bike: { go: 'Geh 2 Minuten zügig und kreise dabei Schultern und Hüfte.', end: 'Fahr die ersten 10 Minuten in einem leichten Gang.', ids: ['yoga_cat_cow', 'yoga_low_lunge', 'reverse_lunge', 'surf_sl_rdl', 'yoga_bridge', 'achilles_slow_straight'] },
  hike: { go: 'Geh 3 Minuten locker auf flachem Weg und kreise die Fußgelenke.', end: 'Geh die ersten 10 Minuten bewusst langsam, vor allem bergauf.', ids: ['achilles_slow_straight', 'reverse_lunge', 'surf_sl_rdl', 'surf_cossack', 'yoga_low_lunge'] },
  ball: { go: 'Lauf 3 Minuten locker und schwing dann jedes Bein 10 × vor und zurück und 10 × zur Seite.', end: 'Lauf 3 bis 4 Sprints, die von Mal zu Mal schneller werden, und spiel ein paar lockere Pässe.', ids: ['surf_cossack', 'surf_sl_rdl', 'reverse_lunge', 'surf_skater', 'achilles_slow_straight', 'yoga_low_lunge', 'surf_squat_jump'] },
  racket: { go: 'Lauf 2 Minuten locker, auch seitwärts, dann Arme und Handgelenke kreisen.', end: 'Schlag dich 5 Minuten locker ein und steigere Aufschläge langsam.', ids: ['surf_scap_pushup', 'surf_stance', 'surf_cossack', 'surf_skater', 'reverse_lunge', 'achilles_slow_straight', 'surf_sl_rdl'] },
  volley: { go: 'Lauf 2 Minuten locker, dann Arme groß kreisen und Handgelenke und Finger lockern.', end: 'Pritsch und baggere ein paar Minuten locker, bevor du hart schlägst.', ids: ['surf_scap_pushup', 'achilles_slow_straight', 'reverse_lunge', 'surf_squat_jump', 'surf_cossack', 'surf_sl_rdl', 'surf_skater'] },
  yogaclass: { go: 'Atme 1 Minute ruhig und kreise Schultern, Handgelenke und Hüfte.', end: 'Geh in die ersten Haltungen nur so tief, wie es leicht fällt.', ids: ['yoga_cat_cow', 'yoga_downdog', 'yoga_low_lunge', 'yoga_bridge', 'open_book', 'bird_dog'] },
  sup: { go: 'Geh 2 Minuten zügig, dann Arme groß kreisen und den Oberkörper locker drehen.', end: 'Paddle die ersten Minuten ruhig in flachem Wasser.', ids: ['yoga_cat_cow', 'surf_scap_pushup', 'surf_stance', 'surf_sl_rdl', 'surf_cossack', 'yoga_downdog'] },
  kayak: { go: 'Geh 2 Minuten zügig, dann Arme groß kreisen und den Oberkörper locker drehen.', end: 'Paddle die ersten 5 Minuten mit wenig Kraft und langen Zügen.', ids: ['yoga_cat_cow', 'surf_scap_pushup', 'surf_stance', 'yoga_downdog', 'bird_dog', 'yoga_low_lunge', 'surf_ytw'] },
  rowing: { go: 'Geh 2 Minuten zügig und kreise dabei Arme und Schultern.', end: 'Ruder die ersten 5 Minuten leicht, mit geradem Rücken.', ids: ['yoga_cat_cow', 'surf_sl_rdl', 'reverse_lunge', 'surf_scap_pushup', 'bird_dog', 'yoga_bridge', 'yoga_downdog'] },
  ski: { go: 'Geh oder steig 2 Minuten zügig auf der Stelle und schwing dann jedes Bein 10 × zur Seite.', end: 'Nimm für die erste Abfahrt eine leichte Piste und fahr große, ruhige Schwünge.', ids: ['reverse_lunge', 'surf_cossack', 'surf_sl_rdl', 'surf_skater', 'surf_stance', 'achilles_slow_straight'] },
  snowboard: { go: 'Geh oder steig 2 Minuten zügig auf der Stelle und kreise Fußgelenke und Hüfte.', end: 'Nimm für die erste Abfahrt eine leichte Piste und fahr beide Kanten bewusst an.', ids: ['surf_stance', 'surf_cossack', 'achilles_slow_straight', 'reverse_lunge', 'surf_sl_rdl', 'surf_squat_jump'] },
  xcski: { go: 'Geh 2 Minuten zügig, dann Arme groß kreisen und die Beine locker schwingen.', end: 'Lauf die ersten 10 Minuten ruhig auf flacher Loipe.', ids: ['reverse_lunge', 'surf_sl_rdl', 'surf_cossack', 'achilles_slow_straight', 'surf_scap_pushup', 'surf_skater'] },
  fight: { go: 'Hüpf oder lauf 2 Minuten locker auf der Stelle, dann Arme, Handgelenke und Hüfte kreisen.', end: 'Beginn mit einer lockeren Runde Schattenboxen oder Technik ohne Kraft.', ids: ['surf_scap_pushup', 'surf_cossack', 'surf_stance', 'surf_mountain_climber', 'pushup', 'reverse_lunge', 'achilles_slow_straight'] },
  dance: { go: 'Beweg dich 2 Minuten locker zu ruhiger Musik und kreise Fußgelenke, Hüfte und Schultern.', end: 'Tanz die ersten Lieder klein und ohne Sprünge.', ids: ['achilles_slow_straight', 'surf_cossack', 'reverse_lunge', 'surf_sl_rdl', 'yoga_cat_cow', 'yoga_low_lunge'] },
  skate: { go: 'Geh 2 Minuten zügig und schwing dann jedes Bein 10 × locker zur Seite.', end: 'Roll oder gleite die ersten Minuten langsam und übe zweimal das Bremsen.', ids: ['surf_cossack', 'surf_sl_rdl', 'reverse_lunge', 'surf_skater', 'surf_stance', 'achilles_slow_straight'] },
  hoop: { go: 'Lauf 2 Minuten locker, auch seitwärts, dann Arme und Handgelenke kreisen.', end: 'Wirf ein paar Minuten locker und steigere dann Sprints und Sprünge.', ids: ['surf_scap_pushup', 'surf_cossack', 'achilles_slow_straight', 'surf_squat_jump', 'surf_sl_rdl', 'surf_skater', 'reverse_lunge'] },
  hiit: { go: 'Marschier 2 Minuten auf der Stelle, werde langsam schneller und kreise dabei die Arme.', end: 'Mach die erste Runde mit halbem Tempo.', ids: ['reverse_lunge', 'surf_scap_pushup', 'surf_cossack', 'surf_mountain_climber', 'pushup', 'surf_squat_jump', 'yoga_cat_cow'] },
  rope: { go: 'Geh 2 Minuten zügig und kreise Fuß- und Handgelenke.', end: 'Spring die erste Minute ganz flach und langsam.', ids: ['achilles_slow_straight', 'reverse_lunge', 'yoga_downdog', 'surf_squat_jump', 'surf_sl_rdl', 'surf_scap_pushup'] },
  ride: { go: 'Geh 2 Minuten zügig und schwing dann jedes Bein 10 × locker zur Seite.', end: 'Reite die ersten 10 Minuten im Schritt.', ids: ['surf_cossack', 'yoga_cat_cow', 'yoga_low_lunge', 'surf_stance', 'yoga_bridge', 'bird_dog'] },
  golf: { go: 'Geh 2 Minuten zügig, dann Arme und Handgelenke kreisen und den Oberkörper locker drehen.', end: 'Mach 10 lockere Schwünge, erst halb, dann ganz, bevor du voll schlägst.', ids: ['surf_stance', 'yoga_cat_cow', 'surf_cossack', 'surf_sl_rdl', 'surf_scap_pushup', 'open_book'] },
  walk: { go: 'Kreise kurz Fußgelenke, Hüfte und Schultern.', end: 'Geh die ersten 5 Minuten gemütlich.', ids: ['achilles_slow_straight', 'reverse_lunge', 'surf_sl_rdl', 'yoga_low_lunge'] },
};
const OWN_SPORT = { go: 'Komm 2 bis 3 Minuten locker in Bewegung, zum Beispiel mit zügigem Gehen, und kreise Arme und Hüfte.', end: 'Fang danach locker an und steigere dich langsam.', ids: [] };
export const sportOnly = day => !day.items.length && day.sport.length > 0;
// Verschiedene Sportarten des Tages mit ihrem Aufwärmen: [{ name, go, end, ids }]. Eigene Sportarten laufen über ihre Muskeln
export const sportWarm = day => [...new Set(day.sport.map(a => a.id))].map(sportById).filter(Boolean).map(s => ({ name: s.name, ...(SPORT_WARM[s.id] || OWN_SPORT) }));
export const warmAmount = id => POOL.find(p => p.id === id)?.amt || '8 ×';
export const warmGear = id => !!POOL.find(p => p.id === id)?.need; // etwa Band aus einer älteren Liste
export const warmMinutes = n => Math.round(2 + n * 0.75);

function dayMuscles(day) {
  const out = {};
  const add = (m, n) => { out[m] = (out[m] || 0) + n; };
  for (const it of day.items) {
    const ex = exById(it.exId);
    for (const m of ex?.primary || []) add(m, Number(it.sets));
    for (const m of ex?.secondary || []) add(m, Number(it.sets) / 2);
  }
  for (const a of day.sport) for (const [m, n] of Object.entries(sportById(a.id)?.load || {})) add(m, n * a.min / 60);
  return out;
}
// Beste Übungen für den Tag. have: schon gewählte, avoid: nicht (nochmal) vorschlagen
export function suggestWarmup(day, n = 4, have = [], avoid = []) {
  const need = dayMuscles(day), only = sportOnly(day), gear = get().profile.equipment || '';
  // Tag ganz ohne Geräte (zu Hause, Yoga): dann auch beim Aufwärmen keins verlangen
  const bare = day.items.length && day.items.every(it => /^(Körpergewicht|Matte|Wand|Stufe|Box)/.test(exById(it.exId)?.equipment || 'Matte'));
  const gym = !bare && /studio|gym/i.test(gear), can = { band: gym || /band|bänder/i.test(gear), bar: gym || /klimmzug|stange/i.test(gear), wall: true };
  // Nur Sport am Tag: draußen, am Strand oder in der Halle ist kein Gerät da, egal was im Profil steht
  const usable = p => (only ? !p.need : !p.sport && (!p.need || can[p.need]));
  // Was schon vorbereitet ist, zählt weniger: So deckt die Liste den ganzen Tag ab statt viermal dasselbe
  const cover = p => { for (const m in p.for) if (need[m]) need[m] *= 1 - Math.min(0.75, p.for[m] * 0.25); };
  const planned = new Set([...day.items.map(it => it.exId), ...have, ...avoid]);
  POOL.filter(p => have.includes(p.id)).forEach(cover);
  const out = [];
  if (only) { // zuerst, was zur Sportart gehört; bei mehreren Sportarten reihum
    const lists = sportWarm(day).map(s => s.ids);
    for (let i = 0; i < 12; i++) for (const l of lists) if (l[i] && out.length < n && !planned.has(l[i])) { out.push(l[i]); planned.add(l[i]); cover(POOL.find(p => p.id === l[i])); }
    if (out.length === n) return out;
  }
  while (out.length < n) {
    const score = p => Object.entries(p.for).reduce((s, [m, w]) => s + (need[m] || 0) * w, 0);
    const best = POOL.filter(p => !planned.has(p.id) && usable(p) && (!only || score(p) > 0)).sort((a, b) => score(b) - score(a))[0];
    if (!best) break;
    out.push(best.id); planned.add(best.id); cover(best);
  }
  // Vom Rumpf nach außen: in der Reihenfolge der Liste oben
  return have.length || only ? out : out.sort((a, b) => POOL.findIndex(p => p.id === a) - POOL.findIndex(p => p.id === b));
}

// Aufwärmsätze vor einer Übung: [{ reps, weight }], immer schwerer und immer weniger Wiederholungen
// Ein einzelner Aufwärmsatz ist bewusst leicht. Mit der Langhantel geht es nicht unter die leere Stange (20 kg):
// Ist schon der Arbeitssatz so leicht, wird ohne Gewicht aufgewärmt.
const BAR = 20;
const STEPS = { 1: [0.4], 2: [0.5, 0.75], 3: [0.4, 0.6, 0.8], 4: [0.3, 0.5, 0.7, 0.85] };
export function warmSets(it, weight = Number(it.weight)) {
  const unit = repsUnit(it.reps), half = Math.max(1, Math.round((parseInt(it.reps) || 10) / 2)); // „pro Seite“ gilt auch hier
  const bar = /Langhantel/.test(exById(it.exId)?.equipment || '');
  const side = /pro \S+/.exec(it.reps)?.[0] || '';
  return (STEPS[it.warm] || []).map((f, i) => {
    const w = weight * f, step = weight >= 30 ? 2.5 : 1;
    const reps = weight && unit === 'Wdh.' ? Math.min([8, 5, 3, 2][i], parseInt(it.reps) || 10) : half;
    return { reps: [reps, unit === 'Wdh.' ? '' : unit, side].filter(Boolean).join(' '), weight: !weight || (bar && weight <= BAR) ? 0 : Math.max(bar ? BAR : step, Math.round(w / step) * step) };
  });
}

// Aufwärmen: (1) kurze Übungsliste für einen Tag im Wochenplan, passend zu den Muskeln, die dran sind,
// (2) leichtere Aufwärmsätze direkt vor einer Übung. Beides zählt weder in der Balance noch im Verlauf.
import { get, exById } from './store.js';
import { sportById } from './sports.js';
import { repsUnit } from './format.js';

// amt: kurz halten, langes Dehnen vor Kraft bringt nichts. for: wie gut es welchen Muskel vorbereitet. need: braucht Gerät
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
  { id: 'tibialis_raise', amt: '12 ×', for: { shin: 3, calves: 2 } },
];
export const warmAmount = id => POOL.find(p => p.id === id)?.amt || '8 ×';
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
  const need = dayMuscles(day), gear = get().profile.equipment || '';
  // Tag ganz ohne Geräte (zu Hause, Yoga): dann auch beim Aufwärmen keins verlangen
  const bare = day.items.length && day.items.every(it => /^(Körpergewicht|Matte|Wand|Stufe|Box)/.test(exById(it.exId)?.equipment || 'Matte'));
  const gym = !bare && /studio|gym/i.test(gear), can = { band: gym || /band|bänder/i.test(gear), bar: gym || /klimmzug|stange/i.test(gear) };
  // Was schon vorbereitet ist, zählt weniger: So deckt die Liste den ganzen Tag ab statt viermal dasselbe
  const cover = p => { for (const m in p.for) if (need[m]) need[m] *= 1 - Math.min(0.75, p.for[m] * 0.25); };
  const planned = new Set([...day.items.map(it => it.exId), ...have, ...avoid]);
  POOL.filter(p => have.includes(p.id)).forEach(cover);
  const out = [];
  while (out.length < n) {
    const score = p => Object.entries(p.for).reduce((s, [m, w]) => s + (need[m] || 0) * w, 0);
    const best = POOL.filter(p => !planned.has(p.id) && (!p.need || can[p.need])).sort((a, b) => score(b) - score(a))[0];
    if (!best) break;
    out.push(best.id); planned.add(best.id); cover(best);
  }
  // Vom Rumpf nach außen: in der Reihenfolge der Liste oben
  return have.length ? out : out.sort((a, b) => POOL.findIndex(p => p.id === a) - POOL.findIndex(p => p.id === b));
}

// Aufwärmsätze vor einer Übung: [{ reps, weight }], immer schwerer und immer weniger Wiederholungen
const STEPS = { 1: [0.6], 2: [0.5, 0.75], 3: [0.4, 0.6, 0.8], 4: [0.3, 0.5, 0.7, 0.85] };
export function warmSets(it, weight = Number(it.weight)) {
  const unit = repsUnit(it.reps), half = Math.max(1, Math.round((parseInt(it.reps) || 10) / 2)); // „pro Seite“ gilt auch hier
  const side = /pro \S+/.exec(it.reps)?.[0] || '';
  return (STEPS[it.warm] || []).map((f, i) => {
    const w = weight * f, step = weight >= 30 ? 2.5 : 1;
    const reps = weight && unit === 'Wdh.' ? Math.min([8, 5, 3, 2][i], parseInt(it.reps) || 10) : half;
    return { reps: [reps, unit === 'Wdh.' ? '' : unit, side].filter(Boolean).join(' '), weight: weight ? Math.max(step, Math.round(w / step) * step) : 0 };
  });
}

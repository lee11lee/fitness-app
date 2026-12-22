// Übungen finden: Unterkategorien und Suche. Beides gilt für die Übungsliste und für „Übung hinzufügen“.
import { MUSCLES, PATTERNS, GROUPS, groupsOf } from './exercises.js';

// ---------------------------------------------------------------- Unterkategorien
// Je Gruppe: [Schlüssel, Name, feste IDs oder Regel]. Eine Übung darf in mehreren stehen.
// Kraft geht nach Regeln, damit eigene Übungen von selbst richtig landen.
const has = (e, ...m) => m.some(x => (e.primary || []).includes(x));
const pat = (e, ...p) => p.includes(e.pattern);
const ids = s => { const set = new Set(s.split(' ')); return e => set.has(e.id); };
const SUBS = {
  strength: [
    ['squat', 'Kniebeuge & Oberschenkel', e => pat(e, 'squat') || (has(e, 'quads') && !e.pattern)],
    ['hinge', 'Gesäß & Beinrückseite', e => pat(e, 'hinge') || has(e, 'hamstrings') || (has(e, 'glutes') && !e.pattern)],
    ['single', 'Einbeinig', e => pat(e, 'lunge') || ids('surf_sl_rdl copenhagen_plank')(e)],
    ['calves', 'Waden & Schienbein', e => has(e, 'calves', 'shin')],
    ['push', 'Brust & Drücken', e => pat(e, 'hpush', 'vpush') || has(e, 'chest')],
    ['pull', 'Rücken & Ziehen', e => pat(e, 'hpull', 'vpull') || (has(e, 'lats', 'upperback', 'lowerback') && !pat(e, 'carry', 'antirot') && e.id !== 'surf_scap_pushup')],
    ['shoulders', 'Schultern', e => pat(e, 'vpush') || has(e, 'frontdelt', 'sidedelt', 'reardelt')],
    ['arms', 'Arme', e => has(e, 'biceps', 'triceps', 'forearms')],
    ['core', 'Rumpf & Bauch', e => pat(e, 'antiext', 'antirot') || has(e, 'abs', 'obliques')],
    ['full', 'Griff & Ganzkörper', e => pat(e, 'carry') || ids('turkish_getup kb_swing deadlift surf_squat_jump surf_mountain_climber')(e)],
  ],
  yoga: [
    ['stand', 'Stehen & Gleichgewicht', ids('yoga_warrior1 yoga_warrior2 yoga_triangle yoga_tree yoga_chair yoga_low_lunge')],
    ['hips', 'Hüfte öffnen', ids('yoga_low_lunge yoga_pigeon yoga_happy_baby yoga_warrior2')],
    ['back', 'Rückbeugen', ids('yoga_cobra yoga_camel yoga_bridge')],
    ['fold', 'Vorbeugen & Beinrückseite', ids('yoga_downdog yoga_forward_fold yoga_seated_fold yoga_triangle')],
    ['calm', 'Ruhig & sanft', ids('yoga_child yoga_cat_cow yoga_happy_baby yoga_seated_fold')],
    ['power', 'Kraftvoll', ids('yoga_boat yoga_chair yoga_bridge yoga_warrior1 yoga_warrior2')],
  ],
  surf: [
    ['paddle', 'Paddeln', ids('surf_paddle surf_band_pull surf_ytw superman yoga_cobra pullup')],
    ['popup', 'Pop-up & Sprungkraft', ids('surf_popup surf_squat_jump surf_mountain_climber surf_skater pushup')],
    ['stance', 'Stand & Balance', ids('surf_stance surf_skater surf_cossack surf_sl_rdl yoga_tree yoga_warrior2 yoga_chair')],
    ['core', 'Rumpf', ids('surf_russian_twist surf_hollow surf_mountain_climber yoga_boat side_plank turkish_getup')],
    ['shoulders', 'Stabile Schultern', ids('surf_band_er surf_ytw surf_scap_pushup turkish_getup')],
    ['mobile', 'Beweglichkeit', ids('yoga_downdog yoga_cobra yoga_low_lunge yoga_pigeon surf_cossack open_book')],
  ],
  mobility: [
    ['shoulders', 'Schultern & Brust', ids('chest_stretch open_book dead_hang surf_band_er surf_ytw surf_scap_pushup')],
    ['spine', 'Wirbelsäule', ids('open_book bird_dog yoga_cat_cow yoga_cobra yoga_child yoga_camel yoga_triangle')],
    ['hips', 'Hüfte', ids('yoga_low_lunge yoga_pigeon yoga_happy_baby surf_cossack')],
    ['legs', 'Beinrückseite', ids('yoga_downdog yoga_forward_fold yoga_seated_fold yoga_triangle')],
    ['achilles', 'Waden & Achillessehne', e => ids('tibialis_raise yoga_downdog')(e) || /^achilles_|achilles/i.test(`${e.id} ${e.name}`)],
  ],
};
const REST = 'rest'; // eigene Übungen, die in keine Unterkategorie passen

export function subsOf(ex, group) {
  const hit = (SUBS[group] || []).filter(([, , test]) => test(ex)).map(([k]) => k);
  return hit.length ? hit : [REST];
}
// Unterkategorien einer Gruppe mit ihren Übungen, leere fallen weg: [{ key, name, list }]
export function sections(list, group) {
  const mine = list.filter(e => groupsOf(e).includes(group)).map(e => [e, subsOf(e, group)]);
  return [...(SUBS[group] || []), [REST, 'Weitere']]
    .map(([key, name]) => ({ key, name, list: mine.filter(([, s]) => s.includes(key)).map(([e]) => e) }))
    .filter(s => s.list.length);
}

// ---------------------------------------------------------------- Suche
// Umlaute, ae/oe/ue, ß, Akzente und Bindestriche spielen keine Rolle.
export const norm = s => String(s || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/([aou])e/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();

// Weitere Namen, unter denen man eine Übung sucht.
const ALSO = {
  back_squat: 'back squat kniebeugen langhantelkniebeuge', front_squat: 'front squat', goblet_squat: 'kniebeuge kniebeugen', rdl: 'rdl romanian deadlift', deadlift: 'deadlift dl',
  hip_thrust: 'beckenheben hüftheben hüftstrecken', kb_swing: 'kugelhantel schwung', back_ext: 'hyperextensions back extension', bulgarian: 'split kniebeuge ausfallschritt',
  reverse_lunge: 'lunges', step_up: 'aufsteiger', leg_curl: 'leg curls', leg_ext: 'leg extension', calf_raise: 'calf raises', nordic_curl: 'nordics', copenhagen_plank: 'adduktoren seitstütz',
  bench_press: 'bench', db_bench: 'dumbbell bench', pushup: 'push up pushups', dips: 'barrenstütz', cable_fly: 'fliegende butterfly crossover', ohp: 'ohp military press überkopfdrücken', db_ohp: 'überkopfdrücken',
  lateral_raise: 'side raises lateral raises', pullup: 'pull up pullups', chinup: 'chinups', lat_pulldown: 'latziehen lat pulldown', cable_row: 'ruderzug', inverted_row: 'umgekehrtes rudern', reverse_fly: 'butterfly reverse fliegende vorgebeugt',
  db_curl: 'bizeps curls', triceps_pushdown: 'pushdowns', plank: 'planke', side_plank: 'side plank seitliche planke', hanging_leg_raise: 'leg raises', ab_wheel: 'bauchroller bauchrad rollout',
  turkish_getup: 'tgu türkisches aufstehen', farmers_walk: 'farmers carry koffer tragen', dead_hang: 'aushängen', superman: 'rückenstrecker boden', chest_stretch: 'türrahmen pec stretch', open_book: 'brustwirbelsäule bws',
  yoga_downdog: 'downdog down dog', yoga_child: 'childs pose kind', yoga_warrior1: 'warrior', yoga_warrior2: 'warrior', yoga_bridge: 'glute bridge brücke', surf_popup: 'takeoff aufstehen brett', surf_sl_rdl: 'einbeiniges rdl',
  surf_squat_jump: 'sprungkniebeuge jump squat', surf_hollow: 'hohlkörper schiffchen', surf_band_er: 'rotatorenmanschette external rotation', surf_ytw: 'ytw',
};
const NO_GEAR = /^(korpergewicht|matte|flacher boden|wand|treppenstufe)|oder korpergewicht/;
const gear = e => norm(e.equipment);
const bandy = e => /band/.test(gear(e));
// Wörter mit fester Bedeutung: [Wörter, Test].
const CONCEPTS = [
  ['ohne gerate|ohne gerat|ohne equipment|ohne gewicht|ohne gewichte|korpergewicht|bodyweight|eigengewicht', e => NO_GEAR.test(gear(e))],
  ['zu hause|zuhause|daheim|home|unterwegs|urlaub|reise|hotel', e => NO_GEAR.test(gear(e)) || bandy(e)],
  ['unterer rucken|unteren rucken|lower back|kreuz', e => has(e, 'lowerback')],
  ['oberer rucken|oberen rucken|upper back|nacken|trapez', e => has(e, 'upperback')],
  ['hintere schulter|rear delt', e => has(e, 'reardelt')],
  ['beine|bein|legs|leg|unterkorper', e => has(e, 'quads', 'hamstrings', 'glutes', 'adductors', 'calves', 'shin')],
  ['oberschenkel', e => has(e, 'quads', 'hamstrings', 'adductors')],
  ['quadrizeps|quads|beinstrecker', e => has(e, 'quads')],
  ['beinbeuger|hamstrings|hamstring|beinruckseite', e => has(e, 'hamstrings')],
  ['gesass|po|popo|hintern|booty|glutes|arsch', e => has(e, 'glutes')],
  ['adduktoren|innenschenkel|adductors', e => has(e, 'adductors')],
  ['waden|wade|calves', e => has(e, 'calves')],
  ['schienbein', e => has(e, 'shin')],
  ['rucken|back', e => has(e, 'lats', 'upperback', 'lowerback')],
  ['latissimus|lat|lats', e => has(e, 'lats')],
  ['brust|chest|pecs|brustmuskel', e => has(e, 'chest')],
  ['schulter|schultern|shoulders|shoulder|delts', e => has(e, 'frontdelt', 'sidedelt', 'reardelt')],
  ['arme|arm|arms', e => has(e, 'biceps', 'triceps', 'forearms')],
  ['bizeps|biceps', e => has(e, 'biceps')],
  ['trizeps|triceps', e => has(e, 'triceps')],
  ['unterarm|unterarme|griffkraft|griff|grip', e => has(e, 'forearms')],
  ['bauch|core|rumpf|abs|sixpack|bauchmuskeln', e => has(e, 'abs', 'obliques') || pat(e, 'antiext', 'antirot')],
  ['drucken|push|druckubungen', e => pat(e, 'hpush', 'vpush')],
  ['ziehen|pull|zugubungen', e => pat(e, 'hpull', 'vpull')],
  ['kniebeuge|kniebeugen|squat|squats', e => pat(e, 'squat')],
  ['einbeinig|ausfallschritt|ausfallschritte|lunge|lunges', e => pat(e, 'lunge') || e.id === 'surf_sl_rdl'],
  ['dehnen|dehnung|dehnubungen|stretch|stretching|stretchen', e => !!e.stretch],
  ['mobilitat|beweglichkeit|mobility', e => !!e.stretch || groupsOf(e).includes('mobility')],
  ['balance|gleichgewicht', e => subsOf(e, 'surf').includes('stance') || subsOf(e, 'yoga').includes('stand')],
  ['ganzkorper|full body', ids('deadlift kb_swing turkish_getup farmers_walk surf_squat_jump surf_mountain_climber surf_popup')],
  ['springen|sprung|sprunge|jump|explosiv', e => /jump|sprung|swing/.test(norm(e.name))],
  ['kurzhantel|kurzhanteln|dumbbell|dumbbells|db|kh', e => /kurzhantel/.test(gear(e))],
  ['langhantel|barbell|lh', e => /langhantel/.test(gear(e))],
  ['kettlebell|kettlebells|kugelhantel|kb', e => /kettlebell/.test(gear(e))],
  ['band|bander|theraband|gummiband|fitnessband|widerstandsband', bandy],
  ['kabel|kabelzug|cable|seilzug', e => /kabelzug|latzug/.test(gear(e))],
  ['maschine|maschinen|gerat|machine', e => /maschine|beinpresse|kabelzug|latzug/.test(gear(e))],
  ['anfanger|einsteiger|leicht|einfach|beginner', e => e.level === 'Einsteiger'],
  ['fortgeschritten|fortgeschrittene|schwer|profi', e => e.level === 'Fortgeschritten'],
].flatMap(([words, test]) => words.split('|').map(w => [norm(w), test]));
const CONCEPT = new Map(CONCEPTS);
const PHRASES = [...CONCEPT.keys()].filter(w => w.includes(' ')).sort((a, b) => b.length - a.length);
const STOP = new Set(['fur', 'mit', 'am', 'an', 'im', 'in', 'der', 'die', 'das', 'den', 'und', 'oder', 'auf', 'zum', 'zur', 'ubung', 'ubungen', 'training', 'ich', 'was', 'the', 'for', 'with', 'exercise', 'muskel', 'muskeln']);

const cache = new WeakMap();
function doc(e) {
  const sig = [e.name, e.en, e.equipment, e.level, e.pattern, e.primary, e.secondary, e.groups].join('|');
  const old = cache.get(e);
  if (old?.sig === sig) return old;
  const mus = l => (l || []).map(m => MUSCLES[m]).join(' ');
  const groups = groupsOf(e);
  const subNames = groups.flatMap(g => { const s = subsOf(e, g); return (SUBS[g] || []).filter(([k]) => s.includes(k)).map(([, n]) => n); });
  const d = { sig, name: norm(e.name), fields: [
    [10, e.name], [8, `${e.en || ''} ${ALSO[e.id] || ''}`], [5, mus(e.primary)], [4, e.equipment], [3, `${groups.map(g => GROUPS[g]).join(' ')} ${subNames.join(' ')} ${PATTERNS[e.pattern]?.name || ''}`], [1.5, mus(e.secondary)],
  ].map(([w, t]) => [w, norm(t).split(' ').filter(Boolean)]) };
  cache.set(e, d);
  return d;
}

// Tippfehler: Abstand mit vertauschten Nachbarbuchstaben, bricht über der Grenze ab.
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = null, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
    }
    if (Math.min(...c) > max) return max + 1;
    p2 = p; p = c;
  }
  return p[b.length];
}

// Punkte eines Suchworts für eine Übung, 0 = passt nicht.
function score(e, word) {
  const test = CONCEPT.get(word);
  let best = test?.(e) ? 6 : 0;
  for (const [w, words] of doc(e).fields) {
    if (test && w < 4) continue; // „Rücken“ meint die trainierten Muskeln, nicht die mithelfenden
    for (const x of words) {
      if (x === word) best = Math.max(best, w * 1.3);
      else if (x.startsWith(word) && !(test && word.length < 3)) best = Math.max(best, w);
      // andere Endung, z. B. „Liegestütze“ und „Scapula-Liegestütz“
      else if (x.length >= 5 && word.startsWith(x) && word.length - x.length <= 2) best = Math.max(best, w * .9);
      // mitten im Wort nur bei längeren und nicht bei festen Begriffen („Rücken“ steckt in „Bankdrücken“)
      else if (word.length >= 4 && !test && x.includes(word)) best = Math.max(best, w * .6);
    }
  }
  // halb getippter Begriff („schult“, „beweg“)
  if (!best && word.length >= 4 && !test) for (const [k, t] of CONCEPT) if (k.startsWith(word) && t(e)) { best = 4; break; }
  return best;
}

function parse(q, list) {
  let rest = ` ${norm(q)} `;
  const words = [], not = [], fixed = [];
  for (const p of PHRASES) if (rest.includes(` ${p} `)) { words.push(p); rest = rest.replace(` ${p} `, ' '); }
  const toks = rest.trim().split(' ').filter(Boolean);
  let vocab = null;
  for (let i = 0; i < toks.length; i++) {
    if (toks[i] === 'ohne') { if (toks[i + 1]) not.push(toks[++i]); continue; }
    if (STOP.has(toks[i])) continue;
    let t = toks[i];
    if (t.length >= 4 && !list.some(e => score(e, t))) {
      vocab ||= new Set([...CONCEPT.keys(), ...list.flatMap(e => doc(e).fields.slice(0, 4).flatMap(f => f[1]))].filter(w => w.length >= 4 && !w.includes(' ')));
      const max = t.length >= 8 ? 2 : 1;
      let hit = null, d = max + 1;
      for (const w of vocab) { const x = distance(t, w, max); if (x < d) { d = x; hit = w; } }
      if (hit) { t = hit; fixed.push(hit); }
    }
    words.push(t);
  }
  return { words, not, fixed };
}

// Ergebnis: { list, note }. Alle Wörter müssen passen. Gibt es das nicht, kommen die ähnlichsten.
export function search(list, q, isFav = () => false) {
  const { words, not, fixed } = parse(q, list);
  if (!words.length && !not.length) return { list, note: '' };
  const n = norm(q);
  const rows = list.filter(e => !not.some(w => CONCEPT.get(w)?.(e) || gear(e).includes(w))).map((e, i) => {
    const s = words.map(w => score(e, w));
    const name = doc(e).name;
    return { e, i, hits: s.filter(Boolean).length, sum: s.reduce((a, b) => a + b, 0) + (name === n ? 20 : n && name.startsWith(n) ? 8 : 0) + (isFav(e.id) ? 1.5 : 0) };
  });
  const order = (a, b) => b.hits - a.hits || b.sum - a.sum || a.i - b.i;
  const all = rows.filter(r => r.hits === words.length).sort(order);
  if (all.length) return { list: all.map(r => r.e), note: fixed.length ? 'Genau so gibt es das nicht, aber das hier klingt ähnlich:' : '' };
  const top = Math.max(0, ...rows.map(r => r.hits));
  const some = top ? rows.filter(r => r.hits === top).sort(order).slice(0, 12) : [];
  return { list: some.map(r => r.e), note: some.length ? 'Alles zusammen passt auf keine Übung. Am nächsten kommen:' : '', loose: true };
}

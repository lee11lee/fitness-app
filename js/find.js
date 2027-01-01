// Übungen finden: Unterkategorien und Suche. Beides gilt für die Übungsliste und für „Übung hinzufügen“.
import { MUSCLES, PATTERNS, GROUPS, groupsOf } from './exercises.js';
import { isIsolation, traits } from './traits.js';
import { isUnilateral } from './sides.js';

// ---------------------------------------------------------------- Unterkategorien
// Je Gruppe: [Schlüssel, Name, feste IDs oder Regel]. Eine Übung darf in mehreren stehen.
// Kraft geht nach Regeln, damit eigene Übungen von selbst richtig landen.
const has = (ex, ...muscles) => muscles.some(muscle => (ex.primary || []).includes(muscle)); // als Hauptmuskel
// Gehört die Übung zu einem dieser Bewegungsmuster?
const pat = (ex, ...patterns) => patterns.includes(ex.pattern);
// Test auf feste Übungen, mit Leerzeichen getrennt
const ids = list => {
  const set = new Set(list.split(' '));
  return ex => set.has(ex.id);
};
const SUBS = {
  strength: [
    ['squat', 'Kniebeuge & Oberschenkel', e => pat(e, 'squat') || (has(e, 'quads', 'adductors') && !e.pattern)],
    ['hinge', 'Gesäß & Beinrückseite', e => pat(e, 'hinge') || has(e, 'hamstrings') || (has(e, 'glutes') && !e.pattern)],
    ['single', 'Einbeinig', e => pat(e, 'lunge') || ids('surf_sl_rdl copenhagen_plank')(e) || (e.unilateral && has(e, 'hamstrings', 'glutes', 'quads', 'calves', 'shin'))],
    ['calves', 'Waden & Schienbein', e => has(e, 'calves', 'shin')],
    ['push', 'Brust & Drücken', e => pat(e, 'hpush', 'vpush') || has(e, 'chest')],
    ['pull', 'Rücken & Ziehen', e => pat(e, 'hpull', 'vpull') || (has(e, 'lats', 'upperback', 'lowerback') && !pat(e, 'carry', 'antirot') && e.id !== 'surf_scap_pushup')],
    ['shoulders', 'Schultern', e => pat(e, 'vpush') || has(e, 'frontdelt', 'sidedelt', 'reardelt')],
    ['arms', 'Arme', e => has(e, 'biceps', 'triceps', 'forearms')],
    ['core', 'Rumpf & Bauch', e => pat(e, 'antiext', 'antirot') || has(e, 'abs', 'obliques')],
    ['full', 'Griff & Ganzkörper', e => pat(e, 'carry') || ids('turkish_getup kb_swing deadlift surf_squat_jump surf_mountain_climber sl_box_jump bounding')(e)],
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

// Unterkategorien (Schlüssel) einer Übung in einer Gruppe
function subsOf(ex, group) {
  const keys = (SUBS[group] || []).filter(([, , test]) => test(ex)).map(([key]) => key);
  return keys.length ? keys : [REST];
}
// Unterkategorien einer Gruppe mit ihren Übungen, leere fallen weg: [{ key, name, list }]
export function sections(list, group) {
  const members = list.filter(ex => groupsOf(ex).includes(group)).map(ex => ({ ex, subs: subsOf(ex, group) }));
  return [...(SUBS[group] || []), [REST, 'Weitere']]
    .map(([key, name]) => ({ key, name, list: members.filter(({ subs }) => subs.includes(key)).map(({ ex }) => ex) }))
    .filter(section => section.list.length);
}

// ---------------------------------------------------------------- Suche
// Umlaute, ae/oe/ue, ß, Akzente und Bindestriche spielen keine Rolle.
export const norm = text => String(text || '').toLowerCase()
  .replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/([aou])e/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();

// Weitere Namen, unter denen man eine Übung sucht.
const ALSO = {
  db_fly: 'fliegende butterfly flys', db_pullover: 'pullover überzug', straight_arm_pulldown: 'lat pushdown überzüge kabel pullover', shrug: 'nacken trapez schulterzucken', front_raise: 'front raises', cable_lateral_raise: 'side raise einarmig', incline_curl: 'bizeps curls schräg', skullcrusher: 'french press frenchpress stirndrücken', wrist_curl: 'handgelenk curls', reverse_wrist_curl: 'handgelenk strecken tennisarm', reverse_nordic: 'sissy kniestrecker', slide_leg_curl: 'hamstring slider leg curl socken', clamshell: 'muschel gesäß seitlich', donkey_kick: 'kickback po', side_leg_raise: 'abduktion abduktoren gesäß seitlich', adductor_raise: 'adduktion adduktoren', crunch: 'crunches sit up bauchpressen', reverse_crunch: 'beckenheben bauch', side_bend: 'seitneigen',
  back_squat: 'back squat kniebeugen langhantelkniebeuge', front_squat: 'front squat', goblet_squat: 'kniebeuge kniebeugen', rdl: 'rdl romanian deadlift', deadlift: 'deadlift dl',
  hip_thrust: 'beckenheben hüftheben hüftstrecken', kb_swing: 'kugelhantel schwung', back_ext: 'hyperextensions back extension', bulgarian: 'split kniebeuge ausfallschritt',
  reverse_lunge: 'lunges', step_up: 'aufsteiger', leg_curl: 'leg curls', leg_ext: 'leg extension', calf_raise: 'calf raises', nordic_curl: 'nordics', glute_bridge: 'brücke hüftheben bridge', wall_sit: 'wall sit wandsitzen kniebeuge an der wand', copenhagen_plank: 'adduktoren seitstütz',
  bench_press: 'bench', db_bench: 'dumbbell bench', pushup: 'push up pushups', dips: 'barrenstütz', cable_fly: 'fliegende butterfly crossover', ohp: 'ohp military press überkopfdrücken', db_ohp: 'überkopfdrücken',
  lateral_raise: 'side raises lateral raises', pullup: 'pull up pullups', chinup: 'chinups', lat_pulldown: 'latziehen lat pulldown', cable_row: 'ruderzug', inverted_row: 'umgekehrtes rudern', reverse_fly: 'butterfly reverse fliegende vorgebeugt',
  db_curl: 'bizeps curls', triceps_pushdown: 'pushdowns', plank: 'planke', side_plank: 'side plank seitliche planke', hanging_leg_raise: 'leg raises', ab_wheel: 'bauchroller bauchrad rollout',
  turkish_getup: 'tgu türkisches aufstehen', farmers_walk: 'farmers carry koffer tragen', dead_hang: 'aushängen', superman: 'rückenstrecker boden', chest_stretch: 'türrahmen pec stretch', open_book: 'brustwirbelsäule bws',
  yoga_downdog: 'downdog down dog', yoga_child: 'childs pose kind', yoga_warrior1: 'warrior', yoga_warrior2: 'warrior', yoga_bridge: 'glute bridge brücke', surf_popup: 'takeoff aufstehen brett', surf_sl_rdl: 'einbeiniges rdl',
  surf_squat_jump: 'sprungkniebeuge jump squat', surf_hollow: 'hohlkörper schiffchen', surf_band_er: 'rotatorenmanschette external rotation', surf_ytw: 'ytw',
  walking_lunge: 'walking lunges gehende ausfallschritte lunge', step_down: 'stepdown exzentrisch treppe', pistol_squat: 'einbeinige kniebeuge pistols box pistol', skater_squat: 'shrimp squat einbeinige kniebeuge',
  sl_leg_press: 'single leg press', lateral_lunge: 'side lunge seitausfallschritt cossack', sl_hip_thrust: 'beckenheben hüftheben', sl_glute_bridge: 'brücke hüftheben bridge', sl_slide_curl: 'hamstring curl swiss ball beinbeuger', hip_hike: 'pelvic drop gluteus medius beckensenken',
  sl_calf_raise: 'wadenheben gastrocnemius', sl_calf_raise_bent: 'wadenheben soleus', sl_tibialis_raise: 'schienbein tib raise', sl_calf_hold: 'isometrie achillessehne', sl_calf_hold_bent: 'soleus isometrie achillessehne', sl_leg_press_hold: 'isometrie patellasehne', sl_leg_ext_hold: 'isometrie patellasehne leg extension', split_squat_hold: 'isometrie patellasehne ausfallschritt', sl_bridge_hold: 'isometrie hamstring bridge brücke',
  sa_db_bench: 'dumbbell bench', sa_db_ohp: 'schulterdrücken overhead press', landmine_press: 'landminenpresse', sa_cable_press: 'brustpresse kabel', sa_cable_row: 'rudern stehend', sa_lat_pulldown: 'latziehen', sa_cable_er: 'rotatorenmanschette external rotation infraspinatus',
  suitcase_carry: 'koffertragen farmers', overhead_carry: 'waiter walk überkopf tragen', cable_chop: 'holzhacker woodchop woodchopper rumpfrotation', sl_pogo: 'pogos hüpfen hops', sl_box_jump: 'kastensprung boxsprung', bounding: 'sprunglauf sprünge', sl_drop_landing: 'landung landen drop jump',
};
const NO_GEAR = /^(korpergewicht|matte|flacher boden|wand|treppenstufe)|oder korpergewicht/;
// Geräteangabe, vereinheitlicht für die Suche
const gear = e => norm(e.equipment);
// Übung mit Widerstandsband?
const bandy = e => /band/.test(gear(e));
// Wörter mit fester Bedeutung: [Wörter, Test].
const CONCEPTS = [
  ['ohne gerate|ohne gerat|ohne equipment|ohne gewicht|ohne gewichte|korpergewicht|bodyweight|eigengewicht', e => NO_GEAR.test(gear(e))],
  ['zu hause|zuhause|daheim|home|unterwegs|urlaub|reise|hotel', e => NO_GEAR.test(gear(e)) || bandy(e)],
  ['unterer rucken|unteren rucken|lower back|kreuz', e => has(e, 'lowerback')],
  ['oberer rucken|oberen rucken|upper back|nacken|trapez', e => has(e, 'upperback')],
  ['seitliche schulter|side delt', e => has(e, 'sidedelt')],
  ['vordere schulter|front delt', e => has(e, 'frontdelt')],
  ['seitlicher bauch|schrager bauch|taille', e => has(e, 'obliques')],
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
  ['einseitig|unilateral|einseitige', isUnilateral],
  ['einarmig|einarmige', e => isUnilateral(e) && !e.stretch && has(e, 'chest', 'lats', 'upperback', 'frontdelt', 'sidedelt', 'reardelt', 'biceps', 'triceps', 'forearms')],
  ['beidseitig|bilateral|beidbeinig|beidarmig', e => !isUnilateral(e)],
  ['sehne|sehnen|sehnentraining|tendon', e => !!e.tendon || /achilles/i.test(e.name)],
  ['isometrisch|isometrie|halten|haltekraft', e => e.contraction === 'isometrisch' || /\d\s*sek/i.test(e.defaults?.reps)],
  ['einbeinig|ausfallschritt|ausfallschritte|lunge|lunges', e => pat(e, 'lunge') || e.id === 'surf_sl_rdl'],
  ['dehnen|dehnung|dehnubungen|stretch|stretching|stretchen', e => !!e.stretch],
  ['mobilitat|beweglichkeit|mobility', e => !!e.stretch || groupsOf(e).includes('mobility')],
  ['balance|gleichgewicht', e => subsOf(e, 'surf').includes('stance') || subsOf(e, 'yoga').includes('stand')],
  ['isolation|isoliert|isolieren|isolations|isolationsubung|isolationsubungen|gezielt|einzeln', isIsolation],
  ['ganzkorper|full body', ids('deadlift kb_swing turkish_getup farmers_walk surf_squat_jump surf_mountain_climber surf_popup')],
  ['springen|sprung|sprunge|jump|explosiv|plyometrie|plyo|plyometrisch', e => traits(e).explosive || /jump|sprung|swing/.test(norm(e.name))],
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
// Begriffe aus mehreren Wörtern, lange zuerst
const PHRASES = [...CONCEPT.keys()].filter(word => word.includes(' ')).sort((a, b) => b.length - a.length);
// Wörter, die nichts über die Übung sagen
const STOP = new Set(['fur', 'mit', 'am', 'an', 'im', 'in', 'der', 'die', 'das', 'den', 'und', 'oder', 'auf', 'zum', 'zur', 'ubung', 'ubungen', 'training', 'ich', 'was', 'the', 'for', 'with', 'exercise', 'muskel', 'muskeln']);

// ---------------------------------------------------------------- Suchtext je Übung
const indexed = new WeakMap(); // Übung -> Suchtext, solange sich ihre Angaben nicht ändern

// { name, fields: [[Gewicht, Wörter], …] }, wichtigstes Feld zuerst
function indexOf(ex) {
  const signature = [ex.name, ex.en, ex.equipment, ex.level, ex.pattern, ex.primary, ex.secondary, ex.groups].join('|');
  const known = indexed.get(ex);
  if (known?.signature === signature) return known;
  const muscleNames = muscles => (muscles || []).map(muscle => MUSCLES[muscle]).join(' ');
  const groups = groupsOf(ex);
  const subNames = groups.flatMap(group => {
    const keys = subsOf(ex, group);
    return (SUBS[group] || []).filter(([key]) => keys.includes(key)).map(([, name]) => name);
  });
  const fields = [
    [10, ex.name],
    [8, `${ex.en || ''} ${ALSO[ex.id] || ''}`],
    [5, muscleNames(ex.primary)],
    [4, ex.equipment],
    [3, `${groups.map(group => GROUPS[group]).join(' ')} ${subNames.join(' ')} ${PATTERNS[ex.pattern]?.name || ''}`],
    [1.5, muscleNames(ex.secondary)],
  ];
  const entry = { signature, name: norm(ex.name), fields: fields.map(([weight, text]) => [weight, norm(text).split(' ').filter(Boolean)]) };
  indexed.set(ex, entry);
  return entry;
}

// ---------------------------------------------------------------- Bewertung
// Punkte eines Suchworts für eine Übung, 0 = passt nicht
function wordScore(ex, word) {
  const concept = CONCEPT.get(word);
  let best = concept?.(ex) ? 6 : 0;
  for (const [weight, words] of indexOf(ex).fields) {
    if (concept && weight < 4) continue; // „Rücken“ meint die trainierten Muskeln, nicht die mithelfenden
    for (const known of words) best = Math.max(best, weight * likeness(known, word, !!concept));
  }
  if (best || concept || word.length < 4) return best;
  // halb getippter Begriff („schult“, „beweg“)
  const isHalfTyped = [...CONCEPT].some(([name, test]) => name.startsWith(word) && test(ex));
  return isHalfTyped ? 4 : 0;
}
// Wie gut ein bekanntes Wort zum gesuchten passt, 0 = gar nicht
function likeness(known, word, isConcept) {
  if (known === word) return 1.3;
  if (known.startsWith(word) && !(isConcept && word.length < 3)) return 1;
  // andere Endung, z. B. „Liegestütze“ und „Scapula-Liegestütz“
  if (known.length >= 5 && word.startsWith(known) && word.length - known.length <= 2) return 0.9;
  // mitten im Wort nur bei längeren und nicht bei festen Begriffen („Rücken“ steckt in „Bankdrücken“)
  return word.length >= 4 && !isConcept && known.includes(word) ? 0.6 : 0;
}

// Tippfehler: Abstand zweier Wörter mit vertauschten Nachbarbuchstaben (Damerau-Levenshtein), bricht über max ab
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let beforeLast = null; // vorletzte Zeile der Tabelle
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const isSame = a[i - 1] === b[j - 1];
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (isSame ? 0 : 1));
      const isSwapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
      if (isSwapped) row[j] = Math.min(row[j], beforeLast[j - 2] + 1);
    }
    if (Math.min(...row) > max) return max + 1;
    beforeLast = last;
    last = row;
  }
  return last[b.length];
}

// ---------------------------------------------------------------- Suchanfrage
// Zerlegt die Eingabe: { words: müssen passen, not: nach „ohne“, isCorrected: Tippfehler berichtigt }
function parseQuery(query, list) {
  const words = [];
  const not = [];
  let isCorrected = false;
  let rest = ` ${norm(query)} `;
  for (const phrase of PHRASES) {
    if (!rest.includes(` ${phrase} `)) continue;
    words.push(phrase);
    rest = rest.replace(` ${phrase} `, ' ');
  }
  const tokens = rest.trim().split(' ').filter(Boolean);
  const correct = spellChecker(list);
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === 'ohne') {
      if (tokens[++i]) not.push(tokens[i]);
      continue;
    }
    if (STOP.has(token)) continue;
    const better = correct(token);
    words.push(better || token);
    if (better) isCorrected = true;
  }
  return { words, not, isCorrected };
}
// Liefert eine Funktion, die zu einem unbekannten Wort das ähnlichste bekannte findet, sonst null
function spellChecker(list) {
  let vocabulary = null; // erst bauen, wenn wirklich ein Wort unbekannt ist
  const build = () => {
    const known = list.flatMap(ex => indexOf(ex).fields.slice(0, 4).flatMap(([, words]) => words));
    return new Set([...CONCEPT.keys(), ...known].filter(word => word.length >= 4 && !word.includes(' ')));
  };
  return token => {
    if (token.length < 4 || list.some(ex => wordScore(ex, token))) return null;
    vocabulary ||= build();
    const max = token.length >= 8 ? 2 : 1;
    let best = null;
    let smallest = max + 1;
    for (const word of vocabulary) {
      const steps = distance(token, word, max);
      if (steps < smallest) {
        smallest = steps;
        best = word;
      }
    }
    return best;
  };
}

// Ergebnis: { list, note, loose }. Alle Wörter müssen passen. Gibt es das nicht, kommen die ähnlichsten (loose).
export function search(list, query, isFav = () => false) {
  const { words, not, isCorrected } = parseQuery(query, list);
  if (!words.length && !not.length) return { list, note: '' };
  const typed = norm(query);
  const isExcluded = ex => not.some(word => CONCEPT.get(word)?.(ex) || gear(ex).includes(word));
  const rows = list.filter(ex => !isExcluded(ex)).map(ex => {
    const scores = words.map(word => wordScore(ex, word));
    return { ex, hits: scores.filter(Boolean).length, score: scores.reduce((a, b) => a + b, 0) + nameBonus(ex, typed) + (isFav(ex.id) ? 1.5 : 0) };
  }).sort((a, b) => b.hits - a.hits || b.score - a.score);

  const full = rows.filter(row => row.hits === words.length);
  if (full.length) return { list: full.map(row => row.ex), note: isCorrected ? 'Genau so gibt es das nicht, aber das hier klingt ähnlich:' : '' };
  const most = rows[0]?.hits || 0;
  const closest = most ? rows.filter(row => row.hits === most).slice(0, 12) : [];
  return { list: closest.map(row => row.ex), note: closest.length ? 'Alles zusammen passt auf keine Übung. Am nächsten kommen:' : '', loose: true };
}
// Wer den Namen tippt, will genau diese Übung oben sehen
function nameBonus(ex, typed) {
  const { name } = indexOf(ex);
  if (name === typed) return 20;
  return typed && name.startsWith(typed) ? 8 : 0;
}

// ---------------------------------------------------------------- Sport
// Sportarten, deren Name oder andere Namen zu allen Wörtern passen, ganze Wörter zuerst. isLoose: auch mit Tippfehlern
export function searchSports(sports, query, isLoose = false) {
  const words = norm(query).split(' ').filter(word => word && word !== 'sport' && !STOP.has(word));
  const isLike = (known, word) => {
    if (known.startsWith(word) || (word.length >= 4 && known.includes(word))) return true;
    const max = word.length >= 8 ? 2 : 1;
    return isLoose && word.length >= 5 && distance(word, known, max) <= max;
  };
  if (!words.length) return /sport/.test(norm(query)) ? sports : [];
  const namesOf = sport => norm(`${sport.name} ${sport.also}`).split(' ').filter(Boolean);
  const isWhole = sport => words.every(word => namesOf(sport).includes(word));
  const found = sports.filter(sport => words.every(word => namesOf(sport).some(known => isLike(known, word))));
  return [...found.filter(isWhole), ...found.filter(sport => !isWhole(sport))];
}

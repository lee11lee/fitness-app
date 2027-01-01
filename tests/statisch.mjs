// Ohne Browser: Versionen gleich, Offline-Liste vollständig, Verweise auf Übungen gültig
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const root = new URL('../', import.meta.url), read = f => fs.readFileSync(new URL(f, root), 'utf8');
globalThis.localStorage = { getItem() { }, setItem() { } };
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x); };
const js = fs.readdirSync(new URL('js/', root), { recursive: true }).filter(f => f.endsWith('.js') && !f.startsWith('vendor/')).sort();
const broken = [...js.map(f => 'js/' + f), 'sw.js'].filter(f => { try { execSync(`node --check "${new URL(f, root).pathname}"`, { stdio: 'pipe' }); } catch { return true; } });
ok('Syntax', !broken.length, broken.join());
const { APP_VERSION } = await import('../js/version.js');
ok('version.js = version.json', JSON.parse(read('version.json')).version === APP_VERSION);
const { UPDATES } = await import('../js/updates.js');
ok('Letzte Updates: aktuelle Version steht oben (js/updates.js)', UPDATES[0].v === APP_VERSION && UPDATES.every(u => u.d && u.t && u.x), UPDATES[0].v);
const core = [...read('sw.js').match(/const CORE = \[(.*?)\];/s)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const missing = js.filter(f => !core.includes('js/' + f)), gone = core.filter(f => f !== './' && !fs.existsSync(new URL(f, root)));
ok('Offline-Liste vollständig', !missing.length && !gone.length, `fehlt: ${missing} / gibt es nicht: ${gone}`);
// Beim Start lädt alles gleichzeitig, was app.js fest importiert (modulepreload in index.html)
const start = new Set(), importsOf = f => [...read(f).matchAll(/^(?:import '|(?:import|export)\b[^'"]*?from ')(\.[^']+)'/gm)].map(m => new URL(m[1], new URL(f, root)).href.slice(root.href.length));
(function collect(f) { if (!start.has(f)) { start.add(f); importsOf(f).forEach(collect); } })('js/app.js'); start.delete('js/app.js');
const preload = [...read('index.html').matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m => m[1]), late = [...start].filter(f => !preload.includes(f)), extra = preload.filter(f => !start.has(f));
ok('Startdateien in index.html (modulepreload) vollständig', !late.length && !extra.length, `fehlt: ${late} / zu viel: ${extra}`);
const { exById, allExercises } = await import('../js/store.js'), { MUSCLES } = await import('../js/exercises.js'), { safetyFor } = await import('../js/safety.js');
const { PLANS } = await import('../js/plans.js'), { SPORTS } = await import('../js/sports.js'), { warmAmount, POOL, SPORT_WARM } = await import('../js/warmup.js');
const refs = [...PLANS.flatMap(p => Object.values(p.days).flatMap(d => d[1].map(x => [].concat(x)[0]))), ...SPORTS.flatMap(s => s.help), ...POOL.map(p => p.id)];
ok('Übungen in Startplänen, Sport und Aufwärmen', refs.every(exById), refs.filter(id => !exById(id)).join());
// Lees Regeln für Startpläne: sechs Grundmuster je Ganzkörpertag, beide Beinmuster je Unterkörpertag, Reihenfolge aus einer Logik
const { planDays } = await import('../js/plans.js'), G = await import('../js/goals.js'), { inTable, traits, equal, BASICS } = await import('../js/traits.js'), { minutes } = await import('../js/short.js');
const noTrait = allExercises().filter(e => !e.stretch && !inTable(e.id)); ok('Merkmale bei jeder Kraftübung', !noTrait.length, noTrait.map(e => e.id).join());
const gym = PLANS.filter(p => !p.body), daysOf = (p, g) => Object.values(planDays(p, g)).filter(d => d.items.length), T = it => traits(exById(it.exId));
const full = gym.flatMap(p => daysOf(p)).filter(d => /^Ganzkörper/.test(d.title)), legs = gym.flatMap(p => daysOf(p)).filter(d => /^Unterkörper/.test(d.title));
const badFull = full.filter(d => G.missingBasics(d.items).length || d.items.slice(0, 2).some(it => !['knee', 'hip'].includes(T(it).move)) || d.items[1].sets >= d.items[0].sets);
ok('Ganzkörpertage: sechs Muster, zweite Beinübung mit weniger Sätzen', full.length === 5 && !badFull.length, badFull.map(d => d.title).join());
ok('Unterkörpertage: Knie und Hüfte', legs.length === 2 && !legs.some(d => G.missingBasics(d.items, ['knee', 'hip']).length));
ok('Schwerpunkt wechselt', gym.every(p => { const l = daysOf(p).filter(d => !/^Oberk/.test(d.title)).map(d => T(d.items[0]).move); return l.every((m, i) => !i || m !== l[i - 1]); }));
const order = gym.flatMap(p => daysOf(p)).filter(d => { const t = d.items.map(it => G.tier(exById(it.exId))); return t.some((x, i) => i && x < t[i - 1]); });
ok('Reihenfolge: Schweres zuerst, Rumpf zuletzt', !order.length, order.map(d => d.title).join());
// Der Wochenplaner hält dieselben Regeln ein
const { planWeek } = await import('../js/planner.js'), W = await import('../js/weeks.js'), { needsNoGear } = await import('../js/alternatives.js'), { AVOID } = await import('../js/fit.js'), { PAINS } = await import('../js/profile.js'), { get } = await import('../js/store.js'), { adaptDay } = await import('../js/adapt.js');
const planFor = (profile, kinds, min) => { const own = get().profile; get().profile = profile; const w = planWeek(W.weekStart(1), kinds, min); get().profile = own; return Object.values(w).filter(d => d.items.length); }, gym3 = { mo: 'gear', mi: 'gear', fr: 'gear' }, studio = { equipment: 'Fitnessstudio', level: 'Mittel' };
const own3 = planFor(studio, gym3, 60), firsts = own3.map(d => T(d.items[0]).move), own4 = planFor(studio, { mo: 'gear', di: 'gear', do: 'gear', fr: 'gear' }, 60);
ok('Planer: Ganzkörpertage mit sechs Mustern', own3.length === 3 && !own3.some(d => G.missingBasics(d.items).length), own3.map(d => G.missingBasics(d.items).join()).join('|'));
ok('Planer: höchstens die gewünschte Zeit', [20, 30, 45, 60, 90].every(min => planFor(studio, gym3, min).every(d => d.items.length && minutes(d.items, {}) <= min)));
ok('Planer: ab vier Tagen Ober- und Unterkörper im Wechsel', own4.map(d => d.title.slice(0, 5)).every((t, i, l) => !i || t !== l[i - 1]) && !own4.filter(d => /^Unter/.test(d.title)).some(d => G.missingBasics(d.items, ['knee', 'hip']).length), own4.map(d => d.title).join());
const homeDays = planFor(studio, { mo: 'bare', mi: 'bare', fr: 'bare' }, 45).flatMap(d => d.items); ok('Planer: ohne Geräte ohne Zusatzgewicht', homeDays.length > 12 && homeDays.every(it => needsNoGear(exById(it.exId)) && !it.weight));
const avoidBad = Object.entries(AVOID).flatMap(([part, l]) => [...(PAINS.includes(part) ? [] : [part]), ...l.filter(id => !exById(id))]); ok('Beschwerden: Stellen und Übungen bekannt', !avoidBad.length, avoidBad.join());
const sore = Object.keys(AVOID).filter(part => planFor({ ...studio, pains: part }, gym3, 60).some(d => d.items.some(it => AVOID[part].includes(it.exId)))); ok('Planer: Rücksicht auf jede Beschwerde', !sore.length, sore.join());
const changed = adaptDay({ items: own3[0].items, goal: 'hyp' }, { bare: true, min: 0 }).items; ok('Umstellen: ohne Geräte, nichts doppelt', changed.length >= 4 && changed.every(it => needsNoGear(exById(it.exId)) && !it.weight) && new Set(changed.map(it => it.exId)).size === changed.length);
const mess = G.sortItems(['plank', 'db_curl', 'cable_row', 'db_bench', 'back_squat'].map((exId, i) => ({ exId, uid: 'u' + i }))).map(x => x.exId).join();
ok('Sortierlogik', mess === 'back_squat,cable_row,db_bench,db_curl,plank', mess);
const warm = Object.fromEntries(['hyp', 'max', 'end', 'pow'].map(g => [g, daysOf(PLANS[1], g)[0].items.map(it => it.warm).join('')]));
ok('Aufwärmsätze aus Ziel und Position', warm.hyp === '2111000' && warm.max === '3111000' && warm.end === '1000000' && warm.pow === '3111000', JSON.stringify(warm));
const long = gym.flatMap(p => daysOf(p)).filter(d => minutes(d.items, {}) > 60); ok('Kein Tag über 60 Minuten', !long.length, long.map(d => d.title).join());
const maxDay = daysOf(PLANS[2], 'max'); ok('Maximalkraft: 3-5 nur bei schweren Grundübungen, Isolation 6-10', maxDay.flatMap(d => d.items).every(it => it.reps !== '3-5' || T(it).heavy) && maxDay[2].items.find(it => it.exId === 'db_curl').reps === '6-10');
const sets = {}; for (const it of daysOf(PLANS[2]).flatMap(d => d.items)) { const s = G.side(exById(it.exId)); if (T(it).multi && s) sets[s] = (sets[s] || 0) + it.sets; } ok('Drücken zu Ziehen 1:1', sets.push === sets.pull, JSON.stringify(sets));
const day = { goal: undefined, items: [{ uid: 'a', exId: 'back_squat', sets: 5, reps: '9', rest: 77, warm: 0, weight: 60 }] };
G.setGoal(day, 'max'); const m = { ...day.items[0] }; G.setGoal(day, 'own');
ok('Ziel umschalten und eigene Werte zurück', m.reps === '3-5' && m.warm === 3 && day.items[0].sets === 5 && day.items[0].reps === '9' && day.items[0].rest === 77 && !day.goal, JSON.stringify([m, day.items[0]]));
ok('Gleichwertiger Ersatz', equal(exById('back_squat'), exById('front_squat')) && !equal(exById('pullup'), exById('band_row')) && !equal(exById('rdl'), exById('back_ext')));
const { warmSets } = await import('../js/warmup.js'), kg = (exId, weight, warm = 1) => warmSets({ exId, reps: '8', weight, warm }).map(w => w.weight).join();
ok('Aufwärmsatz leicht, nie unter der leeren Stange', kg('back_squat', 100) === '40' && kg('back_squat', 30) === '20' && kg('back_squat', 20) === '0' && kg('goblet_squat', 10) === '4' && kg('back_squat', 60, 2) === '30,45', [kg('back_squat', 100), kg('back_squat', 30), kg('back_squat', 20), kg('goblet_squat', 10)].join(' / '));
const ms = [...SPORTS.flatMap(s => Object.keys(s.load)), ...POOL.flatMap(p => Object.keys(p.for)), ...allExercises().flatMap(e => [...e.primary, ...(e.secondary || [])])];
ok('Muskelnamen', ms.every(m => MUSCLES[m]), ms.filter(m => !MUSCLES[m]).join());
const { needOf, alternatives } = await import('../js/alternatives.js');
const noNeed = allExercises().filter(e => !needOf(e)); ok('Geräteangabe bei jeder Übung zugeordnet (NEED)', !noNeed.length, noNeed.map(e => `${e.id}: ${e.equipment}`).join());
const sw = SPORTS.filter(s => !s.passive).filter(s => { const ids = SPORT_WARM[s.id]?.ids || []; return ids.length < 4 || new Set(ids).size < ids.length || ids.some(id => { const p = POOL.find(p => p.id === id); return !p || p.need || !needOf(exById(id)).some(o => !o.length); }); });
ok('Aufwärmen für jede Sportart, ohne Geräte', !sw.length, sw.map(s => s.id).join());
const noAlt = allExercises().filter(e => e.pattern && !needOf(e).some(o => !o.length)).filter(e => { const a = alternatives(e.id); return !a.fits.length && !a.others.length; }); ok('Ersatz für jede Kraftübung mit Gerät', !noAlt.length, noAlt.map(e => e.id).join());
const plain = allExercises().filter(e => /^Bauch rundum leicht anspannen und weiter/.test(safetyFor(e).tense));
ok('Anspannen und Rücken bei jeder Übung', !plain.length, plain.map(e => e.id).join());
const noImg = allExercises().filter(e => !fs.existsSync(new URL(`img/thumb/${e.id}.jpg`, root)));
ok('Vorschaubild bei jeder Übung', !noImg.length, noImg.map(e => e.id).join());
const noNight = [...fs.readdirSync(new URL('img/thumb/', root)).map(f => f.replace('.jpg', '.webp')), ...fs.readdirSync(new URL('img/sport/', root)).map(f => 'sport/' + f)].filter(f => !fs.existsSync(new URL('img/nacht/' + f, root)));
ok('Jedes Vorschaubild auch für Design 2 (tools/vorschaubilder, tools/sportbilder)', !noNight.length, noNight.join());
// Balance von Hand nachgerechnet. Mo: 4 × Goblet Squat, 3 × Liegestütze, 2 × Kindhaltung (Dehnen zählt nicht). Mi: 3 × Kurzhantel-Rudern. Fr: 2 Std. Surfen
const { analyze, TARGET } = await import('../js/analysis.js'), { emptyWeek } = await import('../js/validate.js'), { sportLoad } = await import('../js/sports.js'), C = await import('../js/counter.js');
const item = (exId, sets, more) => ({ uid: exId, exId, sets, reps: '10', weight: 0, rest: 60, ...more }), week = emptyWeek();
Object.assign(week.mo, { title: 'A', items: [item('goblet_squat', 4), item('pushup', 3), item('yoga_child', 2)] }); Object.assign(week.mi, { title: 'B', items: [item('db_row', 3)] }); week.fr.sport = [{ uid: 's', id: 'surf', min: 120, level: 2 }];
const res = analyze(week), got = Object.fromEntries(res.muscles.map(m => [m.key, m.sets]));
const want = { chest: 3, lats: 9, upperback: 9, frontdelt: 2.5, sidedelt: 2, reardelt: 3.5, biceps: 1.5, triceps: 4.5, forearms: 0, quads: 6, hamstrings: 0, glutes: 6, adductors: 2, calves: 0, abs: 3.5, obliques: 0, lowerback: 4 };
const wrong = Object.keys(want).filter(k => Math.abs(want[k] - got[k]) > 1e-9);
ok('Balance: Sätze je Muskel wie von Hand gerechnet', !wrong.length && Object.keys(want).length === Object.keys(TARGET).length, wrong.map(k => `${k} ${got[k]} statt ${want[k]}`).join());
// Versorgung je Muskel, von Hand: Sätze / (0,8 × Richtwert), höchstens 1, mal Richtwert. Summe 62 von 100. Brust und Beinrückseite sind unter 40 %, also einseitig, höchstens 39
const { rateWeek, barPosition, ratingText } = await import('../js/rating.js'), rated = rateWeek(res);
ok('Balance: Bewertung', rated.points === 39 && rated.name === 'Einseitig' && rated.empty.join() === 'Brust,Beinrückseite' && barPosition(rated) < 25 && /Brust und Beinrückseite/.test(ratingText(rated, res)) && res.totalSets === 10 && res.trainingDays === 2 && res.push === 3 && res.pull === 3 && res.sport.pull === 6 && res.sport.push === 2, JSON.stringify(rated));
ok('Balance: leere Woche ohne Bewertung', rateWeek(analyze(emptyWeek())) === null);
{ const { PLANS, planDays } = await import('../js/plans.js'), names = Object.fromEntries(PLANS.map(plan => [plan.id, rateWeek(analyze({ ...emptyWeek(), ...planDays(plan) })).name]));
  ok('Balance: Startpläne sinnvoll bewertet', names.gk3 === 'Rund' && names.ul4 === 'Rund' && names.home === 'Solide' && names.yogasurf === 'Lückenhaft', JSON.stringify(names)); }
week.mi.items[0] = item('band_row', 1, { swap: { date: '2026-01-01', exId: 'db_row', sets: 3, reps: '10', weight: 0, rest: 60 } }); ok('Balance: nur heute Getauschtes ändert nichts', analyze(week).pull === 3);
const hours = (min, level = 2) => sportLoad([{ uid: 'x', id: 'hike', min, level }]).sets.quads; ok('Sport: Dauer und Anstrengung', hours(60) === 2 && hours(180) === 6 && hours(300) === 8 && hours(60, 1) === 1 && hours(60, 3) === 3);
ok('Ausgleich: alle Übungen bekannt', C.COUNTER_IDS.every(exById), C.COUNTER_IDS.filter(id => !exById(id)).join());
// Vorschläge der Balance: bekannte Übungen, ohne Geräte wirklich ohne, und sie verbessern die Woche
{ const { COMPLEMENT_IDS, suggestComplement, analyzeWith } = await import('../js/complement.js'), { needsNoGear } = await import('../js/alternatives.js'), few = emptyWeek(); few.mo.items = [item('db_bench', 3), item('goblet_squat', 3)];
  ok('Balance-Vorschläge: alle Übungen bekannt', COMPLEMENT_IDS.every(exById), COMPLEMENT_IDS.filter(id => !exById(id)).join());
  for (const withGear of [false, true]) { const ids = suggestComplement(few, '2026-12-24', { withGear }), after = analyzeWith(few, '2026-12-24', ids);
    ok(`Balance-Vorschläge ${withGear ? 'mit' : 'ohne'} Geräte`, ids.length === 3 && new Set(ids).size === 3 && !ids.includes('db_bench') && (withGear || ids.every(id => needsNoGear(exById(id)))) && rateWeek(after).points >= rateWeek(analyze(few)).points && after.muscles.filter(m => m.ratio >= 0.4).length > analyze(few).muscles.filter(m => m.ratio >= 0.4).length && !few.do.items.length, `${ids} ${rateWeek(after).points}`); } }
// „Ohne Geräte“ heißt: kein Zusatzgewicht, auch nicht wahlweise. Weder in der Balance noch beim kurzen Ausgleich oder beim Tauschen
{ const { needsNoGear } = await import('../js/alternatives.js'), { suggestComplement } = await import('../js/complement.js'), day = '2026-12-24', seen = new Set();
  for (let ids; (ids = suggestComplement(emptyWeek(), day, { withGear: false, avoid: [...seen] })).length;) ids.forEach(id => seen.add(id));
  let ids = C.suggestCounter(day, { withGear: false }); for (let i = 0; i < 40; i++) { const id = ids[i % ids.length], next = C.swapCounter(day, ids, id, [...seen], false); seen.add(id); if (next) ids = ids.map(x => x === id ? next : x); }
  const bad = [...seen, ...ids].filter(id => !needsNoGear(exById(id)) || exById(id).defaults.weight);
  ok('Ohne Geräte: nie ein Zusatzgewicht', seen.size > 14 && !bad.length && seen.has('wall_sit') && !needsNoGear(exById('reverse_lunge')) && !needsNoGear(exById('surf_sl_rdl')), `${seen.size} ${bad}`); }
const noFigure = ['front', 'back'].flatMap(v => ['ok', 'low', 'missing', 'masks'].map(n => `img/balance/${v}-${n}.webp`)).filter(f => !fs.existsSync(new URL(f, root))); ok('Figur für die Balance', !noFigure.length, noFigure.join());
// Suche nach Muskel: Figur, Regionen und Isolationsübungen für jeden Muskel, Muskelanteile nur mit passenden Übungen
{ const { EXERCISES } = await import('../js/exercises.js'), { isIsolation } = await import('../js/traits.js'), { SPLIT_MUSCLES, partsOf } = await import('../js/muscle-parts.js'), { latinNames } = await import('../js/anatomy.js'), all = Object.keys(MUSCLES);
  const missing = ['front', 'back'].flatMap(v => ['plain', 'pick', 'masks'].map(n => `img/muskeln/${v}-${n}.webp`)).filter(f => !fs.existsSync(new URL(f, root))); ok('Figur für die Muskelsuche', !missing.length, missing.join());
  const noIso = all.filter(m => !EXERCISES.some(ex => ex.primary.includes(m) && isIsolation(ex)) || !latinNames(m)); ok('Isolationsübung und Fachname für jeden Muskel', !noIso.length, noIso.join());
  const wrong = SPLIT_MUSCLES.flatMap(m => partsOf(m).flatMap(({ name, ids }) => ids.filter(id => !EXERCISES.find(ex => ex.id === id)?.primary.includes(m)).map(id => `${m}/${name}/${id}`))); ok('Muskelanteile: Übungen trainieren den Muskel', SPLIT_MUSCLES.every(m => all.includes(m)) && !wrong.length, wrong.join()); }
// Kurzer Ausgleich gilt nur einmal: Er wandert nicht in die nächste Programmwoche und hält sie nicht auf
{ const { get, update } = await import('../js/store.js'), W = await import('../js/weeks.js'), { addDays } = await import('../js/dates.js'), now = W.weekStart(0), next = addDays(now, 7);
  update(s => { s.weekOf = now; s.days = emptyWeek(); Object.assign(s.days.mo, { title: 'A', items: [item('pushup', 3), item('bird_dog', 2, { extra: 1 })] }); s.weeks = { [next]: emptyWeek() }; s.weeks[next].mo.items = [item('dead_bug', 2, { extra: 1 })]; s.program = { name: 'P', start: now, weeks: 8, ease: false }; });
  ok('Ausgleich läuft im Programm nicht weiter', W.previewWeek(next)?.mo.items.map(it => it.exId).join() === 'pushup,dead_bug', JSON.stringify(W.previewWeek(next)?.mo.items)); }
const noSport = [...SPORTS.map(s => s.id), 'eigene'].filter(id => !fs.existsSync(new URL(`img/sport/${id}.jpg`, root)));
ok('Vorschaubild bei jeder Sportart', !noSport.length, noSport.join());
const { ANATOMY } = await import('../js/anatomy.js'), { DEEP, DEEP_IDS, sourcesFor, anatomyText } = await import('../js/anatomy-coach.js');
const parts = [...Object.values(ANATOMY).flatMap(a => a.parts), ...Object.values(DEEP)], noSrc = parts.filter(p => !sourcesFor(p.latin).length);
ok('Quelle bei jedem Muskel', !noSrc.length, noSrc.map(p => p.latin).join());
ok('Tiefe Muskeln bei gültigen Übungen', DEEP_IDS.every(exById), DEEP_IDS.filter(id => !exById(id)).join());
const noKey = Object.keys(MUSCLES).filter(m => !ANATOMY[m]), wrongKey = [...anatomyText().matchAll(/\(([a-z]+)\)/g)].map(m => m[1]).filter(m => !MUSCLES[m]);
ok('Coach kennt jede Muskelgruppe', !noKey.length && !wrongKey.length, `${noKey} / ${wrongKey}`);
// Last- und Kraftarm: jede Übung durchrechnen. Referenzwerte von Hand: Curl 10 kg × 9,81 × 34 cm, Beinstrecker 15 kg × 9,81 × 36 cm, Seitheben 6 kg × 9,81 × 57 cm
const { unpack } = await import('../js/modell.js'), { makeRig, sample, prepare } = await import('../js/rig3d.js'), { MOTIONS3D } = await import('../js/motions3d.js'), { COACH3D } = await import('../js/motions3d-coach.js');
await import('../js/motions3d-single.js'); const { LEVERS, setup, compute, resistance, explain } = await import('../js/hebel-werte.js');
const bin = fs.readFileSync(new URL('models/figur4.bin', root)), model = unpack(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)), rig = makeRig(model.joints, model.chest), moves = { ...COACH3D, ...MOTIONS3D };
const on = Object.keys(moves).filter(k => moves[k].levers), off = [...on.filter(k => !LEVERS[moves[k].levers]), ...Object.keys(LEVERS).filter(k => moves[k]?.levers !== k)];
ok('Hebel: Übungen und Einträge passen zusammen', on.length > 60 && !off.length, off.join());
const peak = {}, odd = [], shape = {};
for (const id of Object.keys(LEVERS)) {
  const mo = prepare(rig, moves[id], model.bones), sols = Array.from({ length: 41 }, (_, i) => rig.solve(sample(mo, Math.min(i / 40, 0.9999)).pose, model.bones)), e = LEVERS[id], set = setup(e, model.joints, sols, e.kg || 0, 75);
  e.list.forEach((d, i) => {
    const w = resistance(e, i, model.joints, sols, set), x = explain(id, w); shape[`${id} ${d.j}`] = w.tq;
    if (!w.tq.every(v => v >= 0 && v <= 1.001) || ![0, 0.3, 0.7, 1].every(v => Math.abs(w.at(Math.round(w.time(v) * 40)) - v) < 0.2) || !x.where || !x.tip) odd.push(`${id} ${d.j} Kurve`);
    const r = sols.map(s => compute(e, i, model.joints, s, set)), top = peak[`${id} ${d.j}`] = Math.max(...r.map(c => c.torque));
    if (!r.every(c => [c.lever, c.k, c.force, c.E.x, c.foot.y].every(Number.isFinite) && c.k > 12 && c.k < 125 && c.lever < 1100) || top < 8 || top > 320) odd.push(`${id} ${d.j} ${top.toFixed()} Nm`);
  });
}
ok('Hebel: Werte in plausiblen Grenzen', !odd.length, odd.join());
const near = (k, v) => Math.abs(peak[k] - v) < v * 0.03;
ok('Hebel: von Hand nachgerechnet', near('db_curl elbow', 33.4) && near('leg_ext knee', 53) && near('lateral_raise shoulder', 33.6), JSON.stringify([peak['db_curl elbow'], peak['leg_ext knee'], peak['lateral_raise shoulder']]));
const top = k => shape[k].indexOf(Math.max(...shape[k])) / 40;
ok('Hebel: Kniebeuge unten, Curl in der Mitte, Seitheben oben am schwersten', top('back_squat hip') < 0.1 && Math.abs(top('db_curl elbow') - 0.6) < 0.2 && top('lateral_raise shoulder') > 0.9, [top('back_squat hip'), top('db_curl elbow'), top('lateral_raise shoulder')].join());
ok('Hebel: Hip Thrust wird wie gemessen zum Ende hin deutlich leichter', top('hip_thrust hip') < 0.15 && shape['hip_thrust hip'][40] > 0.25 && shape['hip_thrust hip'][40] < 0.5, shape['hip_thrust hip'][40]);
// 3D-Bewegungen: Aufgestützte Hände und Füße erreichen ihren Platz, und kein Gelenk taucht in den Boden, auch unterwegs nicht
await import('../js/hands3d.js'); const { Vector3, Quaternion, Euler } = await import('../js/vendor/three.min.js');
const lost = new Set(), twisted = new Set(), at = (sol, bone, j) => new Vector3(...model.joints[j]).applyMatrix4(sol.M[bone]);
// Drehung eines Knochens
const turn = (sol, bone) => new Quaternion().setFromRotationMatrix(sol.M[bone]);
for (const [id, m] of Object.entries(moves)) {
  const mo = prepare(rig, m, model.bones), total = mo.keys.reduce((a, k) => a + k.d, 0), ends = mo.keys.map((k, i) => mo.keys.slice(0, i + 1).reduce((a, x) => a + x.d, 0) / total - 1e-4);
  for (const t of [...ends, ...Array.from({ length: 24 }, (_, i) => i / 24)]) {
    const { pose } = sample(mo, t), sol = rig.solve(pose, model.bones), end = ends.includes(t);
    for (const sd of ['L', 'R']) {
      const a = pose.arm?.[sd], g = pose.leg?.[sd], wrist = at(sol, `hand_${sd}`, `wr_${sd}`);
      // Flache Hand: Das Handgelenk liegt 37 mm über der Auflage und 55 mm hinter ihrer Mitte
      if (a?.flat === 1 && a.f === 'w' && wrist.distanceTo(new Vector3(...a.t).addScaledVector(new Vector3(...a.palm).normalize(), 37).addScaledVector(new Vector3(...a.fdir).normalize(), -55)) > 6) lost.add(`${id} Hand`);
      if (end && a?.t && a.f === 'w' && !a.flat && !a.arc && a.hw == null && !a.wrist && sol.hands[sd].distanceTo(new Vector3(...a.t)) > 12) lost.add(`${id} Griff`);
      if (end && g && (g.f || 'w') === 'w' && g.swing == null && sol.feet[sd].distanceTo(new Vector3(...g.t)) > 12) lost.add(`${id} Fuß`);
      for (const [bone, j, min] of [['tibia', 'kn', 30], ['hum', 'el', 20], ['hand', 'wr', 20], ['foot', 'an', 35]]) if (at(sol, `${bone}_${sd}`, `${j}_${sd}`).z - rig.FLOOR < min) lost.add(`${id} ${j} im Boden`);
      // Fußsohlen-Regel (Lee, 27.12.): Die Zehen zeigen dorthin, wohin das Knie zeigt, höchstens 30° daneben (unterwegs 40°), und die Sohle kippt nur so weit, wie ein Sprunggelenk das kann.
      // Gemessen wird der Fuß gegen den Unterschenkel. Nur ein flach stehender Fuß in weiter Grätsche darf stärker kippen, weil das Bein schräg steht.
      const foot = turn(sol, `foot_${sd}`), rel = new Euler().setFromQuaternion(turn(sol, `tibia_${sd}`).invert().multiply(foot), 'XZY');
      const [bend, yaw, tilt] = [-rel.x, Math.abs(rel.z), Math.abs(rel.y)].map(a => a * 180 / Math.PI), flat = new Vector3(0, 0, -1).applyQuaternion(foot).z < -0.98 && at(sol, `foot_${sd}`, `an_${sd}`).z < 60;
      if (yaw > (end ? 30 : 40) || tilt > (flat ? 55 : 35) || bend > 65 || bend < -78) twisted.add(`${id} ${sd}: Zehen ${yaw.toFixed()}°, Kippung ${tilt.toFixed()}°, Beugung ${bend.toFixed()}°`);
    }
  }
}
ok('3D: niemand schwebt oder steckt im Boden', !lost.size, [...lost].join());
ok('3D: Fußsohlen zeigen in die richtige Richtung', !twisted.size, [...twisted].join('; '));
process.exit(bad ? 1 : 0);

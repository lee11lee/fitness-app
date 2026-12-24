// Ohne Browser: Versionen gleich, Offline-Liste vollständig, Verweise auf Übungen gültig
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const root = new URL('../', import.meta.url), read = f => fs.readFileSync(new URL(f, root), 'utf8');
globalThis.localStorage = { getItem() { }, setItem() { } };
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x); };
const js = fs.readdirSync(new URL('js/', root)).filter(f => f.endsWith('.js'));
const broken = [...js.map(f => 'js/' + f), 'sw.js'].filter(f => { try { execSync(`node --check "${new URL(f, root).pathname}"`, { stdio: 'pipe' }); } catch { return true; } });
ok('Syntax', !broken.length, broken.join());
const { APP_VERSION } = await import('../js/version.js');
ok('version.js = version.json', JSON.parse(read('version.json')).version === APP_VERSION);
const core = [...read('sw.js').match(/const CORE = \[(.*?)\];/s)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const missing = js.filter(f => !core.includes('js/' + f)), gone = core.filter(f => f !== './' && !fs.existsSync(new URL(f, root)));
ok('Offline-Liste vollständig', !missing.length && !gone.length, `fehlt: ${missing} / gibt es nicht: ${gone}`);
const { exById, allExercises } = await import('../js/store.js'), { MUSCLES } = await import('../js/exercises.js'), { safetyFor } = await import('../js/safety.js');
const { PLANS } = await import('../js/plans.js'), { SPORTS } = await import('../js/sports.js'), { warmAmount, POOL, SPORT_WARM } = await import('../js/warmup.js');
const refs = [...PLANS.flatMap(p => Object.values(p.days).flatMap(d => d[1].map(x => x[0]))), ...SPORTS.flatMap(s => s.help), ...POOL.map(p => p.id)];
ok('Übungen in Startplänen, Sport und Aufwärmen', refs.every(exById), refs.filter(id => !exById(id)).join());
// Lees Regel: jeder Ganzkörpertag mit allen sechs Mustern, Schweres zuerst und mit Aufwärmsatz
const BIG = ['squat', 'hinge', 'hpush', 'vpush', 'hpull', 'vpull'], pat = x => exById(x[0])?.pattern;
const full = PLANS.flatMap(p => Object.values(p.days)).filter(d => /^Ganzkörper/.test(d[0]));
const badFull = full.filter(([, l]) => BIG.some(b => !l.some(x => pat(x) === b)) || !['squat', 'hinge'].includes(pat(l[0])) || !['squat', 'hinge'].includes(pat(l[1])) || l.slice(0, 6).some(x => !BIG.includes(pat(x))) || l.slice(0, 4).some(x => !x[4]));
ok('Ganzkörpertage: sechs Muster, Schweres zuerst, Aufwärmsatz', full.length === 5 && !badFull.length, badFull.map(d => d[0]).join());
const { warmSets } = await import('../js/warmup.js'), kg = (exId, weight, warm = 1) => warmSets({ exId, reps: '8', weight, warm }).map(w => w.weight).join();
ok('Aufwärmsatz leicht, nie unter der leeren Stange', kg('back_squat', 100) === '40' && kg('back_squat', 30) === '20' && kg('back_squat', 20) === '0' && kg('goblet_squat', 10) === '4' && kg('back_squat', 60, 2) === '30,45', [kg('back_squat', 100), kg('back_squat', 30), kg('back_squat', 20), kg('goblet_squat', 10)].join(' / '));
const ms = [...SPORTS.flatMap(s => Object.keys(s.load)), ...POOL.flatMap(p => Object.keys(p.for)), ...allExercises().flatMap(e => [...e.primary, ...(e.secondary || [])])];
ok('Muskelnamen', ms.every(m => MUSCLES[m]), ms.filter(m => !MUSCLES[m]).join());
const { needOf, alternatives } = await import('../js/alternatives.js');
const noNeed = allExercises().filter(e => !needOf(e)); ok('Geräteangabe bei jeder Übung zugeordnet (NEED)', !noNeed.length, noNeed.map(e => `${e.id}: ${e.equipment}`).join());
const sw = SPORTS.filter(s => { const ids = SPORT_WARM[s.id]?.ids || []; return ids.length < 4 || new Set(ids).size < ids.length || ids.some(id => { const p = POOL.find(p => p.id === id); return !p || p.need || !needOf(exById(id)).some(o => !o.length); }); });
ok('Aufwärmen für jede Sportart, ohne Geräte', !sw.length, sw.map(s => s.id).join());
const noAlt = allExercises().filter(e => e.pattern && !needOf(e).some(o => !o.length)).filter(e => { const a = alternatives(e.id); return !a.fits.length && !a.others.length; }); ok('Ersatz für jede Kraftübung mit Gerät', !noAlt.length, noAlt.map(e => e.id).join());
const plain = allExercises().filter(e => /^Bauch rundum leicht anspannen und weiter/.test(safetyFor(e).tense));
ok('Anspannen und Rücken bei jeder Übung', !plain.length, plain.map(e => e.id).join());
const noImg = allExercises().filter(e => !fs.existsSync(new URL(`img/thumb/${e.id}.jpg`, root)));
ok('Vorschaubild bei jeder Übung', !noImg.length, noImg.map(e => e.id).join());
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
await import('../js/motions3d-flow.js'); const { LEVERS, setup, compute, resistance, explain } = await import('../js/hebel-werte.js');
const bin = fs.readFileSync(new URL('models/figur2.bin', root)), model = unpack(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)), rig = makeRig(model.joints), moves = { ...COACH3D, ...MOTIONS3D };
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
process.exit(bad ? 1 : 0);

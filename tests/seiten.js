// Einseitige Übungen: links und rechts getrennt aufschreiben, Vergleich im Verlauf, Filter und Start mit alten Einträgen
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const read = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const pic = async (p, n) => { if (process.env.SHOTS) { await p.waitForTimeout(900); await p.screenshot({ path: `${process.env.SHOTS}/${process.env.DESIGN || 1}-${n}.png` }); } };
const noErrors = (errs, name) => ok(`Keine Fehler (${name})`, !errs.filter(e => /^PE/.test(e) && !/Access is denied/.test(e)).length, errs.join());
// Öffnet die App, auf Wunsch (DESIGN=2) in Design 2
const open = async state => { const a = await L.open({ state, scale: !!process.env.SHOTS }); if (process.env.DESIGN) { await a.page.evaluate(n => localStorage.setItem('fitnessapp.design', n), process.env.DESIGN); await a.page.reload(); await a.page.waitForTimeout(800); } return a; };
const ago = days => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
// Tag mit den angegebenen Übungen
const plan = (items, log = []) => { const s = L.st({ log }); s.days[L.tk] = { title: 'Einseitig', items }; return s; };
const T = {
  async training() {
    const old = { id: 'l1', date: ago(3), exId: 'bulgarian', uid: 'x', set: 1, reps: '8', weight: 18 }; // alter Eintrag ohne Seiten
    const { page: p, errs, done } = await open(plan([L.it('bulgarian', 'a', 2, '8-10 pro Bein', 20), L.it('goblet_squat', 'b', 1, '8', 20)], [old]));
    await p.click('[data-tab=workout]'); await p.click('[data-action=start]'); await p.waitForSelector('#wo-reps-r');
    ok('Vier Felder, links und rechts', /links/i.test(await p.innerText('.inputs')) && /rechts/i.test(await p.innerText('.inputs')) && await p.inputValue('#wo-weight-r') === '20'); await pic(p, 'training');
    await p.fill('#wo-weight', '22'); ok('Rechtes Gewicht zieht mit', await p.inputValue('#wo-weight-r') === '22');
    await p.fill('#wo-reps', '8'); await p.fill('#wo-reps-r', '10'); await p.fill('#wo-weight-r', '24'); await p.click('[data-action=set-done]');
    const entry = async i => (await read(p)).log[i];
    ok('Ein Satz mit zwei Seiten', await L.bis(async () => { const e = await entry(1); return e.sides.L.reps === '8' && e.sides.L.weight === 22 && e.sides.R.reps === '10' && e.sides.R.weight === 24 && e.reps === '8' && e.weight === 22; }), JSON.stringify(await entry(1)));
    ok('Zählt als ein Satz', (await read(p)).log.length === 2); await pic(p, 'pause');
    await p.click('[data-action=rest-skip]'); await p.waitForSelector('#wo-reps-r');
    ok('Gewichte je Seite gemerkt', await p.inputValue('#wo-weight') === '22' && await p.inputValue('#wo-weight-r') === '24');
    await p.click('[data-action=set-done]'); await p.click('[data-action=rest-skip]'); await p.waitForSelector('#wo-reps');
    ok('Beidseitige Übung ohne Seiten', !(await p.$('#wo-reps-r'))); await p.click('[data-action=set-done]');
    ok('Eintrag ohne Seiten', await L.bis(async () => (await read(p)).log.length === 4 && !(await entry(3)).sides));
    await p.reload(); ok('Nach Neustart alles da, alter Eintrag unverändert', await L.bis(async () => { const { log } = await read(p); return log.length === 4 && log[1].sides.R.weight === 24 && !log[0].sides && log[0].weight === 18; }));
    noErrors(errs, 'Training'); await done();
  },
  async verlauf() {
    const set = (i, date, l, r) => ({ id: `v${i}`, date, exId: 'bulgarian', uid: 'x', set: i, reps: String(l), weight: 20, sides: { L: { reps: String(l), weight: 20 }, R: { reps: String(r), weight: 20 } } });
    const { page: p, errs, done } = await open(L.st({ log: [{ id: 'l1', date: ago(9), exId: 'bulgarian', uid: 'x', set: 1, reps: '8', weight: 18 }, set(1, ago(5), 8, 11), set(2, ago(2), 8, 10)] }));
    await p.click('[data-tab=library]'); await p.click('.lib-item[data-id=bulgarian]'); await p.click('.actions [data-action=history]');
    ok('Vergleich der Seiten', await L.bis(async () => /Rechts \d+ % stärker/.test(await p.innerText('.side-diff')))); ok('Beide Werte je Satz', /L 8.*R 10/.test(await p.innerText('.modal'))); await pic(p, 'verlauf');
    await p.click('.hist >> nth=0 >> button'); await p.waitForSelector('#e-reps-r'); await pic(p, 'korrigieren'); await p.fill('#e-reps-r', '8'); await p.click('[data-action=save-set]');
    ok('Eine Seite korrigiert', await L.bis(async () => (await read(p)).log[2].sides.R.reps === '8'), JSON.stringify((await read(p)).log[2]));
    noErrors(errs, 'Verlauf'); await done();
  },
  async filter() {
    const { page: p, errs, done } = await open(L.st({ favs: [] })), shown = () => p.$$eval('.lib-item', l => l.map(d => d.dataset.id));
    await p.click('[data-tab=library]'); await p.waitForSelector('.lib-item'); const all = await shown();
    await p.click('[data-action=lib-side][data-side=uni]'); let uni = []; ok('Einseitig', await L.bis(async () => { uni = await shown(); return uni.length < all.length && uni.includes('bulgarian') && uni.includes('sl_box_jump') && uni.includes('yoga_tree') && !uni.includes('back_squat'); })); await pic(p, 'filter');
    await p.click('[data-action=lib-side][data-side=bi]'); let bi = []; ok('Beidseitig', await L.bis(async () => { bi = await shown(); return bi.includes('back_squat') && !bi.includes('bulgarian'); }));
    ok('Zusammen alle Übungen', uni.length + bi.length === all.length, `${uni.length}+${bi.length}/${all.length}`);
    await p.click('[data-action=lib-side][data-side=uni]'); await p.click('[data-action=lib-g][data-g=yoga]'); ok('Einseitig und Yoga zusammen', await L.bis(async () => { const l = await shown(); return l.length && l.every(id => id.startsWith('yoga_')); }));
    await p.click('[data-action=lib-g][data-g=""]'); await L.bis(async () => (await shown()).length === all.length);
    await p.click('.lib-item[data-id=sl_calf_raise]'); await p.waitForSelector('.modal'); await pic(p, 'uebung');
    noErrors(errs, 'Filter'); await done();
  },
  async ziel() { // Halte und Sprünge behalten ihre Werte, Krafttraining richtet sich nach dem Ziel
    const items = [L.it('sa_db_bench', 'a', 3, '10 pro Seite', 14), L.it('sl_calf_hold', 'b', 5, '4 pro Bein', 20), L.it('sl_box_jump', 'c', 3, '4 pro Bein'), L.it('sl_leg_press', 'd', 3, '10 pro Bein', 40)]; // ohne schwere Grundübung gibt es keine Maximalkraft
    const { page: p, errs, done } = await open(plan(items)), it = async i => (await read(p)).days[L.tk].items[i];
    for (const [goal, reps] of [['max', '6-8 pro Seite'], ['end', '15-20 pro Seite'], ['hyp', '8-12 pro Seite']]) {
      await p.click(`.goals [data-goal=${goal}]`); ok(`Ziel ${goal}`, await L.bis(async () => (await it(0)).reps === reps), JSON.stringify(await it(0)));
      const [hold, jump] = [await it(1), await it(2)]; ok(`Halten und Springen bleiben (${goal})`, hold.sets === 5 && hold.reps === '4 pro Bein' && hold.weight === 20 && jump.reps === '4 pro Bein', JSON.stringify([hold, jump]));
    }
    await pic(p, 'ziel'); noErrors(errs, 'Ziel'); await done();
  },
};
(async () => { const only = process.argv.slice(2); await L.alle(T, only.length ? only : Object.keys(T), (k, e) => ok(k, false, e.message.slice(0, 300))); console.log(bad ? `${bad} FEHLER` : 'ALLES OK'); process.exit(bad ? 1 : 0); })();

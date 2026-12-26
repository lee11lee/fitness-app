// Trainingsziele, Dauer und das 8-Wochen-Programm
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const read = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const pic = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : 0);
const S = { ...L.st(), log: [{ id: 'l1', date: new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10), exId: 'back_squat', uid: 'q', set: 1, reps: '8', weight: 80 }] };
S.days[L.tk] = { title: 'Ganzkörper', items: [L.it('back_squat', 'a', 5, '9', 60), L.it('rdl', 'b', 3, '10', 50), L.it('db_bench', 'c', 3, '10', 20), L.it('cable_row', 'd', 3, '10', 40), L.it('plank', 'e', 2, '30 Sek')] };
const T = {
  async ziel() {
    const { page: p, errs, done } = await L.open({ state: S }), day = async () => (await read(p)).days[L.tk], it = async i => (await day()).items[i], goal = g => p.click(`.goals [data-goal=${g}]`);
    ok('Bestehender Tag bleibt unverändert', (await it(0)).sets === 5 && !(await p.$('.goals .on')) && /eigene Werte/.test(await p.innerText('.goal-line')));
    await goal('max'); ok('Maximalkraft', await L.bis(async () => { const x = await it(0); return x.reps === '3-5' && x.warm === 3 && x.rest === 240 && x.weight === 60; }));
    ok('Gewicht erst als Vorschlag', /80|82,5/.test(await p.innerText('.goal-ask')), await p.innerText('.goal-ask').catch(() => '')); await pic(p, 'ziel-max');
    await p.click('[data-action=w-take]'); ok('Gewicht übernommen', await L.bis(async () => (await it(0)).weight === 82.5 || (await it(0)).weight === 80), JSON.stringify(await it(0)));
    await goal('end'); await goal('max'); ok('Werte je Ziel gemerkt', await L.bis(async () => (await it(0)).weight >= 80));
    await p.click('[data-action=goal-info]'); await p.click('[data-goal=own]'); ok('Eigene Werte zurück', await L.bis(async () => { const x = await it(0), d = await day(); return x.sets === 5 && x.reps === '9' && x.weight === 60 && !d.goal; }));
    await goal('pow'); await p.click('[data-action=boom]'); ok('Explosive Variante', await L.bis(async () => (await day()).items.some(x => x.exId === 'surf_squat_jump')));
    await goal('hyp'); ok('Zurück zur normalen Übung', await L.bis(async () => (await day()).items.some(x => x.exId === 'back_squat') && !(await day()).items.some(x => x.exId === 'surf_squat_jump')));
    await p.reload(); ok('Ziel bleibt nach Neustart', await p.getAttribute('.goals .on', 'data-goal') === 'hyp');
    await p.click('[data-action=start]'); await p.waitForSelector('.wo-ex'); ok('Aufwärmsatz im Training', /Aufwärmsatz/i.test(await p.innerText('.wo-ex')));
    await p.click('[data-action=warm-skip]'); ok('Ziel im Training', /Hypertrophie/.test(await p.innerText('.goal-hint'))); await pic(p, 'ziel-training');
    ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED/.test(e)).length, errs.join()); await done();
  },
  async programm() {
    const { page: p, errs, done } = await L.open({ state: L.st({ days: {} }) });
    await p.click('[data-action=plans]'); await p.click('[data-action=plan-show][data-id=gk3]'); await p.click('.modal [data-goal=max]'); ok('Ziel in der Vorschau', /3-5/.test(await p.innerText('.modal'))); await p.click('.modal [data-goal=hyp]'); await pic(p, 'vorschau');
    await p.click('[data-action=plan-take]'); let s = await read(p);
    ok('Programm gestartet, Einstieg mit weniger Sätzen', s.program?.weeks === 8 && s.days.mo.items[0].sets === 3 && s.days.mo.items[0].ease === 1 && s.days.mo.goal === 'hyp'); await p.waitForSelector('.prog-row'); await pic(p, 'programm');
    ok('Nächste Woche angekündigt', await (async () => { await p.click('.week-bar [data-n="1"]'); return L.bis(async () => /Woche 2/i.test(await p.innerText('main')) && /entsteht am Montag/.test(await p.innerText('main'))); })());
    // Vorschau der kommenden Wochen: zu sehen, aber nichts davon gespeichert
    const setsAt = async () => (await p.innerText('.day .ex-row .n')).trim(), full = w => Object.values(w || {}).some(d => d.items.length);
    ok('Vorschau zeigt Übungen, nur zum Ansehen', await p.locator('.day .ex-row').count() > 10 && !(await p.locator('.day-foot, .grip, .add, [data-swipe]').count()) && /^3 ×/.test(await setsAt())); await pic(p, 'programm-vorschau');
    await p.click('.week-bar [data-n="2"]'); ok('Vorschau ab Woche 3 mit vollem Umfang', await L.bis(async () => /^4 ×/.test(await setsAt())));
    for (let n = 3; n < 8; n++) await p.click(`.week-bar [data-n="${n}"]`);
    ok('Woche 8 von 8 ist die letzte', /Woche 8 von 8/i.test(await p.innerText('main')) && await p.isDisabled('[aria-label="Woche vor"]') && !Object.values((await read(p)).weeks).some(full));
    // Eine Übung in eine Vorschauwoche legen: Die ganze Woche bleibt erhalten
    await p.click('nav [data-tab=library]'); await p.click('.add-btn >> nth=0'); await p.click('.week-pick [data-n="6"]'); await pic(p, 'wochenauswahl'); await p.click('.modal [data-day=so]');
    ok('Übung in Woche 7: Rest der Woche bleibt', await L.bis(async () => { const w = Object.values((await read(p)).weeks).filter(full); return w.length === 1 && w[0].so.items.length === 1 && w[0].mo.items.length === 7; }));
    await p.evaluate(() => { const k = 'fitnessapp.v1', s = JSON.parse(localStorage.getItem(k)); s.weeks = {}; localStorage.setItem(k, JSON.stringify(s)); }); await p.goto(p.url().split('#')[0]); await p.reload(); await p.waitForSelector('.prog-row');
    // Zeit vorspulen: gespeicherten Plan um n Wochen in die Vergangenheit schieben
    const back = n => p.evaluate(n => { const k = 'fitnessapp.v1', s = JSON.parse(localStorage.getItem(k)), mv = d => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() - 7 * n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }; s.weekOf = mv(s.weekOf); s.program.start = mv(s.program.start); s.weeks = Object.fromEntries(Object.entries(s.weeks).filter(([, w]) => Object.values(w).some(d => d.items.length)).map(([d, w]) => [mv(d), w])); const it = s.days.mo.items[0]; s.log.push({ id: 'n' + n + Math.random().toString(36).slice(2), date: s.weekOf, day: 'mo', uid: it.uid, exId: it.exId, set: 1, reps: '8', weight: Number(it.weight) + 5 }); localStorage.setItem(k, JSON.stringify(s)); }, n);
    const w0 = s.days.mo.items[0].weight; await back(1); await p.reload(); await L.bis(async () => (await read(p)).days.mo.items.length); s = await read(p);
    ok('Woche 2 entsteht von selbst mit neuem Gewicht', s.days.mo.items[0].sets === 3 && s.days.mo.items[0].weight === w0 + 5, JSON.stringify(s.days.mo.items[0]));
    await back(1); await p.reload(); await L.bis(async () => (await read(p)).days.mo.items.length); s = await read(p);
    ok('Woche 3 mit vollem Umfang', s.days.mo.items[0].sets === 4 && !s.days.mo.items[0].ease && s.days.mo.items[1].sets === 3 && /Woche 3 von 8/.test(await p.innerText('.prog-row')));
    await back(6); await p.reload(); await p.waitForSelector('[data-action=prog-again]'); s = await read(p); ok('Nach acht Wochen fragt die App, der Plan läuft weiter', s.days.mo.items.length === 7); await pic(p, 'programm-ende');
    await p.click('[data-action=prog-again]'); ok('Nochmal 8 Wochen', /Woche 1 von 8/.test(await p.innerText('.prog-row')));
    await p.click('nav [data-tab=balance]').catch(() => p.evaluate(() => { location.hash = 'balance'; })); await L.aufklappen(p); await p.waitForSelector('text=Die sechs Grundmuster'); await pic(p, 'balance');
    ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED/.test(e)).length, errs.join()); await done();
  },
  async luecke() {
    const { page: p, errs, done } = await L.open({ state: S, hash: '#balance' }); await L.aufklappen(p); await p.waitForSelector('text=Die sechs Grundmuster'); const t = await p.innerText('main');
    ok('Balance markiert fehlende Muster am Ganzkörpertag', /fehlt Push vertikal, Pull vertikal/i.test(t), t.slice(0, 600)); await pic(p, 'balance-luecke'); ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED/.test(e)).length, errs.join()); await done();
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => { bad++; console.log('FEHLER', k, e.message.slice(0, 500)); }).then(() => process.exit(bad ? 1 : 0));

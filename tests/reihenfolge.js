// Freie Reihenfolge: „Später“, Übung auswählen, im Wechsel heute oder im Plan, dazu Supersatz, Auslassen und Neustart
const L = require('./lib'); let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x); };
const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const now = p => p.evaluate(() => { const w = JSON.parse(localStorage.getItem('wo')); return w ? w.uid + w.set : 'ende'; });
const pe = a => a.errs.filter(e => (/^PE/.test(e) && !/Access is denied/.test(e)) || /Content Security/.test(e));
const shot = (p, n) => process.env.SHOTS && p.waitForTimeout(900).then(() => p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }));
const wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const ITEMS = () => [L.it('goblet_squat', 'a', 2, '10', 20), L.it('db_bench', 'b', 2, '10', 20), L.it('db_row', 'c', 2, '10', 20)];
// Startet das Training mit diesen Übungen
const start = async (items, day = {}, o = {}) => {
  const st = L.st(); Object.assign(st.days[L.tk], { items, ...day });
  const a = await L.open({ state: st, ...o }), p = a.page;
  if (!process.env.SHOTS) await L.ohneFigur(a); // geprüft wird nur der Ablauf
  if (process.env.DESIGN) { await p.evaluate(d => localStorage.setItem('fitnessapp.design', d), process.env.DESIGN); await p.reload(); await p.waitForTimeout(800); }
  await p.click('[data-tab=workout]'); await p.click('[data-action=start]'); await p.waitForSelector('[data-action=set-done]');
  return [a, p];
};
// Hakt n Sätze ab und liefert, was dabei dran war, dazu die Länge jeder Pause
const run = async (p, n) => {
  const seq = [], rests = [];
  for (let i = 0; i < n; i++) {
    seq.push(await now(p)); await p.click('[data-action=set-done]');
    if (await p.locator('.done-n').count()) break;
    const rest = await p.evaluate(() => { const w = JSON.parse(localStorage.getItem('wo')); return w.restEnd ? w.restTotal : 0; });
    rests.push(rest); if (rest) await p.click('[data-action=rest-skip]');
  }
  return [seq.join(), rests.join()];
};
const T = {
  async spaeter() {
    const [a, p] = await start(ITEMS()); await shot(p, '1-satz');
    await run(p, 1); await p.click('[data-action=wo-later]');
    ok('Später: gleich die nächste Übung', await now(p) === 'b1' && /kommt am Ende wieder/.test(await p.evaluate(() => window.lastToast)), await now(p));
    await p.click('[data-action=set-done]'); ok('Knöpfe auch in der Pause', await p.locator('[data-action=wo-later]').count() === 1); await shot(p, '2-pause');
    await p.click('[data-action=wo-later]'); ok('Später in der Pause', await now(p) === 'c1' && !(await p.locator('#timer').count()));
    await p.reload(); await L.bis(async () => await p.locator('[data-action=set-done]').count() === 1);
    const [seq] = await run(p, 9); ok('Danach kommt alles Verschobene, auch nach Neustart', seq === 'c1,c2,a2,b2', seq);
    const s = await S(p); ok('Jeder Satz einmal gespeichert', s.log.map(l => l.uid + l.set).join() === 'a1,b1,c1,c2,a2,b2', JSON.stringify(s.log.map(l => l.uid + l.set)));
    ok('Plan unverändert', s.days[L.tk].items.map(it => it.uid).join() === 'a,b,c' && !s.days[L.tk].mix); ok('keine Fehler (Später)', !pe(a).length, pe(a).join()); await a.done();
  },
  async waehlen() {
    const [a, p] = await start(ITEMS()); await run(p, 1); await p.click('[data-action=wo-order]'); await shot(p, '3-reihenfolge');
    ok('Liste mit Stand', /jetzt · 1\/2[\s\S]*0\/2[\s\S]*0\/2/.test(await p.innerText('.modal .btn-list')) && await wide(p) <= 0, await p.innerText('.modal .btn-list'));
    await p.click('[data-action=order-pick][data-uid=c]'); ok('Gewählte Übung ist dran', await now(p) === 'c1' && !(await p.locator('.modal').count()));
    let [seq] = await run(p, 3); ok('Danach die offene davor', seq === 'c1,c2,a2', seq);
    ok('Letzte offene Übung: kein „Später“', await now(p) === 'b1' && !(await p.locator('[data-action=wo-later]').count()) && await p.locator('[data-action=wo-order]').count() === 1);
    [seq] = await run(p, 9); ok('Bis zum Ende', seq === 'b1,b2' && await p.isVisible('.done-n'), seq); await a.done();
    const [b, q] = await start(ITEMS()); await q.click('[data-action=wo-next]'); [seq] = await run(q, 9); ok('› lässt weiter aus', seq === 'b1,b2,c1,c2' && await q.isVisible('.done-n'), seq); await b.done();
    const [c, r] = await start(ITEMS()); await r.click('[data-action=wo-later]'); await r.click('[data-action=wo-next]'); await r.click('[data-action=wo-next]'); ok('› am Ende holt Verschobenes', await now(r) === 'a1', await now(r)); await c.done();
  },
  async wechsel() {
    const items = [...ITEMS(), L.it('pushup', 'd', 1, '10')], [a, p] = await start(items, { mix: true });
    const [seq, rests] = await run(p, 9); ok('Reihum je ein Satz', seq === 'a1,b1,c1,d1,a2,b2,c2', seq); ok('Halbe Pause zwischen verschiedenen Muskeln', rests === '45,45,45,45,45,45', rests); await a.done();
    const heavy = [L.it('db_bench', 'b', 2, '10', 20), L.it('back_squat', 'a', 2, '5', 60), L.it('incline_db', 'c', 2, '10', 20)], [b, q] = await start(heavy, { mix: true });
    const [seq2, rests2] = await run(q, 9); ok('Schweres zuerst und am Stück, gleiche Muskeln mit voller Pause', seq2 === 'a1,a2,b1,c1,b2,c2' && rests2 === '90,90,90,90,90', seq2 + ' ' + rests2); await b.done();
    const pair = [{ ...L.it('db_bench', 'a', 2, '10', 20), ss: 'x' }, { ...L.it('db_row', 'b', 2, '10', 20), ss: 'x' }, L.it('goblet_squat', 'c', 2, '10', 20)], [c, r] = await start(pair, { mix: true });
    let [seq3] = await run(r, 9); ok('Supersatz bleibt im Wechsel zusammen', seq3 === 'a1,b1,c1,a2,b2,c2', seq3); await c.done();
    const [d, t] = await start(pair); await run(t, 2); await t.click('[data-action=wo-later]'); [seq3] = await run(t, 9); ok('Später verschiebt den ganzen Supersatz', seq3 === 'c1,c2,a2,b2', seq3);
    ok('keine Fehler (Wechsel)', !pe(d).length, pe(d).join()); await d.done();
  },
  async heute() {
    const [a, p] = await start(ITEMS()); await run(p, 1); await p.click('[data-action=wo-order]'); await p.click('[data-action=order-mix][data-on="1"]'); ok('Umschalter an', await p.getAttribute('[data-action=order-mix][data-on="1"]', 'aria-pressed') === 'true'); await shot(p, '4-im-wechsel'); await p.click('.modal [data-action=close]');
    const [seq] = await run(p, 9); ok('Mitten im Training umgestellt', seq === 'a2,b1,c1,b2,c2', seq); ok('Plan bleibt', !(await S(p)).days[L.tk].mix); await a.done();
  },
  async plan() {
    const st = L.st(); st.days[L.tk].items = ITEMS(); const a = await L.open({ state: st }), p = a.page, day = async k => (await S(p)).days[k];
    const min = async () => Number(/ca\. (\d+) Min/.exec(await p.innerText('.goal-line'))[1]), before = await min();
    await p.click(`[data-action=day-more][data-day=${L.tk}]`); await p.click('[data-action=day-mix][data-on="1"]'); ok('Im Plan gespeichert', (await day(L.tk)).mix === true && await wide(p) <= 0); await shot(p, '5-plan-mehr');
    await p.click('[data-action=copy-day]'); await p.click('[data-action=copy-to][data-to=fr]'); ok('Kopieren nimmt es mit', (await day('fr')).mix === true);
    ok('Steht am Tag, Dauer kürzer', /im Wechsel/.test(await p.innerText('.goal-line >> nth=0')) && await min() < before, `${before} ${await min()}`); await shot(p, '6-plan');
    await p.reload(); await p.waitForSelector('.day'); ok('Übersteht Neustart', (await day(L.tk)).mix === true);
    await p.click(`[data-action=day-more][data-day=${L.tk}]`); await p.click('[data-action=day-mix][data-on=""]'); ok('Wieder nacheinander', !(await day(L.tk)).mix); await p.click('.modal [data-action=close]');
    await p.click('[data-action=day-more][data-day=fr]'); await p.click('[data-action=clear-day]'); ok('Leeren setzt zurück', !(await day('fr')).mix); ok('keine Fehler (Plan)', !pe(a).length, pe(a).join()); await a.done();
  },
  async vollbild() {
    for (const [name, ctx] of [['hoch', {}], ['klein', { viewport: { width: 375, height: 600 } }], ['quer', { viewport: { width: 750, height: 342 } }]]) {
      const [a, p] = await start(ITEMS(), {}, { ctx }); await p.click('[data-action=wo-full]'); await shot(p, `7-vollbild-${name}`);
      const seen = () => p.evaluate(() => [...document.querySelectorAll('.wf-panel button')].every(b => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; }) && document.querySelector('.wf-fig').getBoundingClientRect().height > innerHeight * 0.35);
      const set = await seen(); await p.click('[data-action=set-done]'); ok(`Vollbild ${name}: alles im Bild`, set && await seen()); await shot(p, `8-vollbild-pause-${name}`);
      await p.click('[data-action=wo-later]'); ok(`Vollbild ${name}: Später`, await now(p) === 'b1' && await p.locator('.wo-full').count() === 1);
      await p.click('[data-action=wo-order]'); await p.click('[data-action=order-pick][data-uid=c]'); ok(`Vollbild ${name}: Auswählen`, await now(p) === 'c1' && await p.locator('.wo-full').count() === 1); await a.done();
    }
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => { bad++; console.log('FAIL', k, e.message.slice(0, 500)); }).then(() => process.exit(bad ? 1 : 0));

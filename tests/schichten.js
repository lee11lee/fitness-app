// Muskelschichten in der 3D-Figur: „Nur Zielmuskel“ und „Schicht darüber“ (nur im Expertenmodus)
const L = require('./lib');
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x); };
// Öffnet eine Übung aus der Bibliothek und wartet auf die Figur
const show = async (p, id) => { await p.click('nav [data-tab=library]'); await p.click(`.lib-item[data-id=${id}]`); return L.bis(async () => await p.locator('.modal .m3d-stage canvas').count() === 1); };
// Bild der Figur bei angehaltener Bewegung, zum Vergleichen
const look = async p => { await p.waitForTimeout(500); return (await p.locator('.modal .m3d-stage canvas').screenshot()).toString('base64'); };
const T = {
  async experte() {
    const a = await L.open({ state: L.st({ settings: { expert: true } }), ctx: process.env.SHOTS ? { deviceScaleFactor: 2 } : {} }), p = a.page;
    ok('Figur da', await show(p, 'deadlift'));
    await p.click('[data-m3d-play]'); const plain = await look(p);
    ok('Auswahl erst auf Antippen', await p.isHidden('.m3d-layers')); await p.click('[data-m3d-layers]'); ok('Auswahl offen', await p.isVisible('.m3d-layers'));
    await p.click('[data-m3d-over]'); const over = await look(p); ok('Schicht darüber ändert das Bild', over !== plain && await p.getAttribute('[data-m3d-over]', 'aria-pressed') === 'true');
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/knopf-over.png' });
    await p.click('[data-m3d-over]'); await p.click('[data-m3d-solo]'); const solo = await look(p); ok('Nur Zielmuskel ändert das Bild', solo !== plain && solo !== over);
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/knopf-solo.png' });
    await p.click('[data-m3d-solo]'); ok('wieder alles', await p.getAttribute('[data-m3d-solo]', 'aria-pressed') === 'false');
    ok('keine Fehler', !a.errs.filter(e => (/^PE/.test(e) && !/Access is denied/.test(e)) || /Content Security|shader/i.test(e)).length, a.errs.join()); await a.done();
  },
  async normal() {
    const a = await L.open({ state: L.st({ settings: { expert: false } }) }), p = a.page;
    ok('Figur da (Normal)', await show(p, 'deadlift')); ok('kein Schichten-Knopf im Normalmodus', await p.locator('[data-m3d-layers]').count() === 0); await a.done();
  },
};
(async () => { await L.alle(T, Object.keys(T), (k, e) => { bad++; console.log('FAIL', k, e.message.slice(0, 400)); }); console.log(bad ? bad + ' FEHLER' : 'ALLES OK'); process.exit(bad ? 1 : 0); })();

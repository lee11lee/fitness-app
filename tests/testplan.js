// Testplan: Einschalten füllt eine getrennte Ablage, die echten Daten bleiben Zeichen für Zeichen gleich
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const item = (p, key) => p.evaluate(k => localStorage.getItem(k), key);
const pic = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : 0);
const noErrors = errs => ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED|Access is denied/.test(e)).length, errs.join());
const settings = async p => { await p.evaluate(() => document.querySelector('[data-action=settings]').click()); await p.waitForSelector('#set-test'); };
const switchOn = async p => { await settings(p); await p.click('[data-action=test-on]'); await p.waitForSelector('#test-bar'); await p.waitForSelector('.day'); };
const T = {
  async wechsel() {
    const state = L.st({ settings: { geminiKey: 'geheim' } }); state.days[L.tk].items[0].note = 'Meine Notiz';
    const { page: p, errs, done } = await L.open({ state, scale: true });
    await p.waitForSelector('.day'); await p.evaluate(() => localStorage.setItem('fremd', 'x'));
    const before = await item(p, 'fitnessapp.v1');
    await switchOn(p); await pic(p, 'testplan-plan');
    const test = JSON.parse(await item(p, 'fitnessapp.v1.test'));
    ok('Heute ist Training', test.days[L.tk].items.length > 4 && await p.locator('.day.today [data-action=start]').count() === 1);
    ok('Fünf Wochen Verlauf', Object.keys(test.weeks).length === 5 && test.log.length > 200 && test.sportLog.length > 4, `${Object.keys(test.weeks).length} ${test.log.length}`);
    ok('Schlüssel und Favoriten sind dabei', test.settings.geminiKey === 'geheim' && test.favs.join() === 'pullup,plank');
    ok('Keine Notiz aus dem echten Plan', !/Meine Notiz/.test(await p.innerText('main')));
    // Trainieren, neu laden und Einstellungen ändern landet nur in den Testdaten
    await p.click('.day.today [data-action=start]'); await p.waitForSelector('.prep');
    ok('Training getrennt gemerkt', !!(await item(p, 'wo.test')) && !(await item(p, 'wo')));
    await p.reload(); await p.waitForSelector('.prep'); ok('Bleibt nach Neustart an', await p.locator('#test-bar').count() === 1); await pic(p, 'testplan-training');
    for (const tab of ['library', 'balance', 'chat']) { await p.click(`nav [data-tab=${tab}]`); await p.waitForTimeout(200); await pic(p, `testplan-${tab}`); }
    await settings(p);
    ok('Keine Sicherung und kein Löschen im Testplan', !(await p.locator('#set-backup, [data-action=reset]').count())); await pic(p, 'testplan-einstellungen');
    await p.click('[data-mode=normal]');
    ok('Echte Daten unverändert', await item(p, 'fitnessapp.v1') === before);
    await p.click('.modal [data-action=test-off]'); await p.waitForFunction(() => !document.querySelector('#test-bar') && document.querySelector('.day'));
    ok('Nach dem Ausschalten alles wie vorher', await item(p, 'fitnessapp.v1') === before);
    ok('Echter Plan ist wieder zu sehen', /Meine Notiz/.test(await p.innerText('main')));
    ok('Testdaten sind weg, Fremdes bleibt', !(await item(p, 'fitnessapp.v1.test')) && !(await item(p, 'wo.test')) && await item(p, 'fremd') === 'x');
    ok('Rückfrage vor dem Ausschalten', p.dialogs?.length === 1);
    noErrors(errs); await done();
  },
  // Kurzer Tag für den geführten Teil: startet von selbst, echte Daten bleiben gleich
  async gefuehrt() {
    const { page: p, errs, done } = await L.open({ state: L.st() }); await p.waitForSelector('.day'); const before = await item(p, 'fitnessapp.v1');
    await settings(p); await p.click('[data-action=test-guided]'); await p.waitForSelector('#test-bar'); await p.waitForSelector('.day'); await pic(p, 'testtag-plan');
    const { days, settings: own } = JSON.parse(await item(p, 'fitnessapp.v1.test'));
    ok('Geführter Testtag steht heute im Plan', days[L.tk].title === 'Geführt testen' && days[L.tk].items.length === 6 && own.guided === true);
    await p.click('.day.today [data-action=start]'); ok('Startet geführt', await L.bis(() => p.isVisible('#guide')));
    ok('Echte Daten beim Testtag unverändert', await item(p, 'fitnessapp.v1') === before);
    noErrors(errs); await done();
  },
  // Kein Platz mehr: bleibt aus, nichts geht verloren
  async voll() {
    const { page: p, done } = await L.open({ state: L.st() }); await p.waitForSelector('.day'); const before = await item(p, 'fitnessapp.v1');
    await p.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.endsWith('.test')) throw new DOMException('voll', 'QuotaExceededError'); set.call(this, k, v); }; });
    await settings(p); await p.click('[data-action=test-on]');
    ok('Hinweis bei vollem Speicher', await L.bis(() => p.evaluate(() => /Kein Platz/.test(window.lastToast))));
    ok('Bleibt aus, Daten gleich', !(await item(p, 'fitnessapp.testmode')) && await item(p, 'fitnessapp.v1') === before); await done();
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => { bad++; console.log('FEHLER', k, e.message.slice(0, 500)); }).then(() => process.exit(bad ? 1 : 0));

// 3D-Vollbild im Training: Liste, Satz, Pause, Haltetimer, Springen, Neustart, Schließen
const L = require('./lib');
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x); };
const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const pe = a => a.errs.filter(e => (/^PE/.test(e) && !/Access is denied/.test(e)) || /Content Security/.test(e));
const shot = (p, n) => process.env.SHOTS && p.waitForTimeout(1200).then(() => p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }));
const canvas = p => L.bis(async () => await p.locator('.wo-full .m3d-stage canvas').count() === 1);
// Startet das Training mit diesen Übungen
const start = async (items, o = {}) => {
  const st = L.st({ custom: [{ id: 'eigene', name: 'Meine Übung ohne Modell', custom: true, primary: ['chest'], steps: ['Los'] }] });
  st.days[L.tk].items = items;
  const a = await L.open({ state: st, ...o }), p = a.page;
  await p.click('[data-tab=workout]'); await p.click('[data-action=start]');
  return [a, p];
};
// Liegt alles im Bild, und verdeckt nichts den Hauptknopf?
const fits = p => p.evaluate(() => {
  const box = document.querySelector('.wf-panel').getBoundingClientRect(), fig = document.querySelector('.wf-fig').getBoundingClientRect(), b = document.querySelector('.wf-panel .primary').getBoundingClientRect();
  return box.bottom <= innerHeight + 1 && box.right <= innerWidth + 1 && fig.height > innerHeight * 0.4 && document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('.wf-panel') != null; // gesperrte Knöpfe lassen Tipps durch, dann trifft es die Leiste
});
// Ist der Knopf zu treffen, also nicht verdeckt?
const reachable = (p, sel) => p.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); return !!document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest(s); }, sel);
const T = {
  // iPhones ordnen alles in #scroll unter Kopfzeile und Reiter ein, z-index: 0 stellt das nach
  async iphone() {
    const [a, p] = await start([L.it('goblet_squat', 'a', 2, '8-10', 22.5)]);
    await p.addStyleTag({ content: '#scroll { z-index: 0; }' });
    for (const design of ['1', '2', '3', '4']) {
      await p.evaluate(d => { document.documentElement.dataset.design = d; }, design);
      await p.click('[data-action=wo-full]');
      ok(`Design ${design}: Schließen und Satz fertig nicht verdeckt`, await reachable(p, '[data-action=wo-full-off]') && await reachable(p, '.wf-panel .primary'));
      await shot(p, `iphone-${design}`);
      await p.click('[data-action=wo-full-off]');
      ok(`Design ${design}: danach alles wieder da`, await p.isVisible('header.top') && await p.isVisible('nav.tabs') && await reachable(p, '[data-action=wo-stop]') && await p.evaluate(() => { const s = document.querySelector('#scroll'); s.scrollTop = 99; return s.scrollTop > 0; }));
      await p.evaluate(() => document.querySelector('#scroll').scrollTo(0, 0));
    }
    await a.done();
  },
  async ablauf() {
    const [a, p] = await start([L.it('goblet_squat', 'a', 2, '8-10', 22.5), L.it('plank', 'b', 1, '30 Sek'), L.it('db_row', 'c', 2, '10 pro Seite', 18), L.it('bench_press', 'd', 3, '8', 40), L.it('eigene', 'e', 2, '12')]);
    await shot(p, '0-normal');
    await p.fill('#wo-weight', '25'); await p.click('[data-action=wo-full]');
    ok('Vollbild mit Figur', await canvas(p)); ok('alles im Bild', await fits(p));
    ok('Satz, Ziel, eingetragenes Gewicht', /1\s*\/ 2[\s\S]*8-10[\s\S]*25/.test(await p.innerText('.wf-panel')), await p.innerText('.wf-panel'));
    ok('alle Übungen in der Liste', await p.locator('.wf-list button').count() === 5);
    ok('Trainingszeit', /^\d+:\d\d$/.test(await p.innerText('#wo-clock')));
    await shot(p, '1-satz');
    const b = await p.locator('.wf-fig').boundingBox();
    await p.mouse.move(b.x + 100, b.y + 100); await p.mouse.down(); await p.mouse.move(b.x + 220, b.y + 110, { steps: 4 }); await p.mouse.up(); await p.mouse.click(b.x + 150, b.y + 150);
    ok('Drehen und Antippen öffnen kein Fenster', !await p.evaluate(() => document.body.classList.contains('modal-open')));
    await p.click('[data-action=set-done]');
    ok('Satz gezählt, Pause im Vollbild', await p.isVisible('.wo-full #timer') && await fits(p));
    let s = await S(p); ok('richtig gespeichert', s.log.length === 1 && s.log[0].weight === 25 && s.log[0].reps === '8', JSON.stringify(s.log));
    ok('Liste zählt mit', /1\/2/.test(await p.innerText('.wf-list .on'))); await shot(p, '2-pause');
    await p.reload(); ok('übersteht Neustart', await L.bis(() => p.isVisible('.wo-full')) && await canvas(p));
    await p.click('[data-action=rest-skip]'); await p.click('[data-action=set-done]'); await p.click('[data-action=rest-skip]');
    ok('nächste Übung bleibt im Vollbild', /PLANK/i.test(await p.innerText('.wf-top h2')) && await canvas(p)); await shot(p, '3-halten');
    await p.click('[data-action=hold-start]'); ok('Haltetimer', await p.isVisible('.wo-full #hold-n') && await fits(p)); await shot(p, '4-timer');
    await p.click('[data-action=wo-goto][data-uid=d]');
    s = await S(p); ok('Springen beendet den Timer, ohne zu zählen', /BANKDR/i.test(await p.innerText('.wf-top h2')) && s.log.length === 2, await p.innerText('.wf-top h2')); await canvas(p); await shot(p, '5-sprung');
    await p.click('[data-action=wo-goto][data-uid=e]'); ok('ohne Modell: Fotos', await p.isVisible('.wo-full .ex-imgs') && await fits(p)); await shot(p, '6-fotos');
    await p.click('[data-action=wo-goto][data-uid=a]'); await p.click('[data-action=wo-full-off]');
    ok('schließen', !await p.locator('.wo-full').count() && await p.isVisible('#wo-reps') && await p.isVisible('nav.tabs'));
    await p.click('#view .wo-fig', { position: { x: 60, y: 60 } }); ok('normal öffnet die Figur wieder die Übung', await p.isVisible('.modal')); 
    ok('keine Fehler', !pe(a).length, pe(a).join()); await a.done();
  },
  async quer() {
    const [a, p] = await start([{ ...L.it('goblet_squat', 'a', 1, '8-10', 40), warm: 2 }], { ctx: { viewport: { width: 750, height: 342 } } });
    await p.click('[data-action=wo-full]'); await canvas(p);
    ok('quer: alles im Bild', await fits(p)); ok('Aufwärmsatz', /Aufwärmsatz/i.test(await p.innerText('.wf-panel'))); await shot(p, '7-quer');
    await p.click('[data-action=set-done]'); await p.click('[data-action=set-done]'); await p.click('[data-action=set-done]');
    ok('letzter Satz beendet', await p.isVisible('.done-n') && !await p.locator('.wo-full').count());
    ok('keine Fehler (quer)', !pe(a).length, pe(a).join()); await a.done();
  },
};
(async () => { await L.alle(T, Object.keys(T), (k, e) => { bad++; console.log('FAIL', k, e.message.slice(0, 400)); }); console.log(bad ? bad + ' FEHLER' : 'ALLES OK'); process.exit(bad ? 1 : 0); })();

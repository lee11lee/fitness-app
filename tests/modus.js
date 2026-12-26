// Normal- und Expertenmodus: Umschalter, was in welchem Modus zu sehen ist, und dass dabei nichts verloren geht
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const read = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const pic = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : 0);
const noErrors = errs => ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED|Access is denied/.test(e)).length, errs.join());
const S = settings => {
  const s = L.st({ settings: { levers: true, ...settings } });
  s.days[L.tk] = { title: 'Ganzkörper', goal: 'hyp', items: [{ ...L.it('back_squat', 'a', 3, '8-10', 60), warm: 2 }, { ...L.it('db_bench', 'b', 3, '10', 20), ss: 'x' }, { ...L.it('cable_row', 'c', 3, '10', 40), ss: 'x' }] };
  return s;
};
const T = {
  // Wer schon Daten hat, bleibt bei allen Anzeigen. Umschalten wirkt sofort und bleibt nach dem Neustart
  async umschalten() {
    const { page: p, errs, done } = await L.open({ state: S(), scale: true });
    ok('Bestehende Daten: Expertenmodus', await p.locator('.goals').count() === 1);
    await p.evaluate(() => document.querySelector('[data-action=settings]').click()); await p.waitForSelector('#mode-switch');
    ok('Umschalter steht auf Experte', await p.getAttribute('[data-mode=expert]', 'aria-pressed') === 'true'); await pic(p, 'modus-einstellungen');
    await p.click('[data-mode=normal]');
    ok('Wirkt sofort', await L.bis(async () => !(await p.locator('.goals').count()) && (await read(p)).settings.expert === false && await p.getAttribute('[data-mode=normal]', 'aria-pressed') === 'true'));
    ok('Alle Einstellungen bleiben', await p.locator('#s-levers').count() === 1 && await p.locator('#s-prov').count() === 1 && await p.locator('[data-action=check-quota]').count() === 1);
    await p.reload(); await p.waitForSelector('.day'); ok('Bleibt nach Neustart', !(await p.locator('.goals').count()) && /ca\. \d+ Min/.test(await p.innerText('.goal-line'))); await pic(p, 'modus-plan-normal');
    noErrors(errs); await done();
  },
  async neu() {
    const { page: p, errs, done } = await L.open();
    await p.waitForSelector('[data-action=welcome-done]'); await p.click('[data-action=welcome-done][data-next=plans]'); await p.click('[data-action=plan-show][data-id=gk3]');
    ok('Neue Nutzer: Startplan ohne Zielauswahl', !(await p.locator('.goals').count()) && await p.locator('[data-action=plan-take]').count() === 1); await p.click('[data-action=plan-take]');
    ok('Plan läuft mit Hypertrophie', await L.bis(async () => { const s = await read(p); return s.settings.expert === false && s.days.mo.goal === 'hyp' && s.days.mo.items[0].warm > 0; }));
    noErrors(errs); await done();
  },
  // Bearbeiten im Normalmodus lässt Aufwärmsätze, Supersatz und Ziel stehen
  async bearbeiten() {
    const { page: p, errs, done } = await L.open({ state: S({ expert: false }) });
    for (const id of ['a', 'b']) {
      await p.click(`[data-action=edit-item][data-uid=${id}]`); await p.waitForSelector('#f-weight');
      ok(`Ohne Aufwärmsätze und Supersatz (${id})`, !(await p.locator('#f-warm, #f-ss').count()));
      await p.fill('#f-weight', '65'); await p.click('[data-action=save-item]');
    }
    const day = (await read(p)).days[L.tk], [a, b, c] = day.items;
    ok('Werte bleiben erhalten', a.weight === 65 && a.warm === 2 && b.ss && b.ss === c.ss && day.goal === 'hyp', JSON.stringify(day));
    await p.click('[data-action=start]'); await p.waitForSelector('.wo-ex'); ok('Aufwärmsatz kommt trotzdem', /Aufwärmsatz/i.test(await p.innerText('.wo-ex')));
    await p.click('[data-action=warm-skip]'); await p.waitForSelector('#wo-reps'); ok('Keine Fachwerte im Training', !(await p.locator('.goal-hint').count())); await pic(p, 'modus-training-normal');
    noErrors(errs); await done();
  },
  async seiten() {
    for (const expert of [false, true]) {
      const { page: p, errs, done } = await L.open({ state: S({ expert }), hash: '#balance', scale: true }), name = expert ? 'Experte' : 'Normal', want = expert ? 1 : 0;
      await L.aufklappen(p); const text = await p.innerText('main');
      ok(`${name}: Balance`, /Sätze pro Muskelgruppe/i.test(text) === expert && /Grundmuster/i.test(text) === expert && await p.locator('.score-plate').count() === want && /Fehlt/i.test(text) && await p.locator('.mus').count() === 17); await pic(p, `modus-balance-${name}`);
      await p.click('nav [data-tab=plan]'); await p.click('.ex-row[data-uid=a] img'); await p.waitForSelector('.modal .m3d');
      ok(`${name}: Übungsseite`, /Nervensystem/.test(await p.innerText('.modal')) === expert && await p.locator('.modal .lever-bar').count() === want && await p.locator('[data-sec=video]').count() === want && await p.locator('.safety').count() === 1);
      await p.click('[data-sec=muskeln] > summary'); ok(`${name}: Muskeln`, await p.locator('.anat .bm').count() === 1 && await p.locator('.anat-list').count() === want);
      await p.click('.anat-side .pill >> nth=0'); ok(`${name}: Muskel antippen`, await p.locator('.anat-side .pill.sel').count() === 1); await pic(p, `modus-muskeln-${name}`);
      noErrors(errs); await done();
    }
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => { bad++; console.log('FEHLER', k, e.message.slice(0, 500)); }).then(() => process.exit(bad ? 1 : 0));

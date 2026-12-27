// Übungen nach Muskel finden: an der Figur antippen, Isolation zuerst, Muskelanteile im Expertenmodus, Filter im Plan, Link aus der Balance
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const noErrors = errs => ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED|Access is denied/.test(e)).length, errs.join());
const click = (p, selector) => p.evaluate(s => document.querySelector(s).click(), selector);
// Öffnet die Muskelsuche und wartet, bis die Figur gemalt ist
const openFinder = async p => { await p.click('[data-tab=library]'); await p.click('.find-muscle'); await p.waitForSelector('.pick-fig[data-view=back][data-painted]'); };
// Tippt auf eine Stelle der Figur (Anteil von Breite und Höhe) und liefert den gewählten Muskel
const tap = async (p, view, x, y) => { await click(p, '[data-action=finder-pick][data-m=shin]'); const b = await p.locator(`.pick-fig[data-view=${view}]`).boundingBox(); await p.mouse.click(b.x + b.width * x, b.y + b.height * y); await L.bis(async () => await p.getAttribute('#finder-go', 'data-m') !== 'shin', 3000); return p.getAttribute('#finder-go', 'data-m'); };
const T = {
  async figur() {
    const { page: p, errs, done } = await L.open({ state: L.st({ favs: [], settings: { expert: false } }) });
    await openFinder(p); ok('Erst wählen', await p.isDisabled('#finder-go'));
    const spots = [['back', 0.26, 0.23, 'reardelt'], ['back', 0.5, 0.2, 'upperback'], ['back', 0.47, 0.42, 'lowerback'], ['back', 0.38, 0.52, 'glutes'], ['front', 0.4, 0.27, 'chest'], ['front', 0.5, 0.4, 'abs'], ['front', 0.36, 0.6, 'quads']];
    for (const [view, x, y, muscle] of spots) { const hit = await tap(p, view, x, y); ok(`Tippen trifft ${muscle}`, hit === muscle, hit); }
    ok('Neben der Figur passiert nichts', await tap(p, 'front', 0.03, 0.95) === 'shin');
    await tap(p, 'back', 0.26, 0.23); ok('Ohne Fachnamen im Normalmodus', await p.innerText('#finder-latin') === '');
    await p.click('#finder-go'); await p.waitForSelector('.mus-head');
    const heads = await p.locator('.lib-h').allInnerTexts(); ok('Isolation zuerst', /^isolation · \d/i.test(heads[0]) && !(await p.isVisible('.modal')), heads.join());
    ok('Nur Übungen für den Muskel', (await p.locator('.lib-item .s').allInnerTexts()).every(t => t.includes('Hintere Schulter')) && await p.locator('.lib-item').count() > 4);
    ok('Muskel in der Leiste gewählt', await p.innerText('.chips.subs .on') === 'Hintere Schulter' && !(await p.locator('[data-action=lib-part]').count()));
    await click(p, '[data-m=""][data-action=lib-m]'); ok('Wieder alle Muskeln', !(await p.locator('.mus-head').count()));
    noErrors(errs); await done();
  },
  async experte() {
    const { page: p, errs, done } = await L.open({ state: L.st({ settings: { expert: true } }) });
    await openFinder(p); await p.click('[data-action=finder-pick][data-m=triceps]'); ok('Fachname', /triceps brachii/.test(await p.innerText('#finder-latin')));
    await p.click('#finder-go'); await p.waitForSelector('[data-action=lib-part]'); const all = await p.locator('.lib-item').count();
    await p.click('[data-action=lib-part] >> nth=0'); const part = await p.locator('.lib-item').count(); ok('Langer Kopf: weniger Übungen und eine Erklärung', part > 0 && part < all && /Caput longum/.test(await p.innerText('.mus-head')) && /Schulterblatt/.test(await p.innerText('.mus-head')), `${part}/${all}`);
    await p.click('[data-action=lib-part] >> nth=0'); ok('Nochmal tippen zeigt alle', await p.locator('.lib-item').count() === all);
    noErrors(errs); await done();
  },
  async plan() {
    const { page: p, errs, done } = await L.open({ state: L.st() });
    await click(p, `[data-action=add-ex][data-day=${L.tk}]`); await p.waitForSelector('[data-pick-muscle=forearms]'); await click(p, '[data-pick-muscle=forearms]');
    ok('Im Plan nach Muskel filtern', /^isolation/i.test(await p.innerText('#pick-list .lib-h >> nth=0')) && await p.locator('#pick-list [data-id=wrist_curl]').count() === 1);
    await click(p, '#pick-list [data-id=wrist_curl]'); ok('Eingetragen', await L.bis(() => p.evaluate(d => JSON.parse(localStorage.getItem('fitnessapp.v1')).days[d].items.some(i => i.exId === 'wrist_curl'), L.tk)));
    await click(p, '[data-action=swap-item], [data-action=edit-item]'); await p.waitForSelector('.modal'); await click(p, '.modal [data-action=swap-item]'); await p.waitForSelector('#pick-list .lib-h'); ok('Beim Tauschen zuerst der Ersatz', /passt/i.test(await p.innerText('#pick-list .lib-h >> nth=0')));
    await click(p, '[data-action=close]'); await p.click('[data-tab=balance]'); await L.aufklappen(p); await click(p, '.mus[data-m=calves]'); await p.click('.modal [data-action=muscle-list]'); await p.waitForSelector('.mus-head'); ok('Von der Balance zu allen Übungen', /Waden/i.test(await p.innerText('.mus-head')));
    noErrors(errs); await done();
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => { bad++; console.log('FEHLER', k, e.message.slice(0, 500)); }).then(() => process.exit(bad ? 1 : 0));

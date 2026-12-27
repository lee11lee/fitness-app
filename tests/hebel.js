// Last- und Kraftarm: nur mit Häkchen in den Einstellungen, Gewicht aus dem Plan, Wahl bleibt gemerkt
const L = require('./lib');
(async () => {
  let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x); };
  const st = L.st({ profile: { weight: '80' } }); st.days[L.tk].items.push(L.it('back_squat', 'q', 3, '8', 100));
  const a = await L.open({ state: st }), p = a.page;
  const open = async id => { await p.evaluate(() => document.querySelector('[data-action=close]')?.click()); await p.click('[data-tab=library]'); await p.waitForSelector('.lib-item'); await p.evaluate(i => document.querySelector(`.lib-item[data-id="${i}"]`).click(), id); };
  const ready = () => L.bis(() => p.evaluate(() => !!document.querySelector('.m3d-stage canvas')));
  await open('db_curl');
  ok('ohne Häkchen kein Knopf', await ready() && !await p.$('[data-m3d-lever]') && !await p.$('.lever'));
  await p.evaluate(() => { document.querySelector('[data-action=close]').click(); document.querySelector('[data-action=settings]').click(); });
  await p.locator('#s-levers').check();
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')).settings);
  ok('Einstellung gespeichert', await L.bis(async () => (await saved()).levers === true));
  await open('back_squat');
  ok('Kurve ohne Zahlen', await L.bis(async () => /Am schwersten, wenn der Muskel lang ist/.test(await p.textContent('.lv-where'))) && await p.isHidden('.lv-nums') && !/\d/.test(await p.textContent('.lever')) && /Lastarm.*Kraftarm.*Muskelzug/.test(await p.textContent('.lv-key')) && await p.textContent('.lv-layer') === 'Lupe: Knie', await p.textContent('.lever'));
  if (process.env.BILD) { await p.waitForTimeout(700); await p.locator('.m3d').screenshot({ path: process.env.BILD + '-kurve.png' }); }
  await p.evaluate(() => { document.querySelector('[data-action=close]').click(); document.querySelector('[data-action=settings]').click(); });
  await p.locator('#s-levernums').check(); await L.bis(async () => (await saved()).leverNums === true);
  await open('back_squat');
  const nums = () => p.evaluate(() => [...document.querySelectorAll('.lv-nums b')].map(b => b.textContent).join(' '));
  ok('Hebel erscheinen', await L.bis(async () => /cm .* Nm/.test(await nums())), await nums());
  const seek = t => p.evaluate(t => { const r = document.querySelector('.lv-plot input'); r.value = t; r.dispatchEvent(new Event('input')); }, t);
  await seek(0);
  ok('Knie unten', await L.bis(async () => /^15 cm 3,2 cm 126 Nm$/.test(await nums())), await nums());
  ok('Gewicht aus Plan und Profil', /100 kg auf der Stange und 80 kg/.test(await p.textContent('.lv-say')), await p.textContent('.lv-say'));
  await p.click('.lv-joints [data-j="1"]');
  ok('Hüfte unten', await L.bis(async () => /^23 cm 3,3 cm 173 Nm$/.test(await nums())), await nums());
  ok('nicht zu breit', await p.evaluate(() => document.getElementById('scroll').scrollWidth <= innerWidth));
  if (process.env.BILD) await p.screenshot({ path: process.env.BILD + '-kniebeuge.png' });
  await p.click('[data-m3d-lever]');
  ok('Ausblenden wird gemerkt', await p.isHidden('.lever') && await p.isHidden('.lv-layer') && (await saved()).leversHidden === true);
  // Vollbild: füllt den Bildschirm, Mausrad und Doppeltippen zoomen, Escape schließt nur das Vollbild
  const box = () => p.evaluate(() => { const b = document.querySelector('.m3d').getBoundingClientRect(); return b.width === innerWidth && b.height >= innerHeight; });
  await p.click('[data-m3d-full]');
  ok('Vollbild an', await box() && await p.getAttribute('[data-m3d-full]', 'aria-label') === 'Vollbild schließen' && await p.evaluate(() => document.querySelector('.m3d-stage').clientHeight > innerHeight * 0.65));
  if (process.env.BILD) { await p.click('[data-m3d-lever]'); await p.waitForTimeout(1500); await p.screenshot({ path: process.env.BILD + '-voll.png' }); }
  const c = await p.locator('.m3d-stage').boundingBox(); await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
  if (process.env.BILD) { await p.mouse.dblclick(c.x + c.width / 2, c.y + c.height / 2); await p.waitForTimeout(700); await p.screenshot({ path: process.env.BILD + '-zoom.png' }); await p.click('[data-m3d-lever]'); }
  await p.keyboard.press('Escape');
  ok('Escape schließt nur das Vollbild', !await box() && await p.isVisible('.m3d'));
  await open('lateral_raise');
  ok('bleibt ausgeblendet', await L.bis(() => p.isVisible('[data-m3d-lever]')) && await p.isHidden('.lever'));
  await p.click('[data-m3d-lever]'); await seek(1000);
  ok('Seitheben oben', await L.bis(async () => /^57 cm 2,9 cm 3\d Nm$/.test(await nums())), await nums());
  if (process.env.BILD) { await p.screenshot({ path: process.env.BILD + '-seitheben.png' }); await open('db_curl'); await L.bis(async () => /cm/.test(await nums())); await seek(280); await p.waitForTimeout(700); await p.screenshot({ path: process.env.BILD + '-curl.png' }); await p.click('[data-m3d-info]'); await p.waitForTimeout(300); await p.screenshot({ path: process.env.BILD + '-info.png' }); }
  await open('pushup');
  ok('Liegestütz mit Körpergewicht', await L.bis(async () => /mit 80 kg Körpergewicht/.test(await p.textContent('.lv-say')) && /cm .* Nm/.test(await nums())), await p.textContent('.lv-say'));
  if (process.env.BILD) { await seek(0); await p.waitForTimeout(700); await p.screenshot({ path: process.env.BILD + '-liegestuetz.png' }); }
  await open('yoga_tree');
  ok('Übung ohne Hebel hat keinen Knopf', await ready() && !await p.$('[data-m3d-lever]'));
  const e = a.errs.filter(e => (/^PE/.test(e) && !/Access is denied/.test(e)) || /Shader|Hebel/.test(e)); ok('keine Fehler', !e.length, e.join());
  await a.done(); console.log(bad ? `${bad} FEHLER` : 'ALLES OK'); process.exit(bad ? 1 : 0);
})();

// Die vier Designs: Auswahl in den Einstellungen, eigene Bilder und Farben, Start ohne Aufblitzen, und nichts ragt über den Rand
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const pic = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : 0);
const noErrors = errs => ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED|Access is denied/.test(e)).length, errs.join());
const click = (p, selector) => p.evaluate(s => document.querySelector(s).click(), selector);
const background = p => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
const thumbs = p => p.evaluate(() => [...document.querySelectorAll('.ex-row img')].map(img => img.getAttribute('src')));
const OLD = 'rgb(28, 28, 30)', NEW = 'rgb(39, 44, 56)';
const T = {
  // Von allein bleibt alles beim Alten. Umschalten wirkt sofort, ändert keine Daten und gilt nach dem Neustart weiter
  async umschalten() {
    const { page: p, errs, done } = await L.open({ state: L.st(), scale: true });
    ok('Vorher Design 1', await background(p) === OLD && (await thumbs(p)).every(src => /^img\/thumb\/.*\.jpg$/.test(src)) && !(await p.locator('.day-fig').count()));
    const before = await p.evaluate(() => localStorage.getItem('fitnessapp.v1'));
    await click(p, '[data-action=settings]'); await p.waitForSelector('[data-action=design]');
    ok('Umschalter steht auf Design 1', await p.getAttribute('[data-action=design][data-n="1"]', 'aria-pressed') === 'true');
    await click(p, '[data-action=design][data-n="2"]');
    ok('Wirkt sofort', await L.bis(async () => await background(p) === NEW && await p.getAttribute('[data-action=design][data-n="2"]', 'aria-pressed') === 'true')); await pic(p, 'design-einstellungen');
    ok('Bilder auf der Bühne', await L.bis(async () => (await thumbs(p)).length && (await thumbs(p)).every(src => /^img\/nacht\/.*\.webp$/.test(src))));
    ok('Plan und Verlauf unverändert', await p.evaluate(() => localStorage.getItem('fitnessapp.v1')) === before);
    await p.reload(); await p.waitForSelector('.day.today .day-fig');
    ok('Gilt nach dem Neustart', await background(p) === NEW && await p.getAttribute('meta[name=theme-color]', 'content') === '#272C38'); await pic(p, 'design-plan');
    await click(p, '[data-action=settings]'); await p.waitForSelector('[data-action=design]');
    for (const [n, name, color, hasFigure] of [['3', 'Mint', 'rgb(195, 214, 210)', true], ['4', 'Taubenblau', 'rgb(70, 89, 102)', false]]) {
      await click(p, `[data-action=design][data-n="${n}"]`);
      ok(`${name}: Farbe, Bilder, Aufbau`, await L.bis(async () => await background(p) === color && (await thumbs(p)).every(src => /^img\/nacht\//.test(src)) && !!(await p.locator('.day-fig').count()) === hasFigure && !!(await p.locator('.modal > section').count()) === hasFigure)); await pic(p, `design-${n}-einstellungen`);
    }
    await p.reload(); await p.waitForSelector('.day.today'); ok('Taubenblau gilt nach dem Neustart', await background(p) === 'rgb(70, 89, 102)');
    await click(p, '[data-action=settings]'); await p.waitForSelector('[data-action=design]'); await click(p, '[data-action=design][data-n="1"]');
    ok('Zurück zu Design 1', await L.bis(async () => await background(p) === OLD && !(await p.locator('.day-fig, .modal > section').count())));
    noErrors(errs); await done();
  },
  // Jeder Reiter und die größten Fenster bei schmalem Handy
  seiten2: () => pages('2'), seiten3: () => pages('3'), seiten4: () => pages('4'),
};
// Geht in einem Design durch alle Reiter und große Fenster
async function pages(design) {
  const { page: p, errs, done } = await L.open({ state: L.st(), ctx: { viewport: { width: 320, height: 640 } } });
  await p.evaluate(n => localStorage.setItem('fitnessapp.design', n), design); await p.reload(); await p.waitForSelector('.day.today .ex-row img');
  const fits = async name => { const over = await p.evaluate(() => { const s = document.querySelector('#scroll'); return s.scrollWidth - s.clientWidth; }); ok(`Design ${design}, ${name}: passt in die Breite`, over <= 0, String(over)); await pic(p, `design-${design}-${name}`); };
  for (const tab of ['plan', 'library', 'workout', 'balance', 'chat']) { await click(p, `nav [data-tab=${tab}]`); await L.bis(() => p.evaluate(t => document.querySelector(`nav [data-tab=${t}]`).classList.contains('active'), tab)); await fits(tab); }
  await click(p, 'nav [data-tab=plan]'); await click(p, '[data-action=settings]'); await p.waitForSelector('.modal h3'); await fits('einstellungen');
  if (design !== '4') ok('Jede Überschrift hat ihre Fläche', await p.evaluate(() => document.querySelectorAll('.modal > section > h3').length > 5 && !document.querySelector('.modal > h3'))); await click(p, '[data-action=close]');
  await click(p, '.day.today .ex-row img'); await p.waitForSelector('.modal .m3d canvas'); await fits('uebung');
  noErrors(errs); await done();
}
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => { bad++; console.log('FEHLER', k, e.message.slice(0, 500)); }).then(() => process.exit(bad ? 1 : 0));

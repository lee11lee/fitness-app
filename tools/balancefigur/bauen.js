// Figur für die Balance-Seite bauen: node tools/balancefigur/bauen.js [Zielordner]. Ohne Angabe nach img/balance/
// Nötig, wenn sich das 3D-Modell, die Farben der Stufen (js/ui/balance-figure.js) oder die Muskeln in TARGET (js/analysis.js) ändern
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { serve } = require('../../tests/lib.js');

(async () => {
  const out = process.argv[2] || path.join(__dirname, '../../img/balance');
  fs.mkdirSync(out, { recursive: true });
  const server = await serve();
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  page.on('pageerror', e => console.log('Fehler', e.message));
  page.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 900)));
  await page.goto(`http://localhost:${server.address().port}/tools/balancefigur/index.html`);
  await page.waitForFunction('window.done', { timeout: 60000 });
  // Speichert ein Bild, das die Seite als Daten-Adresse liefert
  const save = (name, data) => fs.writeFileSync(`${out}/${name}.webp`, Buffer.from(data.split(',')[1], 'base64'));
  for (const view of ['front', 'back']) {
    for (const level of ['ok', 'low', 'missing']) save(`${view}-${level}`, await page.evaluate(([v, l]) => window.figure(v, l), [view, level]));
    save(`${view}-masks`, await page.evaluate(v => window.masks(v), view));
  }
  await browser.close();
  server.close();
})();

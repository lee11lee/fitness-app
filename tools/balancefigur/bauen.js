// Stehende Figur bauen: node tools/balancefigur/bauen.js [balance|muskeln]. Ohne Angabe beide, nach img/balance/ und img/muskeln/
// Nötig, wenn sich das 3D-Modell, die Farben (js/ui/balance-figure.js, js/ui/muscle-figure.js) oder die Muskeln in TARGET (js/analysis.js) und MUSCLES (js/exercises.js) ändern
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { serve } = require('../../tests/lib.js');

(async () => {
  const server = await serve();
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  page.on('pageerror', e => console.log('Fehler', e.message));
  page.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 900)));
  await page.goto(`http://localhost:${server.address().port}/tools/balancefigur/index.html`);
  await page.waitForFunction('window.done', { timeout: 60000 });
  const colorNames = await page.evaluate('colorNames');
  for (const set of process.argv[2] ? [process.argv[2]] : Object.keys(colorNames)) {
    const out = path.join(__dirname, '../../img', set);
    fs.mkdirSync(out, { recursive: true });
    // Speichert ein Bild, das die Seite als Daten-Adresse liefert
    const save = (name, data) => fs.writeFileSync(`${out}/${name}.webp`, Buffer.from(data.split(',')[1], 'base64'));
    for (const view of ['front', 'back']) {
      for (const color of colorNames[set]) save(`${view}-${color}`, await page.evaluate(args => window.figure(...args), [set, view, color]));
      save(`${view}-masks`, await page.evaluate(args => window.masks(...args), [set, view]));
    }
  }
  await browser.close();
  server.close();
})();

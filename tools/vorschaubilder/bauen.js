// Vorschaubilder für Design 2 bauen: node tools/vorschaubilder/bauen.js [id,id…] [Zielordner]
// Ohne Angaben alle nach img/nacht/. Neue Übung: Blick in ansichten.js ergänzen und ihr Bild bauen.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { serve } = require('../../tests/lib.js');

(async () => {
  const [list, out = path.join(__dirname, '../../img/nacht')] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const server = await serve();
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  let queue = list && list.split(',');
  await Promise.all([0, 1, 2].map(async () => {
    const page = await browser.newPage();
    page.on('pageerror', e => console.log('Fehler', e.message));
    await page.goto(`http://localhost:${server.address().port}/tools/vorschaubilder/index.html`);
    await page.waitForFunction('window.done', { timeout: 60000 });
    queue ||= await page.evaluate('ids');
    for (let id; (id = queue.shift());) {
      const data = await page.evaluate(name => window.shot(name), id).catch(e => console.log(id, e.message.slice(0, 300)));
      if (data) fs.writeFileSync(`${out}/${id}.webp`, Buffer.from(data.split(',')[1], 'base64'));
    }
    const errors = await page.evaluate('errs');
    if (errors.length) console.log(errors[0]);
  }));
  await browser.close();
  server.close();
})();

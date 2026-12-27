// Vorschaubilder der Sportarten bauen: node tools/sportbilder/bauen.js [id,id…] [Zielordner] [Blickwinkel,Höhe]
// Ohne Angaben alle nach img/sport/. Für Design 2 mit DESIGN=2 davor, dann nach img/nacht/sport/. Neue Sportart in js/sports.js: Haltung in posen.js ergänzen und ihr Bild bauen.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const { serve } = require('../../tests/lib.js');
(async () => {
  const [list, out = path.join(__dirname, process.env.DESIGN === '2' ? '../../img/nacht/sport' : '../../img/sport'), view] = process.argv.slice(2), srv = await serve(), b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  fs.mkdirSync(out, { recursive: true }); let L, n = 0;
  await Promise.all([0, 1, 2].map(async () => {
    const p = await b.newPage(); p.on('pageerror', e => console.log('Fehler', e.message)); await p.goto(`http://localhost:${srv.address().port}/tools/sportbilder/index.html`); await p.waitForFunction('window.done', { timeout: 60000 }); await p.evaluate(design => { document.documentElement.dataset.design = design; }, process.env.DESIGN || '1');
    if (!L) { L = list ? list.split(',') : await p.evaluate('ids'); const f = await p.evaluate('fehlt'); if (f.length) console.log('Ohne Haltung:', f.join()); }
    while (n < L.length) { const id = L[n++]; try { const r = await p.evaluate(([i, v]) => shot(i, v), [id, view?.split(',').map(Number)]); fs.writeFileSync(`${out}/${id}.jpg`, Buffer.from(r.split(',')[1], 'base64')); } catch (e) { console.log(id, e.message.slice(0, 300)); } }
    const e = await p.evaluate('errs'); if (e.length) console.log(e[0]);
  }));
  await b.close(); srv.close();
})();

// Startet alle Tests, höchstens zwei gleichzeitig (GitHub hat wenige Kerne), mit JOBS=3 mehr. Der längste steht vorn.
const { spawn } = require('child_process');
const files = ['planung.js', 'statisch.mjs', 'ablauf.js', 'training.js', 'kurz.js', 'offline.js', 'sport.js', 'stimme.js', 'hebel.js', 'modus.js', 'testplan.js', 'uebungen.js', 'ziele.js'];
const run = f => new Promise(done => { let out = ''; const p = spawn(process.execPath, [f], { cwd: __dirname }); for (const s of [p.stdout, p.stderr]) s.on('data', d => { out += d; }); const stop = setTimeout(() => p.kill(), 360000); p.on('close', code => { clearTimeout(stop); done({ code, out }); }); });
files.push('filmen.js'); // Demo, liegt getrennt von der App in demo/filmen
(async () => {
  const queue = [...files], failed = [];
  const worker = async () => { for (let f; (f = queue.shift());) { const t = Date.now(), r = await run(f); console.log(`${r.code ? 'FEHLER' : 'ok    '} ${f} (${Math.round((Date.now() - t) / 1000)} s)`); if (r.code) { console.log(r.out); failed.push(f); } } };
  await Promise.all(Array.from({ length: +process.env.JOBS || 2 }, worker));
  if (failed.length) console.log('Fehlgeschlagen:', failed.join(', '));
  process.exit(failed.length ? 1 : 0);
})();

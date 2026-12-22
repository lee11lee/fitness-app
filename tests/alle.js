// Startet alle Tests, höchstens zwei gleichzeitig (GitHub hat wenige Kerne).
const { spawn } = require('child_process');
const files = ['statisch.mjs', 'ablauf.js', 'training.js', 'sport.js', 'planung.js', 'offline.js', 'uebungen.js'];
const run = f => new Promise(done => { let out = ''; const p = spawn(process.execPath, [f], { cwd: __dirname }); for (const s of [p.stdout, p.stderr]) s.on('data', d => { out += d; }); const stop = setTimeout(() => p.kill(), 180000); p.on('close', code => { clearTimeout(stop); done({ code, out }); }); });
(async () => {
  const queue = [...files], failed = [];
  const worker = async () => { for (let f; (f = queue.shift());) { const t = Date.now(), r = await run(f); console.log(`${r.code ? 'FEHLER' : 'ok    '} ${f} (${Math.round((Date.now() - t) / 1000)} s)`); if (r.code) { console.log(r.out); failed.push(f); } } };
  await Promise.all([worker(), worker()]);
  if (failed.length) console.log('Fehlgeschlagen:', failed.join(', '));
  process.exit(failed.length ? 1 : 0);
})();

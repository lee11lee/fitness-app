// Startet alle Tests, höchstens zwei gleichzeitig (GitHub hat wenige Kerne), mit JOBS=3 mehr. Der längste steht vorn.
// Mit TEIL=2/4 läuft nur das zweite von vier Vierteln: So verteilt GitHub die Tests auf vier Rechner (.github/workflows/tests.yml).
const { spawn } = require('child_process');
// Datei und ungefähre Sekunden bei GitHub, danach werden die Rechner gleichmäßig gefüllt
const SECONDS = { 'planung.js': 115, 'statisch.mjs': 5, 'logik.mjs': 3, 'kurz.js': 89, 'training.js': 73, 'hebel.js': 71, 'gefuehrt.js': 40, 'ablauf.js': 52, 'uebungen.js': 28, 'stimme.js': 26, 'offline.js': 16, 'modus.js': 15, 'design.js': 12, 'seiten.js': 15, 'vollbild.js': 15, 'sport.js': 9, 'coach-wochen.js': 8, 'balance.js': 6, 'entwicklung.js': 8, 'erholung.js': 8, 'muskelsuche.js': 10, 'planer.js': 12, 'ziele.js': 5, 'testplan.js': 4, 'schichten.js': 12, 'siri.js': 6, 'siri-anleitung.js': 25, 'reihenfolge.js': 25, 'ton.js': 20 };
const [part, parts] = (process.env.TEIL || '1/1').split('/').map(Number);
if (!(part >= 1 && part <= parts)) throw new Error('TEIL muss wie 2/4 aussehen');
// Dateien für diesen Rechner: planung.js bekommt jeder (und davon nur seine Testfälle), alle anderen gehen an den, der am wenigsten zu tun hat
const pickFiles = () => {
  const rest = Object.entries(SECONDS).filter(([file]) => file !== 'planung.js'), machines = Array.from({ length: parts }, () => ({ load: 0, files: ['planung.js'] }));
  for (const [file, seconds] of rest.sort((a, b) => b[1] - a[1])) { const m = machines.reduce((a, b) => b.load < a.load ? b : a); m.load += seconds; m.files.push(file); }
  return machines[part - 1].files;
};
const files = pickFiles();
// Startet eine Testdatei und sammelt ihre Ausgabe, nach sechs Minuten wird abgebrochen
const run = f => new Promise(done => { let out = ''; const p = spawn(process.execPath, [f], { cwd: __dirname, env: { ...process.env, TEIL: f === 'planung.js' ? `${part}/${parts}` : '1/1' } }); for (const s of [p.stdout, p.stderr]) s.on('data', d => { out += d; }); const stop = setTimeout(() => p.kill(), 360000); p.on('close', code => { clearTimeout(stop); done({ code, out }); }); });
(async () => {
  const queue = [...files], failed = [];
  const worker = async () => { for (let f; (f = queue.shift());) { const t = Date.now(), r = await run(f); console.log(`${r.code ? 'FEHLER' : 'ok    '} ${f} (${Math.round((Date.now() - t) / 1000)} s)`); if (r.code) { console.log(r.out); failed.push(f); } } };
  await Promise.all(Array.from({ length: +process.env.JOBS || 2 }, worker));
  if (failed.length) console.log('Fehlgeschlagen:', failed.join(', '));
  process.exit(failed.length ? 1 : 0);
})();

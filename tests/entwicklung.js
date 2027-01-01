// Entwicklung: Fazit, Balken, Übungen mit Steigerung, Expertenmodus, wenig Daten und schmales Handy in beiden Designs
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const pic = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : 0);
const noErrors = errs => ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED|Access is denied/.test(e)).length, errs.join());
const day = ago => { const d = new Date(); d.setDate(d.getDate() - ago); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let id = 0; const set = (ago, exId, reps, weight = 0, more) => ({ id: `s${id++}`, uid: 'x', day: 'mo', date: day(ago), exId, set: 1, reps: String(reps), weight, ...more });
// Zehn Wochen: Kniebeuge wird schwerer, Liegestütze mehr, Rudern gleich, Bankdrücken leichter. Davor weniger Trainings
const LOG = [...[69, 62, 48, 34].map(ago => set(ago, 'db_row', 10, 18)), ...[27, 20, 13, 6, 1].flatMap((ago, i) => [set(ago, 'goblet_squat', 10, 16 + 2 * i), set(ago, 'pushup', 8 + i), set(ago, 'db_row', 10, 18, { rpe: 9 - i }), set(ago, 'db_bench', 10, 24 - 2 * i), set(ago, 'yoga_child', 30, 0, { unit: 'Sek.' })])];
const state = (expert, log = LOG) => L.st({ log, sportLog: log.length > 5 ? [{ uid: 'b', id: 'boulder', min: 90, level: 2, date: day(4) }] : [], settings: { expert } });
const open = async o => { const a = await L.open({ hash: '#balance', scale: true, ...o }); await a.page.click('[data-action=bal-page][data-page=dev]'); await a.page.waitForSelector('.dev'); return a; };
const painted = p => L.bis(() => p.evaluate(() => [...document.querySelectorAll('.bal-fig')].every(c => c.dataset.painted)));
const T = {
  async normal() {
    const { page: p, errs, done } = await open({ state: state(false) }); await painted(p); const text = await p.innerText('.dev');
    ok('Fazit: stärker, mehr Tage als davor', /Du wirst stärker/i.test(text) && /Bei 2 von 4 Übungen/.test(text) && /an 6 Tagen aktiv/.test(text), text);
    const rows = await p.$$eval('.dev-ex', list => list.map(x => x.innerText.replace(/\s+/g, ' '))); ok('Übungen, größte Steigerung zuerst, ohne Dehnen', rows.length === 4 && /\+8 kg · Bestwert|\+4 Wdh\. · Bestwert/.test(rows[0]) && rows.some(r => /10 × 16 kg → 10 × 24 kg \+8 kg/.test(r)) && rows.some(r => /8 Wdh\. → 12 Wdh\. \+4 Wdh\./.test(r)) && /Gleich geblieben RPE 9 → 5/.test(rows[2]) && /−8 kg/.test(rows[3]), rows.join(' | '));
    ok('Überschrift', await p.textContent('#title') === 'Entwicklung', await p.textContent('#title'));
    ok('Vier Balken, letzter gewählt', await p.locator('.dev-bars >> nth=0 >> button').count() === 4 && /2 Trainings, 1 Tag nur Sport/.test(await p.innerText('.dev-bar-text')), await p.innerText('.dev-bar-text'));
    // Letzte sieben Tage: zweimal (Kniebeuge, Rudern 18, Bank) mal 10. je 58 kg, macht 1160 kg
    const volume = () => p.innerText('.dev-bar-text >> nth=1'); ok('Volumen in Gewicht', /: 1,2 t in 8 Sätzen, 100 % mehr als davor/.test(await volume()), await volume());
    await p.click('[data-action=dev-volume][data-on="1"]'); ok('Volumen in Sätzen', /in 8 Sätzen, 100 % mehr als davor/.test(await volume()), await volume());
    ok('Trainingsgewicht im Schnitt', /im Schnitt um \d+ % gestiegen/.test(text), text); await p.selectOption('#dev-exercise', 'db_bench'); ok('Kurve für gewählte Übung', await L.bis(async () => /10 × 16 kg/.test(await p.innerText('.curve-text')) && /24 kg[^]*16 kg/.test(await p.textContent('.curve svg'))), await p.textContent('.curve svg'));
    await p.click('.dev-bars button >> nth=0'); ok('Balken antippen', /1 Training$/.test(await p.innerText('.dev-bar-text')), await p.innerText('.dev-bar-text'));
    ok('Körper davor und jetzt', await p.locator('.dev .bal-fig').count() === 4 && /Mehr als davor/.test(text)); ok('Keine Fachwerte im Normalmodus', !/Genaue Werte/i.test(text)); await pic(p, 'entwicklung-normal');
    await p.click('[data-action=dev-range][data-n="2"]'); ok('Ein Jahr: 13 Balken', await p.locator('.dev-bars >> nth=0 >> button').count() === 13);
    await p.click('.dev-ex >> nth=0'); await p.waitForSelector('.modal .hist'); ok('Verlauf ohne Kurve', !(await p.locator('.modal .curve').count())); await p.click('.modal [data-action=close]');
    await p.click('.dev [data-action=rev-on]'); await p.click('[data-action=rev-off]'); ok('Aus dem Rückblick zurück zur Entwicklung', await p.locator('.dev').count() === 1);
    await p.click('[data-action=bal-page][data-page=""]'); ok('Zurück zur Balance', await p.textContent('#title') === 'Balance' && await p.locator('.bal-verdict').count() === 1 && !(await p.locator('.dev').count()));
    noErrors(errs); await done();
  },
  async experte() {
    const { page: p, errs, done } = await open({ state: state(true) }); await L.aufklappen(p); const text = await p.innerText('.dev');
    ok('Sätze pro Muskel', await p.locator('.dev .mus').count() === 17 && /von etwa 8/.test(text), text); await pic(p, 'entwicklung-experte');
    await p.click('.dev-ex[data-id=goblet_squat]'); await p.waitForSelector('.modal .curve'); ok('Maximalkraft geschätzt', /ca\. 32 kg/i.test((await p.innerText('.modal')).replace(/\s+/g, ' ')));
    await p.click('.modal .curve rect >> nth=0'); ok('Punkt antippen', /: 10 × 16 kg/.test(await p.innerText('.modal .curve-text')) && await p.locator('.modal .curve circle.on').count() === 1); await pic(p, 'entwicklung-kurve');
    noErrors(errs); await done();
  },
  // Am Anfang gibt es kaum Daten: nichts, ein Training, nur sehr alte Einträge
  async wenig() {
    for (const [name, log, want] of [['leer', [], /Hier wächst deine Übersicht/i], ['ein Training', [set(1, 'pushup', 8)], /Der Anfang ist gemacht[^]*an 1 Tag aktiv\./i], ['Pause', [set(80, 'pushup', 8)], /Gerade ist Pause/i]]) {
      const { page: p, errs, done } = await open({ state: state(false, log) }); const text = await p.innerText('.dev'); ok(name, want.test(text) && !/NaN|undefined|Infinity/.test(text), text); noErrors(errs); await done();
    }
  },
  async schmal() {
    const { page: p, errs, done } = await L.open({ state: state(true), ctx: { viewport: { width: 320, height: 640 } }, hash: '#balance' });
    for (const n of ['1', '2', '3', '4']) {
      await p.evaluate(d => localStorage.setItem('fitnessapp.design', d), n); await p.reload(); await p.waitForSelector('[data-action=bal-page]'); await p.click('[data-action=bal-page][data-page=dev]'); await p.click('[data-action=dev-range][data-n="1"]'); await L.aufklappen(p);
      const over = () => p.evaluate(() => { const s = document.querySelector('#scroll'); return s.scrollWidth - s.clientWidth; }); ok(`Design ${n} passt in die Breite`, await over() <= 0); await p.click('.dev-ex >> nth=0'); await p.waitForSelector('.modal .curve'); ok(`Design ${n}: Verlauf passt`, await over() <= 0);
    }
    noErrors(errs); await done();
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => { bad++; console.log('FEHLER', k, e.message.slice(0, 500)); }).then(() => process.exit(bad ? 1 : 0));

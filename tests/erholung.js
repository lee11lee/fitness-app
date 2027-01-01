// Erholung: Figur und Worte, Hinweise zur Woche, Erholung an ruhige Tage legen, schmales Handy in beiden Designs
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const read = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const pic = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : 0);
const noErrors = errs => ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED|Access is denied/.test(e)).length, errs.join());
const day = ago => { const d = new Date(); d.setDate(d.getDate() - ago); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const painted = p => L.bis(() => p.evaluate(() => { const all = [...document.querySelectorAll('.bal-fig')]; return all.length && all.every(c => c.dataset.painted); }));
// Mittwoch: gestern Liegestütze und Bouldern gemacht, heute Kniebeuge und Rudern geplant, Freitag und Samstag zweimal Beine
const state = () => { const s = L.st({ log: [1, 2, 3, 4].map(n => ({ id: 'p' + n, uid: 'x', day: 'di', date: day(1), exId: 'pushup', set: n, reps: '10', weight: 0 })), sportLog: [{ uid: 'b', id: 'boulder', min: 60, level: 2, date: day(1) }] }); s.days.fr = { title: 'Beine', items: [L.it('goblet_squat', 'd', 4)] }; s.days.sa = { title: 'Beine 2', items: [L.it('leg_press', 'e', 4)] }; return s; };
const T = {
  async seite() {
    const { page: p, errs, done } = await L.open({ state: state(), hash: '#balance', scale: true }); await p.click('[data-action=bal-page][data-page=rest]'); await painted(p); await pic(p, 'erholung');
    const text = (await p.innerText('.recovery')).replace(/\s+/g, ' '); ok('Überschrift und müde Muskeln', await p.textContent('#title') === 'Erholung' && /\d+ von 17 Muskeln bereit/i.test(text) && /Ab morgen wieder bereit: [^.]*Brust/.test(text), text);
    ok('Hinweis: Beine an zwei Tagen hintereinander', /Am Freitag und am Samstag (ist|sind) [^.]*Oberschenkel[^.]* hart dran/.test(text), text);
    ok('Ruhige Tage zur Wahl, morgen zuerst', /^Morgen/i.test(await p.innerText('.recovery .offer-days')) && !/Heute/i.test(await p.innerText('.recovery .offer-days')), await p.innerText('.recovery .offer-days'));
    await p.click('[data-action=recover-add][data-id=walk]'); let s = await read(p); ok('Spazieren morgen eingetragen', s.days.do.sport.length === 1 && s.days.do.sport[0].id === 'walk' && s.days.do.sport[0].min === 30 && s.days.do.sport[0].level === 1 && await p.locator('.recovery .offer button:disabled').count() === 1 && /^Morgen/i.test(await p.innerText('.recovery .offer-days')), JSON.stringify(s.days.do));
    await p.click('.toast.undo button'); ok('Rückgängig', !(await read(p)).days.do.sport.length && !(await p.locator('.recovery .offer button:disabled').count()));
    await p.click('.recovery .offer-days button >> nth=2'); await p.click('[data-action=recover-add][data-id=walk]'); s = await read(p); ok('Nächste Woche, ohne sonst etwas anzulegen', Object.values(s.weeks).flatMap(w => Object.values(w)).filter(d => d.sport.length).length === 1 && Object.values(s.weeks).every(w => Object.values(w).every(d => !d.items.length)), JSON.stringify(s.weeks));
    await L.aufklappen(p); ok('Je Muskel mit Grund', /Bouldern/.test(await p.innerText('.mus[data-m=lats]')) && await p.locator('.mus').count() === 17); await pic(p, 'erholung-offen'); await p.click('.mus[data-m=lats]'); await p.waitForSelector('.modal'); await p.click('.modal [data-action=close]');
    await p.click('[data-action=bal-page][data-page=""]'); ok('Zurück zur Balance', await p.textContent('#title') === 'Balance' && await p.locator('.bal-cols').count() === 1); noErrors(errs); await done();
  },
  async leer() {
    const s = L.st(); for (const d of Object.values(s.days)) Object.assign(d, { title: 'Ruhetag', items: [] });
    const { page: p, errs, done } = await L.open({ state: s, hash: '#balance' }); await p.click('[data-action=bal-page][data-page=rest]'); const text = await p.innerText('.recovery'); ok('Ohne Daten: alles bereit, noch nichts geplant', /Alles bereit/i.test(text) && /Noch nichts Anstrengendes geplant/.test(text) && !/undefined|NaN/.test(text), text); noErrors(errs); await done();
  },
  async schmal() {
    const { page: p, errs, done } = await L.open({ state: state(), ctx: { viewport: { width: 320, height: 640 } }, hash: '#balance' });
    for (const n of ['1', '2', '3', '4']) {
      await p.evaluate(d => localStorage.setItem('fitnessapp.design', d), n); await p.reload(); await p.click('[data-action=bal-page][data-page=rest]'); await L.aufklappen(p); await painted(p); await pic(p, `erholung-schmal-${n}`);
      ok(`Design ${n} passt in die Breite`, await p.evaluate(() => { const s = document.querySelector('#scroll'); return s.scrollWidth <= s.clientWidth && [...document.querySelectorAll('.media-switch button')].every(b => b.scrollWidth <= b.clientWidth); }));
    }
    noErrors(errs); await done();
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => { bad++; console.log('FEHLER', k, e.message.slice(0, 500)); }).then(() => process.exit(bad ? 1 : 0));

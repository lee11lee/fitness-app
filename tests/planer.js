// Die App plant selbst: Woche planen, Tag umstellen (Zeit und Geräte), Begründungen in der Balance
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x); };
const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const pic = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : 0);
const noErrors = a => ok('keine Fehler', !a.errs.filter(e => !/ERR_FAILED|Access is denied/.test(e)).length, a.errs.join());
const ids = day => day.items.map(it => it.exId).join();
const open = state => L.open({ state, scale: !!process.env.SHOTS });
// Heute ist in den Tests immer Mittwoch
const plan = () => { const st = L.st({ profile: { level: 'Mittel', equipment: 'Fitnessstudio' } }); st.days.mi.items = [L.it('goblet_squat', 'a', 4, '8-12', 20), L.it('rdl', 'b', 3, '8-12', 40), L.it('db_bench', 'c', 3, '8-12', 14), L.it('lat_pulldown', 'd', 3, '8-12', 40), L.it('db_curl', 'e', 3, '10-15', 8)]; return st; };
const T = {
  async woche() {
    const st = L.st({ profile: { level: 'Mittel', equipment: 'Fitnessstudio', minutes: '45 Minuten' } }); st.days.mi = { title: 'Ruhetag', items: [], sport: [{ uid: 's1', id: 'boulder', min: 90, level: 2 }] };
    const a = await open(st), p = a.page;
    await p.click('[data-tab=plan]'); await pic(p, 'p-leer'); await p.click('[data-action=week-plan] >> nth=0'); await p.waitForSelector('.wp-days'); await pic(p, 'p-woche');
    ok('Vergangene Tage gesperrt', await p.locator('.wp-days button:disabled').count() === 2);
    ok('Zeit aus „Über dich“', /45/.test(await p.innerText('.wp-times .on')));
    const state = async key => (await p.innerText(`[data-action=wp-day][data-day=${key}]`)).replace(/\s+/g, ' ');
    const want = async (key, text) => { for (let n = 0; n < 3 && !(await state(key)).includes(text); n++) await p.click(`[data-action=wp-day][data-day=${key}]`); };
    for (const [key, text] of [['mi', 'Frei'], ['do', 'Mit Geräten'], ['fr', 'Frei'], ['sa', 'Ohne Geräte'], ['so', 'Frei']]) await want(key, text);
    const before = await p.innerText('.modal'); await p.click('[data-action=wp-other]'); ok('Andere Übungen', await p.innerText('.modal') !== before); await p.evaluate(() => document.querySelector('.modal')?.scrollTo(0, 500)); await pic(p, 'p-woche2');
    await p.click('[data-action=wp-take]'); const { days } = await S(p); await pic(p, 'p-plan');
    ok('Zwei Tage geplant, Rest frei', days.do.items.length >= 4 && days.sa.items.length >= 3 && !days.fr.items.length && !days.mi.items.length, JSON.stringify(days).slice(0, 300));
    ok('Sport bleibt', days.mi.sport.length === 1); ok('Ohne Geräte heißt ohne Gewicht', /^Ohne Geräte/.test(days.sa.title) && days.sa.items.every(it => !it.weight));
    await p.click('[data-action=undo-plan]'); ok('Rückgängig', !(await S(p)).days.do.items.length); noErrors(a); await a.done();
  },
  async behalten() { // Abgehaktes bleibt beim Neuplanen stehen
    const st = plan(); st.log = [{ date: L.heute, set: 1, reps: 8, weight: 20, exId: 'goblet_squat', day: 'mi', uid: 'a' }];
    const a = await open(st), p = a.page; await p.click('[data-tab=plan]'); await p.click('.plan-foot [data-action=week-plan]'); await p.click('[data-action=wp-take]');
    ok('Abgehaktes bleibt', (await S(p)).days.mi.items.some(it => it.uid === 'a')); noErrors(a); await a.done();
  },
  async umstellen() {
    const a = await open(plan()), p = a.page; await p.click('[data-tab=plan]');
    const adapt = async () => { await p.click('.goal-line [data-action=adapt][data-day=mi]'); await p.waitForSelector('.adapt-times'); };
    await adapt(); await p.click('[data-action=adapt-gear][data-on="1"]'); await pic(p, 'p-tag'); await p.click('[data-action=adapt-take]');
    let day = (await S(p)).days.mi; ok('Ohne Geräte', !/goblet_squat|rdl|db_|lat_/.test(ids(day)) && day.items.every(it => !it.weight) && day.items.length >= 4 && day.full.length === 5, ids(day)); await pic(p, 'p-tag2');
    await p.reload(); day = (await S(p)).days.mi; ok('Übersteht Neustart', day.fit.bare && day.full.length === 5);
    await adapt(); await p.click('[data-action=adapt-gear][data-on=""]'); await p.click('[data-action=adapt-time][data-min="20"]'); await p.click('[data-action=adapt-take]');
    day = (await S(p)).days.mi; ok('Kürzer mit Geräten', day.items.length < 5 && day.items.length > 1 && day.items[0].exId === 'goblet_squat' && day.items[0].weight === 20, ids(day));
    await adapt(); await p.click('[data-action=adapt-off]'); day = (await S(p)).days.mi;
    ok('Wieder wie geplant', ids(day) === 'goblet_squat,rdl,db_bench,lat_pulldown,db_curl' && day.items.map(it => `${it.sets}/${it.weight}`).join() === '4/20,3/40,3/14,3/40,3/8' && !day.full && !day.fit, JSON.stringify(day)); noErrors(a); await a.done();
  },
  async angefangen() { // geschaffte Sätze bleiben, auch beim Umstellen mitten im Training
    const st = plan(); st.log = [{ date: L.heute, set: 1, reps: 8, weight: 20, exId: 'goblet_squat', day: 'mi', uid: 'a' }];
    const a = await open(st), p = a.page; await p.click('[data-tab=plan]'); await p.click('.goal-line [data-action=adapt][data-day=mi]'); await p.click('[data-action=adapt-gear][data-on="1"]'); await p.click('[data-action=adapt-take]');
    const day = (await S(p)).days.mi; ok('Angefangene Übung bleibt', day.items[0].uid === 'a' && day.items.slice(1).every(it => !it.weight), ids(day));
    await p.click('.toast button, [data-action=undo]').catch(() => {}); ok('Rückgängig', await L.bis(async () => !(await S(p)).days.mi.fit)); noErrors(a); await a.done();
  },
  async balance() {
    const st = plan(); st.profile = { ...st.profile, pains: 'Knie', target: 'Erster Klimmzug' };
    const a = await open(st), p = a.page; await p.click('[data-tab=balance]'); await p.waitForSelector('.why');
    ok('Grund je Vorschlag', await p.locator('.why').count() >= 1 && (await p.locator('.why').allInnerTexts()).every(t => t.trim().endsWith('.'))); ok('Rücksicht auf Beschwerden', /Rücksicht genommen auf: Knie/.test(await p.innerText('#view, main'))); await p.locator('.why').first().scrollIntoViewIfNeeded(); await pic(p, 'p-balance'); noErrors(a); await a.done();
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => ok(k + ' lief nicht durch', false, String(e.stack).slice(0, 600))).then(() => process.exit(bad ? 1 : 0));

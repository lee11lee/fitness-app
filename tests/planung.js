// Begrüßung, Startpläne, Plan-Link, Aufwärmen, Supersatz, Steigerung, Rückblick, Sortieren, Einstellungen
const L = require('./lib'); const fs = require('fs');
const SHOT = process.env.SHOTS; // Ordner für Bilder, nur zum Anschauen
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x); };
const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const pe = a => a.errs.filter(e => (/^PE/.test(e) && !/Access is denied/.test(e)) || /Content Security/.test(e));
const shot = (p, n) => SHOT ? p.screenshot({ path: `${SHOT}/${n}.png` }) : null;
const wide = p => p.evaluate(() => { const s = document.getElementById('scroll'); return Math.max(document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth); });
const iso = n => { const d = new Date(Date.now() - n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const logs = (exId, n, reps, weight, sets, unit) => Array.from({ length: sets }, (_, i) => ({ date: iso(n), set: i + 1, reps, weight, exId, day: 'mo', uid: 'x', ...(unit && { unit }) }));
const T = {
  async start() {
    const a = await L.open(), p = a.page;
    ok('Begrüßung beim ersten Start', await L.bis(() => p.isVisible('text=Willkommen'))); await shot(p, 'willkommen');
    await p.click('[data-action=welcome-done][data-next=plans]'); await shot(p, 'plaene');
    await p.click('[data-action=plan-show][data-id=gk3]'); await shot(p, 'vorschau'); await p.click('[data-action=plan-take]');
    let s = await S(p); ok('Startplan übernommen', s.days.mo.items.length === 7 && s.days.fr.items.length === 7 && s.days.mo.items[0].exId === 'back_squat' && s.days.mo.items[0].warm === 2 && s.settings.welcomed && !s.undoPlan); await shot(p, 'plan');
    await p.reload(); await p.waitForTimeout(300); ok('Begrüßung nur einmal', !(await p.locator('.modal').count()));
    await p.click('.plan-foot [data-action=plans]'); await p.click('[data-action=plan-show][data-id=home]'); await p.click('[data-action=plan-take]');
    ok('Zweiter Plan mit Zurückholen', (await S(p)).days.mo.items[2].exId === 'pushup' && await p.isVisible('[data-action=undo-plan]')); await p.evaluate(() => document.getElementById('scroll').scrollTo(0, 0)); await shot(p, 'zurueckholen');
    await p.click('[data-action=undo-plan]'); s = await S(p); ok('Zurückgeholt', s.days.mo.items[0].exId === 'back_squat' && s.undoPlan === null);
    await p.click('[data-action=clear-plan]'); await p.click('[data-action=undo-plan]'); ok('Leeren rückgängig', (await S(p)).days.mo.items.length === 7);
    ok('keine Fehler (Start)', !pe(a).length, pe(a).join()); await a.done();
  },
  async link() {
    const st = L.st(); st.custom = [{ id: 'c_abc', name: 'Meine <b>Übung', steps: ['x'], primary: ['chest'], imageUrl: 'https://x/y.png', video: 'javascript:1' }]; st.days[L.tk].items.push({ ...L.it('c_abc', 'd', 3, '5', 40), note: 'geheim' }); st.days[L.tk].warmup = ['yoga_cat_cow'];
    const a = await L.open({ state: st }), p = a.page;
    const mk = async own => { await p.evaluate(() => { navigator.share = o => { window.SH = o.url; return Promise.resolve(); }; }); await p.click('[data-action=share-plan]'); if (own) await p.check('#pl-own'); await p.click('[data-action=share-plan-go]'); await p.waitForFunction(() => window.SH); return p.evaluate(() => { const u = window.SH; window.SH = null; return u; }); };
    const plain = await mk(false), own = await mk(true); console.log('     Linklänge', plain.length, own.length);
    const b = await L.open({ server: a.s, hash: plain.slice(plain.indexOf('#')) }), q = b.page; await q.waitForSelector('text=Geteilter Plan'); await shot(q, 'link');
    ok('Link zeigt Vorschau, übernimmt noch nichts', !Object.values((await S(q))?.days || {}).some(d => d.items.length) && !/geheim/.test(await q.innerText('.modal')) && !q.url().includes('plan='));
    await q.click('[data-action=plan-take]'); let s = await S(q);
    ok('Plan aus Link', s.days[L.tk].items.length === 4 && s.custom[0].name === 'Meine <b>Übung' && s.days[L.tk].items[3].weight === 0 && !s.days[L.tk].items[3].note && !s.custom[0].imageUrl && !s.custom[0].video && s.days[L.tk].warmup[0] === 'yoga_cat_cow', JSON.stringify(s.days[L.tk]));
    await q.click('.plan-foot [data-action=plans]'); await q.fill('#plan-link', 'schau mal ' + own); await q.click('[data-action=plan-open]'); await q.waitForSelector('text=Geteilter Plan'); await q.click('[data-action=plan-take]'); s = await S(q);
    ok('Eingefügter Link mit Gewichten', s.days[L.tk].items[3].weight === 40 && s.days[L.tk].items[3].note === 'geheim' && s.custom.length === 1);
    for (const bad of ['#plan=zAAAA', '#plan=j' + Buffer.from('{"d":{"mo":{"i":"x"}},"c":{"a":1}}').toString('base64url'), '#plan=j' + Buffer.from('null').toString('base64url')]) { await q.evaluate(h => { location.hash = h; }, bad); await q.waitForSelector('text=unvollständig oder kaputt'); await q.waitForTimeout(2300); }
    ok('kaputte Links: Hinweis', (await S(q)).days[L.tk].items.length === 4); ok('keine Fehler (Link)', !pe(a).length && !pe(b).length, pe(a).concat(pe(b)).join()); await b.b.close(); await a.done();
  },
  async warm() {
    const st = L.st(); st.days[L.tk].items = [{ ...L.it('back_squat', 'a', 2, '6-8', 60), warm: 2 }, L.it('bench_press', 'b', 1, '8', 50)];
    const a = await L.open({ state: st }), p = a.page;
    await p.click('[data-action=warmup-add]'); let s = await S(p); const ids = s.days[L.tk].warmup; ok('Aufwärmen hinzugefügt', ids.length === 4 && await p.isVisible('.warm-row'), ids); await p.waitForTimeout(2300); await shot(p, 'aufwaermzeile');
    await p.click('.warm-row'); await shot(p, 'aufwaermen'); await p.click('[data-action=warmup-swap] >> nth=0'); s = await S(p); ok('Tauschen', s.days[L.tk].warmup.length === 4 && s.days[L.tk].warmup[0] !== ids[0] && new Set(s.days[L.tk].warmup).size === 4);
    await p.click('[data-action=warmup-del] >> nth=0'); await p.click('[data-action=warmup-more]'); ok('Löschen und noch eine', (await S(p)).days[L.tk].warmup.length === 4); await p.click('.modal .big[data-action=close]');
    await p.click('[data-action=start]'); ok('Training beginnt mit Aufwärmen', (await p.locator('.prep').count()) === 4); await p.click('.prep button >> nth=0'); await shot(p, 'aufwaermseite');
    await p.reload(); ok('Haken übersteht Neustart', await L.bis(async () => (await p.locator('.prep.on').count()) === 1));
    await p.click('[data-action=prep-done]'); ok('Aufwärmsatz 1 mit 30 kg', /AUFWÄRMSATZ/i.test(await p.innerText('.target')) && /30/.test(await p.innerText('.target')), await p.innerText('.target')); await shot(p, 'aufwaermsatz');
    await p.click('[data-action=set-done]'); await p.click('[data-action=set-done]'); s = await S(p); ok('Danach Arbeitssatz, nichts gezählt', !s.log.length && /^1/.test((await p.innerText('.target .pv')).trim()) && await p.isVisible('#wo-reps'));
    await p.click('[data-action=set-done]'); await p.click('[data-action=undo-set]'); ok('Rückgängig ohne neues Aufwärmen', await p.isVisible('#wo-reps'));
    for (let i = 0; i < 3; i++) { await p.click('[data-action=set-done]'); if (await p.locator('.done-n').or(p.locator('[data-action=rest-skip]')).first().getAttribute('data-action') !== 'rest-skip') break; await p.click('[data-action=rest-skip]'); }
    ok('Training fertig', await p.isVisible('.done-n') && (await S(p)).log.length === 3); await p.click('[data-tab=plan]'); await p.click('.warm-row'); await p.click('[data-action=warmup-clear]'); ok('Aufwärmen entfernt', !(await S(p)).days[L.tk].warmup.length && !(await p.locator('.warm-row').count()));
    ok('keine Fehler (Aufwärmen)', !pe(a).length, pe(a).join()); await a.done();
  },
  // Nur Sport am Tag: passend zur Sportart und ohne Geräte, auch wenn im Profil ein Studio steht
  async sportwarm() {
    const gear = ['band_pull_apart', 'surf_band_er', 'dead_hang', 'tibialis_raise'];
    const st = L.st(); st.profile = { equipment: 'Fitnessstudio' }; st.sports = [{ id: 'sp_rad', name: 'Einrad', muscles: ['quads'] }];
    st.days[L.tk] = { title: 'Ruhetag', items: [], sport: [{ uid: 's1', id: 'boulder', min: 90, level: 2 }] };
    st.days.fr = { title: 'Ruhetag', items: [], sport: [{ uid: 's2', id: 'run', min: 40, level: 2 }, { uid: 's3', id: 'swim', min: 40, level: 2 }] };
    st.days.sa = { title: 'Ruhetag', items: [], sport: [{ uid: 's4', id: 'sp_rad', min: 40, level: 2 }] };
    const a = await L.open({ state: st }), p = a.page, warm = async k => (await S(p)).days[k].warmup;
    const title = k => p.inputValue(`[data-action=day-title][data-day=${k}]`);
    ok('Tag heißt wie der Sport', await title(L.tk) === 'Bouldern' && await title('fr') === 'Laufen + Schwimmen' && await title('sa') === 'Einrad' && await title('so') === 'Ruhetag', await title('fr')); await shot(p, 'sport-titel');
    await p.click(`[data-action=move-day][data-day=${L.tk}]`); ok('Auch beim Verschieben', /Laufen \+ Schwimmen/i.test(await p.innerText('.modal'))); await p.click('.modal [data-action=close]');
    await p.click(`[data-action=warmup-add][data-day=${L.tk}]`); ok('Aufwärmen fürs Bouldern', (await warm(L.tk)).join() === 'surf_scap_pushup,yoga_downdog,surf_cossack,surf_mountain_climber', await warm(L.tk));
    await p.click('.warm-row'); const t = await p.innerText('.modal'); ok('Text zum Bouldern', /Aufwärmen für Bouldern/i.test(t) && /ohne Geräte/.test(t) && /leichte Boulder/.test(t) && !/Rudergerät/.test(t), t); await shot(p, 'aufwaermen-sport');
    const seen = new Set(); for (let i = 0; i < 14; i++) { await p.click('[data-action=warmup-swap] >> nth=0'); (await warm(L.tk)).forEach(x => seen.add(x)); }
    for (let i = 0; i < 14; i++) await p.click('[data-action=warmup-more]'); (await warm(L.tk)).forEach(x => seen.add(x)); ok('Tauschen und mehr: nie ein Gerät', seen.size > 6 && !gear.some(x => seen.has(x)), [...seen]);
    await p.click('[data-action=warmup-new]'); ok('Neu zum Sport passend', (await warm(L.tk)).length === 4); await p.click('.modal .big[data-action=close]');
    await p.click('[data-action=warmup-add][data-day=fr]'); ok('Zwei Sportarten gemischt', (await warm('fr')).join() === 'achilles_slow_straight,surf_scap_pushup,reverse_lunge,yoga_cat_cow', await warm('fr'));
    await p.click('.warm-row[data-day=fr]'); const u = await p.innerText('.modal'); ok('Einstieg für beide', /Laufen:/.test(u) && /Schwimmen:/.test(u), u); await p.click('.modal .big[data-action=close]');
    await p.click('[data-action=warmup-add][data-day=sa]'); const own = await warm('sa'); ok('Eigene Sportart über die Muskeln, ohne Geräte', own.length === 4 && !gear.some(x => own.includes(x)), own);
    ok('keine Fehler (Aufwärmen Sport)', !pe(a).length, pe(a).join()); await a.done();
  },
  async superset() {
    for (const rep of [false, true]) {
      const st = L.st(); st.days[L.tk].items = [L.it('db_bench', 'a', 3, '10', 20), L.it('db_row', 'b', 2, '10', 20), L.it('plank', 'c', 1, '30 Sek')];
      if (rep) st.log = [...[1, 2, 3].map(n => ['a', 'db_bench', n]), ...[1, 2].map(n => ['b', 'db_row', n]), ['c', 'plank', 1]].map(([uid, exId, set]) => ({ date: iso(0), day: L.tk, uid, exId, set, reps: '10', weight: 0 }));
      const a = await L.open({ state: st }), p = a.page;
      await p.click('[data-action=edit-item][data-uid=a]'); if (!rep) await shot(p, 'uebung'); await p.check('#f-ss'); await p.click('[data-action=save-item]'); let s = await S(p); ok('Supersatz gespeichert', s.days[L.tk].items[0].ss && s.days[L.tk].items[0].ss === s.days[L.tk].items[1].ss && (await p.locator('.ex-row.ss').count()) === 2); if (!rep) await shot(p, 'supersatz');
      await p.click('[data-action=start]'); await p.waitForSelector('[data-action=set-done]'); /* „Los“ wartet, bis der Reiter Training geladen ist */ const seq = [], pauses = [], n0 = (await S(p)).log.length;
      for (let i = 0; i < 6; i++) { seq.push((await S(p)).days[L.tk].items.find(async () => 0) && await p.evaluate(() => JSON.parse(localStorage.getItem('wo')).uid + JSON.parse(localStorage.getItem('wo')).set)); await p.click('[data-action=set-done]'); await L.bis(() => p.evaluate(() => { const t = document.getElementById('timer'); return !t || /[1-9]/.test(t.textContent); })); /* 0 s Pause: geht gleich von selbst weiter */ if (await p.locator('.done-n').count()) break; pauses.push(await p.locator('#timer').count()); if (pauses.at(-1)) { await p.click('[data-action=rest-skip]'); } }
      ok(`Supersatz im Wechsel${rep ? ' (Wiederholung)' : ''}`, seq.join() === 'a1,b1,a2,b2,a3,c1' && pauses.join() === '0,1,0,1,1' && (await S(p)).log.length === n0 + 6, seq.join() + ' ' + pauses.join());
      await p.click('[data-tab=plan]'); await p.click('[data-action=edit-item][data-uid=b]'); await p.uncheck('#f-ss'); await p.click('[data-action=save-item]'); ok('Supersatz gelöst', !(await p.locator('.ex-row.ss').count())); ok('keine Fehler (Supersatz)', !pe(a).length, pe(a).join()); await a.done();
    }
  },
  async steigern() {
    const st = L.st({ log: [...logs('goblet_squat', 9, '10', 20, 2), ...logs('goblet_squat', 3, '10', 22.5, 2), ...logs('plank', 3, '30', 0, 2, 'Sek.'), ...logs('db_row', 3, '9', 18, 2)] });
    const a = await L.open({ state: st }), p = a.page; await p.click('[data-action=backup-later]'); const t = await p.innerText('main'); ok('Steigerung im Plan', /↑ 24,5 kg/.test(t) && /↑ 35 Sek/.test(t) && (t.match(/↑/g) || []).length === 2, t.match(/↑.*/g)); await shot(p, 'steigern-plan');
    await p.click('[data-action=start]'); await shot(p, 'steigern'); await p.click('[data-action=up-take]'); const s = await S(p); ok('Steigern übernimmt', s.days[L.tk].items[0].weight === 24.5 && await p.inputValue('#wo-weight') === '24,5' && !(await p.locator('.up-box').count()));
    await p.click('[data-tab=balance]'); await p.click('[data-action=rev-on]'); await shot(p, 'rueckblick'); ok('Rückblick', (await p.locator('.cal .tr').count()) >= 1 && /SÄTZE/i.test(await p.innerText('main')));
    await p.evaluate(d => document.querySelector(`[data-date="${d}"]`)?.click(), iso(3)); if (await p.locator('.cal .sel.tr').count()) { ok('Bestwert der Woche oder Tag', /22,5 kg/.test(await p.innerText('main'))); if (SHOT) await p.screenshot({ path: SHOT + '/rueckblick2.png', fullPage: true }); }
    await p.click('[data-action=rev-month] >> nth=0'); await p.click('[data-action=rev-month] >> nth=0'); await p.click('[data-action=rev-month] >> nth=1'); ok('Monate blättern', !pe(a).length && await wide(p) <= 0, pe(a).join()); await p.click('[data-action=rev-off]'); ok('zurück zum Plan-Check', await p.isVisible('.balance')); await a.done();
  },
  async zuklappen() {
    const st = L.st(), other = 'fr'; st.days[other] = { title: 'Beine', items: [L.it('goblet_squat', 'x')] };
    const a = await L.open({ state: st }), p = a.page, rows = () => p.locator('.day .ex-row').count(), one = k => p.click(`.fold[data-day=${k}]`);
    ok('Offen am Anfang', await rows() === 4); await one(other); ok('Tag zu', await rows() === 3 && await p.locator('.day.folded .kind-dot').count() === 1); await shot(p, 'zugeklappt');
    await p.reload(); ok('Bleibt nach Neustart zu', await L.bis(async () => await rows() === 3));
    await p.click('[data-action=fold-all]'); ok('Alle zu', await rows() === 0 && !(await p.locator('.day-foot').count())); await p.click(`.dname[data-day=${other}]`); ok('Tag auf', await rows() === 1);
    // Der heutige Tag geht am nächsten Morgen, also mit altem Datum, von selbst wieder auf
    await p.evaluate(k => { const s = JSON.parse(localStorage.getItem('fitnessapp.v1')); s.folded = { [k]: '2020-01-01' }; localStorage.setItem('fitnessapp.v1', JSON.stringify(s)); }, iso(0)); await p.reload(); ok('Heute ist wieder offen', await L.bis(async () => await rows() === 4));
    await one(other); await p.click('[data-tab=library]'); await p.click('.add-btn >> nth=0'); await p.click(`.modal [data-day=${other}]`); await p.click('[data-tab=plan]').catch(() => { }); ok('Neue Übung klappt den Tag auf', await L.bis(async () => await rows() === 5));
    ok('keine Fehler (Zuklappen)', !pe(a).length && await wide(p) <= 0, pe(a).join()); await a.done();
  },
  async wochen() {
    const st = L.st(); st.days.mo = { title: 'Montag', items: [L.it('goblet_squat', 'm')], sport: [{ uid: 'sp', id: 'swim', min: 30, level: 1 }] }; st.log = [{ id: 'x', date: iso(2), day: 'mo', uid: 'm', exId: 'goblet_squat', set: 1, reps: '10', weight: 20 }];
    const a = await L.open({ state: st }), p = a.page, rows = () => p.locator('.day .ex-row').count(), vor = '[aria-label="Woche vor"]', zurueck = '[aria-label="Woche zurück"]', now = await S(p);
    ok('Vergangener Tag ist zu und zeigt Geschafftes', await rows() === 3 && /✓ 1 SATZ/i.test(await p.innerText('.day.folded'))); await p.click('.fold[data-day=mo]'); ok('Vergangenen Tag öffnen', await rows() === 5);
    ok('Kein Zurück ohne frühere Woche', await p.isDisabled(zurueck));
    await p.click(vor); ok('Nächste Woche leer, ohne Starten', await rows() === 0 && await p.isVisible('[data-action=plan-coach]') && !(await p.locator('[data-action=start]').count())); await shot(p, 'woche-leer');
    await p.click('[data-action=copy-week]'); ok('Vorwoche kopiert', await rows() === 5, await rows()); await shot(p, 'woche-kopiert');
    await p.click('[data-action=edit-item] >> nth=0'); await p.fill('#f-sets', '7'); await p.click('[data-action=save-item]'); let s = await S(p); const mon = Object.keys(s.weeks)[0];
    ok('Ändern gilt nur für diese Woche', s.weeks[mon].mo.items[0].sets === 7 && s.days.mo.items[0].sets === 3 && s.weeks[mon].mo.items[0].uid !== 'm', JSON.stringify(s.weeks[mon].mo.items[0]));
    await p.click('[data-action=clear-plan]'); s = await S(p); ok('Leeren lässt die laufende Woche stehen', !s.weeks[mon][L.tk].items.length && s.days[L.tk].items.length === 3); await p.click('[data-action=undo-plan]'); s = await S(p); ok('Zurückholen', s.weeks[mon][L.tk].items.length === 3);
    for (let i = 0; i < 6; i++) await p.click(vor); ok('Acht Wochen planbar, weiter geht nicht', await p.isDisabled(vor) && /IN 7 WOCHEN/i.test(await p.innerText('.week-bar'))); await p.click('[data-tab=workout]'); await p.click('[data-tab=plan]'); ok('Nach Tabwechsel wieder diese Woche', /DIESE WOCHE/i.test(await p.innerText('.week-bar')));
    await p.click('[data-tab=library]'); await p.click('.add-btn >> nth=0'); await p.click('.week-pick [data-n="2"]'); await p.click('.modal [data-day=so]'); s = await S(p); ok('Übung für übernächste Woche', Object.values(s.weeks).some(w => w.so.items.length === 1) && !s.days.so.items.length);
    // Sieben Tage später: der vorbereitete Plan rückt nach, die alte Woche bleibt
    const spaeter = async n => { await p.evaluate(n => { const s = JSON.parse(localStorage.getItem('fitnessapp.v1')), back = k => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() - 7 * n); return d.toLocaleDateString('sv'); }; s.weekOf = back(s.weekOf); s.weeks = Object.fromEntries(Object.entries(s.weeks).map(([k, w]) => [back(k), w])); localStorage.setItem('fitnessapp.v1', JSON.stringify(s)); }, n); await p.click('[data-tab=plan]'); await p.reload(); await p.waitForSelector('.week-bar'); };
    await spaeter(1); s = await S(p); ok('Montag: vorbereitete Woche rückt nach', s.days.mo.items[0].sets === 7 && Object.values(s.weeks).some(w => w.mo.items[0]?.uid === 'm'));
    await p.click(zurueck); ok('Zurückblättern, nur ansehen', /LETZTE WOCHE/i.test(await p.innerText('.week-bar')) && !(await p.locator('.day-foot, .grip, .add, [data-swipe]').count())); await shot(p, 'woche-frueher');
    await spaeter(5); s = await S(p); ok('Lange weg: leer, aber nichts gelöscht', !s.days.mo.items.length && Object.values(s.weeks).filter(w => Object.values(w).some(d => d.items.length)).length === 3); ok('Ältere Woche als Vorlage', /WOCHE AB .* KOPIEREN/i.test(await p.innerText('main')));
    await p.click('[data-action=plan-coach]'); ok('Coach ohne Schlüssel: Nachricht liegt bereit', /gemeinsam die Woche/.test(await p.inputValue('#chat-in'))); ok('keine Fehler (Wochen)', !pe(a).length && await wide(p) <= 0, pe(a).join()); await a.done();
  },
  async verschieben() {
    const st = L.st(); st.days.mi.sport = [{ uid: 'sp', id: 'swim', min: 30, level: 1 }]; st.days.mi.warmup = ['open_book']; st.days.fr = { title: 'Beine', items: [L.it('rdl', 'x')] };
    const a = await L.open({ state: st }), p = a.page, ids = d => d.items.map(i => i.uid).join(''), open = async () => { await p.click('[data-action=day-more][data-day=mi]'); await p.click('[data-action=move-day]'); };
    await open(); ok('Nur Tage ab heute zur Wahl', (await p.locator('[data-action=move-to]').count()) === 4); await shot(p, 'verschieben'); await p.click('[data-to=do]'); let s = await S(p);
    ok('Tag verschoben, mit Sport und Aufwärmen', ids(s.days.do) === 'abc' && s.days.do.sport.length === 1 && s.days.do.warmup.length === 1 && s.days.do.title === 'Ganzkörper' && !s.days.mi.items.length && !s.days.mi.sport.length && s.days.mi.title === 'Ruhetag');
    await p.click('.toast.undo button'); s = await S(p); ok('Verschieben rückgängig', ids(s.days.mi) === 'abc' && !s.days.do.items.length);
    await open(); await p.click('[data-to=fr]'); s = await S(p); ok('Belegter Tag tauscht', ids(s.days.fr) === 'abc' && ids(s.days.mi) === 'x' && s.days.mi.title === 'Beine');
    await open(); await p.click('.week-pick [data-n="1"]'); ok('Nächste Woche: alle Tage', (await p.locator('[data-action=move-to]').count()) === 7); await p.click('[data-to=mo]'); s = await S(p); ok('In die nächste Woche verschoben', ids(Object.values(s.weeks)[0].mo) === 'x' && !s.days.mi.items.length);
    ok('keine Fehler (Verschieben)', !pe(a).length && await wide(p) <= 0, pe(a).join()); await a.done();
  },
  async sortieren() {
    const st = L.st(); st.days[L.tk].items.push(L.it('pushup', 'd')); // Hoher Bildschirm: Am Rand scrollt die Liste mit, dann hinge das Ergebnis vom Tempo des Rechners ab
    const a = await L.open({ state: st, ctx: { viewport: { width: 390, height: 1400 } } }), p = a.page; const order = async () => (await S(p)).days[L.tk].items.map(i => i.uid).join('');
    await p.locator('.grip >> nth=0').scrollIntoViewIfNeeded(); const g = await p.locator('.grip').evaluateAll(x => x.map(e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }));
    await p.mouse.move(...g[0]); await p.mouse.down(); await p.mouse.move(g[0][0], g[1][1], { steps: 4 }); await p.mouse.move(g[2][0], g[2][1] + 6, { steps: 6 }); await shot(p, 'ziehen'); await p.mouse.up(); ok('Nach unten ziehen', await order() === 'bcad', await order());
    await p.waitForTimeout(100); const h = await p.locator('.grip').evaluateAll(x => x.map(e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })); await p.mouse.move(...h[3]); await p.mouse.down(); await p.mouse.move(h[0][0], h[0][1] - 40, { steps: 8 }); await p.mouse.up(); ok('Ganz nach oben ziehen', await order() === 'dbca', await order()); await p.click('.grip >> nth=1'); ok('Antippen ändert nichts', await order() === 'dbca' && !(await p.locator('.modal').count())); ok('keine Fehler (Sortieren)', !pe(a).length, pe(a).join()); await a.done();
  },
  async wischen() {
    const st = L.st(); st.days[L.tk].sport = [{ uid: 'sp', id: 'boulder', min: 60, level: 2 }]; const a = await L.open({ state: st }), p = a.page, day = async () => (await S(p)).days[L.tk], ids = async () => (await day()).items.map(i => i.uid).join('');
    // Echte Touch-Ereignisse, damit auch das Scrollen des Browsers mitspielt
    const c = await a.c.newCDPSession(p), touch = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const swipe = async (sel, dx, dy, wait = 25, pic) => { /* mittig, sonst liegt die Zeile evtl. unter der festen Kopfzeile */ await p.locator(sel).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(80); const b = await p.locator(sel).boundingBox(), x = b.x + b.width * 0.7, y = b.y + b.height / 2; await touch('touchStart', x, y); for (let i = 1; i <= 8; i++) { await touch('touchMove', x + dx * i / 8, y + dy * i / 8); await p.waitForTimeout(wait); } if (pic) await shot(p, pic); await touch('touchEnd'); await p.waitForTimeout(350); };
    const row = u => `.ex-row[data-swipe][data-uid=${u}]`;
    await swipe(row('b'), -60, 0, 60); ok('Kurz gewischt: bleibt, öffnet nichts', await ids() === 'abc' && !(await p.locator('.modal').count()) && !(await p.locator('.swiping').count()));
    await swipe(row('b'), -220, 5, 25, 'wischen'); ok('Weit gewischt: entfernt', await L.bis(async () => await ids() === 'ac') && !(await p.locator('.modal').count()), await ids()); await shot(p, 'gewischt');
    await p.click('.toast.undo button'); ok('Rückgängig an alter Stelle', await ids() === 'abc');
    const y0 = await p.evaluate(() => { const s = document.getElementById('scroll'); s.scrollTo(0, 0); return s.scrollTop; }); await swipe(row('a'), -20, -200); ok('Senkrecht scrollt, entfernt nichts', await ids() === 'abc' && await p.evaluate(() => document.getElementById('scroll').scrollTop) > y0);
    await swipe(row('sp'), -220, 0); ok('Sport wegwischen', await L.bis(async () => !(await day()).sport.length)); await p.click('.toast.undo button'); ok('Sport zurück', (await day()).sport.length === 1);
    for (const u of 'abc') await swipe(row(u), -220, 0); ok('Tag leer', (await day()).title === 'Ruhetag' && (await p.locator('.toast.undo').count()) === 1); await p.click('.toast.undo button'); ok('Letzte zurück mit Titel', await ids() === 'c' && (await day()).title === 'Ganzkörper');
    await p.click(`${row('c')} [data-action=edit-item]`); ok('Antippen öffnet weiter', await p.isVisible('#f-sets')); await p.click('[data-action=del-item]'); ok('Entfernen im Fenster auch mit Rückgängig', await p.isVisible('.toast.undo')); ok('keine Fehler (Wischen)', !pe(a).length, pe(a).join()); await a.done();
  },
  async profil() {
    const st = L.st(); st.settings = { geminiKey: 'AIzaTEST' }; st.profile = { goal: 'Handstand lernen', level: 'Mittel', equipment: 'Fitnessstudio', limits: '' };
    const a = await L.open({ state: st, net: true }), p = a.page; let body = ''; await a.c.route(u => !u.hostname.includes('localhost'), r => { if (!/generativelanguage/.test(r.request().url())) return r.abort(); body = r.request().postData(); r.fulfill({ contentType: 'text/event-stream', headers: { 'access-control-allow-origin': '*' }, body: 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Ok' }] }, finishReason: 'STOP' }] }) + '\n\n' }); });
    await p.click('[data-action=settings]'); await p.click('[data-action=profile]'); ok('Alte freie Angabe bleibt', await p.inputValue('[data-multi-own=goal]') === 'Handstand lernen' && await p.isChecked('[data-multi=equipment][value=Fitnessstudio]') && !(await p.isVisible('[data-own=days]')));
    await p.selectOption('[data-prof=days]', '3 Tage'); await p.selectOption('[data-prof=age]', '*'); await p.fill('[data-own=age]', '31'); await p.fill('[data-prof=weight]', '72,5'); await p.fill('[data-prof=height]', '18'); await p.evaluate(() => document.querySelectorAll('.pick').forEach(d => { d.open = true; })); for (const x of ['Unterer Rücken', 'Schulter']) await p.click(`label:has([data-pain][value="${x}"])`); await p.fill('[data-prof=limits]', 'nur links'); for (const x of ['Stärker werden', 'Beweglicher werden', 'Muskeln aufbauen']) await p.click(`label:has([data-multi=goal][value="${x}"])`); await p.click('label:has([data-multi=goal][value="Muskeln aufbauen"])'); await p.click('label:has([data-multi=target][value^="Länger surfen"])');
    if (SHOT) { await p.waitForTimeout(2300); await p.screenshot({ path: SHOT + '/profil.png', fullPage: true }); }
    ok('Zeile zeigt die Auswahl', /Stärker werden, Beweglicher werden, Handstand lernen/.test(await p.innerText('[data-pick=goal] summary')));
    const pr = (await S(p)).profile; ok('Profil gespeichert', pr.days === '3 Tage' && pr.age === '31' && pr.weight === '72.5' && !pr.height && pr.pains === 'Unterer Rücken, Schulter' && pr.goal === 'Stärker werden; Beweglicher werden; Handstand lernen' && pr.target === 'Länger surfen, ohne müde zu werden' && pr.equipment === 'Fitnessstudio' && pr.level === 'Mittel', JSON.stringify(pr)); ok('kein Überstand', await wide(p) <= 0);
    await p.click('.modal .big[data-action=close]'); await p.click('[data-tab=chat]'); await p.fill('#chat-in', 'Hallo'); await p.click('[data-action=chat-send]'); await L.bis(() => body); ok('Coach kennt die Angaben', /Ziele: Stärker werden; Beweglicher werden; Handstand lernen/.test(body) && /Alter: 31/.test(body) && /72.5 kg/.test(body) && /Unterer Rücken, Schulter. nur links/.test(body) && !/Größe/.test(body)); ok('keine Fehler (Profil)', !pe(a).length, pe(a).join()); await a.done();
  },
  async profilalt() { // Angaben aus v1.45.0 werden zu Häkchen, nichts geht verloren
    const st = L.st(); st.profile = { goal: 'Muskelaufbau und allgemeine Fitness', equipment: 'Zu Hause: Kurzhanteln, Bänder und Klimmzugstange', target: 'Rücken ohne Beschwerden', work: 'Überwiegend sitzend', days: '3 Tage', pains: 'Knie', limits: 'links' };
    const a = await L.open({ state: st }), p = a.page; await p.click('[data-action=settings]'); await p.click('[data-action=profile]');
    const on = await p.evaluate(() => [...document.querySelectorAll('.profile :checked')].filter(i => i.type === 'checkbox').map(i => i.value).join('|')), own = await p.evaluate(() => [...document.querySelectorAll('[data-multi-own]')].map(i => i.value).join(''));
    ok('Alte Angaben als Häkchen', on === 'Muskeln aufbauen|Fit und gesund bleiben|Rücken ohne Beschwerden|Kurzhanteln|Klimmzugstange|Widerstandsbänder|Überwiegend sitzend|Knie' && !own, on + own); ok('Rest bleibt', await p.inputValue('[data-prof=days]') === '3 Tage' && await p.inputValue('[data-prof=limits]') === 'links'); ok('keine Fehler (alte Angaben)', !pe(a).length, pe(a).join()); await a.done();
  },
  async detailseite() { // oben das Wichtige, Nachschlagen zum Aufklappen
    const a = await L.open({ state: L.st() }), p = a.page; await p.click('[data-tab=library]'); await p.click('.lib-item[data-id=goblet_squat]'); await p.waitForTimeout(300);
    const y = await p.evaluate(() => ['.m3d', '.actions', '.facts', '.safety', '.steps', '.ticks.bad', '.video', '.more:not(.alts)'].map(q => Math.round(document.querySelector('.modal ' + q).getBoundingClientRect().top)));
    ok('Reihenfolge der Detailseite', y.every((v, i) => !i || v > y[i - 1]), y.join()); ok('Knöpfe ohne Scrollen sichtbar', y[1] < await p.evaluate(() => innerHeight), y[1]);
    ok('Erklärung zur Figur nur auf Antippen', !(await p.isVisible('.m3d-key'))); await p.waitForSelector('.m3d-stage canvas'); await p.click('[data-m3d-info]'); ok('Erklärung offen', await p.isVisible('.m3d-key')); await p.click('[data-m3d-speed]'); await p.click('[data-m3d-play]'); ok('Tempo und Pause', await p.innerText('[data-m3d-speed]') === '1×' && await p.getAttribute('[data-m3d-play]', 'aria-label') === 'Weiter');
    ok('Muskeln zu', !(await p.isVisible('.modal .anat'))); await p.click('[data-sec=muskeln] > summary'); ok('Muskeln auf', await p.isVisible('.modal .anat'));
    await p.click('.modal [data-action=anat-m] >> nth=0'); ok('Muskel zeigt Ursprung', await p.isVisible('.modal .anat-part')); await p.click('.modal [data-action=fav]'); await p.waitForTimeout(100); ok('bleibt offen', await p.isVisible('.modal .anat')); await shot(p, 'detail');
    await p.click('[data-action=close]'); await p.click('.lib-item[data-id=pullup]'); ok('andere Übung beginnt zu', !(await p.isVisible('.modal .anat'))); ok('keine Fehler (Detail)', !pe(a).length, pe(a).join()); await a.done();
  },
  async ersatz() { // Gerät fehlt: nur heute im Training, auf Dauer im Plan, zum Nachsehen auf der Detailseite
    const st = L.st(); st.days[L.tk].items = [{ ...L.it('bench_press', 'a', 3, '8', 60), note: 'Griff eng' }, L.it('leg_press', 'b')]; const a = await L.open({ state: st }), p = a.page, items = async () => (await S(p)).days[L.tk].items;
    await p.click('[data-tab=workout]'); await p.click('[data-action=start]'); await p.click('[data-action=set-done]'); await p.click('[data-action=rest-skip]'); await p.click('[data-action=alts]'); await shot(p, 'ersatz-training');
    ok('Kurzhanteln zuerst', await p.getAttribute('[data-action=swap-today] >> nth=0', 'data-id') === 'db_bench'); await p.click('[data-action=swap-today] >> nth=0');
    let i = (await items())[0]; ok('Nur heute getauscht, Rest der Sätze', i.exId === 'db_bench' && i.uid === 'a' && i.sets === 2 && i.swap.exId === 'bench_press' && i.swap.sets === 3, JSON.stringify(i)); ok('Training geht weiter', /statt Bankdrücken/.test(await p.innerText('.wo-ex')) && /1\s*\/ 2/.test(await p.innerText('.target'))); await shot(p, 'ersatz-aktiv');
    await p.click('[data-action=set-done]'); await p.click('[data-tab=plan]'); ok('Im Plan markiert', await L.bis(async () => /Nur heute statt/.test(await p.innerText('.day.today')))); await shot(p, 'ersatz-plan');
    await p.click('[data-tab=workout]'); await p.click('[data-action=rest-skip]'); await p.click('[data-action=swap-back]'); i = (await items())[0]; ok('Zurück', i.exId === 'bench_press' && i.sets === 3 && i.weight === 60 && i.note === 'Griff eng' && !i.swap, JSON.stringify(i));
    await p.click('[data-action=alts]'); await p.click('[data-action=swap-today] >> nth=1'); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fitnessapp.v1')); for (const d of Object.values(s.days)) for (const x of d.items) if (x.swap) x.swap.date = '2020-01-01'; localStorage.setItem('fitnessapp.v1', JSON.stringify(s)); });
    await p.reload(); await p.waitForTimeout(400); await p.click('[data-tab=plan]'); i = (await items())[0]; ok('Am nächsten Tag wieder wie geplant', i.exId === 'bench_press' && !i.swap);
    await p.click('[data-action=edit-item] >> nth=1'); await p.click('[data-action=swap-item]'); ok('Tauschen: Ersatz zuerst', /Passt als Ersatz für/i.test(await p.innerText('#pick-list h3 >> nth=0')) && await p.getAttribute('[data-action=pick] >> nth=0', 'data-id') === 'back_squat'); await p.waitForTimeout(200); await shot(p, 'ersatz-tauschen'); await p.click('[data-action=pick] >> nth=0'); i = (await items())[1]; ok('Auf Dauer getauscht', i.exId === 'back_squat' && !i.swap);
    await p.click('[data-tab=library]'); await p.click('.lib-item[data-id=lat_pulldown]'); await p.click('[data-sec=ersatz] > summary'); ok('Detailseite nennt Klimmzug', await p.isVisible('[data-sec=ersatz] [data-id=pullup]')); await p.waitForTimeout(300); await p.locator('[data-sec=ersatz]').scrollIntoViewIfNeeded(); await shot(p, 'ersatz-detail'); ok('kein Überstand (Ersatz)', await wide(p) <= 0); ok('keine Fehler (Ersatz)', !pe(a).length, pe(a).join()); await a.done();
  },
  async favoriten() {
    const a = await L.open({ state: L.st() }), p = a.page; ok('Plan ohne Favoriten', !/FAVORITEN/i.test(await p.innerText('main')));
    await p.click('[data-tab=library]'); await shot(p, 'favoriten'); ok('Favoriten oben bei den Übungen, nicht doppelt', /^Favoriten · 2/i.test((await p.innerText('.lib-h >> nth=0')).trim()) && (await p.locator('.lib-item[data-id=pullup]').count()) === 1 && (await p.locator('.lib-item').first().getAttribute('data-id')) === 'pullup');
    await p.fill('#lib-q', 'rudern'); ok('Suche ohne Favoriten-Abschnitt', !/FAVORITEN ·|ALLE ANDEREN/i.test(await p.innerText('#lib-list'))); ok('keine Fehler (Favoriten)', !pe(a).length, pe(a).join()); await a.done();
  },
  async lieblingssport() { // Stern auch bei Sportarten
    const a = await L.open({ state: L.st({ sports: [{ id: 's_rad', name: 'Einrad', muscles: ['quads'] }] }) }), p = a.page, favs = async () => (await S(p)).favSports.join(), star = id => `.fav-btn[data-action=fav-sport][data-id=${id}]`;
    await p.click('[data-tab=library]'); await p.click('[data-g=sport]'); await p.locator(star('swim')).scrollIntoViewIfNeeded(); const y = await p.evaluate(() => document.getElementById('scroll').scrollTop);
    await p.click(star('swim')); ok('Sport favorisiert, Liste bleibt stehen', await favs() === 'swim' && await p.innerText(star('swim')) === '★' && !(await p.isVisible('.modal')) && Math.abs(await p.evaluate(() => document.getElementById('scroll').scrollTop) - y) < 3); ok('Zahl nur für Sport', /· 1$/.test(await p.innerText('[data-m=fav]')));
    await p.click(star('s_rad')); await p.evaluate(() => document.getElementById('scroll').scrollTo(0, 0)); await p.click('[data-g=sport]'); ok('Lieblingssport oben, nicht doppelt', /^Favoriten · 2/i.test(await p.innerText('.lib-h >> nth=0')) && await p.getAttribute('.sport-item >> nth=0', 'data-id') === 's_rad' && await p.locator('.sport-item[data-id=swim]').count() === 1); await shot(p, 'sport-favoriten');
    await p.click('[data-m=fav]'); ok('Nur Lieblingssport', await p.locator('.sport-item').count() === 2); await p.click('[data-g=""]'); await p.click('[data-g=""]'); ok('Unter Alle bei den Favoriten', /^Favoriten · 4/i.test(await p.innerText('.lib-h >> nth=0')) && await p.locator('.sport-item').count() === 2); await shot(p, 'favoriten-gemischt');
    await p.click('[data-m=fav]'); ok('Filter zeigt Übungen und Sport', await p.locator('.lib-item:not(.sport-item)').count() === 2 && await p.locator('.sport-item').count() === 2); await p.click(star('swim')); ok('Stern wieder weg', await favs() === 's_rad' && await p.locator('.sport-item').count() === 1); await p.click('[data-m=fav]');
    await p.click('[data-tab=plan]'); await p.click(`[data-action=add-ex][data-day=${L.tk}]`); await p.click('[data-action=add-sport]'); ok('Beim Eintragen zuerst', /Einrad\s*★/i.test(await p.innerText('[data-action=pick-sport] >> nth=0')) && /^Favoriten · 1/i.test(await p.innerText('#sport-list h3 >> nth=0')) && /A bis Z/i.test(await p.innerText('#sport-list h3 >> nth=1')));
    const listed = await p.$$eval('#sport-list h3:nth-of-type(2) ~ [data-action=pick-sport] .name', list => list.map(x => x.textContent)); ok('Rest von A bis Z', listed.length > 40 && listed.every((x, i) => !i || listed[i - 1].localeCompare(x, 'de') <= 0), listed.join());
    await p.click(`.modal ${star('swim')}`); ok('Stern beim Eintragen, Liste bleibt offen', await favs() === 's_rad,swim' && await p.innerText(`.modal ${star('swim')}`) === '★' && await p.isVisible('#sport-list')); await p.click(`.modal ${star('swim')}`);
    await p.fill('#sport-q', 'schnorch'); ok('Suche beim Eintragen', await p.$$eval('#sport-list [data-action=pick-sport]', list => list.map(x => x.dataset.id).join()) === 'snorkel'); await p.fill('#sport-q', ''); await shot(p, 'sport-waehlen');
    await p.click('[data-action=pick-sport] >> nth=0'); await p.click('[data-action=del-own-sport]'); ok('Gelöschte Sportart ist kein Favorit mehr', await favs() === ''); ok('keine Fehler (Lieblingssport)', !pe(a).length && await wide(p) <= 0, pe(a).join()); await a.done();
  },
  async schnell() {
    const a = await L.open({ state: L.st() }), p = a.page; await p.click('[data-tab=library]'); const zeile = p.locator('.lib-item[data-id=leg_curl]'); await zeile.scrollIntoViewIfNeeded();
    // iOS lässt fixierte Leisten beim Scrollen des Dokuments manchmal mitwandern: Es darf nur #scroll scrollen
    await p.mouse.move(195, 400); await p.mouse.wheel(0, 700); await p.waitForTimeout(150);
    ok('Nur der Inhalt scrollt, Reiter bleiben unten', await p.evaluate(() => scrollY === 0 && document.getElementById('scroll').scrollTop > 0 && Math.abs(document.querySelector('nav.tabs').getBoundingClientRect().bottom - innerHeight) < 1));
    await p.evaluate(() => document.fonts.ready); await zeile.scrollIntoViewIfNeeded(); const y = await p.evaluate(() => document.getElementById('scroll').scrollTop); // erst messen, wenn die Schriften da sind, sonst rutscht die Liste noch
    await p.click('.lib-item[data-id=leg_curl] .add-btn'); ok('+ fragt nur nach dem Tag', (await p.locator('[data-action=pick]').count()) === 7); await p.click('[data-action=pick][data-day=so]'); let s = await S(p); ok('+ fügt hinzu, Liste bleibt stehen', s.days.so.items.at(-1).exId === 'leg_curl' && Math.abs(await p.evaluate(() => document.getElementById('scroll').scrollTop) - y) < 3, `${y} ${await p.evaluate(() => document.getElementById('scroll').scrollTop)}`); await shot(p, 'schnell'); const n = s.days.so.items.length;
    await p.click('.toast.undo button'); ok('+ rückgängig', (await S(p)).days.so.items.length === n - 1); await p.evaluate(() => document.getElementById('scroll').scrollTo(0, 0));
    await p.click('[data-g=sport]'); await shot(p, 'sportliste'); await p.click('[data-action=sport-day][data-id=swim]'); await p.click('[data-action=pick-sport][data-day=mi]'); await p.click('[data-action=save-sport]'); s = await S(p); ok('Sport von der Übungsseite', s.days.mi.sport[0]?.id === 'swim' && await p.isVisible('[data-action=sport-day]'));
    await p.click('[data-action=new-sport]'); await p.fill('#sp-name', 'Einrad'); await p.click('[data-action=save-own-sport]'); await p.click('[data-action=pick-sport][data-day=sa]'); await p.click('[data-action=save-sport]'); s = await S(p); ok('Eigene Sportart von dort', s.days.sa.sport[0]?.id === s.sports[0].id && await p.isVisible('text=Einrad'));
    await p.click('[data-g=""]'); await p.fill('#lib-q', 'klettern'); ok('Suche findet Sport', await p.isVisible('[data-action=sport-day][data-id=climb]')); await p.click('[data-g=strength]'); ok('Gruppen gehen weiter', (await p.locator('.chips.subs button').count()) > 3);
    const found = () => p.$$eval('#lib-list [data-action=sport-day]', list => list.map(x => x.dataset.id).join()); ok('Sport auch mit gewählter Gruppe', await found() === 'climb', await found());
    await p.fill('#lib-q', 'Scnorcheln'); ok('Sport trotz Tippfehler', await found() === 'snorkel' && !/Keine Übung/.test(await p.innerText('#lib-list')), await found()); await shot(p, 'suche-sport'); await p.fill('#lib-q', 'laufen'); ok('Ganzes Wort zuerst', /^run,/.test(await found()), await found());
    await p.fill('#lib-q', 'rudern'); ok('Sport und Übungen zusammen', await found() === 'rowing' && await p.locator('#lib-list [data-action=detail]').count() > 3); await p.fill('#lib-q', 'brust'); ok('Kein Sport bei Muskeln', await found() === '', await found()); await p.fill('#lib-q', '');
    await p.click('[data-tab=plan]'); await p.click(`[data-action=add-ex][data-day=${L.tk}]`); await p.fill('#pick-q', 'sauna'); ok('Sport beim Hinzufügen im Plan', await p.locator('#pick-list [data-action=pick-sport]').count() === 1); await shot(p, 'suche-plan'); await p.click('#pick-list [data-action=pick-sport]'); await p.click('[data-action=save-sport]'); ok('Von dort eingetragen', (await S(p)).days[L.tk].sport.at(-1)?.id === 'sauna'); ok('keine Fehler (Übungsseite)', !pe(a).length && await wide(p) <= 0, pe(a).join()); await a.done();
  },
  async begruessung() {
    const a = await L.open(), p = a.page; if (SHOT) await p.screenshot({ path: SHOT + '/willkommen2.png', fullPage: true }); await p.click('[data-next=profile]'); await p.selectOption('[data-prof=days]', '3 Tage'); await p.selectOption('[data-prof=level]', 'Einsteiger (unter 6 Monate)');
    await p.click('.modal .big[data-action=plans]'); ok('Passender Startplan zuerst', /passt zu deinen Angaben/i.test(await p.innerText('[data-action=plan-show] >> nth=0')) && await p.getAttribute('[data-action=plan-show] >> nth=0', 'data-id') === 'gk3'); await p.waitForTimeout(2300); await shot(p, 'passt');
    const s = await S(p); ok('Angaben gespeichert, Begrüßung erledigt', s.profile.days === '3 Tage' && s.settings.welcomed); ok('keine Fehler (Begrüßung)', !pe(a).length, pe(a).join()); await a.done();
  },
  async tagleeren() {
    const st = L.st(); st.days[L.tk].warmup = ['dead_bug']; st.days[L.tk].sport = [{ uid: 'sp', id: 'boulder', min: 60, level: 2 }]; const a = await L.open({ state: st }), p = a.page, day = async () => (await S(p)).days[L.tk];
    await p.click('[data-action=day-more]'); await shot(p, 'tag-mehr'); await p.click('[data-action=clear-day]'); let d = await day(); ok('Tag leer, auch der Sport', !d.items.length && !d.warmup.length && d.title === 'Ruhetag' && !d.sport.length);
    await p.click('.toast.undo button'); d = await day(); ok('Tag zurück', d.items.length === 3 && d.sport[0]?.uid === 'sp' && d.warmup.length === 1 && d.title === 'Ganzkörper');
    await p.click('[data-action=start]'); await p.click('[data-tab=plan]'); await p.click('[data-action=day-more]'); await p.click('[data-action=clear-day]'); await p.click('[data-tab=workout]'); ok('Laufendes Training endet nach Nachfrage', /Training/.test(p.dialogs?.at(-1)) && !(await p.locator('.wo-top').count())); await p.click('[data-tab=plan]'); await p.click('.toast.undo button'); await p.click('[data-action=day-more]'); await p.click('[data-action=copy-day]'); ok('Kopieren geht noch', (await p.locator('[data-action=copy-to]').count()) === 6); ok('keine Fehler (Tag leeren)', !pe(a).length, pe(a).join()); await a.done();
  },
  async android() {
    const a = await L.open({ state: L.st(), ctx: { ...require('playwright').devices['Pixel 7'], deviceScaleFactor: 1 } }), p = a.page;
    await p.click('[data-action=settings]'); const t = await p.innerText('.modal'); ok('Android ohne iPhone und Siri', !/iPhone|Siri|iCloud/.test(t), t.match(/.*(iPhone|Siri|iCloud).*/)?.[0]); if (SHOT) await p.screenshot({ path: SHOT + '/einstellungen.png', fullPage: true });
    await p.click('.modal details summary'); ok('Erweitert öffnet', await p.isVisible('#s-gmodel') && await wide(p) <= 0); await p.selectOption('#s-prov', 'claude'); ok('gespeichert', (await S(p)).settings.provider === 'claude');
    ok('Zurück-Taste: CloseWatcher da', await p.evaluate(() => 'CloseWatcher' in window)); await p.keyboard.press('Escape'); ok('schließt Fenster', !(await p.locator('.modal').count())); await p.click('[data-action=settings]'); await p.keyboard.press('Escape'); ok('auch beim zweiten Mal', !(await p.locator('.modal').count()));
    await p.click('[data-tab=workout]'); await p.click('details summary'); ok('Training ohne iPhone-Text', !/iPhone|Safari|iOS/.test(await p.innerText('main'))); await p.click('[data-action=start]'); ok('kein Siri-Knopf', !(await p.locator('#siri-state').count()));
    await p.click('[data-tab=chat]'); await shot(p, 'coach-ohne'); ok('Coach ohne Schlüssel: keine toten Knöpfe', !(await p.locator('.quick').count())); await p.click('[data-tab=plan]'); await p.click('[data-tab=library]');await p.click('.lib-item >> nth=0'); await p.click('[data-action=speak]'); ok('Anhören erklärt den Schlüssel', await L.bis(() => p.evaluate(() => /kostenlosen Gemini-Schlüssel/.test(window.lastToast)))); ok('keine Fehler (Android)', !pe(a).length, pe(a).join()); await a.done();
  },
  async schmal() { // kleines iPhone, volle Zeilen
    const st = L.st(); st.days[L.tk].items = [{ ...L.it('back_squat', 'a', 4, '8-10 pro Seite', 122.5), warm: 3, ss: 'g', note: 'Tempo 3-1-1' }, { ...L.it('achilles_slow_straight', 'b', 3, '15', 7.5), ss: 'g' }]; st.log = [{ date: iso(0), day: L.tk, uid: 'a', exId: 'back_squat', set: 1, reps: '8', weight: 100 }]; st.days[L.tk].sport = [{ id: 'boulder', min: 60, level: 2 }]; st.days[L.tk].warmup = ['open_book', 'dead_bug'];
    const a = await L.open({ state: st, ctx: { viewport: { width: 320, height: 568 } } }), p = a.page; const w = []; for (const t of ['plan', 'library', 'balance', 'workout', 'chat']) { await p.click(`[data-tab=${t}]`); w.push(await wide(p)); } await p.click('[data-tab=balance]'); await p.click('[data-action=rev-on]'); w.push(await wide(p)); await p.click('[data-tab=plan]'); await p.locator('.day.today').scrollIntoViewIfNeeded(); await shot(p, 'schmal'); ok('320 px ohne Überbreite', w.every(x => x <= 0), w.join()); ok('keine Fehler (schmal)', !pe(a).length, pe(a).join()); await a.done();
  },
};
(async () => { if (SHOT) fs.mkdirSync(SHOT, { recursive: true }); const w = process.argv.slice(2); await L.alle(T, w.length ? w : Object.keys(T), (k, e) => { bad++; console.log('FAIL', k, e.message.slice(0, 500)); }); console.log(bad ? bad + ' FEHLER' : 'ALLES OK'); process.exit(bad ? 1 : 0); })();

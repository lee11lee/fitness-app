// Balance: Figur vorher und nachher, Übungen auf einen Tag legen, Muskel antippen, Vorschläge vom Coach. Gemini ist nachgestellt
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const read = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const pic = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : 0);
const noErrors = errs => ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED|Access is denied/.test(e)).length, errs.join());
const names = p => p.$$eval('.offer .name', list => list.map(x => x.textContent));
const painted = p => L.bis(() => p.evaluate(() => { const all = [...document.querySelectorAll('.bal-fig')]; return all.length && all.every(c => c.dataset.painted); }));
// Deckende Bildpunkte beider Figuren: Sie sollen da sein und sich unterscheiden
const pixels = p => p.$$eval('.bal-fig', list => list.map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, sum = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n++; sum += d[i] - d[i + 2]; } return [n, sum]; }));
const T = {
  async eintragen() {
    const { page: p, errs, done } = await L.open({ state: L.st(), hash: '#balance', scale: true }); await painted(p);
    const [now, , then] = await pixels(p); ok('Figur der letzten und nächsten sieben Tage', now[0] > 30000 && then[0] > 30000 && now[1] !== then[1], JSON.stringify([now, then])); await pic(p, 'balance');
    const bare = await names(p); ok('Drei Übungen, am Anfang ohne Geräte', bare.length === 3 && await p.getAttribute('[data-action=offer-gear][data-on=""]', 'aria-pressed') === 'true', bare.join());
    await p.click('[data-action=offer-gear][data-on="1"]'); const gear = await names(p); ok('Mit Geräten andere Übungen, Wahl gemerkt', gear.length === 3 && gear.join() !== bare.join() && (await read(p)).settings.counterGear === true, gear.join());
    await p.click('[data-action=bal-swap] >> nth=0'); ok('Tauschen', (await names(p)).length === 3 && !(await names(p)).includes(gear[0]), (await names(p)).join());
    ok('Vorne und hinten zugleich, klein', await p.locator('.bal-figs .bal-fig[data-view=front]').count() === 2 && await p.locator('.bal-figs .bal-fig[data-view=back]').count() === 2 && (await p.locator('.bal-figs').first().boundingBox()).height < 190);
    const cols = (await p.innerText('.bal-cols')).replace(/\s+/g, ' '), verdict = await p.innerText('.bal-verdict'); ok('Letzte und nächste sieben Tage bewertet', /Letzte 7 Tage Noch leer.*Nächste 7 Tage Einseitig Stufe 1 von 4/i.test(cols) && /nichts abgehakt.*solltest du wirklich etwas ändern.*Ab Montag ist noch nichts geplant/.test(verdict) && await p.locator('.rate-bar i').count() === 2, cols + verdict);
    await p.click('[data-action=bal-large] >> nth=0'); await painted(p); ok('Antippen zeigt den Körper groß, auch mit den Übungen', /Mit den Übungen/.test(await p.innerText('.bal-large')) && (await p.locator('.bal-large .bal-fig').first().boundingBox()).width > 120); await pic(p, 'balance-gross'); await p.click('.modal [data-action=close]');
    // Eine Übung heute, dann alle morgen
    const [first] = await names(p); await p.click('.offer [data-action=offer-add] >> nth=0'); let s = await read(p);
    ok('Eine Übung heute, Balance bleibt offen', s.days[L.tk].items.length === 4 && !s.days[L.tk].items[3].extra && /heute eingetragen/i.test(await p.innerText('.toast.undo')) && await p.locator('.balance').count() === 1 && !(await names(p)).includes(first), JSON.stringify([s.days[L.tk].items.length, await p.innerText('.toast.undo'), first, await names(p)]));
    await p.click('.toast.undo button'); ok('Rückgängig', (await read(p)).days[L.tk].items.length === 3);
    await p.click('.offer-days button >> nth=1'); ok('Knopf nennt morgen', /alle drei morgen eintragen/i.test(await p.innerText('.balance > .big.primary'))); await p.click('.balance > .big.primary'); s = await read(p);
    ok('Alle drei morgen', s.days.do.items.length === 3 && s.days.do.title !== 'Ruhetag', JSON.stringify(s.days.do)); await p.click('.toast.undo button'); s = await read(p); ok('Rückgängig: wieder Ruhetag', !s.days.do.items.length && s.days.do.title === 'Ruhetag');
    // Die nächsten sieben Tage reichen in die nächste Woche. Was dort eingetragen ist, zählt gleich mit
    const bar = () => p.$$eval('.bal-col:nth-child(2) .rate-bar i:last-child', ([i]) => parseFloat(i.style.width)), before = await bar();
    await p.click('.offer-days button >> nth=5'); await p.click('.offer [data-action=offer-add] >> nth=0'); s = await read(p); ok('Nächster Montag, ohne die Woche zu wechseln', Object.values(s.weeks).some(w => w.mo.items.length === 1) && /Nächste 7 Tage/i.test(await p.innerText('.week-bar')) && await bar() > before, String([before, await bar()]));
    await p.click('.toast.undo button'); ok('Rückgängig am nächsten Montag', Object.values((await read(p)).weeks).every(w => !w.mo.items.length && w.mo.title === 'Ruhetag'));
    await p.click('[aria-label="Woche vor"]'); ok('Kommende Woche: Plan ohne und mit den Übungen', /Geplant[^]*Mit den Übungen/i.test(await p.innerText('.bal-cols')) && /Nächste Woche/i.test(await p.innerText('.week-bar')));
    noErrors(errs); await done();
  },
  async muskel() {
    const { page: p, errs, done } = await L.open({ state: L.st({ log: [] }), hash: '#balance', scale: true }); await L.aufklappen(p);
    ok('Je Muskel die letzten und nächsten sieben Tage', /Letzte 7 Tage[^]*Nächste 7 Tage/.test(await p.innerText('.mus >> nth=0')) && await p.locator('.mus').count() === 17); await p.click('.mus[data-m=quads]'); const text = await p.innerText('.modal');
    ok('Muskel: was mitzählt und was passt', /Goblet Squat/i.test(text) && await p.locator('.modal [data-action=add-from-detail]').count() > 0, text); await pic(p, 'balance-muskel');
    await p.click('.modal [data-action=muscle-gear][data-on="1"]'); ok('Geräte umschalten im Fenster', await p.getAttribute('.modal [data-on="1"]', 'aria-pressed') === 'true');
    await p.click('.modal [data-action=add-from-detail] >> nth=0'); await p.click('.modal [data-day=fr]'); ok('Eingetragen, Einzelheiten bleiben offen', (await read(p)).days.fr.items.length === 1 && await p.locator('.bal-more details[open]').count() > 0);
    noErrors(errs); await done();
  },
  // Leere Woche und eine frühere: keine Vorschläge für die Vergangenheit
  async leer() {
    const state = L.st(); for (const day of Object.values(state.days)) Object.assign(day, { title: 'Ruhetag', items: [] });
    const { page: p, errs, done } = await L.open({ state, hash: '#balance' }); await painted(p); ok('Leere Woche', /noch nichts geplant/i.test(await p.innerText('.bal-verdict')) && (await names(p)).length === 3); noErrors(errs); await done();
    const old = new Date(); old.setDate(old.getDate() - (old.getDay() + 6) % 7 - 7); const key = `${old.getFullYear()}-${String(old.getMonth() + 1).padStart(2, '0')}-${String(old.getDate()).padStart(2, '0')}`;
    const b = await L.open({ state: L.st({ weeks: { [key]: L.st().days } }), hash: '#balance' }); await painted(b.page); await b.page.click('[aria-label="Woche zurück"]'); await painted(b.page);
    ok('Frühere Woche: nur ansehen', await b.page.locator('.bal-fig').count() === 2 && !(await b.page.locator('.offer, .offer-days, .balance [data-action=ask-coach]').count()), await b.page.innerText('.balance h2')); noErrors(b.errs); await b.done();
  },
  async coach() {
    const entry = (id, warum) => ({ id, saetze: 4, wdh: '8-10', gewicht: 20, pause: 60, warum });
    const args = { mit_geraeten: [entry('rdl', 'Po <b>und</b> Beine'), entry('lat_pulldown', 'Rücken'), entry('gibtsnicht', 'x')], ohne_geraete: [entry('surf_paddle', 'Rücken'), entry('cable_row', 'braucht ein Gerät')] };
    const a = await L.open({ state: L.st({ settings: { geminiKey: 'AIzaTEST' } }), hash: '#balance', net: true, scale: true }), { page: p } = a, bodies = [];
    await a.c.route(u => !u.hostname.includes('localhost'), r => {
      if (!/generativelanguage/.test(r.request().url())) return r.abort();
      bodies.push(r.request().postData()); const parts = bodies.length > 1 ? [{ text: 'Damit holst du auf.' }] : [{ functionCall: { name: 'uebungen_vorschlagen', args } }];
      r.fulfill({ contentType: 'text/event-stream', headers: { 'access-control-allow-origin': '*' }, body: 'data: ' + JSON.stringify({ candidates: [{ content: { parts }, finishReason: 'STOP' }] }) + '\n\n' });
    });
    await p.click('[data-action=ask-coach]'); await L.bis(async () => bodies.length > 1 && !(await p.locator('[data-action=chat-stop]').count()));
    const asked = await p.innerText('.msg.u'); ok('Coach bekommt gleich, was fehlt', /Es fehlt: .*Waden/.test(asked) && /mit und einmal ohne Geräte/.test(asked) && /uebungen_vorschlagen/.test(bodies[0]), asked);
    ok('Unpassendes fällt weg und der Coach erfährt es', (await names(p)).join() === 'Paddeln im Liegen' && /gibtsnicht, cable_row/.test(bodies[1]), (await names(p)).join());
    await p.click('[data-action=offer-gear][data-on="1"]'); ok('Umschalten im Chat, Text vom Coach ohne HTML', (await names(p)).length === 2 && /<b>und<\/b>/.test(await p.innerText('.offers'))); await pic(p, 'balance-coach');
    await p.click('.offer-days button >> nth=1'); await p.click('.offer [data-action=offer-add] >> nth=0'); let s = await read(p); const it = s.days.do.items[0];
    ok('Morgen mit den Werten des Coachs', it?.exId === 'rdl' && it.sets === 4 && it.reps === '8-10' && it.weight === 20 && it.rest === 60 && await p.locator('.offer button:disabled').count() === 1, JSON.stringify(it));
    await p.reload(); await p.waitForSelector('.offers'); ok('Karte bleibt nach Neustart', (await names(p)).length === 2); noErrors(a.errs); await a.done();
    // Ohne Schlüssel steht die Nachricht zum Abschicken bereit
    const b = await L.open({ state: L.st(), hash: '#balance' }); await b.page.click('[data-action=ask-coach]'); ok('Ohne Schlüssel: Nachricht bereit', /ohne Geräte/.test(await b.page.inputValue('#chat-in'))); noErrors(b.errs); await b.done();
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => { bad++; console.log('FEHLER', k, e.message.slice(0, 500)); }).then(() => process.exit(bad ? 1 : 0));

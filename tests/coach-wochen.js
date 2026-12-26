// Der Coach ändert mehrere oder alle acht Wochen auf einmal. Gemini ist nachgestellt
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const read = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const pic = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : 0);
const noErrors = errs => ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED|Access is denied/.test(e)).length, errs.join());
const ALL = ['diese', 'naechste', 'uebernaechste', 'in_3_wochen', 'in_4_wochen', 'in_5_wochen', 'in_6_wochen', 'in_7_wochen'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monday = n => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - (d.getDay() + 6) % 7 + 7 * n); return iso(d); };
const LEER = Object.fromEntries(['do', 'fr', 'sa', 'so'].map(k => [k, { titel: 'Ruhetag', uebungen: [] }]));
const plan = (wochen, id, extra = {}) => ({ functionCall: { name: 'plan_vorschlagen', args: { wochen, dauerhaft: true, zusammenfassung: `Plan mit ${id}`, tage: { mi: { titel: 'Neu', uebungen: [{ id, saetze: 3, wdh: '8', gewicht: 60, pause: 90 }] }, ...LEER }, ...extra } } });
const weekOf = (s, n) => (n ? s.weeks[monday(n)] : s.days);
const exercises = (s, n) => (weekOf(s, n) ? Object.values(weekOf(s, n)).flatMap(d => d.items.map(it => it.exId)).join() : '');
// Öffnet die App, schickt eine Nachricht und lässt „Gemini“ mit diesen Werkzeugaufrufen antworten
async function ask(state, calls) {
  const a = await L.open({ state: { ...state, settings: { geminiKey: 'AIzaTEST' } }, net: true, scale: true }), { page: p } = a; a.bodies = [];
  await a.c.route(u => !u.hostname.includes('localhost'), r => {
    if (!/generativelanguage/.test(r.request().url())) return r.abort();
    a.bodies.push(r.request().postData());
    const parts = a.bodies.length > 1 ? [{ text: 'Passt das so?' }] : calls;
    r.fulfill({ contentType: 'text/event-stream', headers: { 'access-control-allow-origin': '*' }, body: 'data: ' + JSON.stringify({ candidates: [{ content: { parts }, finishReason: 'STOP' }] }) + '\n\n' });
  });
  await p.click('[data-tab=chat]'); await p.fill('#chat-in', 'Bitte anpassen'); await p.click('[data-action=chat-send]');
  await L.bis(async () => a.bodies.length > 1 && !(await p.locator('[data-action=chat-stop]').count()));
  return a;
}
const program = () => L.st({ weekOf: monday(0), program: { name: 'Test', start: monday(0), weeks: 8, ease: false } });
const T = {
  // Zwei Abschnitte, eine leichte Woche: alle acht Wochen mit einem Tipp übernommen und zurückgeholt
  async alle() {
    const a = await ask(program(), [plan(ALL.slice(0, 4).map(woche => ({ woche })), 'back_squat'), plan(ALL.slice(4).map(woche => (woche === 'in_7_wochen' ? { woche, gewicht_prozent: 60, saetze_plus: -1 } : { woche })), 'front_squat')]), { page: p } = a;
    ok('Coach kennt alle Wochen', ALL.every(w => a.bodies[0].includes(`woche: ${w}`)) && /auch alle auf einmal/.test(a.bodies[0]));
    ok('Karte zeigt acht Wochen', /8 Wochen/i.test(await p.innerText('.proposal')) && await p.locator('.proposal details').count() === 8); await pic(p, 'coach-8-wochen');
    { const s = await read(p); ok('Vorher nichts geändert', ALL.slice(1).every((_, i) => !exercises(s, i + 1))); }
    await p.click('[data-action=apply-proposal]'); let s = await read(p);
    ok('Alle acht Wochen geändert', ALL.every((_, n) => exercises(s, n) === (n < 4 ? 'back_squat' : 'front_squat')), ALL.map((_, n) => exercises(s, n)).join(' | '));
    const light = weekOf(s, 7).mi.items[0]; ok('Leichte Woche', light.weight === 35 && light.sets === 2 && weekOf(s, 6).mi.items[0].weight === 60, JSON.stringify(light));
    ok('Eigene Kennung je Woche', new Set(ALL.map((_, n) => weekOf(s, n).mi.items[0].uid)).size === 8); ok('Programm läuft weiter', s.program.name === 'Test' && s.program.start === monday(0));
    await p.reload(); await p.click('[data-tab=plan]'); await p.click('[aria-label="Woche vor"]'); ok('Zurückholen auch in der nächsten Woche', /alle 8 geänderten/.test(await p.innerText('main'))); await pic(p, 'coach-zurueckholen');
    await p.click('[data-action=undo-plan]'); s = await read(p);
    ok('Alles zurückgeholt', exercises(s, 0) === 'goblet_squat,plank,db_row' && ALL.slice(1).every((_, i) => !exercises(s, i + 1)) && !s.undoPlan, ALL.map((_, n) => exercises(s, n)).join(' | '));
    ok('Kommende Wochen wieder als Vorschau', /Vorschau/.test(await p.innerText('main')) && /Goblet/i.test(await p.innerText('main')));
    noErrors(a.errs); await a.done();
  },
  // Einmalige Ausnahme: Die Woche danach läuft weiter wie vorher. Dauerhaft: Spätere Wochen bauen darauf auf
  async ausnahme() {
    for (const dauerhaft of [false, true]) {
      const a = await ask(program(), [plan([{ woche: 'uebernaechste' }], 'back_squat', { dauerhaft })]), { page: p } = a; await p.click('[data-action=apply-proposal]'); ok('Plan zeigt die geänderte Woche', /Back Squat|Kniebeuge/i.test(await p.innerText('main'))); await p.click('.week-bar .now');
      const seen = []; for (let n = 1; n < 5; n++) { await p.click('[aria-label="Woche vor"]'); const t = await p.innerText('main'); seen.push(/Goblet/i.test(t) ? 'alt' : 'neu'); }
      ok(dauerhaft ? 'Dauerhaft: spätere Wochen ziehen mit' : 'Ausnahme: nur diese Woche', seen.join() === (dauerhaft ? 'alt,neu,neu,neu' : 'alt,neu,alt,alt'), seen.join());
      noErrors(a.errs); await a.done();
    }
  },
  // Tage benennen: Ein Tag ohne Übungen und ein Trainingstag, in allen Wochen, ohne die Vorschau festzuschreiben
  async namen() {
    const name = (tag, text) => ({ functionCall: { name: 'tag_benennen', args: { wochen: ALL, tag, name: text } } });
    const a = await ask(program(), [name('so', 'Physio'), name(L.tk, 'Rücken fit')]), { page: p } = a; const s = await read(p);
    ok('Tage benannt', s.days.so.title === 'Physio' && s.days[L.tk].title === 'Rücken fit' && s.days[L.tk].items.length === 3); ok('Kommende Wochen bleiben Vorschau', ALL.slice(1).every((_, i) => !exercises(s, i + 1)));
    ok('Zeile im Chat', /Sonntag benannt: Physio/.test(await p.innerText('main'))); ok('Coach sieht die Namen', /Sonntag, [\d.]+: Physio \(ohne Übungen\)/.test(a.bodies[1]));
    await p.click('[data-tab=plan]'); const title = k => p.inputValue(`[data-action=day-title][data-day=${k}]`); await pic(p, 'coach-namen');
    for (let n = 0; n < 8; n++) { if (n) await p.click('[aria-label="Woche vor"]'); if (await title('so') !== 'Physio' || await title(L.tk) !== 'Rücken fit') ok(`Name in Woche ${n + 1}`, false, await title('so')); }
    noErrors(a.errs); await a.done();
    const b = await ask(program(), [plan([{ woche: 'diese' }], 'back_squat', { tage: { do: { titel: 'Beine', uebungen: [{ id: 'back_squat', saetze: 3, wdh: '8', gewicht: 60, pause: 90 }] }, fr: { titel: 'Physio', uebungen: [] }, sa: { titel: 'Ruhe', uebungen: [] } } })]);
    await b.page.click('[data-action=apply-proposal]'); const t = (await read(b.page)).days; ok('Namen aus dem Planvorschlag', t.do.title === 'Beine' && t.fr.title === 'Physio' && t.sa.title === 'Ruhetag', `${t.fr.title} ${t.sa.title}`); await b.done();
  },
  // Lees Fall vom 26.12.: Heute war Surfen, der Coach legt Ausgleichsübungen für heute dazu. Danach stehen sie sichtbar im Plan
  async ausgleich() {
    const tag = L.tk, state = () => { const s = program(); s.days[tag] = { title: 'Ruhetag', items: [], sport: [{ uid: 'surf1', id: 'surf', min: 90, level: 2 }] }; s.days.mo = { title: 'Beine', items: [L.it('back_squat', 'm1')], warmup: ['yoga_cat_cow'] }; s.folded = { [iso(new Date())]: iso(new Date()) }; return s; };
    const neu = { functionCall: { name: 'uebung_anlegen', args: { name: 'Schulterkreisen am Boden', name_englisch: 'Floor shoulder circles', saetze: 2, wdh: '10', gewicht: 0, pause: 30, hauptmuskeln: ['shoulders'] } } };
    const heute = ids => plan([{ woche: 'diese' }], '', { dauerhaft: false, zusammenfassung: 'Ausgleich zum Surfen', tage: { [tag]: { titel: 'Ausgleich', uebungen: ids.map(id => ({ id, saetze: 2, wdh: '10', gewicht: 0, pause: 45 })) } } });
    // Neue Übung und Plan in derselben Antwort: Die ID kennt der Coach noch nicht, er nennt den Namen
    const a = await ask(state(), [neu, heute(['Schulterkreisen am Boden', 'bird_dog'])]), { page: p } = a;
    await pic(p, 'coach-ausgleich-karte'); await p.click('[data-action=apply-proposal]'); const s = await read(p);
    ok('Beide Übungen stehen heute im Plan', s.days[tag].items.map(it => it.exId).join() === `${s.custom[0].id},bird_dog`, JSON.stringify(s.days[tag].items.map(it => it.exId)));
    ok('Surfen bleibt', s.days[tag].sport.length === 1);
    ok('Nicht genannte Tage bleiben, wie sie waren', s.days.mo.title === 'Beine' && s.days.mo.items[0]?.uid === 'm1' && s.days.mo.warmup.length === 1, JSON.stringify(s.days.mo));
    ok('Plan ist offen und der Tag aufgeklappt', await p.locator(`.day.today .ex-row:has-text("Bird Dog")`).isVisible()); await pic(p, 'coach-ausgleich-plan');
    noErrors(a.errs); await a.done();
    // Erfundene ID: keine Karte, auf der Übungen fehlen, sondern eine Rückmeldung an den Coach
    const b = await ask(state(), [heute(['bird_dog', 'gibt_es_nicht'])]);
    ok('Erfundene Übung: kein halber Vorschlag', !(await b.page.locator('.proposal').count()) && /gibt_es_nicht/.test(b.bodies[1])); await b.done();
    const c = await ask(state(), [plan([{ woche: 'diese' }], '', { tage: { samstag: { titel: 'X', uebungen: [] } } })]);
    ok('Kein bekannter Tag: kein leerer Vorschlag', !(await c.page.locator('.proposal').count())); await c.done();
  },
  // Der Coach weiß bei der nächsten Nachricht, was er vorgeschlagen hat und was daraus wurde. Ein offener Vorschlag übersteht den Neustart
  async gedaechtnis() {
    const a = await ask(program(), [plan([{ woche: 'diese' }], '', { zusammenfassung: 'Strandausgleich', tage: { [L.tk]: { titel: 'Strand', uebungen: [{ id: 'bird_dog', saetze: 2, wdh: '10', gewicht: 0, pause: 45 }] } } })]), { page: p } = a;
    const send = async text => { const n = a.bodies.length; await p.click('[data-tab=chat]'); await p.fill('#chat-in', text); await p.click('[data-action=chat-send]'); await L.bis(async () => a.bodies.length > n && !(await p.locator('[data-action=chat-stop]').count())); return JSON.parse(a.bodies.at(-1)).systemInstruction.parts[0].text.split('## Deine letzten Planvorschläge')[1].split('\n## ')[0]; };
    ok('Vorher keine Vorschläge', /noch keine/.test(JSON.parse(a.bodies[0]).systemInstruction.parts[0].text.split('## Deine letzten Planvorschläge')[1].slice(0, 20)));
    await p.reload(); await p.click('[data-tab=chat]'); ok('Vorschlag nach Neustart noch da', await L.bis(async () => await p.locator('.proposal.open').count() === 1));
    let t = await send('Er fehlt im Plan'); ok('Coach weiß: noch offen', /Strandausgleich/.test(t) && /OFFEN/.test(t) && /bird_dog/.test(t), t);
    await p.click('[data-action=apply-proposal]'); let s = await read(p); ok('Nach Neustart übernommen, Karte weg', s.days[L.tk].items.map(it => it.exId).join() === 'bird_dog' && s.proposals[0].status === 'taken');
    await p.click('[data-action=undo-plan]'); t = await send('Er fehlt immer noch'); ok('Coach weiß: rückgängig gemacht', /RÜCKGÄNGIG/.test(t) && !/OFFEN/.test(t) && !(await p.locator('.proposal.open').count()), t);
    await p.click('[data-action=chat-clear]'); s = await read(p); ok('Verlauf löschen vergisst Vorschläge', !s.proposals.length);
    noErrors(a.errs); await a.done();
  },
  // Der Coach denkt nur kurz nach. Lehnt ein älteres Modell die Denkstufe ab, geht dieselbe Anfrage ohne sie durch
  async denkstufe() {
    for (const old of [false, true]) {
      const a = await L.open({ state: { ...program(), settings: { geminiKey: 'AIzaTEST' } }, net: true }), { page: p } = a; const levels = [], urls = [];
      await a.c.route(u => !u.hostname.includes('localhost'), r => {
        if (!/generativelanguage/.test(r.request().url())) return r.abort();
        const level = r.request().postDataJSON().generationConfig?.thinkingConfig?.thinkingLevel; levels.push(level); urls.push(r.request().url());
        const headers = { 'access-control-allow-origin': '*' };
        if (old && level) return r.fulfill({ status: 400, contentType: 'application/json', headers, body: JSON.stringify({ error: { code: 400, status: 'INVALID_ARGUMENT', message: 'Thinking level is not supported for this model.' } }) });
        r.fulfill({ contentType: 'text/event-stream', headers, body: 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Passt gut.' }] }, finishReason: 'STOP' }] }) + '\n\n' });
      });
      await p.click('[data-tab=chat]'); await p.fill('#chat-in', 'Hallo'); await p.click('[data-action=chat-send]');
      ok(old ? 'Älteres Modell antwortet auch' : 'Antwort da', await L.bis(async () => /Passt gut/.test(await p.innerText('main')) && !(await p.locator('[data-action=chat-stop]').count())));
      ok('Denkstufe', levels.join() === (old ? 'low,' : 'low') && new Set(urls).size === 1, `${levels.join()} ${urls.join()}`); ok('Keine Fehlerkarte', !(await p.locator('#chat-err').count())); await a.done();
    }
  },
  // Ein stummes Modell hält den Coach nicht auf: Nach 10 s fragt die App das nächste und beginnt danach gleich mit ihm
  async stumm() {
    const a = await L.open({ state: { ...program(), settings: { geminiKey: 'AIzaTEST' } }, net: true }), { page: p } = a; let urls = [], broken = false;
    await a.c.route(u => !u.hostname.includes('localhost'), r => {
      const url = r.request().url(); if (!/generativelanguage/.test(url)) return r.abort();
      const model = url.match(/models\/([^:]+)/)[1]; urls.push(model); const headers = { 'access-control-allow-origin': '*' };
      if (broken) return r.fulfill({ status: 400, contentType: 'application/json', headers, body: JSON.stringify({ error: { code: 400, message: 'API key not valid.' } }) });
      if (model === 'gemini-flash-latest') return; // schweigt
      r.fulfill({ contentType: 'text/event-stream', headers, body: 'data: ' + JSON.stringify({ modelVersion: 'lite-test', usageMetadata: { thoughtsTokenCount: 12, candidatesTokenCount: 5 }, candidates: [{ content: { parts: [{ text: 'Geheimer Gedanke', thought: true }, { text: 'Passt gut.' }] }, finishReason: 'STOP' }] }) + '\n\n' });
    });
    const send = async () => { urls = []; const t = Date.now(); await p.fill('#chat-in', 'Hallo'); await p.click('[data-action=chat-send]'); await L.bis(async () => !(await p.locator('[data-action=chat-stop]').count())); return Date.now() - t; };
    await p.click('[data-tab=chat]'); let ms = await send();
    ok('Zweites Modell springt ein', ms > 9000 && ms < 14000 && urls.join() === 'gemini-flash-latest,gemini-flash-lite-latest', `${ms} ${urls}`);
    ok('Antwort da, Gedanken nicht', /Passt gut/.test(await p.innerText('.chat')) && !/Geheimer/.test(await p.innerText('main')) && !/Geheimer/.test(JSON.stringify(await read(p))));
    await p.click('.timing summary'); ok('Zeiten je Schritt', /Schritt 1: lite-test, Reaktion nach 1\d,?\d* s.*12 Tokens gedacht, 5 geschrieben/.test(await p.innerText('.timing')), await p.innerText('.timing')); await pic(p, 'coach-zeiten');
    ms = await send(); ok('Danach gleich das schnelle Modell', ms < 5000 && urls.join() === 'gemini-flash-lite-latest', `${ms} ${urls}`);
    broken = true; ms = await send(); ok('Falscher Schlüssel sofort gemeldet', ms < 5000 && urls.length === 1 && /API key not valid/.test(await p.innerText('#chat-err')), `${ms} ${urls}`); await a.done();
  },
  // Lees Wünsche vom 26.12.: Datum am Vorschlag, heute dazulegen ohne Abgehaktes zu ersetzen, im Chat rückgängig machen
  async heute() {
    const state = () => { const s = program(); s.log = [1, 2].map(set => ({ id: 'l' + set, date: iso(new Date()), day: L.tk, uid: 'a', exId: 'goblet_squat', set, reps: '8', weight: 22.5 })); return s; };
    const tag = (ids, extra) => plan([{ woche: 'diese' }], '', { zusammenfassung: 'Ausgleich', tage: { [L.tk]: { titel: 'Ausgleich', uebungen: ids.map(id => ({ id, saetze: 2, wdh: '10', gewicht: 0, pause: 45 })), ...extra } } });
    const ids = s => s.days[L.tk].items.map(it => it.exId).join();
    const a = await ask(state(), [tag(['bird_dog'], { ergaenzen: true })]), { page: p } = a, prompt = JSON.parse(a.bodies[0]).systemInstruction.parts[0].text;
    ok('Coach kennt heute als Woche und Tag', /Heute ist Mittwoch, .*woche: diese, Tag: mi/.test(prompt) && /Heute schon abgehakt: Goblet Squat[^\n]*2 Sätze/i.test(prompt), prompt.match(/Heute ist.*\n.*/)?.[0]);
    ok('Coach erfährt das Datum', /für: Mittwoch, .*heute/.test(a.bodies[1]));
    ok('Datum an der Karte', /Mittwoch, \d+\.\d+\. \(heute\)/i.test(await p.innerText('.proposal.open .section-label'))); await pic(p, 'coach-heute-karte');
    await p.click('[data-action=apply-proposal]'); let s = await read(p); ok('Dazugelegt, nichts ersetzt', ids(s) === 'goblet_squat,plank,db_row,bird_dog' && s.days[L.tk].items[0].uid === 'a', ids(s));
    await p.click('[data-tab=chat]'); ok('Übernommenes bleibt im Chat', /Übernommen · Mittwoch/i.test(await p.innerText('.proposal.taken'))); await pic(p, 'coach-uebernommen');
    await p.reload(); await p.click('[data-tab=chat]'); await p.click('[data-action=undo-proposal]'); s = await read(p);
    ok('Rückgängig im Chat', ids(s) === 'goblet_squat,plank,db_row' && s.log.length === 2 && s.proposals[0].status === 'undone' && !(await p.locator('.proposal').count()), ids(s)); noErrors(a.errs); await a.done();
    // Der Coach ersetzt den Tag: Abgehaktes bleibt trotzdem, auch wenn danach etwas abgehakt und dann zurückgeholt wird
    const b = await ask(state(), [tag(['bird_dog'])]); await b.page.click('[data-action=apply-proposal]'); s = await read(b.page);
    ok('Ersetzen lässt Abgehaktes stehen', ids(s) === 'goblet_squat,bird_dog' && s.days[L.tk].items[0].uid === 'a', ids(s));
    await b.page.click(`.tick[data-uid="${s.days[L.tk].items[1].uid}"]`); await L.bis(async () => (await read(b.page)).log.length > 2); await b.page.keyboard.press('Escape');
    await b.page.click('[data-tab=chat]'); await b.page.click('[data-action=undo-proposal]'); s = await read(b.page); ok('Zurückholen lässt seitdem Abgehaktes stehen', ids(s) === 'goblet_squat,plank,db_row,bird_dog', ids(s)); await b.done();
    // Leerer Tag: Rückgängig geht auch dort. Vergangene Tage nimmt der Coach nicht an
    const leer = program(); leer.days[L.tk] = { title: 'Ruhetag', items: [] };
    const c = await ask(leer, [tag(['bird_dog'])]); await c.page.click('[data-action=apply-proposal]'); await c.page.click('[data-tab=chat]'); await c.page.click('[data-action=undo-proposal]'); ok('Rückgängig an leerem Tag', !ids(await read(c.page))); await c.done();
    const d = await ask(state(), [plan([{ woche: 'diese' }], '', { tage: { mo: { titel: 'X', uebungen: [] } } })]); ok('Vergangener Tag abgelehnt', !(await d.page.locator('.proposal').count()) && /schon vorbei/.test(d.bodies[1])); await d.done();
  },
  // Lee, 26.12.: Der Coach nannte für heute andere Übungen, als im Plan standen. Heute Getauschtes zeigte ihm noch die alte Übung
  async jetzt() {
    const st = program(), day = st.days[L.tk]; day.items[0] = { ...L.it('leg_press', 'a', 2, '10', 50), swap: { exId: 'goblet_squat', sets: 2, reps: '8-10', weight: 22.5, rest: 90, date: iso(new Date()) } };
    st.gchat = [{ role: 'user', parts: [{ text: 'Was steht heute an?' }] }, { role: 'model', parts: [{ text: 'Heute ist Kreuzheben dran.' }] }];
    const a = await ask(st, [plan([{ woche: 'naechste' }], 'back_squat')]), { page: p } = a, body = n => JSON.parse(a.bodies[n]);
    const asked = n => body(n).contents.filter(m => m.role === 'user' && !m.parts.some(x => x.functionResponse)).at(-1).parts;
    const now = asked(0).at(-1).text;
    ok('Heutiger Tag steht an der letzten Frage', asked(0)[0].text === 'Bitte anpassen' && /HEUTE geplant: Ganzkörper\n  - Beinpresse[^\n]*nur heute statt Goblet Squat[^\n]*\n  - [^\n]*Plank/i.test(now) && /MORGEN geplant: Ruhetag/.test(now), now);
    ok('Wochenplan nennt dieselbe Übung', /Beinpresse[^\n]*nur heute statt/i.test(body(0).systemInstruction.parts[0].text)); ok('Auch nach einem Werkzeug', /HEUTE geplant/.test(asked(1).at(-1).text));
    ok('Verlauf bleibt sauber', !/HEUTE geplant/.test(JSON.stringify((await read(p)).gchat)));
    await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.REPORT = t; } } }); }); await p.click('[data-action=chat-report]'); await L.bis(() => p.evaluate(() => !!window.REPORT)); const report = await p.evaluate(() => window.REPORT); await pic(p, 'coach-bericht');
    ok('Fehlerbericht ohne Schlüssel', report.includes(now) && /NUTZER: Bitte anpassen/.test(report) && /COACH: Passt das so/.test(report) && !/AIza/.test(report), report.slice(0, 900)); noErrors(a.errs); await a.done();
  },
  async unsinn() {
    const a = await ask(program(), [plan([{ woche: 'in_9_wochen' }], 'back_squat')]);
    ok('Unbekannte Woche ändert nichts', !(await a.page.locator('.proposal.open').count()) && /Unbekannte Woche/.test(a.bodies[1])); await a.done();
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => { bad++; console.log('FEHLER', k, e.message.slice(0, 500)); }).then(() => process.exit(bad ? 1 : 0));

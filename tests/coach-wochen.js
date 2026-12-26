// Der Coach ändert mehrere oder alle acht Wochen auf einmal. Gemini ist nachgestellt
const L = require('./lib.js'); let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const read = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const pic = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : 0);
const noErrors = errs => ok('Keine Fehler', !errs.filter(e => !/ERR_FAILED|Access is denied/.test(e)).length, errs.join());
const ALL = ['diese', 'naechste', 'uebernaechste', 'in_3_wochen', 'in_4_wochen', 'in_5_wochen', 'in_6_wochen', 'in_7_wochen'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monday = n => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - (d.getDay() + 6) % 7 + 7 * n); return iso(d); };
const plan = (wochen, id, extra = {}) => ({ functionCall: { name: 'plan_vorschlagen', args: { wochen, dauerhaft: true, zusammenfassung: `Plan mit ${id}`, tage: { mo: { titel: 'Neu', uebungen: [{ id, saetze: 3, wdh: '8', gewicht: 60, pause: 90 }] } }, ...extra } } });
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
    const light = weekOf(s, 7).mo.items[0]; ok('Leichte Woche', light.weight === 35 && light.sets === 2 && weekOf(s, 6).mo.items[0].weight === 60, JSON.stringify(light));
    ok('Eigene Kennung je Woche', new Set(ALL.map((_, n) => weekOf(s, n).mo.items[0].uid)).size === 8); ok('Programm läuft weiter', s.program.name === 'Test' && s.program.start === monday(0));
    await p.reload(); await p.click('[data-tab=plan]'); await p.click('[aria-label="Woche vor"]'); ok('Zurückholen auch in der nächsten Woche', /alle 8 geänderten/.test(await p.innerText('main'))); await pic(p, 'coach-zurueckholen');
    await p.click('[data-action=undo-plan]'); s = await read(p);
    ok('Alles zurückgeholt', exercises(s, 0) === 'goblet_squat,plank,db_row' && ALL.slice(1).every((_, i) => !exercises(s, i + 1)) && !s.undoPlan, ALL.map((_, n) => exercises(s, n)).join(' | '));
    ok('Kommende Wochen wieder als Vorschau', /Vorschau/.test(await p.innerText('main')) && /Goblet/i.test(await p.innerText('main')));
    noErrors(a.errs); await a.done();
  },
  // Einmalige Ausnahme: Die Woche danach läuft weiter wie vorher. Dauerhaft: Spätere Wochen bauen darauf auf
  async ausnahme() {
    for (const dauerhaft of [false, true]) {
      const a = await ask(program(), [plan([{ woche: 'uebernaechste' }], 'back_squat', { dauerhaft })]), { page: p } = a; await p.click('[data-action=apply-proposal]'); await p.click('[data-tab=plan]');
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
    ok('Zeile im Chat', /Sonntag benannt: Physio/.test(await p.innerText('main'))); ok('Coach sieht die Namen', /Sonntag: Physio \(ohne Übungen\)/.test(a.bodies[1]));
    await p.click('[data-tab=plan]'); const title = k => p.inputValue(`[data-action=day-title][data-day=${k}]`); await pic(p, 'coach-namen');
    for (let n = 0; n < 8; n++) { if (n) await p.click('[aria-label="Woche vor"]'); if (await title('so') !== 'Physio' || await title(L.tk) !== 'Rücken fit') ok(`Name in Woche ${n + 1}`, false, await title('so')); }
    noErrors(a.errs); await a.done();
    const b = await ask(program(), [plan([{ woche: 'diese' }], 'back_squat', { tage: { mo: { titel: 'Beine', uebungen: [{ id: 'back_squat', saetze: 3, wdh: '8', gewicht: 60, pause: 90 }] }, di: { titel: 'Physio', uebungen: [] }, mi: { titel: 'Ruhe', uebungen: [] } } })]);
    await b.page.click('[data-action=apply-proposal]'); const t = (await read(b.page)).days; ok('Namen aus dem Planvorschlag', t.mo.title === 'Beine' && t.di.title === 'Physio' && t.mi.title === 'Ruhetag', `${t.di.title} ${t.mi.title}`); await b.done();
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
  async unsinn() {
    const a = await ask(program(), [plan([{ woche: 'in_9_wochen' }], 'back_squat')]);
    ok('Unbekannte Woche ändert nichts', !(await a.page.locator('.proposal').count()) && /Unbekannte Woche/.test(a.bodies[1])); await a.done();
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (k, e) => { bad++; console.log('FEHLER', k, e.message.slice(0, 500)); }).then(() => process.exit(bad ? 1 : 0));

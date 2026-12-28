// „Hey Siri, Anleitung“ liest die Anleitung noch einmal vor, „Satz fertig“ hakt daneben weiter ab. ntfy.sh ist nachgestellt.
// SHOTS=ordner speichert Bilder.
const L = require('./lib');
let bad = 0;
const ok = (name, isGood, extra = '') => { if (!isGood) bad++; console.log(isGood ? 'ok  ' : 'FAIL', name, isGood ? '' : extra); };
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const problems = a => a.errs.filter(e => /^PE|Content Security/.test(e) && !/Access is denied/.test(e));
const settings = { geminiKey: 'test', bgTimer: false, audioIntro: true, welcomed: true, siriOn: true, siriTopic: 'satz-test' };

// Öffnet die App mit nachgestelltem ntfy.sh und Gemini. asked: bei Gemini bestellte Ansagen
async function open(change) {
  const st = L.st({ settings });
  change(st.days[L.tk]);
  const a = await L.open({ state: st, net: true });
  const asked = [];
  const pcm = Buffer.alloc(24000 * 2 * 2); // 2 s Ton
  for (let i = 0; i < 48000; i++) pcm.writeInt16LE(Math.round(8000 * Math.sin(i / 20)), i * 2);
  await a.c.route(u => !u.hostname.includes('localhost'), r => {
    const body = r.request().postData() || '';
    if (!/tts/.test(r.request().url() + body)) return r.abort();
    asked.push(JSON.parse(body).input?.[0].content[0].text);
    return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ audio: { mimeType: 'audio/l16;rate=24000', data: pcm.toString('base64') } }) });
  });
  await a.page.evaluate(async () => {
    window.EventSource = class extends EventTarget {
      constructor() { super(); window.ntfy = this; setTimeout(() => this.dispatchEvent(new Event('open'))); }
      close() {}
    };
    // Sagt Siri etwas: message wie beim echten Dienst, ohne eigenen Text schickt er „triggered“
    window.say = (message = 'triggered', age = 0) => ntfy.onmessage({ data: JSON.stringify({ event: 'message', id: String(Math.random()), time: Math.floor(Date.now() / 1000) - age, message }) });
    const audio = await import('./js/audio.js');
    window.heard = 0;
    audio.onSpeakingChange(on => { if (on) window.heard++; });
  });
  return { ...a, p: a.page, asked };
}
const heard = p => p.evaluate(() => window.heard);
// Wartet, bis nach dem Befehl eine weitere Ansage beginnt
async function sayGuide(p) {
  const before = await heard(p);
  await p.evaluate(() => say('anleitung'));
  return L.bis(async () => (await heard(p)) > before);
}

const T = {
  // Kraftübungen: Satz, Pause, nächste Übung
  async training() {
    const a = await open(day => { day.items = [L.it('goblet_squat', 'a', 2, '8', 20), L.it('db_row', 'c', 1, '10', 18)]; }), { p, asked } = a;
    await p.click('[data-tab=workout]');
    await p.click(`[data-action=start][data-day=${L.tk}]`);
    ok('Übung wird angesagt', await L.bis(async () => (await heard(p)) === 1));
    ok('alles vorbereitet', await L.bis(() => asked.includes('Training geschafft. Stark!')));
    const count = asked.length;
    ok('Anleitung kommt nochmal', await sayGuide(p));
    ok('gleiche Aufnahme, kein Kontingent verbraucht', asked.length === count, asked.slice(count).join());
    ok('kein Satz abgehakt', !(await state(p)).log.length && await p.isVisible('[data-action=set-done]'));
    let before = await heard(p);
    await p.evaluate(() => say('anleitung', 60));
    await p.waitForTimeout(2500);
    ok('alte Bitte bleibt still', (await heard(p)) === before);
    await p.evaluate(() => { import('./js/training/workout.js').then(m => { m.workout.session.readyAt = Date.now() - 5000; say(); }); });
    ok('„Satz fertig“ hakt weiter ab', await L.bis(async () => (await state(p)).log.length === 1));
    const repeated = () => p.evaluate(() => Promise.all([import('./js/training/workout.js'), import('./js/training/announcements.js')]).then(([{ workout: { session } }, { repeatText }]) => repeatText(session, session.nextStep())));
    ok('Pause vor Satz 2: gleiche Übung', /^Jetzt: Goblet/.test(await repeated()), await repeated());
    ok('auch in der Pause zu hören', await sayGuide(p));
    ok('Pause läuft weiter', await p.isVisible('#timer') && (await state(p)).log.length === 1);
    await p.click('[data-action=rest-skip]');
    await p.click('[data-action=set-done]');
    ok('Pause vor neuer Übung: die nächste', /^Jetzt: (?!Goblet)/.test(await repeated()), await repeated());
    ok('nächste Übung zu hören', await sayGuide(p));
    ok('weiter nichts nachbestellt', asked.length === count, asked.slice(count).join());
    ok('keine Fehler (Training)', !problems(a).length, problems(a).join());
    await a.done();
  },
  // Aufwärmseite: die nächste offene Übung, nichts wird abgehakt
  async aufwaermen() {
    const a = await open(day => { day.warmup = ['yoga_cat_cow', 'yoga_downdog']; }), { p, asked } = a;
    await p.click('[data-tab=workout]');
    await p.click(`[data-action=start][data-day=${L.tk}]`);
    await p.click('button[data-action=prep-tick] >> nth=0');
    ok('Aufwärmen: Anleitung zu hören', await sayGuide(p));
    const name = await p.evaluate(() => import('./js/store.js').then(m => m.exById('yoga_downdog').name));
    ok('die nächste ohne Haken', asked.some(t => t.startsWith(`${name}. `)), asked.join('|'));
    ok('kein weiterer Haken', (await p.locator('.prep.on').count()) === 1);
    ok('keine Fehler (Aufwärmen)', !problems(a).length, problems(a).join());
    await a.done();
  },
  // Geführter Teil: Die Übung beginnt von vorn, auf der zweiten Seite nur deren Ansage
  async gefuehrt() {
    const a = await open(day => { day.items = [L.it('yoga_low_lunge', 'b', 1, '30 s pro Seite'), L.it('yoga_child', 'c', 1, '30 s')]; }), { p } = a;
    await L.ohne3d(a);
    await p.evaluate(() => import('./js/store.js').then(m => m.update(s => { s.settings.guided = true; })));
    const now = () => p.evaluate(() => import('./js/training/guided.js').then(({ guided: g }) => `${g.index}/${g.side}/${g.phase}`));
    const jump = left => p.evaluate(secs => import('./js/training/guided.js').then(({ guided }) => { guided.left = secs; }), left);
    await p.click('[data-tab=workout]');
    await p.click(`[data-action=start][data-day=${L.tk}]`);
    ok('geführt läuft', await L.bis(async () => /^0\/1\/move/.test(await now()), 45000), await now());
    await jump(9);
    ok('geführt: Ansage nochmal', await sayGuide(p));
    ok('Zeit beginnt neu', (await p.evaluate(() => import('./js/training/guided.js').then(m => m.guided.left))) > 9);
    await L.bis(async () => /move/.test(await now()));
    await jump(0.1);
    ok('zweite Seite', await L.bis(async () => /^\d\/2\/move/.test(await now()), 45000), await now());
    const index = (await now())[0];
    ok('zweite Seite: Ansage nochmal', await sayGuide(p));
    ok('bleibt auf der zweiten Seite', (await now()).startsWith(`${index}/2/`) && !(await state(p)).log.length, await now());
    ok('keine Fehler (geführt)', !problems(a).length, problems(a).join());
    await a.done();
  },
  // Einrichten: zwei Adressen, jeder Befehl meldet sich in seinem Feld
  async einrichten() {
    const a = await open(() => {}), { p } = a;
    await p.click('[data-action=settings]');
    await p.click('[data-action=siri]');
    await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied = text; } } }); });
    await p.click('[data-action=siri-copy] >> nth=0');
    ok('Adresse für „Satz fertig“ unverändert', await L.bis(() => p.evaluate(() => window.copied === 'https://ntfy.sh/satz-test/trigger')), await p.evaluate(() => window.copied));
    await p.click('[data-command=guide]');
    ok('Adresse für „Anleitung“', await L.bis(() => p.evaluate(() => window.copied === 'https://ntfy.sh/satz-test/trigger?message=anleitung')), await p.evaluate(() => window.copied));
    await p.evaluate(() => say('anleitung'));
    ok('Test meldet „Anleitung“', await L.bis(async () => /„Anleitung“ ist eingerichtet/.test(await p.innerText('#siri-test-guide'))) && !/angekommen/.test(await p.innerText('#siri-test')));
    await p.evaluate(() => say());
    ok('Test meldet „Satz fertig“', await L.bis(async () => /„Satz fertig“ ist eingerichtet/.test(await p.innerText('#siri-test'))));
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/siri.png`, fullPage: true });
    ok('keine Fehler (einrichten)', !problems(a).length, problems(a).join());
    await a.done();
  },
};
(async () => {
  await L.alle(T, process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T), (name, e) => { bad++; console.log('FAIL', name, e.message.slice(0, 500)); });
  console.log(bad ? `${bad} FEHLER` : 'ALLES OK');
  process.exit(bad ? 1 : 0);
})();

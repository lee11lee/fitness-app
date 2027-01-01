// Geführter Teil: Schalter, Aufwärmen, Yoga und Dehnen als fließender Teil, sanfte Gemini-Stimme, Verhalten ohne Gemini.
// SHOTS=ordner speichert Bilder.
const L = require('./lib');
let bad = 0;
const ok = (name, isGood, extra = '') => { if (!isGood) bad++; console.log(isGood ? 'ok  ' : 'FAIL', name, isGood ? '' : extra); };
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
// Auf langsamen Rechnern blockiert der Aufbau der 3D-Figur die Seite sekundenlang, und der Ablauf braucht viel länger als 15 s.
// Deshalb hat eine Abfrage kein eigenes Zeitlimit, und gewartet wird bis zu 90 s. Ist alles schnell da, kostet das nichts
const text = (p, sel) => p.evaluate(s => document.querySelector(s)?.textContent || '', sel);
const until = (f, max = 90000) => L.bis(f, max);
const shot = (p, name) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
// Tag mit Aufwärmen, einer Kraftübung und zwei ruhigen Übungen
const plan = settings => {
  const st = L.st({ settings: { bgTimer: false, welcomed: true, ...settings } });
  Object.assign(st.days[L.tk], { warmup: ['yoga_downdog', 'yoga_cat_cow'], items: [L.it('goblet_squat', 'a', 1, '8', 20), L.it('yoga_child', 'b', 2, '30-45 s'), L.it('yoga_low_lunge', 'c', 1, '30-45 s pro Seite')] });
  return st;
};
// Lässt die Uhr der App springen: Eine Übung dauert sonst bis zu einer Minute je Seite
const skipTime = p => p.evaluate(() => import('./js/training/guided.js').then(({ guided }) => { guided.left = 0.1; }));
const phase = p => p.evaluate(() => import('./js/training/guided.js').then(({ guided }) => `${guided.kind}/${guided.index}/${guided.side}/${guided.phase}`));
const problems = a => a.errs.filter(e => /^PE|Content Security/.test(e) && !/Access is denied/.test(e));
const start = p => p.click(`[data-action=start][data-day=${L.tk}]`);

const T = {
  // Mit Gemini: Texte werden geschrieben und sanft gesprochen, ein zweites Mal kommt alles aus dem Speicher
  async stimme() {
    const a = await L.open({ state: plan({ geminiKey: 'test', geminiVoice: 'Leda', guided: true, speechRate: 2 }), net: true }), p = a.page;
    const spoken = [];
    let scripts = 0;
    const pcm = Buffer.alloc(24000);
    for (let i = 0; i < 12000; i++) pcm.writeInt16LE(Math.round(8000 * Math.sin(i / 20)), i * 2); // halbe Sekunde Ton
    const headers = { 'access-control-allow-origin': '*' };
    await a.c.route(u => !u.hostname.includes('localhost'), r => {
      const body = r.request().postData() || '';
      if (/tts/.test(r.request().url() + body)) {
        const said = JSON.parse(body);
        spoken.push({ text: said.input?.[0].content[0].text || said.contents[0].parts[0].text, voice: JSON.stringify(said) });
        return r.fulfill({ contentType: 'application/json', headers, body: JSON.stringify({ audio: { mimeType: 'audio/l16;rate=24000', data: pcm.toString('base64') } }) });
      }
      if (!/Yogalehrerin/.test(body)) return r.abort();
      scripts++;
      const count = Number(/jeder der (\d+)/.exec(body)[1]);
      const texts = Array.from({ length: count }, (_, i) => `Text ${i + 1} von Gemini, ganz sanft [whispers] und mit ruhigem Atem.`);
      return r.fulfill({ contentType: 'text/event-stream', headers, body: `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(texts) }] }, finishReason: 'STOP' }] })}\n\n` });
    });
    await p.evaluate(() => { window.rates = []; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { this.addEventListener('playing', () => rates.push(this.playbackRate), { once: true }); return play.call(this); }; });
    await p.click('[data-tab=workout]');
    await start(p);
    ok('Geführt startet von selbst', await until(() => p.isVisible('#guide')));
    ok('vom Boden in den Stand geordnet', await until(async () => /Hund|Katze/.test(await text(p, '#guide-name'))), await text(p, '#guide-name'));
    ok('Text von Gemini, ohne Klammern', await until(async () => (await text(p, '#guide-text')) === 'Text 1 von Gemini, ganz sanft und mit ruhigem Atem.'), await text(p, '#guide-text'));
    ok('nach der Ansage läuft die Übung', await until(async () => (await phase(p)) === 'warmup/0/1/move'), await phase(p));
    const soft = spoken.filter(s => /unhurried/.test(s.voice));
    ok('sanfte Regie mit gewählter Stimme', soft.length && soft.every(s => /gentle yoga teacher/.test(s.voice) && !/teacher/.test(s.text) && /Leda/.test(s.voice)), JSON.stringify(spoken).slice(0, 400));
    ok('normales Tempo trotz 2×', (await p.evaluate(() => rates.at(-1))) === 1);
    await skipTime(p);
    ok('gleitet von selbst weiter', await until(async () => (await phase(p)) === 'warmup/1/1/move'), await phase(p));
    await skipTime(p);
    ok('danach beginnt das Training', await until(() => p.isVisible('[data-action=set-done]')));
    ok('Kraftübung ohne geführten Teil', !(await p.isVisible('#guide')) && !(await p.isVisible('[data-action=guide-start]')));
    ok('Aufwärmen steht nicht im Verlauf', !(await state(p)).log.length);
    ok('Yoga-Teil ist auch schon vorbereitet', await until(() => scripts === 2 && spoken.some(s => /linken Fuß weit nach vorn/.test(s.text))), scripts);
    await p.evaluate(() => { localStorage.removeItem('wo'); });
    await p.reload();
    await p.waitForTimeout(500);
    const before = spoken.filter(s => /Text \d von Gemini/.test(s.text)).length;
    await p.click('[data-tab=workout]');
    await start(p);
    await until(async () => (await phase(p)) === 'warmup/0/1/move');
    ok('gleicher Ablauf: kein neuer Text, keine neue Aufnahme', scripts === 2 && spoken.filter(s => /Text \d von Gemini/.test(s.text)).length === before, `${scripts} ${before}`);
    ok('keine Fehler (Stimme)', !problems(a).length, problems(a).join());
    await a.done();
  },
  // Volles Minutenlimit: warten statt piepen. Alles liegt vorab bereit, genaue Anleitung mit Seiten, warme Stimme auch bei Kraftübungen
  async kontingent() {
    const a = await L.open({ state: plan({ geminiKey: 'test', guided: true }), net: true }), p = a.page;
    await L.ohne3d(a);
    const spoken = [];
    const styles = new Map();
    let refused = 0;
    const headers = { 'access-control-allow-origin': '*' };
    const refusal = { error: { code: 429, details: [{ violations: [{ quotaId: 'PerMinute', quotaValue: '3' }] }, { retryDelay: '12s' }] } };
    await a.c.route(u => !u.hostname.includes('localhost'), r => {
      const body = r.request().postData() || '';
      if (!/tts/.test(r.request().url() + body)) return r.fulfill({ status: 400, headers, body: '{}' }); // sofort die einfachen Texte, ein Netzfehler würde erst mehrmals wiederholt
      const said = JSON.parse(body);
      const prompt = said.input?.[0].content[0].text || said.contents[0].parts[0].text;
      if (spoken.length === 1 && refused < 4) {
        refused++;
        return r.fulfill({ status: 429, contentType: 'application/json', headers, body: JSON.stringify(refusal) });
      }
      spoken.push(prompt);
      styles.set(prompt, JSON.stringify(said));
      return r.fulfill({ contentType: 'application/json', headers, body: JSON.stringify({ audio: { mimeType: 'audio/l16;rate=24000', data: Buffer.alloc(24000).toString('base64') } }) });
    });
    // Hier zählt nur, ob die Ansagen trotz Limit rechtzeitig da sind. Der Ton gilt darum sofort als abgespielt: Auf langsamen Rechnern beginnt
    // er sonst erst nach acht Sekunden, und die App macht dann zu Recht ohne Stimme weiter. Echten Ton prüft der Fall „stimme“
    await p.evaluate(() => { HTMLMediaElement.prototype.play = function () { setTimeout(() => { this.dispatchEvent(new Event('playing')); this.dispatchEvent(new Event('ended')); }, 50); return Promise.resolve(); }; });
    await p.click('[data-tab=workout]');
    await start(p);
    ok('Limit steht beim Laden da', await until(async () => /Limit ist voll, weiter in 0:\d\d/.test(await text(p, '#guide-load-time'))), await text(p, '#guide-load-time'));
    ok('nach vollem Minutenlimit geht es weiter', await until(async () => (await phase(p)) === 'warmup/0/1/move'), `${await phase(p)} ${await text(p, '#guide-note')}`);
    ok('Limit kam wirklich', refused === 4, refused);
    ok('nie stumm', await p.evaluate(() => import('./js/training/guided.js').then(({ guided }) => !guided.isSilent)), await text(p, '#guide-note'));
    const has = pattern => spoken.some(prompt => pattern.test(prompt));
    ok('Schluss, Kraft und zweite Seite liegen schon bereit', await until(() => has(/Jetzt: /) && has(/stell den rechten Fuß weit nach vorn/)), JSON.stringify(spoken.map(s => s.slice(-80))));
    ok('Anleitung sagt links und rechts', has(/Stell den linken Fuß weit nach vorn/));
    ok('Kraftansage in der warmen Stimme', spoken.filter(s => /Jetzt: /.test(s)).every(s => /warm, gentle/.test(styles.get(s)) && /natural speaking speed/.test(styles.get(s))));
    ok('nichts doppelt angefragt', new Set(spoken).size === spoken.length);
    ok('keine Fehler (Kontingent)', !problems(a).length, problems(a).join());
    await a.done();
  },
  // Ladebalken: zeigt den Stand, sofort starten und abbrechen gehen, und ein Ton, der nie beginnt, hält nichts auf
  async laden() {
    const a = await L.open({ state: plan({ geminiKey: 'test', guided: true }), net: true }), p = a.page;
    const headers = { 'access-control-allow-origin': '*' };
    let answered = 0;
    await a.c.route(u => !u.hostname.includes('localhost'), async r => {
      const body = r.request().postData() || '';
      if (!/tts/.test(r.request().url() + body)) { // Texte gleich beantworten, sonst wartet der Test auf die Wiederholungen nach einem Netzfehler
        const texts = ['Komm in den herabschauenden Hund und atme ruhig weiter, ganz ohne Eile. '.repeat(10), 'Komm auf Hände und Knie und bewege den Rücken im Rhythmus deines Atems.'];
        return r.fulfill({ contentType: 'text/event-stream', headers, body: `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(texts) }] }, finishReason: 'STOP' }] })}\n\n` });
      }
      if (answered) return; // nur die erste Ansage kommt an, die anderen hängen
      answered++;
      return r.fulfill({ contentType: 'application/json', headers, body: JSON.stringify({ audio: { mimeType: 'audio/l16;rate=24000', data: Buffer.alloc(24000).toString('base64') } }) });
    });
    await p.click('[data-tab=workout]');
    await start(p);
    ok('Ladebalken mit Stand', await until(async () => /1 von 2 fertig/.test(await text(p, '#guide-load-text'))), await text(p, '#guide-load-text'));
    ok('Restzeit und Balken', await until(async () => /Noch etwa \d+ Sekunden/.test(await text(p, '#guide-load-time')) && await p.evaluate(() => parseFloat(document.getElementById('guide-load-bar').style.width) >= 60)), await text(p, '#guide-load-time'));
    ok('keine stehende Uhr beim Laden', !(await p.isVisible('#guide-time')));
    await shot(p, 'laden');
    await p.evaluate(() => { HTMLMediaElement.prototype.play = () => new Promise(() => {}); }); // iPhone, das den Ton nie beginnt
    // Die Seite merkt sich selbst jede Anzeige mit Zeitpunkt: „Los in 0:05“ steht nur ein paar Sekunden da, das verpasst eine Abfrage von außen auf langsamen Rechnern
    await p.evaluate(() => { const seen = window.seenTimes = [], begin = Date.now(); new MutationObserver(() => { const shown = document.getElementById('guide-time')?.textContent; if (shown && !seen.at(-1)?.endsWith(shown)) seen.push(`${((Date.now() - begin) / 1000).toFixed(1)} s: ${shown}`); }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
    await p.click('[data-action=guide-skip-load]');
    ok('sofort gestartet', await until(async () => (await phase(p)) === 'warmup/0/1/talk' && await p.isVisible('#guide-time')), await phase(p));
    ok('Ton kommt nicht: Zeit bis zum Start sichtbar', await until(() => p.evaluate(() => window.seenTimes.some(shown => /Los in 0:\d\d/.test(shown)))), await p.evaluate(() => window.seenTimes.join(', ')));
    ok('Grund steht da', await until(async () => /Ton ließ sich nicht starten/.test(await text(p, '#guide-note'))), await text(p, '#guide-note'));
    await shot(p, 'stumm');
    ok('danach läuft die Zeit', await until(async () => (await phase(p)) === 'warmup/0/1/move'), await phase(p));
    await p.click('[data-action=guide-stop]');
    await p.click('[data-action=guide-start]');
    await p.click('.guide-load [data-action=guide-stop]');
    ok('Abbrechen führt zur Liste', await until(() => p.isVisible('.prep')));
    ok('keine Fehler (Laden)', !problems(a).length, problems(a).join());
    await a.done();
  },
  // Ohne Gemini: Texte zum Mitlesen, Yoga und Dehnen in Runden, Seitenwechsel, Verlauf
  async ohne() {
    const a = await L.open({ state: plan({}) }), p = a.page;
    await p.click('[data-tab=workout]');
    ok('Schalter ist aus', await until(async () => /aus/.test(await text(p, '[data-action=guide-toggle]'))));
    await shot(p, 'start');
    await start(p);
    ok('ohne Schalter die gewohnte Liste mit Angebot', await p.isVisible('.prep') && await p.isVisible('[data-action=guide-start]'));
    await shot(p, 'aufwaermen');
    await p.click('[data-action=prep-done]');
    await p.click('[data-action=set-done]');
    await p.click('[data-action=rest-skip]'); // ohne kurze Frist: Neben der 3D-Figur braucht ein Klick auf langsamen Rechnern länger
    ok('Angebot bei der ersten ruhigen Übung', await until(async () => /2 Übungen/.test(await text(p, '[data-action=guide-start]'))));
    await p.click('[data-action=guide-start]');
    ok('erst knien, dann weiter unten', await until(async () => (await phase(p)).startsWith('flow/0/1/talk')), await phase(p));
    ok('Text aus der Übung', await until(async () => (await text(p, '#guide-text')).length > 60), await text(p, '#guide-text'));
    ok('Hinweis ohne Stimme', await until(async () => /kein Gemini-Schlüssel/.test(await text(p, '#guide-note'))), await text(p, '#guide-note'));
    await p.waitForTimeout(6000);
    await shot(p, 'gefuehrt');
    const jump = async () => { await p.evaluate(() => import('./js/training/guided.js').then(({ guided }) => { guided.phase = 'move'; guided.left = 0.1; })); };
    const steps = await p.evaluate(() => import('./js/training/guided.js').then(({ guided }) => guided.steps.map(s => `${s.exId} ${s.round} ${s.sides} ${s.secs}`)));
    ok('Runden: alle einmal, dann der zweite Satz', steps.length === 3 && / 2 1 30$/.test(steps[2]) && steps.includes('yoga_low_lunge 1 2 30'), JSON.stringify(steps));
    const lunge = steps.findIndex(s => /lunge/.test(s));
    if (lunge) { await jump(); await until(async () => (await phase(p)).startsWith('flow/1/1')); }
    await p.click('[data-action=guide-pause]');
    ok('Pause hält an', await p.evaluate(() => import('./js/training/guided.js').then(({ guided }) => guided.isPaused)));
    await p.click('[data-action=guide-pause]');
    await jump();
    ok('zweite Seite', await until(async () => (await phase(p)).startsWith(`flow/${lunge}/2`)), await phase(p));
    ok('Seite steht da', await until(async () => /Seite 2 von 2/.test(await text(p, '#guide-amount'))));
    await p.click('[data-action=guide-next]');
    await until(async () => !(await phase(p)).startsWith(`flow/${lunge}/`));
    while (/^flow\/\d\/\d\/(talk|move|stay|switch)/.test(await phase(p))) { await jump(); await p.waitForTimeout(400); }
    ok('danach ist das Training fertig', await until(async () => /Training geschafft/.test(await text(p, '#view'))), await text(p, '#view'));
    const { log } = await state(p);
    ok('alle Sätze im Verlauf', log.length === 4 && log.filter(l => l.exId === 'yoga_child').map(l => `${l.set}:${l.reps}`).join() === '1:30,2:30', JSON.stringify(log));
    ok('keine Fehler (ohne)', !problems(a).length, problems(a).join());
    await a.done();
  },
  // Führung verlassen, Schalter merken, Training beenden
  async verlassen() {
    const a = await L.open({ state: plan({}) }), p = a.page;
    await p.click('[data-tab=workout]');
    await p.click('[data-action=guide-toggle]');
    ok('Schalter gespeichert', (await state(p)).settings.guided === true);
    await start(p);
    await until(() => p.isVisible('#guide'));
    await until(async () => /talk|move/.test(await phase(p)));
    await p.click('[data-tab=plan]');
    await p.click('[data-tab=workout]');
    ok('anderer Reiter und zurück', await until(async () => await p.isVisible('#guide') && !!(await text(p, '#guide-text'))), await phase(p));
    await p.click('[data-action=guide-stop]');
    ok('ohne Führung zurück zur Liste', await p.isVisible('.prep'));
    await p.click('[data-action=prep-done]');
    await p.click('[data-action=wo-next]');
    ok('Yoga danach wieder von selbst geführt', await until(() => p.isVisible('#guide')));
    await p.click('[data-action=wo-stop]');
    ok('Beenden räumt auf', await until(async () => (await phase(p)).startsWith('/') && !(await p.isVisible('#guide'))), await phase(p));
    ok('keine Fehler (verlassen)', !problems(a).length, problems(a).join());
    await a.done();
  },
};
L.alle(T, process.argv[2] ? [process.argv[2]] : Object.keys(T), (name, e) => { bad++; console.log('FAIL', name, e.message.slice(0, 500)); })
  .then(() => { console.log(bad ? `${bad} FEHLER` : 'ALLES OK'); process.exit(bad ? 1 : 0); });

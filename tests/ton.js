// Ton an/aus im Training: Stummschalten beendet und verhindert jeden Ton und jeden Abruf, Einschalten holt den Rest zurück
const L = require('./lib');
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x); };
const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const shot = (p, n) => process.env.SHOTS && p.waitForTimeout(1500).then(() => p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }));
const pressed = p => p.getAttribute('[data-action=sound]', 'aria-pressed');
// Öffnet die App mit nachgestellter Gemini-Stimme. asked: angefragte Texte, playing(): Länge der laufenden Töne in Sekunden
const open = async (items, settings = {}, { warmup = [], withFigure = false } = {}) => {
  const state = L.st({ settings: { geminiKey: 'test', bgTimer: true, audioIntro: true, welcomed: true, ...settings } });
  Object.assign(state.days[L.tk], { items, warmup });
  const a = await L.open({ state, net: true, scale: !!process.env.SHOTS }), p = a.page, asked = [];
  if (!process.env.SHOTS && !withFigure) { await L.ohneFigur(a); await L.ohne3d(a); }
  const data = Buffer.alloc(24000 * 2 * 20, 1).toString('base64'); // 20 s, damit die Ansage beim Ausschalten sicher noch läuft
  await a.c.route(u => !u.hostname.includes('localhost'), r => {
    const body = r.request().postData() || '';
    if (!/tts/.test(r.request().url() + body)) return r.abort();
    asked.push(JSON.parse(body).input?.[0].content[0].text);
    return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ audio: { mimeType: 'audio/l16;rate=24000', data } }) }).catch(() => {});
  });
  await p.evaluate(() => {
    window.players = new Set();
    window.plays = 0;
    const { play } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function () { players.add(this); if (this.src) plays++; return play.call(this); };
  });
  const playing = () => p.evaluate(() => [...players].filter(x => !x.paused && !x.ended).map(x => x.duration));
  return { a, p, asked, playing };
};
const noErrors = a => { const e = a.errs.filter(x => (/^PE/.test(x) && !/Access is denied/.test(x)) || /Content Security/.test(x)); ok('keine Fehler', !e.length, e.join()); };
const T = {
  // Mitten in Ansage und Pause aus- und wieder einschalten
  async mittendrin() {
    const { a, p, playing } = await open([L.it('goblet_squat', 'a', 3, '8', 20), L.it('db_row', 'c', 2, '10', 18)]);
    await p.click('[data-tab=workout]');
    ok('Auswahl: Schalter steht auf an', await pressed(p) === 'true' && /Ton: an/.test(await p.innerText('.guide-start[data-action=sound]')));
    await shot(p, 'auswahl-an');
    await p.click(`[data-action=start][data-day=${L.tk}]`);
    ok('Ansage läuft', await L.bis(async () => (await playing()).some(d => d > 10)));
    await shot(p, 'satz-an');
    await p.fill('#wo-weight', '27');
    await p.click('[data-action=sound]');
    ok('Aus: Ansage bricht sofort ab', await L.bis(async () => !(await playing()).length, 6000), await playing());
    ok('eingetragenes Gewicht bleibt', await p.inputValue('#wo-weight') === '27');
    ok('gespeichert', (await S(p)).settings.sound === false && await pressed(p) === 'false');
    await shot(p, 'satz-aus');
    await p.click('[data-action=set-done]'); await p.waitForSelector('#timer'); await p.waitForTimeout(400);
    ok('Pause läuft ohne Ton', !(await playing()).length);
    await p.click('[data-action=sound]');
    ok('An: Pausen-Timer hat nur die restliche Zeit', await L.bis(async () => (await playing()).some(d => d > 30 && d < 91)), await playing());
    await p.click('[data-action=sound]');
    ok('Aus: Pausen-Timer verstummt', await L.bis(async () => !(await playing()).length, 6000));
    noErrors(a); await a.done();
  },
  // Von Anfang an stumm: kein Ton, kein Abruf, und die Anleitung gilt nicht als gehört
  async stumm() {
    const { a, p, asked, playing } = await open([L.it('goblet_squat', 'a', 2, '8', 20), L.it('db_row', 'c', 1, '10', 18)], { sound: false }, { withFigure: true }); // das Vollbild gibt es nur mit Figur
    await p.click('[data-tab=workout]'); await shot(p, 'auswahl-aus');
    await p.click(`[data-action=start][data-day=${L.tk}]`); await p.waitForSelector('#wo-reps');
    await p.click('[data-action=set-done]'); await p.click('[data-action=rest-skip]'); await p.waitForSelector('#wo-reps'); await p.waitForTimeout(600);
    ok('kein Abruf bei Gemini', !asked.length, asked.join());
    ok('nichts zu hören', !(await playing()).some(d => d > 0.15), await playing());
    ok('Anleitung gilt nicht als gehört', !Object.values((await S(p)).spoken || {}).flat().length);
    await p.click('[data-action=speak]');
    ok('Anleitung anhören erklärt, warum es still ist', await L.bis(() => p.evaluate(() => /Der Ton ist aus/.test(window.lastToast || ''))));
    await p.click('[data-action=wo-full]'); await p.click('.wo-full [data-action=sound]');
    ok('Vollbild: einschalten holt die Ansagen', await L.bis(() => asked.length > 0) && (await S(p)).settings.sound === true);
    await shot(p, 'vollbild-an');
    await p.click('[data-action=wo-full-off]');
    ok('normale Ansicht zeigt denselben Stand', await pressed(p) === 'true');
    noErrors(a); await a.done();
  },
  // Haltetimer: Einschalten mittendrin spielt nur die restlichen Töne
  async halten() {
    const { a, p, playing } = await open([L.it('plank', 'b', 1, '120 Sek')], { sound: false });
    await p.click('[data-tab=workout]'); await p.click('[data-action=start]'); await p.click('[data-action=hold-start]');
    await p.waitForTimeout(2000);
    ok('stumm gestartet', !(await playing()).some(d => d > 0.15));
    await p.click('[data-action=sound]');
    ok('Rest des Haltetimers als Ton', await L.bis(async () => (await playing()).some(d => d > 60 && d < 124.6)), await playing());
    noErrors(a); await a.done();
  },
  // Geführter Teil läuft stumm zum Mitlesen, Einstellungen zeigen denselben Schalter
  async gefuehrt() {
    const { a, p, asked, playing } = await open([L.it('goblet_squat', 'a', 2, '8', 20)], { sound: false, guided: true }, { warmup: ['yoga_downdog', 'yoga_cat_cow'] });
    await p.click('[data-tab=workout]'); await p.click('[data-action=start]'); await p.waitForSelector('#guide');
    const hasNote = await L.bis(async () => /Der Ton ist aus\. Du kannst mitlesen/.test(await p.innerText('#guide-note')));
    ok('geführt ohne Ton: Hinweis zum Mitlesen', hasNote, await p.innerText('#guide'));
    ok('kein Ton, kein Abruf', !asked.length && !(await playing()).some(d => d > 0.15));
    await shot(p, 'gefuehrt-aus');
    await p.evaluate(() => document.querySelector('[data-action=settings]').click()); await p.waitForSelector('#s-sound');
    ok('Einstellungen: Häkchen ist aus', !(await p.isChecked('#s-sound')));
    await p.locator('#s-sound').check();
    ok('Einschalten in den Einstellungen wirkt', (await S(p)).settings.sound === true && await L.bis(async () => await pressed(p) === 'true' && asked.length > 0));
    noErrors(a); await a.done();
  },
};
(async () => {
  await L.alle(T, Object.keys(T), (k, e) => { bad++; console.log('FAIL', k, e.message.slice(0, 500)); });
  console.log(bad ? `${bad} FEHLER` : 'ALLES OK');
  process.exit(bad ? 1 : 0);
})();

// „Satz fertig“ per Siri: hakt den Satz ab und überspringt die Pause, doppelte und verspätete Signale zählen nicht
const L = require('./lib');
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x); };
const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('fitnessapp.v1')));
const pe = a => a.errs.filter(e => (/^PE/.test(e) && !/Access is denied/.test(e)) || /Content Security/.test(e));
// Statt ntfy.sh: window.sag(zeit) schickt ein Signal, das zu diesem Zeitpunkt gesagt wurde. Zeiten wie beim Dienst in ganzen Sekunden
const fakeNtfy = () => {
  let source, nr = 0;
  window.EventSource = class extends EventTarget {
    constructor() { super(); source = this; setTimeout(() => this.dispatchEvent(new Event('open'))); }
    close() {}
  };
  window.sag = (zeit = Date.now(), id = 'n' + nr++) => source.onmessage({ data: JSON.stringify({ event: 'message', id, time: Math.floor(zeit / 1000) }) });
};
// Startet ein Training mit eingerichtetem Siri
const start = async items => {
  const st = L.st({ settings: { siriOn: true, siriTopic: 'satz-test' } });
  st.days[L.tk].items = items;
  const a = await L.open({ state: st }), p = a.page;
  await p.addInitScript(fakeNtfy); await p.reload();
  await p.evaluate(() => import('./js/ui/actions.js').then(m => m.actions.whenReady));
  await p.click('[data-tab=workout]'); await p.click('[data-action=start]');
  return [a, p];
};
// Ohne Zeit: jetzt gesagt
const sag = (p, zeit) => p.evaluate(ms => window.sag(ms), zeit);
// Stand des laufenden Trainings. Doppelte Signale hängen an seinen Zeiten statt an der Uhr, sonst entscheidet das Tempo des Rechners
const W = p => p.evaluate(() => JSON.parse(localStorage.getItem('wo')));
const doppelt = async p => sag(p, (await W(p)).siriAt + 2000);
const sets = async p => (await S(p)).log.length;
const satz = async p => (await p.innerText('.target .pv')).trim()[0];
const T = {
  async pause() {
    const [a, p] = await start([L.it('goblet_squat', 'a', 3, '8-10', 22.5), L.it('plank', 'b', 1, '30 Sek')]);
    await p.waitForTimeout(1100); await sag(p);
    ok('Satz abgehakt, Pause läuft', await sets(p) === 1 && await p.isVisible('#timer'));
    await doppelt(p); ok('doppelt gesagt: Pause läuft weiter', await sets(p) === 1 && await p.isVisible('#timer'));
    await p.waitForTimeout(5100); await sag(p);
    ok('Pause übersprungen, kein Satz dazu', await sets(p) === 1 && !await p.isVisible('#timer') && await satz(p) === '2');
    ok('Hinweis', await p.evaluate(() => window.lastToast) === 'Pause per Siri übersprungen');
    await doppelt(p); ok('doppelt gesagt: nächster Satz zählt nicht', await sets(p) === 1);
    await p.reload(); await p.evaluate(() => import('./js/ui/actions.js').then(m => m.actions.whenReady)); await doppelt(p);
    ok('auch nach Neustart nicht', await sets(p) === 1 && await satz(p) === '2');
    await p.waitForTimeout(5100); await sag(p); ok('nächster Satz zählt wieder', await sets(p) === 2 && await p.isVisible('#timer'));
    ok('keine Fehler', !pe(a).length, pe(a).join()); await a.done();
  },
  async vonHand() {
    const [a, p] = await start([L.it('goblet_squat', 'a', 2, '8-10', 22.5), L.it('plank', 'b', 1, '30 Sek')]);
    await p.click('[data-action=wo-full]'); await p.click('[data-action=set-done]');
    const { restEnd, restTotal } = await W(p); await sag(p, restEnd - restTotal * 1000 + 1000);
    ok('gerade von Hand abgehakt: Pause bleibt', await sets(p) === 1 && await p.isVisible('.wo-full #timer'));
    await p.click('[data-action=rest-add]'); await p.waitForTimeout(5100); await sag(p);
    ok('auch verlängert und im Vollbild übersprungen', await sets(p) === 1 && !await p.isVisible('#timer') && await p.isVisible('.wo-full [data-action=set-done]'));
    ok('keine Fehler (von Hand)', !pe(a).length, pe(a).join()); await a.done();
  },
  async verspaetet() {
    const [a, p] = await start([{ ...L.it('goblet_squat', 'a', 3, '8-10', 22.5), rest: 6 }]);
    await p.click('[data-action=set-done]'); await p.waitForSelector('#timer', { state: 'detached' }); await sag(p, (await W(p)).readyAt - 500);
    ok('kurz vor Pausenende gesagt: kein Satz', await sets(p) === 1 && await satz(p) === '2');
    ok('keine Fehler (verspätet)', !pe(a).length, pe(a).join()); await a.done();
  },
};
(async () => { await L.alle(T, Object.keys(T), (k, e) => { bad++; console.log('FAIL', k, e.message.slice(0, 400)); }); console.log(bad ? bad + ' FEHLER' : 'ALLES OK'); process.exit(bad ? 1 : 0); })();

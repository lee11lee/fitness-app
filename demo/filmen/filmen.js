// Demo: Übung filmen und von Gemini auswerten lassen. Eigene Seite, ändert nichts an den Daten der App.
import { get, exById } from '../../js/store.js';
import { openCamera, filmLive, fromVideo, loadVideo, MAX_S } from './bilder.js';
import { analyse, EXERCISES } from './coach.js';

const KEY = 'fitnessapp.demoFilmenKey';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const view = $('#view');
const load = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const save = v => { try { localStorage.setItem(KEY, v); } catch { } };

let key = load() || get().settings.geminiKey || '';
let choice = { ex: EXERCISES[0].id, wait: 10, secs: 15, cam: 'environment' };
let frames = [], result = null, flip = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = html => { clearInterval(flip); view.innerHTML = html; scrollTo(0, 0); };
const sel = (id, list, val) => `<select id="${id}">${list.map(([v, t]) => `<option value="${v}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;

// ---------------------------------------------------------------- Start
function start(error = '') {
  frames = []; result = null;
  go(`<h1>Übung filmen</h1>
    <p class="muted">Demo. Film ein paar Wiederholungen, Gemini sagt dir, was gut ist und was du ändern kannst.</p>
    ${error ? `<div class="error" role="alert">${esc(error)}</div>` : ''}
    <label class="f"><span>Übung</span>${sel('ex', EXERCISES.map(e => [e.id, exById(e.id).name]), choice.ex)}</label>
    <p id="hint"></p>
    <div class="pair">
      <label class="f"><span>Vorlauf</span>${sel('wait', [5, 10, 20].map(s => [s, `${s} Sekunden`]), choice.wait)}</label>
      <label class="f"><span>Aufnahme</span>${sel('secs', [10, 15, 20].map(s => [s, `${s} Sekunden`]), choice.secs)}</label>
    </div>
    <label class="f"><span>Kamera</span>${sel('cam', [['environment', 'Rückseite (schärfer)'], ['user', 'Vorderseite (du siehst dich)']], choice.cam)}</label>
    <label class="f"><span>Dein Gemini-Schlüssel</span><input id="key" class="secret" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(key)}" placeholder="AIza…"></label>
    <p class="small muted">Du findest ihn in der App unter Einstellungen oder in <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>. Er bleibt in diesem Browser.</p>
    <div class="stack">
      <button class="primary big" id="film">Jetzt filmen</button>
      <span class="btn file big" style="padding:13px;font-size:19px">Video auswählen<input type="file" id="file" accept="video/*" aria-label="Video auswählen"></span>
    </div>
    <p class="small muted">An Google gehen nur Einzelbilder, nicht das Video. Beim kostenlosen Schlüssel darf Google sie je nach Land zum Verbessern seiner Dienste verwenden. Diese Seite speichert keine Bilder.</p>`);
  const read = () => {
    choice = { ex: $('#ex').value, wait: +$('#wait').value, secs: +$('#secs').value, cam: $('#cam').value };
    $('#hint').textContent = EXERCISES.find(e => e.id === choice.ex).view;
  };
  read();
  view.querySelectorAll('select').forEach(s => { s.onchange = read; });
  $('#key').oninput = e => { key = e.target.value.trim(); save(key); };
  $('#film').onclick = () => needKey() && film();
  $('#file').onclick = e => { if (!needKey()) e.preventDefault(); };
  $('#file').onchange = e => { if (e.target.files[0]) pick(e.target.files[0]); };
}
function needKey() {
  if (key) return true;
  start('Trag zuerst deinen Gemini-Schlüssel ein.');
  $('#key').focus();
  return false;
}

// ---------------------------------------------------------------- Filmen
let ctx = null;
function beep(freq, ms) {
  try {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq; g.gain.value = 0.4;
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + ms / 1000);
  } catch { }
}
async function film() {
  // Ton muss direkt beim Tippen freigeschaltet werden; „ambient“ lässt Musik weiterlaufen.
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; ctx ||= new AudioContext(); ctx.resume(); } catch { }
  const signal = {}, box = document.createElement('div');
  let stream, lock, out = [];
  try {
    stream = await openCamera(choice.cam);
    box.id = 'shoot';
    box.innerHTML = `<video autoplay muted playsinline class="${choice.cam === 'user' ? 'front' : ''}"></video><div class="count"></div><div class="rec" hidden></div>
      <div class="ctl"><button data-x="cancel">Abbrechen</button><button class="primary" data-x="stop" disabled>Fertig</button></div>`;
    document.body.append(box);
    box.onclick = e => { const x = e.target.dataset.x; if (x) signal[x] = true; };
    const v = box.querySelector('video'), count = box.querySelector('.count'), rec = box.querySelector('.rec');
    v.srcObject = stream;
    await v.play();
    for (let i = 0; !v.videoWidth && i < 100; i++) await sleep(50);
    if (!v.videoWidth) throw new Error('Die Kamera liefert kein Bild. Lade die Seite neu.');
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    const end = performance.now() + choice.wait * 1000;
    for (let shown; !signal.cancel;) {
      const left = Math.ceil((end - performance.now()) / 1000);
      if (left <= 0) break;
      if (left !== shown) { shown = left; count.textContent = left; if (left <= 3) beep(660, 120); }
      await sleep(50);
    }
    count.textContent = '';
    if (!signal.cancel) {
      beep(990, 400);
      rec.hidden = false; box.querySelector('[data-x=stop]').disabled = false;
      out = await filmLive(v, choice.secs, signal, left => { rec.textContent = `${Math.ceil(left)} s`; });
      beep(520, 500);
    }
  } catch (e) {
    return start(e.message);
  } finally {
    stream?.getTracks().forEach(t => t.stop());
    lock?.release().catch(() => { });
    box.remove();
  }
  if (signal.cancel) return start();
  frames = out;
  review();
}

// ---------------------------------------------------------------- Video aus der Mediathek
async function pick(file) {
  go(`<h1>Dein Video</h1><video class="pick" muted playsinline controls preload="auto"></video><p id="msg">Video wird geladen …</p>
    <div class="stack"><button class="primary big" id="use" disabled>Bilder herausholen</button><button class="big" id="back">Zurück</button></div>`);
  const v = $('video.pick');
  let gone = false;
  const leave = () => { gone = true; URL.revokeObjectURL(v.src); };
  $('#back').onclick = () => { leave(); start(); };
  try {
    await loadVideo(v, file);
    if (gone) return;
    const long = v.duration > MAX_S;
    $('#msg').textContent = long ? `Das Video ist länger als ${MAX_S} Sekunden. Spul zu der Stelle, an der die Übung beginnt. Von dort an nehme ich ${MAX_S} Sekunden.` : 'Das ganze Video wird ausgewertet.';
    $('#use').disabled = false;
    $('#use').onclick = async () => {
      $('#use').disabled = true; v.controls = false;
      try {
        // Nahe am Ende bliebe sonst fast nichts übrig
        const from = long ? Math.min(v.currentTime, v.duration - 3) : 0;
        const out = await fromVideo(v, from, p => { if (!gone) $('#msg').textContent = `Bilder werden herausgeholt: ${Math.round(p * 100)} %`; });
        if (gone) return;
        leave(); frames = out; review();
      } catch (e) { if (!gone) { leave(); start(e.message); } }
    };
  } catch (e) { if (!gone) { leave(); start(e.message); } }
}

// ---------------------------------------------------------------- Ansehen und auswerten
const flipHtml = () => `<div class="flip"><img alt="Aufnahme"></div><input type="range" min="0" max="${frames.length - 1}" value="0" aria-label="Stelle in der Aufnahme"><p class="small muted" id="pos"></p>`;
function show(i) {
  $('.flip img').src = frames[i].url;
  $('input[type=range]').value = i;
  $('#pos').textContent = `${frames[i].t.toFixed(1).replace('.', ',')} s`;
}
function play() {
  let i = 0;
  const gap = frames.length > 1 ? (frames.at(-1).t - frames[0].t) / (frames.length - 1) * 1000 : 1000;
  show(0);
  clearInterval(flip);
  flip = setInterval(() => { i = (i + 1) % frames.length; show(i); }, gap);
  $('input[type=range]').oninput = e => { clearInterval(flip); show(+e.target.value); };
}
function review(error = '') {
  if (frames.length < 5) return start('Die Aufnahme ist zu kurz. Film mindestens eine ganze Wiederholung.');
  go(`<h1>${esc(exById(choice.ex).name)}</h1>${error ? `<div class="error" role="alert">${esc(error)}</div>` : ''}${flipHtml()}
    <p>Bist du ganz im Bild?</p>
    <div class="stack"><button class="primary big" id="send">Auswerten lassen</button><button class="big" id="again">Neu aufnehmen</button></div>`);
  play();
  $('#again').onclick = () => start();
  $('#send').onclick = send;
}
async function send() {
  const mine = frames, btn = $('#send'), t0 = Date.now();
  btn.disabled = true;
  const tick = setInterval(() => { btn.textContent = `Gemini schaut zu … ${Math.round((Date.now() - t0) / 1000)} s`; }, 500);
  try {
    const r = await analyse(key, choice.ex, mine);
    if (frames !== mine) return; // inzwischen neu begonnen
    result = r; done(Math.round((Date.now() - t0) / 1000));
  } catch (e) { if (frames === mine) review(e.message); }
  finally { clearInterval(tick); }
}

const TITLE = { gut: 'Sieht gut aus', kleinigkeiten: 'Fast, eine Kleinigkeit', aendern: 'Das solltest du ändern' };
function done(secs) {
  const r = result, li = a => `<ul class="plain">${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const title = !r.seen ? 'Nicht genug zu sehen' : r.verdict === 'kleinigkeiten' && r.tips.length !== 1 ? 'Fast, ein paar Kleinigkeiten' : TITLE[r.verdict];
  go(`<h1>${esc(exById(choice.ex).name)}</h1>
    <div class="card"><p class="verdict ${r.seen ? r.verdict : ''}">${title}</p><p>${esc(r.summary)}</p>${r.seen ? `<p class="small muted">Gezählt: ${r.reps} ${r.reps === 1 ? 'Wiederholung' : 'Wiederholungen'}</p>` : ''}</div>
    ${r.tips.length ? `<h2>Beim nächsten Satz</h2>${r.tips.map(t => `<div class="tip">${t.frame === null ? '<span></span>' : `<button data-f="${t.frame}"><img src="${frames[t.frame].url}" alt="Bild dazu"><span class="t">bei ${frames[t.frame].t.toFixed(1).replace('.', ',')} s</span></button>`}
      <div><p class="lead">${esc(t.title)}</p><p>${esc(t.tip)}</p><p class="small muted">Gesehen: ${esc(t.saw)}</p>${t.sure ? '' : '<p class="small muted">Gemini ist sich hier nicht sicher.</p>'}</div></div>`).join('')}` : ''}
    ${r.good.length ? `<h2>Das passt</h2>${li(r.good)}` : ''}
    ${r.unclear.length ? `<h2>Nicht zu erkennen</h2>${li(r.unclear)}` : ''}
    <h2>Aufnahme</h2>${flipHtml()}
    <p class="small muted">Gemini kann sich irren und erkennt eher grobe Fehler. Wenn etwas wehtut, hör auf, auch wenn hier alles gut aussieht.</p>
    <details class="small muted"><summary>Was Gemini gesehen hat</summary><p>${esc(r.what)}</p><p>${frames.length} Bilder, ${secs} Sekunden, Modell ${esc(r.model)}</p></details>
    <div class="stack"><button class="primary big" id="again">Nächster Versuch</button></div>`);
  play();
  $('#again').onclick = () => start();
  view.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { clearInterval(flip); show(+b.dataset.f); $('.flip').scrollIntoView({ behavior: 'smooth', block: 'center' }); }; });
}

start();

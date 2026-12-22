import { EXERCISES, MUSCLES, PATTERNS, GROUPS, groupsOf, imgUrls as ownImgUrls, youtubeSearchUrl } from './exercises.js';
import { anatomyHtml, initBodyMap, handleBodyMapAction } from './bodymap.js';
import { motionFor, motionKey } from './motions3d-coach.js';
import './motions3d-flow.js';
import { safetyFor, braceFor } from './safety.js';
import * as store from './store.js';
import { DAYS, get, update, exById, allExercises, newItem, today, todayKey, lastLog, setsToday, dayProgress, resetToday, uid, isFav, toggleFav, cleanUrl } from './store.js';
import { analyze, fmt, planAsText } from './analysis.js';
import * as audio from './audio.js';
import { installHaptics } from './haptics.js';
import * as chat from './chat.js';
import { APP_VERSION } from './version.js';
import * as videos from './videos.js';
import * as voice from './voice.js';
import { fillPhotos } from './photos.js';
import * as siri from './siri.js';
import * as share from './share.js';
import * as sports from './sports.js';
import * as offline from './offline.js';
import { search, sections } from './find.js';

const $view = document.getElementById('view');
const $modal = document.getElementById('modal');
const $title = document.getElementById('title');
const $meta = document.getElementById('meta');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Bilder einer Übung; ohne eigenes Foto das Vorschaubild ihres Videos.
function imgUrls(ex) {
  const own = ownImgUrls(ex);
  if (own.length) return own;
  const v = ytId(videoLink(ex));
  return v ? [`https://i.ytimg.com/vi/${v}/mqdefault.jpg`] : [];
}
const imgTags = ex => imgUrls(ex).map(u => `<img src="${esc(u)}" alt="">`).join('');
// Kleines Vorschaubild in Listen: einheitlich aus dem 3D-Modell gerendert (img/thumb/<id>.jpg, eigene Übungen coach_<Bewegung>.jpg).
// Selbst eingetragene Bilder gehen vor. Ohne 3D-Bewegung bleibt das Foto oder das Vorschaubild des Videos.
function thumb(ex) { return esc(thumbUrl(ex)); }
function thumbUrl(ex) {
  if (!ex.custom) return `img/thumb/${ex.id}.jpg`;
  const mo = !ex.imageUrl && motionKey(ex);
  return mo ? `img/thumb/${EXERCISES.some(e => e.id === mo) ? '' : 'coach_'}${mo}.jpg` : imgUrls(ex)[0] || 'icons/ruecken-192.png';
}
const favFirst = list => [...list.filter(e => isFav(e.id)), ...list.filter(e => !isFav(e.id))];
// Zahl aus einem Eingabefeld, mit Komma oder Punkt
const decimal = t => Math.min(1000, Math.max(0, parseFloat(String(t ?? '').replace(',', '.')) || 0));
// Einheit einer Wiederholungsangabe: „30 Sek“ und „45 s“ sind Sekunden, „30-40 m“ Meter
const repsUnit = r => /\d\s*(s|sek)\b|sekunden/i.test(r) ? 'Sek.' : /\d\s*m\b|meter/i.test(r) ? 'm' : 'Wdh.';
const dateDe = d => { const [y, m, t] = String(d).split('-'); return `${+t}.${+m}.${y === String(new Date().getFullYear()) ? '' : y.slice(2)}`; };
// Ein gemachter Satz: „8 × 22,5 kg“, „30 Sek.“
const setTxt = l => `${l.reps || '–'}${l.unit ? ' ' + l.unit : ''}${Number(l.weight) ? ` × ${fmt(Number(l.weight))} kg` : l.unit ? '' : ' Wdh.'}`;
const weightTxt = w => (Number(w) ? `${fmt(Number(w))} kg` : 'Körpergewicht');

let tab = ['plan', 'library', 'balance', 'workout', 'chat'].find(t => t === location.hash.slice(1)) || 'plan';
let libFilter = { q: '', muscle: '', group: '', sub: '' };
let pickGroup = '', pickSub = '';
let session = null;      // laufendes Training
let pendingProposal = null;
let streamingText = '';
let chatBusy = false;
let chatError = '';
let chatAbort = null;
let chatDraft = '';       // angefangene Nachricht, übersteht Tabwechsel und Neuzeichnen
let voiceState = '';      // '' | 'start' | 'rec' | 'busy'
let voiceStart = 0;
let chatStart = 0;

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

// ---------------------------------------------------------------- YouTube
const ytId = videos.ytId;
const autoVideoTried = new Set(); // pro Sitzung nur einmal automatisch suchen
function videoLink(ex) { return get().videos[ex.id] || ex.video || ''; }

// ---------------------------------------------------------------- Router
const TITLES = { plan: 'Wochenplan', library: 'Übungen', balance: 'Balance', workout: 'Training', chat: 'Coach' };
function headerMeta() {
  const s = get();
  if (tab === 'plan') { const d = new Date(); return `${DAYS.find(x => x.key === todayKey())?.short || ''} · ${d.getDate()}.${d.getMonth() + 1}. · v${APP_VERSION}`; }
  if (tab === 'library') return `${allExercises().length} Übungen`;
  if (tab === 'balance') return `${DAYS.filter(d => s.days[d.key].items.length).length} Trainingstage`;
  if (tab === 'workout') return session ? 'läuft' : '';
  if (tab === 'chat') return chat.providerName();
  return '';
}
function go(t) {
  finished = null;
  if (t !== 'chat') voice.cancel();
  tab = t; history.replaceState(null, '', '#' + t); render();
  if (t === 'chat') chatDown(); else window.scrollTo(0, 0);
}
function render() {
  document.body.classList.toggle('tab-chat', tab === 'chat');
  $title.textContent = TITLES[tab] || '';
  $meta.textContent = headerMeta();
  document.querySelectorAll('nav.tabs button').forEach(b => { b.classList.toggle('active', b.dataset.tab === tab); b.ariaCurrent = b.dataset.tab === tab ? 'page' : null; });
  ({ plan: renderPlan, library: renderLibrary, balance: renderBalance, workout: renderWorkout, chat: renderChat }[tab] || renderPlan)();
}

// ---------------------------------------------------------------- Plan
function renderPlan() {
  const s = get();
  const tk = todayKey();
  const favs = s.favs.map(exById).filter(Boolean);
  const empty = !DAYS.some(d => s.days[d.key].items.length || s.days[d.key].sport.length);
  $view.innerHTML = backupHtml() + (empty ? `<div class="intro"><div class="lead">Plan ist noch leer</div>Füge an einem Tag Übungen mit „+ Übung" hinzu, sammle zuerst Favoriten unter „Übungen" oder lass dir vom Coach einen Plan vorschlagen.</div>` : '') + (favs.length ? `<span class="section-label">Favoriten · ${favs.length}</span>
      <div class="fav-strip">${favs.map(e => `<div data-action="detail" data-id="${e.id}"><img src="${thumb(e)}" alt=""><span>${esc(e.name)}</span></div>`).join('')}</div>` : '') + `<span class="section-label">Woche</span>` + DAYS.map(d => {
    const day = s.days[d.key];
    const items = day.items.map((it, i) => {
      const ex = exById(it.exId);
      if (!ex) return '';
      return `<div class="ex-row">
        <img src="${thumb(ex)}" alt="" loading="lazy" data-action="detail" data-id="${ex.id}">
        <div class="grow" data-action="edit-item" data-day="${d.key}" data-uid="${it.uid}">
          <div class="name">${esc(ex.name)}</div>
          <div class="meta"><span class="n">${esc(it.sets)} × ${esc(it.reps)}</span> · ${weightTxt(it.weight)} · Pause ${esc(it.rest)}s${it.note ? ' · ' + esc(it.note) : ''}</div>
        </div>
        <button class="ghost" data-action="move" data-day="${d.key}" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>↑</button>
      </div>`;
    }).join('');
    const sets = day.items.reduce((n, it) => n + (Number(it.sets) || 0), 0);
    return `<div class="day ${d.key === tk ? 'today' : ''} ${isDone(d.key) ? 'done' : ''} ${day.items.length || day.sport.length ? '' : 'rest'}">
      <div class="day-head">
        <span class="dname">${d.short}</span>
        <input class="grow" value="${esc(!day.items.length && day.sport.length && day.title === 'Ruhetag' ? 'Sport' : day.title)}" data-action="day-title" data-day="${d.key}" aria-label="Titel ${d.name}">
        ${d.key === tk ? '<span class="pill fill">Heute</span>' : (day.items.length ? `<span class="cnt">${day.items.length} Üb · ${sets} Sätze</span>` : '')}
        ${day.items.length ? '' : `<button class="add" data-action="add-ex" data-day="${d.key}" aria-label="Übung hinzufügen">+ Übung</button>`}
      </div>
      ${dayBanner(d.key)}
      ${day.sport.map(a => sportRow(a, d.key, d.key === tk)).join('')}
      ${items}
      ${day.items.length ? `<div class="day-foot">
        <button data-action="add-ex" data-day="${d.key}">+ Übung</button>
        <button data-action="copy-day" data-day="${d.key}">Kopieren</button>
        <span class="grow"></span>
        <button class="primary" data-action="start" data-day="${d.key}">${isPartial(d.key) ? 'Weitermachen' : isDone(d.key) ? 'Nochmal trainieren' : 'Starten'}</button>
      </div>` : ''}
    </div>`;
  }).join('') + `<p class="note">Tippe auf eine Übung, um Sätze, Wiederholungen und Gewicht zu ändern. Tippe aufs Bild für die Anleitung.</p>
    ${DAYS.some(d => s.days[d.key].items.length) ? '<button class="ghost small danger" data-action="clear-plan">Plan leeren</button>' : ''}`;
}
function sportRow(a, dayKey, isToday) {
  const done = isToday && store.sportDone(a);
  return `<div class="ex-row sport-row"><div class="grow" data-action="edit-sport" data-day="${dayKey}" data-uid="${a.uid}">
      <div class="name">${esc(sports.sportName(a.id))}</div><div class="meta"><span class="n">${a.min} Min</span> · ${sports.LEVELS[a.level]}</div></div>
    ${isToday ? `<button class="small ${done ? 'on' : ''}" data-action="sport-done" data-day="${dayKey}" data-uid="${a.uid}" aria-pressed="${done}">${done ? '✓ Gemacht' : 'Abhaken'}</button>` : ''}</div>`;
}
// Sportart für einen Tag wählen
function sportPicker(dayKey) {
  openModal(`Sport am ${DAYS.find(d => d.key === dayKey).name}`, `<p class="muted small">Sport zählt im Balance-Check mit, und der Coach plant den Ausgleich dazu.</p>
    <div class="btn-list">${sports.allSports().map(x => `<button data-action="pick-sport" data-day="${dayKey}" data-id="${x.id}">${esc(x.name)}<span class="chev" style="margin-left:auto">›</span></button>`).join('')}</div>
    <button style="width:100%;margin-top:10px" data-action="new-sport" data-day="${dayKey}">+ Andere Sportart</button>`);
}
function sportModal(dayKey, id, itemUid) {
  const a = get().days[dayKey].sport.find(x => x.uid === itemUid) || sports.newSport(id);
  const x = sports.sportById(a.id);
  openModal(sports.sportName(a.id), `<p class="muted small">Jeden ${DAYS.find(d => d.key === dayKey).name}</p>
    <label class="f"><span>Dauer (Minuten)</span><input id="sp-min" inputmode="numeric" autocomplete="off" value="${a.min}"></label>
    <label class="f"><span>Wie anstrengend?</span><select id="sp-level">${Object.entries(sports.LEVELS).map(([k, l]) => `<option value="${k}" ${+k === a.level ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${x?.why ? `<p class="note">${esc(x.why)}</p>` : ''}
    <button class="primary big" style="margin-top:12px" data-action="save-sport" data-day="${dayKey}" data-id="${a.id}" data-uid="${itemUid || ''}">Speichern</button>
    ${itemUid ? `<div class="btn-row"><button class="danger" data-action="del-sport" data-day="${dayKey}" data-uid="${itemUid}">Aus dem Plan entfernen</button></div>` : ''}
    ${x?.custom ? `<button class="ghost small danger" data-action="del-own-sport" data-id="${a.id}">Sportart ganz löschen</button>` : ''}`);
}
function newSportModal(dayKey) {
  openModal('Andere Sportart', `<label class="f"><span>Name</span><input id="sp-name" maxlength="60" placeholder="z. B. Kajak"></label>
    <span class="label">Welche Muskeln werden müde?</span>
    <div class="muscle-pick">${Object.entries(MUSCLES).map(([k, l]) => `<label><input type="checkbox" value="${k}"><span>${esc(l.split(' (')[0])}</span></label>`).join('')}</div>
    <button class="primary big" style="margin-top:14px" data-action="save-own-sport" data-day="${dayKey}">Weiter</button>`);
}

function backupHtml() {
  if (session || !store.backupDue()) return '';
  const last = get().settings.lastBackup, days = Math.floor((Date.now() - Date.parse(last)) / 864e5);
  return `<div class="intro"><div class="lead">${last ? `Letzte Sicherung vor ${days} Tagen` : 'Noch keine Sicherung'}</div>Plan und Verlauf liegen nur auf diesem Gerät. Löschst du die App, sind sie weg.
    <div class="btn-row"><button data-action="backup-later">Später</button><button class="primary" data-action="export">Jetzt sichern</button></div></div>`;
}

function editItemModal(dayKey, itemUid) {
  const it = get().days[dayKey].items.find(x => x.uid === itemUid);
  const ex = exById(it.exId);
  const last = lastLog(it.exId);
  openModal(ex.name, `
    <div class="row"><img class="thumb" src="${thumb(ex)}"><span class="label dim" style="margin:0">${esc(ex.equipment || '')}</span>
    <span class="grow"></span><button data-action="detail" data-id="${ex.id}">Anleitung</button></div>
    <div class="inputs" style="grid-template-columns:1fr 1fr">
      <label class="f"><span>Sätze</span><input id="f-sets" type="number" inputmode="numeric" min="1" max="30" value="${esc(it.sets)}"></label>
      <label class="f"><span>Wiederholungen</span><input id="f-reps" value="${esc(it.reps)}"></label>
      <label class="f"><span>Gewicht (kg, 0 = Körpergewicht)</span><input id="f-weight" inputmode="decimal" autocomplete="off" value="${fmt(Number(it.weight))}"></label>
      <label class="f"><span>Pause (Sek.)</span><input id="f-rest" type="number" inputmode="numeric" step="15" value="${esc(it.rest)}"></label>
    </div>
    ${last ? `<p class="muted small">Zuletzt: ${esc(last.reps)} ${esc(last.unit || repsUnit(it.reps))} mit ${weightTxt(last.weight)} am ${dateDe(last.date)}</p>` : ''}
    <label class="f"><span>Notiz</span><input id="f-note" value="${esc(it.note)}" placeholder="z. B. Tempo 3-1-1, Sitzhöhe 4"></label>
    <button class="primary big" style="margin-top:12px" data-action="save-item" data-day="${dayKey}" data-uid="${itemUid}">Speichern</button>
    <div class="btn-row">
      <button data-action="swap-item" data-day="${dayKey}" data-uid="${itemUid}">Tauschen</button>
      <button class="danger" data-action="del-item" data-day="${dayKey}" data-uid="${itemUid}">Entfernen</button>
    </div>`);
}

function pickerModal(dayKey, swapUid) {
  openModal(swapUid ? 'Übung tauschen' : 'Übung hinzufügen', `
    <label class="search"><span>Suche</span><input id="pick-q" type="search" placeholder="Name, Muskel oder Gerät" autocomplete="off" autocorrect="off" spellcheck="false"></label>
    <div class="chips groups" id="pick-groups"></div>
    <div class="chips subs" id="pick-subs"></div>
    <button style="width:100%" data-action="new-custom" data-day="${dayKey}">+ Eigene Übung anlegen</button>
    ${swapUid ? '' : `<button style="width:100%;margin-top:6px" data-action="add-sport" data-day="${dayKey}">+ Sport eintragen (Bouldern, Schwimmen …)</button>`}
    <div id="pick-list" style="margin-top:8px"></div>`);
  const list = () => {
    const { note, parts } = findExercises({ q: document.getElementById('pick-q').value, muscle: '', group: pickGroup, sub: pickSub });
    const row = e => `<div class="ex-row" data-action="pick" data-day="${dayKey}" data-id="${e.id}" data-swap="${swapUid || ''}">
        <img src="${thumb(e)}" loading="lazy"><div class="grow"><div class="name">${esc(e.name)}${isFav(e.id) ? ' <span style="color:var(--accent)">★</span>' : ''}</div>
        <div class="meta">${(e.primary || []).map(m => MUSCLES[m]).join(', ')}</div></div></div>`;
    document.getElementById('pick-list').innerHTML = (note ? `<p class="muted small">${note}</p>` : '')
      + parts.map(p => `${p.name ? `<h3 class="lib-h">${esc(p.name)}</h3>` : ''}${p.list.map(row).join('')}`).join('')
      + (parts.some(p => p.list.length) ? '' : '<p class="empty">Keine Übung gefunden.</p>');
  };
  const chips = () => {
    document.getElementById('pick-groups').innerHTML = groupChips('data-pick-group', pickGroup);
    const subs = document.getElementById('pick-subs');
    subs.hidden = !pickGroup;
    subs.innerHTML = pickGroup ? subChips('data-pick-sub', pickGroup, pickSub) : '';
  };
  document.getElementById('pick-q').addEventListener('input', list);
  document.getElementById('pick-groups').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pickGroup = b.dataset.pickGroup; pickSub = ''; chips(); list(); } });
  document.getElementById('pick-subs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pickSub = b.dataset.pickSub; const x = e.currentTarget.scrollLeft; chips(); e.currentTarget.scrollLeft = x; list(); } });
  chips(); list();
}

function addToDay(dayKey, exId) {
  update(s => s.days[dayKey].items.push(newItem(exId)));
  if (get().days[dayKey].title === 'Ruhetag') update(s => { s.days[dayKey].title = 'Training'; });
}

// ---------------------------------------------------------------- Übungen
const inGroup = (e, g) => !g || groupsOf(e).includes(g);
// Favoriten zuerst, danach Übungen, deren Hauptgruppe die gewählte ist (sonst stünde Yoga vor Surf)
const sorted = (list, g) => favFirst(g ? [...list].sort((a, b) => (groupsOf(b)[0] === g) - (groupsOf(a)[0] === g)) : list);
const groupChips = (attr, cur) => [['', 'Alle'], ...Object.entries(GROUPS)].map(([k, v]) => `<button class="${cur === k ? 'on' : ''}" ${attr}="${k}">${esc(v)}</button>`).join('');
const groupLabel = k => GROUPS[k];
// Gefilterte Übungen als Abschnitte [{ name, list }]. Gesucht wird erst in der Auswahl, sonst in allen Übungen.
function findExercises({ q, muscle, group, sub }) {
  const all = allExercises();
  const secs = group ? sections(sorted(all, group), group) : [];
  const cur = secs.find(x => x.key === sub);
  const base = (cur ? cur.list : sorted(all, group).filter(e => inGroup(e, group)))
    .filter(e => !muscle || (muscle === 'fav' ? isFav(e.id) : (e.primary || []).includes(muscle)));
  if (q.trim()) {
    const r = search(base, q, isFav);
    if ((r.loose || !r.list.length) && base.length < all.length) {
      const wide = search(all, q, isFav);
      if (wide.list.length && !wide.loose) return { note: 'In dieser Auswahl nichts gefunden, das sind Treffer aus allen Übungen.', parts: [{ list: wide.list }] };
    }
    return { note: r.note, parts: [{ list: r.list }] };
  }
  if (group && !cur && !muscle) return { note: '', parts: secs };
  return { note: '', parts: [{ list: base }] };
}
const subChips = (attr, group, cur) => [{ key: '', name: `Alles aus ${groupLabel(group)}` }, ...sections(allExercises(), group)]
  .map(x => `<button class="${cur === x.key ? 'on' : ''}" ${attr}="${x.key}">${esc(x.name)}${x.list ? ` · ${x.list.length}` : ''}</button>`).join('');

function renderLibrary() {
  $view.innerHTML = `
    <label class="search"><span>Suche</span><input id="lib-q" type="search" placeholder="z. B. Brust Kurzhantel, ohne Geräte" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(libFilter.q)}"></label>
    <div class="chips groups">${groupChips('data-action="lib-g" data-g', libFilter.group)}</div>
    <div class="chips subs">
      ${libFilter.group ? '' : `<button class="${!libFilter.muscle ? 'on' : ''}" data-action="lib-m" data-m="">Alle Muskeln</button>`}
      <button class="${libFilter.muscle === 'fav' ? 'on' : ''}" data-action="lib-m" data-m="fav">★ Favoriten · ${get().favs.length}</button>
      ${libFilter.group ? subChips('data-action="lib-s" data-s', libFilter.group, libFilter.muscle === 'fav' ? null : libFilter.sub)
        : Object.entries(MUSCLES).map(([k, v]) => `<button class="${libFilter.muscle === k ? 'on' : ''}" data-action="lib-m" data-m="${k}">${esc(v.split(' (')[0])}</button>`).join('')}
    </div>
    <div id="lib-list"></div>
    <button style="margin-top:14px;width:100%" data-action="new-custom">+ Eigene Übung anlegen</button>`;
  const inp = document.getElementById('lib-q');
  inp.addEventListener('input', () => { libFilter.q = inp.value; renderLibraryList(); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
  renderLibraryList();
}
function renderLibraryList() {
  const { note, parts } = findExercises(libFilter);
  const card = e => `
      <div class="lib-item" data-action="detail" data-id="${e.id}">
        <img src="${thumb(e)}" loading="lazy" alt="">
        <div class="foot">
          <div class="t">${esc(e.name)}</div>
          <div class="s">${(e.primary || []).map(m => MUSCLES[m]?.split(' (')[0]).join(', ')}</div>
          <button class="fav-btn ${isFav(e.id) ? 'on' : ''}" data-action="fav" data-id="${e.id}" aria-label="Favorit" aria-pressed="${isFav(e.id)}">${isFav(e.id) ? '★' : '☆'}</button>
        </div>
      </div>`;
  document.getElementById('lib-list').innerHTML = (note ? `<p class="muted small">${note}</p>` : '')
    + parts.map(p => `${p.name ? `<h3 class="lib-h">${esc(p.name)}</h3>` : ''}<div class="lib-grid">${p.list.map(card).join('')}</div>`).join('')
    + (parts.some(p => p.list.length) ? '' : `<p class="empty">${libFilter.muscle === 'fav' && !libFilter.q.trim() ? 'Noch keine Favoriten. Tippe auf den Stern bei einer Übung.' : 'Keine Übung gefunden.'}</p>`);
}

let mediaView = { id: null, v: null }; // v: vom Nutzer gewählte Ansicht der offenen Übung ('img' | '3d')
// 3D-Modell (3 MB) erst laden, wenn es zu sehen ist.
function mountModel(box, ex) {
  if (box.dataset.mounted) return;
  const run = box.dataset.mounted = String(performance.now()), alive = () => box.dataset.mounted === run;
  const stage = box.querySelector('.m3d-stage');
  const fail = e => { // nie stumm beim Laden stehen bleiben
    if (!alive()) return;
    console.warn('3D-Modell', e);
    stage.innerHTML = '<div class="m3d-fail"><p>Das 3D-Modell konnte nicht geladen werden. Prüf kurz die Verbindung und versuch es noch einmal.</p><button class="small">Nochmal versuchen</button></div>';
    stage.querySelector('button').addEventListener('click', () => { delete box.dataset.mounted; mountModel(box, ex); });
  };
  const slow = setTimeout(() => fail('Zeitüberschreitung'), 30000);
  import('./muscle3d.js').then(m => m.mount3d(box, ex, fail, alive)).catch(fail).finally(() => clearTimeout(slow));
}

// Farben im 3D-Modell. Muskeln, die zugleich trainiert werden, bleiben orange und werden so benannt.
function colorKey(ex) {
  const main = new Set(ex.primary || []);
  const parts = braceFor(ex).parts.map(p => p.name + (p.groups.every(g => main.has(g)) ? ' (orange)' : ''));
  return `<div class="m3d-key"><span><i class="k-hot"></i>Trainiert</span>${(ex.secondary || []).length ? '<span><i class="k-soft"></i>Hilft mit</span>' : ''}${parts.length ? `<span><i class="k-brace"></i>Anspannen: ${esc(parts.join(', '))}</span>` : ''}</div>`;
}

// Was anspannen, wie den Rücken halten: steht bei jeder Übung vor der Ausführung
function safetyHtml(ex) {
  const s = safetyFor(ex);
  return `<h3>Körperspannung und Rücken</h3><dl class="safety"><dt>Anspannen</dt><dd>${esc(s.tense)}</dd><dt>Rücken</dt><dd>${esc(s.back)}</dd></dl>`;
}

function detailModal(id) {
  const ex = exById(id);
  const imgs = imgUrls(ex);
  const vid = videoLink(ex);
  const vId = ytId(vid);
  const clip = vId && navigator.onLine !== false ? videos.clipFor(ex.id, vId) : null;
  const clipFail = vId && !clip ? videos.clipFailure(ex.id, vId) : null;
  const mo = motionFor(ex);
  if (mediaView.id !== ex.id) mediaView = { id: ex.id, v: null };
  const hasAlt = !!(clip || imgs.length > 1 || ownImgUrls(ex).length);
  // Regel (von Lee): immer zuerst das 3D-Modell, Video oder Fotos per Knopf. Ohne Modell gleich Video oder Fotos.
  const view3d = !!mo && (!hasAlt || mediaView.v !== 'img');
  // Wird die offene Übung neu aufgebaut (z. B. Videoausschnitt gefunden), läuft das 3D-Modell einfach weiter
  const running = view3d && $modal.querySelector(`[data-detail="${CSS.escape(ex.id)}"]`) ? $modal.querySelector('.m3d[data-mounted]') : null;
  // Warum (noch) kein Ausschnitt läuft
  const noClip = !vId || clip ? ''
    : videos.isFindingClip(ex.id) ? 'Gemini sucht den passenden Videoausschnitt, das kann bis zu einer Minute dauern …'
    : clipFail ? `Kein Videoausschnitt: ${esc(clipFail)} <a href="#" data-action="redo-clip" data-id="${ex.id}">Nochmal versuchen</a>`
    : !get().settings.geminiKey ? 'Mit Gemini-Schlüssel läuft hier ein Ausschnitt aus dem Video.'
    : videos.quotaPaused() ? 'Das Gemini-Kontingent ist gerade aufgebraucht, der Videoausschnitt kommt später.' : '';
  openModal(ex.name, `<div data-detail="${esc(ex.id)}"></div>
    ${mo ? `<div class="m3d${view3d ? '' : ' off'}">
      <div class="m3d-stage"></div>
      <div class="m3d-phase"></div>
      ${colorKey(ex)}
      <div class="m3d-ctrl">
        <button class="small" data-m3d-play>Pause</button>
        <div class="seg">${[[0.25, '¼×'], [0.5, '½×'], [1, '1×']].map(([v, t]) => `<button class="small${v === 0.5 ? ' on' : ''}" data-m3d-speed="${v}">${t}</button>`).join('')}</div>
      </div>
    </div>` : ''}
    <div class="media-alt"${mo && view3d ? ' hidden' : ''}>
    ${clip ? `<div class="ex-imgs anim loop ex-clip" data-clip="${clip.v}" data-s="${clip.s}" data-e="${clip.e}"><span class="badge">Video</span>${imgTags(ex)}<div class="clip-slot"></div></div>
    <p class="note" style="margin:6px 0 0">Ausschnitt aus dem Video unten (${clip.s}–${clip.e} s), stumm in Schleife. Antippen zum Anhalten. <a href="#" data-action="redo-clip" data-id="${ex.id}">Passt nicht? Anderen Ausschnitt suchen</a></p>`
    : imgs.length > 1 ? `<div class="ex-imgs anim loop" data-action="loop-toggle"><span class="badge">Bewegung</span>${imgTags(ex)}</div>
    <p class="note" style="margin:6px 0 0">Start- und Endposition im Wechsel. ${noClip || 'Antippen zum Anhalten.'}</p>`
    : ownImgUrls(ex).length ? `<div class="ex-imgs anim"><img src="${esc(imgs[0])}" alt=""></div>` : ''}
    </div>
    ${mo && hasAlt ? `<div class="media-switch"><button class="${view3d ? '' : 'on'}" data-action="media-view" data-v="img">${clip ? 'Video' : 'Fotos'}</button><button class="${view3d ? 'on' : ''}" data-action="media-view" data-v="3d">3D-Modell</button></div>
    ${noClip ? `<p class="note clip-note"${view3d ? '' : ' hidden'}>${noClip}</p>` : ''}` : ''}
    ${ex.equipment || ex.level || ex.pattern ? `<div class="facts">
      ${ex.equipment ? `<div><div class="pl">Gerät</div><div class="pv">${esc(ex.equipment)}</div></div>` : ''}
      ${ex.level ? `<div><div class="pl">Niveau</div><div class="pv">${esc(ex.level)}</div></div>` : ''}
      ${ex.pattern ? `<div><div class="pl">Muster</div><div class="pv">${esc(PATTERNS[ex.pattern]?.name)}</div></div>` : ''}
    </div>` : ''}
    ${anatomyHtml(ex)}

    <div class="actions">
      <button class="primary" data-action="add-from-detail" data-id="${ex.id}">+ Zum Plan</button>
      <button data-action="fav" data-id="${ex.id}" data-detail="1">${isFav(ex.id) ? '★ Favorit' : '☆ Favorit'}</button>
      <a class="btn yt" href="${esc(vid || youtubeSearchUrl(ex))}" target="_blank" rel="noopener">YouTube${vid ? '' : ' (Suche)'}</a>
      <button data-action="speak" data-id="${ex.id}">Anhören</button>
      ${store.history(ex.id).length ? `<button class="wide" data-action="history" data-id="${ex.id}">Verlauf · ${store.history(ex.id).length} × trainiert</button>` : ''}
    </div>
    ${!vId && videos.isSearching(ex.id) ? '<p class="note" data-video-wait>Suche passendes Video …</p>' : ''}
    ${vId ? `<div class="video"><div data-yt="${vId}"></div></div>
    ${videos.canSearch() ? `<button class="small" data-action="other-video" data-id="${ex.id}" ${videos.isSearching(ex.id) ? 'disabled' : ''}>${videos.isSearching(ex.id) ? 'Suche läuft …' : 'Anderes Video suchen'}</button>` : ''}` : ''}
    ${!vId && !videos.canSearch() ? '<p class="muted small">Mit Gemini-Schlüssel in den Einstellungen sucht die App automatisch ein passendes Video.</p>' : ''}

    ${safetyHtml(ex)}
    ${ex.setup ? `<h3>Ausgangsposition</h3><p>${esc(ex.setup)}</p>` : ''}
    ${ex.steps?.length ? `<h3>Ausführung</h3><ol class="steps">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    ${ex.cues?.length ? `<h3>Darauf achten</h3><ul class="ticks">${ex.cues.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
    ${ex.mistakes?.length ? `<h3>Häufige Fehler</h3><ul class="ticks bad">${ex.mistakes.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
    ${ex.defaults ? `<div class="facts"><div><div class="pl">Start-Empfehlung</div><div class="pv big">${esc(ex.defaults.sets)} × ${esc(ex.defaults.reps)}</div></div><div><div class="pl">Pause</div><div class="pv big">${esc(ex.defaults.rest)}<span class="unit"> s</span></div></div></div>` : ''}

    <h3>Eigenes Video</h3>
    <div class="row" style="gap:0"><input id="vid-url" class="grow" style="border-right:0" placeholder="YouTube-Link einfügen" value="${esc(get().videos[ex.id] || '')}">
    <button style="align-self:stretch" data-action="save-video" data-id="${ex.id}">Speichern</button></div>
    <p class="muted small">Ein gespeicherter Link wird hier direkt eingebettet. Leer speichern stellt das Standardvideo wieder her. Videos starten mit doppelter Geschwindigkeit (im Player änderbar).</p>
    ${ex.custom ? `<div class="btn-row" style="margin-top:14px"><button data-action="edit-custom" data-id="${ex.id}">Bearbeiten</button><button class="danger" data-action="del-custom" data-id="${ex.id}">Löschen</button></div>` : ''}
    ${ex.custom && ex.photo && !ex.imageUrl ? `<p class="muted small" style="margin-top:16px">Foto automatisch zugeordnet, aus free-exercise-db (Public Domain). <a href="#" data-action="drop-photo" data-id="${ex.id}">Foto passt nicht</a></p>` : ''}
    ${ex.custom ? (ex.byCoach ? '<p class="muted small" style="margin-top:16px">Vom Coach erstellt. Bitte die Anleitung mit dem Video gegenprüfen.</p>' : '') : ex.img.startsWith('3d/') ? '' : '<p class="muted small" style="margin-top:16px">Bilder: free-exercise-db (Public Domain).</p>'}
    <p class="muted small">Körperkarte: js-rich-body-highlighter (MIT-Lizenz).${mo ? ' 3D-Muskelmodell: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan (vereinfacht und animiert).' : ''}</p>`);
  initBodyMap($modal);
  const m3d = $modal.querySelector('.m3d');
  if (running) { running.classList.remove('off'); m3d.replaceWith(running); } else if (m3d && view3d) mountModel(m3d, ex);
  videos.mountPlayers($modal);
  if (!view3d) videos.mountClips($modal); // sonst erst beim Umschalten auf Video
  if (vId && !clip && videos.canFindClip(ex.id, vId)) {
    const refresh = () => { if ($modal.querySelector(`[data-detail="${CSS.escape(ex.id)}"]`)) { const sc = modalScroll(); detailModal(ex.id); modalScroll(sc); } };
    videos.findClip(ex, vId).then(refresh, err => { toast(err?.quota ? err.message : 'Videoausschnitt: ' + String(err?.message || err).slice(0, 140)); refresh(); });
    refresh();
    return;
  }
  if (!vid && videos.autoAllowed() && !autoVideoTried.has(ex.id)) { autoVideoTried.add(ex.id); searchVideo(ex); }
}

// Sucht im Hintergrund ein Video und zeigt es an, sobald es da ist (falls die Übung noch offen ist).
function searchVideo(ex, replace = false) {
  const p = videos.findVideo(ex, { replace });
  const refresh = () => { if ($modal.querySelector(`[data-detail="${CSS.escape(ex.id)}"]`)) { const sc = modalScroll(); detailModal(ex.id); modalScroll(sc); } };
  refresh();
  p.then(url => { if (!url && replace) toast('Kein anderes Video gefunden'); refresh(); })
    .catch(e => {
      if (e?.quota) autoVideoTried.delete(ex.id); // nach der Pause automatisch erneut versuchen
      toast(e?.quota ? e.message : 'Videosuche: ' + (e?.message || e).slice(0, 120)); refresh();
    });
}

// Eigene Übungen ohne Bild bekommen im Hintergrund ein Foto, sonst ein Video (dessen Vorschaubild dann als Bild dient).
function autoPhotos(opt) {
  if (chatBusy) return;
  fillPhotos(id => {
    if ($modal.querySelector(`[data-detail="${CSS.escape(id)}"]`)) { const sc = modalScroll(); detailModal(id); modalScroll(sc); }
    if ((tab === 'plan' || tab === 'library') && !document.activeElement?.matches('input, textarea, select')) render();
  }, opt);
}
// Die App bleibt auf dem iPhone oft tagelang offen: beim Zurückkommen nachholen, was fehlt.
document.addEventListener('visibilitychange', () => { if (!document.hidden) autoPhotos(); });
// Bild nicht ladbar (offline, gelöscht): Platzhalter statt kaputtem Symbol.
document.addEventListener('error', e => {
  const t = e.target;
  if (t.tagName === 'IMG' && t.getAttribute('src') !== 'icons/ruecken-192.png') t.src = 'icons/ruecken-192.png';
}, true);

function customModal(id, dayKey) {
  const ex = id ? exById(id) : { name: '', setup: '', steps: [], cues: [], primary: [], secondary: [], equipment: '', pattern: '', audio: '', imageUrl: '', video: '' };
  openModal(id ? 'Übung bearbeiten' : 'Eigene Übung', `
    <label class="f"><span>Name</span><input id="c-name" value="${esc(ex.name)}"></label>
    <label class="f"><span>Ausrüstung</span><input id="c-eq" value="${esc(ex.equipment)}"></label>
    <label class="f"><span>Hauptmuskeln</span><select id="c-prim" multiple size="6">${Object.entries(MUSCLES).map(([k, v]) => `<option value="${k}" ${ex.primary.includes(k) ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
    <label class="f"><span>Bewegungsmuster</span><select id="c-pat"><option value="">– keins –</option>${Object.entries(PATTERNS).map(([k, v]) => `<option value="${k}" ${ex.pattern === k ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
    <label class="f"><span>Untergruppe</span><select id="c-group"><option value="">Automatisch am Namen erkennen</option>${Object.entries(GROUPS).map(([k, v]) => `<option value="${k}" ${ex.groups?.[0] === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
    <label class="f"><span>Was anspannen? (leer = automatisch)</span><textarea id="c-tense" rows="2" placeholder="z. B. Bauch und Gesäß fest anspannen.">${esc(ex.tense || '')}</textarea></label>
    <label class="f"><span>Wie den Rücken halten? (leer = automatisch)</span><textarea id="c-back" rows="2" placeholder="z. B. Rücken gerade, kein Hohlkreuz.">${esc(ex.back || '')}</textarea></label>
    <label class="f"><span>Ausgangsposition</span><textarea id="c-setup" rows="2">${esc(ex.setup)}</textarea></label>
    <label class="f"><span>Warum so? (welcher Muskel zieht wohin)</span><textarea id="c-why" rows="2" placeholder="z. B. Der Bizeps setzt an der Speiche an, darum Handfläche nach oben drehen.">${esc(ex.why || '')}</textarea></label>
    <label class="f"><span>Ausführung (ein Schritt pro Zeile)</span><textarea id="c-steps" rows="4">${esc(ex.steps.join('\n'))}</textarea></label>
    <label class="f"><span>Darauf achten (eine Zeile pro Punkt)</span><textarea id="c-cues" rows="3">${esc(ex.cues.join('\n'))}</textarea></label>
    <label class="f"><span>Audio-Ansage beim ersten Satz (leer = automatisch)</span><textarea id="c-audio" rows="2">${esc(ex.audio)}</textarea></label>
    <label class="f"><span>Bild-URL (optional)</span><input id="c-img" value="${esc(ex.imageUrl)}" type="url" autocapitalize="off" autocorrect="off" placeholder="https://…"></label>
    <label class="f"><span>YouTube-Link (optional)</span><input id="c-vid" value="${esc(ex.video)}" type="url" autocapitalize="off" autocorrect="off" placeholder="https://…"></label>
    <button class="primary big" data-action="save-custom" data-id="${id || ''}" data-day="${dayKey || ''}">Speichern</button>`);
}

// ---------------------------------------------------------------- Balance
function balanceRow(id) {
  const e = exById(id);
  return `<div class="ex-row"><img src="${thumb(e)}" alt="" data-action="detail" data-id="${id}"><div class="grow" data-action="detail" data-id="${id}"><div class="name">${esc(e.name)}</div><div class="meta">${esc(e.equipment)}</div></div><button data-action="add-from-detail" data-id="${id}" aria-label="Zum Plan">+</button></div>`;
}
function renderBalance() {
  const a = analyze(get().days);
  const color = a.score >= 80 ? 'var(--ink)' : a.score >= 55 ? 'var(--accent)' : 'var(--bad)';
  $view.innerHTML = `
    <div class="score-plate">
      <div class="sc"><div class="score" style="color:${color}">${a.score}</div><div class="sl">Balance</div></div>
      <div class="facts">
        <div><div class="pl">Tage</div><div class="pv big">${a.trainingDays}</div></div>
        <div><div class="pl">Sätze / Woche</div><div class="pv big">${a.totalSets}</div></div>
        <div><div class="pl">Drücken</div><div class="pv big">${a.push}</div></div>
        <div><div class="pl">Ziehen</div><div class="pv big">${a.pull}</div></div>
      </div>
    </div>
    ${a.warnings.map(w => `<div class="card warn small">${esc(w)}</div>`).join('')}

    ${a.sportHelp.map(s => `<span class="section-label" style="margin-top:22px">Ausgleich zu ${esc(s.title)}</span><div class="card"><div class="muted small">${esc(s.why)}</div>
      ${s.options.length ? s.options.map(balanceRow).join('') : '<p class="small">✓ Die passenden Übungen stehen schon in deinem Plan.</p>'}</div>`).join('')}
    ${a.suggestions.length ? `<span class="section-label" style="margin-top:22px">Das fehlt für einen guten Ausgleich</span>` + a.suggestions.map(s => `
      <div class="card">
        <div class="lead">${esc(s.title)}</div><div class="muted small">${esc(s.why)}</div>
        ${s.options.map(balanceRow).join('')}
      </div>`).join('') : '<div class="card warn plain">Alle wichtigen Bewegungsmuster und Muskelgruppen sind abgedeckt.</div>'}

    <span class="section-label" style="margin-top:22px">Bewegungsmuster</span>
    <div class="card">${Object.entries(PATTERNS).map(([k, p]) => `<div class="pat"><i class="mark ${a.patterns[k] ? 'on' : (k === 'carry' ? 'opt' : 'miss')}"></i><span class="grow">${esc(p.name)}</span><span class="muted">${a.patterns[k]} Sätze</span></div>`).join('')}
    <p class="note">Tragen ist optional, aber gut für Griff und Rumpf.</p></div>

    <span class="section-label" style="margin-top:22px">Sätze pro Muskelgruppe und Woche</span>
    <div class="card">${a.muscles.map(m => `<div class="mrow">
      <div class="row"><span class="grow">${esc(m.name)}</span><span class="muted">${m.sport ? `<span class="small">Sport ${fmt(Math.round(m.sport * 2) / 2)} · </span>` : ''}${fmt(Math.round(m.sets * 2) / 2)} / ~${m.target}</span></div>
      <div class="bar"><i class="${m.status}" style="width:${Math.min(100, m.ratio * 100 / 1.5)}%"></i></div></div>`).join('')}
    <p class="note">Hauptmuskel zählt einen Satz, Hilfsmuskel einen halben. Richtwerte für Einsteiger bis Mittel, Fortgeschrittene brauchen meist mehr. Blass = wenig, Rot = fehlt fast, Hell = sehr viel.${a.sport.count ? ' Sport ist grob geschätzt und auf Sätze umgerechnet.' : ''}</p></div>
    <button class="big primary" data-action="ask-coach">Plan mit dem Coach besprechen</button>`;
}

function addFromDetailModal(id) {
  const ex = exById(id);
  openModal(`${ex.name} hinzufügen`, `<span class="section-label">An welchem Tag?</span><div class="btn-list">
    ${DAYS.map(d => `<button data-action="pick" data-day="${d.key}" data-id="${id}" data-swap="">
      <span class="d">${d.short}</span> ${esc(get().days[d.key].title)} <span class="x">${get().days[d.key].items.length} Übungen</span></button>`).join('')}</div>`);
}

// ---------------------------------------------------------------- Training
const isPartial = dayKey => { const p = dayProgress(dayKey); return p.sets > 0 && p.sets < p.total; };
const isDone = dayKey => { const p = dayProgress(dayKey); return p.sets > 0 && p.sets >= p.total; };
// Zeile unter dem Tagestitel: heutiger Stand und Zurücksetzen.
function dayBanner(dayKey) {
  const p = dayProgress(dayKey);
  if (!p.sets) return '';
  return `<div class="day-state"><span class="grow">${isDone(dayKey) ? '✓ Erledigt' : 'Angefangen'} · ${p.sets}/${p.total} Sätze</span>
    <button class="ghost small muted" data-action="reset-day" data-day="${dayKey}">Zurücksetzen</button></div>`;
}
function dayStatus(dayKey) {
  const p = dayProgress(dayKey);
  if (!p.sets) return `${get().days[dayKey].items.length} Übungen${dayKey === todayKey() ? ' · heute' : ''}`;
  return p.sets < p.total ? `Weitermachen · ${p.sets}/${p.total} Sätze` : `✓ Erledigt · ${p.sets}/${p.total} Sätze`;
}
// Der Plan kann sich während des Trainings ändern (bearbeitet, vom Coach ersetzt, zurückgesetzt).
// Hält die Sitzung an der richtigen Übung fest. false = kein Training (mehr).
function syncSession() {
  if (!session) return false;
  const items = get().days[session.day]?.items || [];
  const i = session.uid ? items.findIndex(it => it.uid === session.uid) : session.idx;
  const it = items[i];
  if (it && exById(it.exId) && (!session.exId || session.exId === it.exId)) {
    Object.assign(session, { idx: i, uid: it.uid, exId: it.exId, set: Math.min(session.set, Number(it.sets) || 1) });
    return true;
  }
  // Übung entfernt oder getauscht: dort weiter, wo noch etwas offen ist
  audio.stopRestAudio();
  session.restEnd = 0;
  const next = it && exById(it.exId) ? i : nextOpen(-1);
  if (next < 0) { endSession(); return false; }
  openExercise(next); persistSession();
  return true;
}
function endSession() { session = null; persistSession(); audio.stopRestAudio(); audio.stopSpeaking(); audio.keepAwake(false); }
function renderWorkout() {
  if (tab !== 'workout') return; // z. B. Pause läuft ab, während ein anderer Reiter offen ist
  syncSession();
  $meta.textContent = headerMeta();
  if (!session) {
    const tk = todayKey();
    const s = get();
    const partial = DAYS.filter(d => isPartial(d.key));
    $view.innerHTML = `
      <span class="section-label">Welcher Tag?</span>
      ${DAYS.some(d => s.days[d.key].items.length) ? `<div class="btn-list">${DAYS.filter(d => s.days[d.key].items.length).map(d => `<button class="${d.key === tk ? 'on' : ''}" data-action="start" data-day="${d.key}">
          <span class="d">${d.short}</span> ${esc(s.days[d.key].title)} <span class="x">${dayStatus(d.key)}</span><span class="chev">›</span></button>`).join('')}</div>${partial.map(d => `<button class="ghost small" data-action="restart" data-day="${d.key}">${d.name} von vorne beginnen</button>`).join('')}` : '<div class="intro"><div class="lead">Noch kein Trainingstag</div>Leg im Plan zuerst Übungen an einem Tag an.</div>'}
      <details class="small" style="margin-top:22px"><summary>So funktioniert das Audio auf dem iPhone</summary><div class="muted" style="margin-top:8px">
        Beim ersten Satz einer Übung am Tag liest dir die App vor, wie du dich hinstellst und worauf du achten musst. Der Bildschirm bleibt dafür während des Trainings an.<br><br>
        Der Pausen-Timer läuft als Audio und piept auch, wenn du das iPhone sperrst oder in eine andere App wechselst. Dafür pausiert iOS aber deine Musik. Willst du Spotify nebenher hören, schalte in den Einstellungen „Musik weiterlaufen lassen“ ein.<br><br>
        Am besten über Safari „Teilen → Zum Home-Bildschirm" installieren.
      </div></details>`;
    return;
  }
  const day = get().days[session.day];
  const it = day.items[session.idx];
  const ex = exById(it.exId);
  const resting = session.restEnd && Date.now() < session.restEnd;
  const doneN = resting ? session.set : session.set - 1;
  const dots = Array.from({ length: it.sets }, (_, i) => `<i class="${i < doneN ? 'done' : i === doneN ? 'cur' : ''}"></i>`).join('');
  const next = nextOpen(session.idx);
  const nextInfo = session.set < it.sets ? `Gleich: Satz ${session.set + 1} von ${it.sets}` : (next >= 0 ? `Gleich: ${esc(exById(day.items[next].exId).name)}` : 'Letzter Satz geschafft!');
  const prevWeight = session.weights[it.uid] ?? it.weight;

  $view.innerHTML = `
    <div class="wo-top"><span class="grow">${esc(day.title)} · Übung ${session.idx + 1}/${day.items.length}</span>
      <button data-action="wo-prev" ${session.idx === 0 ? 'disabled' : ''} aria-label="Vorherige Übung">‹</button>
      <button data-action="wo-next" aria-label="Nächste Übung">›</button>
      <button class="danger" data-action="wo-stop">Beenden</button></div>
    <div class="progress"><i style="width:${(session.idx / day.items.length) * 100}%"></i></div>
    <div class="wo-ex">
      <div class="ex-imgs anim" style="margin-top:12px" data-action="detail" data-id="${ex.id}">${imgTags(ex)}</div>
      <h2>${esc(ex.name)}</h2>
      <div class="setdots">${dots}</div>
      ${resting ? `
        <span class="section-label" style="text-align:center;margin-top:18px">Pause</span>
        <div class="timer" id="timer">--</div>
        <div class="progress"><i id="rest-bar" style="width:0%"></i></div>
        <p class="muted" style="text-align:center">${nextInfo}</p>
        <div class="btn-row"><button data-action="rest-add">+30 s</button><button class="primary" data-action="rest-skip">Weiter</button></div>
        ${lastSetHtml()}
      ` : `
        <div class="facts target">
          <div class="fill"><div class="pl">Satz</div><div class="pv big">${session.set}<span class="unit"> / ${esc(it.sets)}</span></div></div>
          <div><div class="pl">Ziel</div><div class="pv big">${esc(it.reps)}${/\d$/.test(it.reps) ? '<span class="unit"> Wdh.</span>' : ''}</div></div>
          <div><div class="pl">Gewicht</div>${Number(prevWeight) ? `<div class="pv big">${fmt(Number(prevWeight))}<span class="unit"> kg</span></div>` : '<div class="pv">Körper&shy;gewicht</div>'}</div>
        </div>
        ${it.note ? `<p class="muted small">${esc(it.note)}</p>` : ''}
        ${lastTimeHtml(ex.id)}
        <div class="inputs">
          <label class="f"><span>Geschafft (${repsUnit(it.reps)})</span><input id="wo-reps" inputmode="numeric" value="${firstNumber(it.reps)}"></label>
          <label class="f"><span>Gewicht (kg)</span><input id="wo-weight" inputmode="decimal" autocomplete="off" value="${fmt(decimal(prevWeight))}"></label>
        </div>
        <button class="big primary" data-action="set-done">Satz fertig</button>
        <button class="ghost small" id="siri-state" data-action="siri">${siriStatus()}</button>
        ${lastSetHtml()}
        <div class="btn-row">
          <button data-action="speak" data-id="${ex.id}">Anleitung</button>
          <a class="btn yt" href="${esc(videoLink(ex) || youtubeSearchUrl(ex))}" target="_blank" rel="noopener">Video</a>
        </div>`}
    </div>`;
  tickRest();
}

// Was beim letzten Training dieser Übung geschafft wurde. „Übernehmen“ trägt den gleichen Satz von damals ein.
function lastTimeHtml(exId) {
  const last = store.lastTime(exId);
  if (!last) return '';
  const same = last.sets[Math.min(session.set, last.sets.length) - 1];
  return `<div class="last-time"><div class="grow" data-action="history" data-id="${exId}"><span class="pl">Letztes Mal · ${dateDe(last.date)}</span>${last.sets.map(l => `<span class="${l === same ? 'cur' : ''}">${esc(setTxt(l))}</span>`).join(' ')}</div>
    <button data-action="take-last" data-id="${same.id}">Übernehmen</button></div>`;
}
// Zuletzt abgehakter Satz dieses Trainings, zum Korrigieren oder Zurücknehmen
let finished = null; // eben beendetes Training, falls der letzte Satz ein Versehen war
function lastSet() {
  const s = session || finished, l = get().log.at(-1);
  return s && l && l.day === s.day && setsToday().includes(l) ? l : null;
}
function lastSetHtml() {
  const l = lastSet();
  if (!l) return '';
  return `<div class="last-set"><span class="grow">Zuletzt: ${esc(exById(l.exId)?.name || '')}, Satz&nbsp;${esc(l.set)}<br><b>${esc(setTxt(l))}</b></span>
    <button data-action="edit-set" data-id="${l.id}">Ändern</button><button data-action="undo-set" data-id="${l.id}">Rückgängig</button></div>`;
}
function historyModal(exId) {
  const ex = exById(exId), days = store.history(exId);
  const all = days.flatMap(d => d.sets), top = Math.max(0, ...all.map(l => Number(l.weight) || 0));
  // Bestwert: höchstes Gewicht, ohne Gewicht die meisten Wiederholungen oder Sekunden
  const best = l => (top ? Number(l.weight) || 0 : parseFloat(l.reps) || 0);
  const max = Math.max(0, ...all.map(best)), unit = all.at(0)?.unit || 'Wdh.';
  const dayBest = d => Math.max(...d.sets.map(best));
  openModal('Verlauf', `<div class="lead">${esc(ex?.name || 'Übung')}</div>
    ${days.length ? `<div class="facts"><div class="fill"><div class="pl">Bestwert</div><div class="pv big">${fmt(max)}<span class="unit"> ${top ? 'kg' : esc(unit)}</span></div></div>
      <div><div class="pl">Trainings</div><div class="pv big">${days.length}</div></div><div><div class="pl">Sätze</div><div class="pv big">${all.length}</div></div></div>
    <p class="note">Tippe auf einen Satz, um ihn zu ändern oder zu löschen.</p>
    ${days.slice(0, 60).map((d, i) => {
      const diff = days[i + 1] ? dayBest(d) - dayBest(days[i + 1]) : 0;
      return `<div class="hist"><div class="row"><b class="grow">${dateDe(d.date)}</b>${diff ? `<span class="${diff > 0 ? 'up' : 'muted'}">${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))} ${top ? 'kg' : esc(unit)}</span>` : ''}</div>
        <div class="hist-sets">${d.sets.map(l => `<button data-action="edit-set" data-id="${l.id}" data-back="1">${esc(setTxt(l))}</button>`).join('')}</div></div>`;
    }).join('')}` : '<p class="empty">Noch keine Sätze.</p>'}`);
}
function editSetModal(id, back) {
  const l = get().log.find(x => x.id === id);
  if (!l) return;
  openModal('Satz ändern', `<div class="lead">${esc(exById(l.exId)?.name || 'Übung')}</div><p class="muted small">${dateDe(l.date)} · Satz ${esc(l.set)}</p>
    <div class="inputs"><label class="f"><span>Geschafft (${esc(l.unit || 'Wdh.')})</span><input id="e-reps" inputmode="numeric" autocomplete="off" value="${esc(l.reps)}"></label>
      <label class="f"><span>Gewicht (kg)</span><input id="e-weight" inputmode="decimal" autocomplete="off" value="${fmt(Number(l.weight))}"></label></div>
    <button class="primary big" data-action="save-set" data-id="${l.id}" data-back="${back ? 1 : ''}">Speichern</button>
    <div class="btn-row"><button class="danger" data-action="undo-set" data-id="${l.id}" data-back="${back ? 1 : ''}">Satz löschen</button></div>`);
}
// Nimmt einen Satz zurück. War es der letzte im laufenden (oder eben beendeten) Training, geht es genau dort weiter.
function undoSet(id) {
  const l = get().log.find(x => x.id === id);
  if (!l) return;
  const wasLast = lastSet() === l;
  update(s => { s.log = s.log.filter(x => x.id !== id); });
  if (wasLast && !session) { session = finished; finished = null; audio.keepAwake(true); }
  if (session?.day !== l.day) return;
  const items = get().days[session.day].items, i = items.findIndex(it => it.uid === l.uid && it.exId === l.exId);
  if (i < 0 || (!wasLast && (i !== session.idx || session.repeat))) return;
  audio.stopRestAudio(); audio.stopSpeaking();
  session.restEnd = 0;
  openExercise(i);
  if (wasLast) session.set = Math.min(l.set, Number(items[i].sets));
  persistSession();
}

// Setzt beim nächsten offenen Satz von heute fort. restart = bewusst von vorne.
async function startWorkout(dayKey, restart = false) {
  finished = null;
  audio.unlock(); // im Tap-Handler, damit iOS Audio erlaubt
  if (restart || session?.day !== dayKey) {
    const p = dayProgress(dayKey);
    const items = get().days[dayKey].items;
    session = { day: dayKey, idx: 0, set: 1, restEnd: 0, restTotal: 0, weights: {}, readyAt: Date.now(), repeat: restart || p.sets >= p.total };
    if (!session.repeat) {
      for (const l of setsToday()) for (const it of items) if (it.exId === l.exId && (!l.uid || l.uid === it.uid)) session.weights[it.uid] = l.weight;
    }
    const first = nextOpen(-1);
    if (first < 0) { session = null; return toast('Hier ist keine Übung, die du starten kannst'); }
    openExercise(first);
  }
  persistSession();
  audio.keepAwake(true);
  go('workout');
  if (!session) return;
  if (!session.restEnd) await announce(true);
  audio.prefetchSpeech(workoutTexts(dayKey)); // restliche Ansagen im Hintergrund vorbereiten
}

// Alle Ansagen eines Trainingstags (für das Vorab-Erzeugen der Gemini-Stimme).
function workoutTexts(dayKey) {
  const out = [];
  for (const it of get().days[dayKey].items) {
    const ex = exById(it.exId);
    if (!ex) continue;
    out.push(exerciseText(ex, it, Number(it.weight), true), exerciseText(ex, it, Number(it.weight), false));
    for (let n = 2; n <= Number(it.sets); n++) out.push(setText(n, it));
  }
  out.push('Training geschafft. Stark!');
  return out;
}

// Nächste Übung nach idx, die heute noch offene Sätze hat (-1 = keine mehr).
function nextOpen(idx) {
  const items = get().days[session.day].items;
  const { done } = dayProgress(session.day);
  return items.findIndex((it, i) => i > idx && exById(it.exId) && (session.repeat || done[i] < Number(it.sets)));
}
// Zur Übung wechseln, beim ersten offenen Satz (ist sie schon fertig: Satz 1).
function openExercise(idx) {
  const n = session.repeat ? 0 : dayProgress(session.day).done[idx];
  const it = get().days[session.day].items[idx];
  Object.assign(session, { idx, uid: it.uid, exId: it.exId });
  session.readyAt = Date.now();
  session.set = n < Number(it.sets) ? n + 1 : 1;
}

// localStorage, weil iOS sessionStorage beim Schließen der App löscht.
function persistSession() {
  const put = () => localStorage.setItem('wo', JSON.stringify({ ...session, at: Date.now() }));
  if (!session) localStorage.removeItem('wo');
  else try { put(); } catch { store.freeSpace(); try { put(); } catch { } } // Speicher voll: Das Training läuft trotzdem weiter
  siriSync();
}

// Gesprochen wird nur bei einer neuen Übung: erst was jetzt kommt, dann (einmal am Tag) die Anleitung.
// Ein neuer Satz derselben Übung: kurzer Piepton (siehe endRest), dann nur „Satz 3, 15 Wiederholungen.“
async function announce(newExercise) {
  if (!syncSession()) return;
  const day = get().days[session.day];
  const it = day.items[session.idx];
  const ex = exById(it.exId);
  audio.setNowPlaying(ex.name, `Satz ${session.set}/${it.sets} · ${it.reps}${/\d$/.test(it.reps) ? ' Wdh.' : ''}`);
  if (!newExercise) return audio.speak(setText(session.set, it));
  const s = get();
  const d = today();
  const withGuide = s.settings.audioIntro && !(s.spoken[d] || []).includes(ex.id);
  if (withGuide) update(st => { st.spoken = { [d]: [...(st.spoken[d] || []), ex.id] }; });
  await audio.speak(exerciseText(ex, it, Number(session.weights[it.uid] ?? it.weight), withGuide));
}
const setText = (n, it) => `Satz ${n}, ${spokenReps(it.reps)}.`;
function exerciseText(ex, it, w, withGuide) {
  const load = w ? ` mit ${fmt(w).replace(',', ' Komma ')} Kilo` : '';
  const head = `Jetzt: ${ex.name}. ${it.sets} ${Number(it.sets) === 1 ? 'Satz' : 'Sätze'} à ${spokenReps(it.reps)}${load}.`;
  return withGuide ? `${head} ${guideText(ex)}`.trim() : head;
}
const spokenReps = r => String(r).replace(/(\d+)\s*[-–]\s*(\d+)/, '$1 bis $2').replace(/(\d)\s*(?:sek\.?|s)(?![a-zäöü])/i, '$1 Sekunden').replace(/(\d)\s*m(?![a-zäöü])/, '$1 Meter').replace(/Wdh\.?/, '') + (/\d$/.test(String(r)) ? ' Wiederholungen' : '');
// Anleitung ohne Übungsnamen (der kommt in der Ansage schon vorher).
function guideText(ex) {
  if (ex.audio) { // eigene Ansagetexte beginnen oft mit dem Namen: den nicht doppelt sagen
    const m = /^([^.!?]{1,40})[.!?]\s+/.exec(ex.audio);
    return `${m && ex.name.toLowerCase().includes(m[1].trim().toLowerCase()) ? ex.audio.slice(m[0].length) : ex.audio} ${safetyText(ex)}`;
  }
  return `${ex.setup || ''} ${ex.cues?.length ? 'Achte darauf: ' + ex.cues.slice(0, 2).join(' ') : ''} ${safetyText(ex)}`.trim();
}
// Gesprochen nur der jeweils erste Satz, damit die Ansage kurz bleibt
const firstSentence = t => (/^.*?[.!?](?=\s|$)/.exec(t) || [t])[0];
function safetyText(ex) { const s = safetyFor(ex); return `${firstSentence(s.tense)} ${firstSentence(s.back)}`; }
function introText(ex) { return `${ex.name}. ${guideText(ex)}`; }

const firstNumber = r => String(r).match(/\d+/)?.[0] || '';
// at: wann der Satz fertig war (per Siri evtl. etwas früher als jetzt)
function setDone(at = Date.now()) {
  if (!syncSession()) return renderWorkout();
  const day = get().days[session.day];
  const it = day.items[session.idx];
  const reps = document.getElementById('wo-reps')?.value ?? firstNumber(it.reps);
  const field = document.getElementById('wo-weight');
  const weight = field ? decimal(field.value) : Number(session.weights[it.uid] ?? it.weight);
  session.weights[it.uid] = weight;
  update(s => s.log.push({ id: uid(), date: today(), day: session.day, uid: it.uid, exId: it.exId, set: session.set, reps, weight, ...(repsUnit(it.reps) !== 'Wdh.' && { unit: repsUnit(it.reps) }) }));
  const lastSet = session.set >= it.sets;
  const lastEx = nextOpen(session.idx) < 0;
  if (lastSet && lastEx) return finishWorkout();
  session.restTotal = Number(it.rest) || 0; // 0 = ohne Pause weiter
  session.restEnd = at + session.restTotal * 1000;
  session.afterRest = lastSet ? 'next-ex' : 'next-set';
  if (session.restEnd > Date.now()) audio.startRestAudio(Math.ceil((session.restEnd - Date.now()) / 1000));
  persistSession();
  renderWorkout();
}

function endRest(skipped = false) {
  // Läuft der Pausen-Timer als Audio, hat er am Ende schon selbst gepiept; sonst (oder beim Überspringen) hier piepen.
  if (skipped || audio.mixMusic()) { audio.stopRestAudio(); audio.beep(); }
  else setTimeout(audio.stopRestAudio, 500);
  const readyAt = skipped ? Date.now() : session.restEnd;
  session.restEnd = 0;
  if (!syncSession()) return renderWorkout();
  if (session.afterRest === 'next-ex' || session.set >= Number(get().days[session.day].items[session.idx].sets)) {
    const i = nextOpen(session.idx);
    if (i < 0) return finishWorkout();
    openExercise(i); session.readyAt = readyAt; persistSession(); renderWorkout(); announce(true);
  } else { session.set++; session.readyAt = readyAt; persistSession(); renderWorkout(); announce(false); }
}

function tickRest() {
  if (!session?.restEnd) return;
  const left = Math.max(0, Math.ceil((session.restEnd - Date.now()) / 1000));
  const t = document.getElementById('timer');
  if (t) t.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const b = document.getElementById('rest-bar');
  if (b) b.style.width = `${100 - (left / (session.restTotal || 1)) * 100}%`;
  if (left <= 0) endRest();
}
setInterval(tickRest, 250); // auch in anderen Reitern, sonst fehlen Piepton und Ansage am Pausenende
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && session) { audio.keepAwake(true); tickRest(); }
});

// ---------------------------------------------------------------- Satz per Siri
const siriStatus = () => !siri.isOn() ? 'Freihändig per Siri abschließen' : siri.isConnected() ? 'Siri bereit' : 'Siri nicht verbunden';
// Mithören, solange ein Training läuft oder das Einrichten-Fenster offen ist.
function siriSync() {
  if ($modal.querySelector('#siri-test')) siri.listen(() => Date.now() - 10 * 60e3, siriTested);
  else if (session && siri.isOn()) siri.listen(() => (session?.readyAt || Date.now()) - 2000, siriSetDone);
  else siri.stop();
}
siri.onStatus(() => { const b = document.getElementById('siri-state'); if (b) b.textContent = siriStatus(); });

function siriSetDone(at) {
  if (!session) return;
  if (tab !== 'workout') go('workout'); else tickRest(); // tickRest beendet eine inzwischen abgelaufene Pause
  if (!session) return;
  // In der Pause gesagt, doppelt gesagt oder schon von Hand abgehakt: nicht nochmal zählen.
  if (session.restEnd || at + 2000 < session.readyAt) return;
  setDone(Date.now() - at < 5000 ? Date.now() : at);
  toast('Satz per Siri abgehakt');
  if (session?.restEnd) setTimeout(audio.confirmTone, 700); // Siri kurz ausreden lassen
}
function siriTested(at) {
  update(s => { s.settings.siriOn = true; });
  const el = document.getElementById('siri-test');
  if (el) el.innerHTML = `<b>Signal um ${new Date(at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} angekommen. Siri ist eingerichtet.</b>`;
}
function siriModal() {
  openModal('Satz per Siri abschließen', `
    <p>Du sagst „Hey Siri, Satz fertig“ in die AirPods, und die App hakt den Satz ab und startet die Pause. Einmal einrichten:</p>
    <ol class="steps">
      <li>Kopiere deine persönliche Adresse.<br><button data-action="siri-copy" style="margin-top:8px">Adresse kopieren</button></li>
      <li>Öffne einen neuen Kurzbefehl in der App „Shortcuts“.<br><a class="btn" style="margin-top:8px" href="shortcuts://create-shortcut">Shortcuts öffnen</a></li>
      <li>Suche die Aktion <b>Get Contents of URL</b>, tippe sie an und füge die Adresse ins Feld <b>URL</b> ein.</li>
      <li>Tippe oben auf den Namen, dann <b>Rename</b>, und nenne ihn <b>Satz fertig</b>. Der Name ist der Befehl, den du Siri sagst.</li>
      <li>Starte ihn einmal mit dem Play-Knopf und erlaube den Zugriff auf ntfy.sh (<b>Always Allow</b>, falls angeboten).</li>
      <li>Komm hierher zurück. Unten steht dann, ob es geklappt hat.</li>
    </ol>
    <div class="card" id="siri-test">${siri.isOn() ? 'Siri ist eingerichtet. Zum Testen den Kurzbefehl nochmal starten.' : 'Warte auf das Signal vom Kurzbefehl …'}</div>
    <h3>Im Training</h3>
    <p>Lass die App offen und das iPhone entsperrt liegen. Gezählt werden die Wiederholungen und das Gewicht, die gerade eingetragen sind. In der Pause passiert nichts, wenn du es nochmal sagst. Ohne Internet geht es nicht.</p>
    <h3>Wenn es laut ist</h3>
    <p>Statt „Hey Siri“ zu rufen, kannst du den Stiel eines AirPods gedrückt halten und nur „Satz fertig“ sagen (falls „Press and Hold“ in den AirPods-Einstellungen auf Siri steht).</p>
    <p class="muted small">Das Signal läuft über den kostenlosen Dienst ntfy.sh. Übertragen wird nur „jetzt“, keine Trainingsdaten. Gib die Adresse nicht weiter, sonst können andere deine Sätze abhaken.</p>
    ${siri.isOn() ? '<button class="ghost small danger" data-action="siri-off">Siri ausschalten</button>' : ''}`);
  siri.stop(); siriSync();
}

function finishWorkout() {
  if (tab !== 'workout') go('workout');
  finished = session;
  session = null; persistSession();
  audio.stopRestAudio(); audio.keepAwake(false);
  audio.speak('Training geschafft. Stark!');
  finishView();
}
function finishView() {
  const day = get().days[finished.day], n = setsToday().length;
  $meta.textContent = headerMeta();
  $view.innerHTML = `<div class="empty"><span class="section-label">Training geschafft</span><div class="done-n">${n}</div><div class="label dim" style="margin:6px 0 18px">Sätze heute</div><h2 style="margin:0 0 18px">${esc(day.title)}</h2>
    <button class="primary big" data-action="go" data-tab="plan">Zum Plan</button></div>${lastSetHtml()}`;
}

// ---------------------------------------------------------------- Chat
function mdLite(t) {
  return esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/^#{1,4} (.+)$/gm, '<b>$1</b>')
    .replace(/^[-*] (.+)$/gm, '• $1');
}
const streamHtml = () => streamingText.trim() ? mdLite(streamingText) : `<span class="muted">Denkt nach … ${Math.round((Date.now() - chatStart) / 1000)} s</span>`;
function updateStream() { const el = document.getElementById('stream'); if (el) el.innerHTML = streamHtml(); }
function renderChat() {
  const s = get();
  const msgs = chat.displayMessages();
  const bubbles = msgs.map(m => m.plan !== undefined
    ? `<div class="msg a small muted">Planvorschlag erstellt${m.plan ? ': ' + esc(m.plan) : ''}</div>`
    : m.info !== undefined
    ? `<div class="msg a small muted" ${m.exName ? `data-action="detail-name" data-name="${esc(m.exName)}" style="cursor:pointer"` : ''}>${esc(m.info)}${m.exName ? ' ›' : ''}</div>`
    : `<div class="msg ${m.role}">${m.role === 'u' ? esc(m.text) : mdLite(m.text)}</div>`);
  if (chatBusy) bubbles.push(`<div class="msg a" id="stream">${streamHtml()}</div>`);
  const open = !chatBusy && chat.unanswered();
  const noKey = !chat.hasKey();
  const hasMsgs = msgs.length > 0;
  $view.innerHTML = `
    ${noKey ? `<div class="card warn small">${chat.provider() === 'gemini'
      ? 'Für den Chat brauchst du einen kostenlosen Gemini-Schlüssel: <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com</a> → „Get API key" → „Create API key".'
      : 'Für den Chat mit Claude brauchst du einen Anthropic-API-Schlüssel (console.anthropic.com → API Keys).'} Er wird nur auf diesem Gerät gespeichert.<br><button class="primary" style="margin-top:10px" data-action="settings">Schlüssel eintragen</button></div>` : ''}
    ${hasMsgs && !chatBusy ? '<button class="ghost small muted chat-clear" data-action="chat-clear">Verlauf löschen</button>' : ''}
    ${hasMsgs ? '' : `<span class="section-label">Frag zum Beispiel</span><div class="quick">
      <button data-action="quick" data-q="Macht mein Plan Sinn? Was würdest du verbessern?">Macht mein Plan Sinn?</button>
      <button data-action="quick" data-q="Welche Übungen fehlen mir für einen guten Ganzkörperausgleich? Schlag mir einen verbesserten Plan vor.">Was fehlt mir?</button>
      <button data-action="quick" data-q="Wie sollte ich Gewicht und Wiederholungen in den nächsten Wochen steigern?">Wie steigern?</button>
      <button data-action="quick" data-q="Ich habe nur 45 Minuten pro Training. Passt das so?">Nur 45 Minuten</button>
    </div>`}
    <div class="chat">${bubbles.join('')}</div>
    ${chatError || open ? `<div class="card warn small" id="chat-err" style="margin-top:10px"><b>${chatError ? 'Fehler' : 'Keine Antwort erhalten'}</b><br>${esc(chatError || 'Die letzte Anfrage wurde unterbrochen.')}
      ${open === 'tools' ? '<br><span class="muted">Was oben als erledigt steht, ist gespeichert.</span>' : ''}
      ${open ? '<div class="btn-row" style="margin-top:10px"><button data-action="chat-discard">Verwerfen</button><button class="primary" data-action="chat-retry">Nochmal versuchen</button></div>' : ''}</div>` : ''}
    ${pendingProposal ? `<div class="card proposal" style="margin-top:12px"><span class="section-label">Planvorschlag</span><p class="small">${esc(pendingProposal.summary || '')}</p>
      <pre class="small muted" style="white-space:pre-wrap">${esc(planAsText(pendingProposal.days))}</pre>
      <div class="btn-row"><button data-action="discard-proposal">Verwerfen</button><button class="primary" data-action="apply-proposal">Übernehmen</button></div></div>` : ''}
    <div class="chat-input">
      <textarea id="chat-in" rows="1" placeholder="${{ start: 'Mikrofon startet …', rec: 'Ich höre zu …', busy: 'Schreibe mit …' }[voiceState] || 'Frag deinen Coach…'}" ${chatBusy || voiceState ? 'disabled' : ''}></textarea>
      ${chatBusy || !voice.canRecord() ? '' : voiceState === 'rec' ? `<button class="mic rec" data-action="voice" aria-label="Aufnahme beenden">Fertig <span id="rec-t">${recTime()}</span></button>`
        : `<button class="mic" data-action="voice" aria-label="Spracheingabe" ${voiceState ? 'disabled' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="3" width="6" height="11"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3"/></svg></button>`}
      ${chatBusy ? '<button data-action="chat-stop">Stopp</button>' : voiceState === 'rec' ? '' : `<button class="primary" data-action="chat-send" ${noKey || voiceState ? 'disabled' : ''}>Senden</button>`}
    </div>`;
  const ta = document.getElementById('chat-in');
  const grow = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; };
  ta.value = chatDraft; grow();
  ta.addEventListener('input', () => { chatDraft = ta.value; grow(); });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendChat(); } });
}

// Ans Ende des Chats springen (nochmal nach dem Layout, falls Schrift oder Höhen erst dann feststehen).
function chatDown() {
  const end = () => { if (tab === 'chat' && !document.body.classList.contains('modal-open')) window.scrollTo(0, document.documentElement.scrollHeight); };
  end(); requestAnimationFrame(end);
}
const chatAtEnd = () => window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 120;

const recTime = () => { const s = Math.round((Date.now() - voiceStart) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// Mikrofon-Knopf: erster Tipp startet, zweiter beendet. Der Text landet zum Prüfen im Eingabefeld.
async function toggleVoice() {
  if (voiceState === 'rec') { voiceState = 'busy'; renderChat(); voice.stop(); return; }
  if (voiceState || chatBusy) return;
  const show = () => { if (tab === 'chat') { const end = chatAtEnd(); renderChat(); if (end) chatDown(); } };
  chatError = ''; voiceState = 'start'; show();
  const tick = setInterval(() => { const el = document.getElementById('rec-t'); if (el) el.textContent = recTime(); }, 500);
  try {
    const text = await voice.record(() => { voiceState = 'rec'; voiceStart = Date.now(); show(); });
    if (text) chatDraft = (chatDraft.trim() ? chatDraft.trim() + ' ' : '') + text;
  } catch (e) { chatError = e?.message || String(e); console.error(e); }
  clearInterval(tick);
  voiceState = '';
  show();
}
// App im Hintergrund: iOS schaltet das Mikrofon ab, also mit dem bisher Gesagten weitermachen.
document.addEventListener('visibilitychange', () => { if (document.hidden && voiceState === 'rec') toggleVoice(); });

// text: Nachricht, sonst Inhalt des Eingabefelds. retry: letzte unbeantwortete Anfrage erneut schicken.
async function sendChat(text, retry = false) {
  const ta = document.getElementById('chat-in');
  const msg = retry ? null : (text ?? ta?.value ?? '').trim();
  if ((!msg && !retry) || chatBusy || voiceState) return;
  const down = chatDown;
  if (!retry && text == null) chatDraft = '';
  chatError = '';
  chatBusy = true; streamingText = ''; chatStart = Date.now();
  chatAbort = new AbortController();
  const tick = setInterval(() => { if (!streamingText.trim()) updateStream(); }, 1000);
  try {
    const done = chat.send(msg, {
      signal: chatAbort.signal,
      onText: t => { const end = chatAtEnd(); streamingText += t; updateStream(); if (end) down(); },
      onRestart: () => { streamingText = ''; updateStream(); },
      // Werkzeug ausgeführt: Ergebnis sofort im Verlauf zeigen, dann kommt die nächste Runde.
      onStep: () => { streamingText = ''; if (tab === 'chat') { renderChat(); down(); } },
      onProposal: p => { pendingProposal = p; },
    });
    renderChat(); down();
    await done;
  } catch (e) {
    chatError = `${e?.name && e.name !== 'Error' ? e.name + ': ' : ''}${e?.message || e}`;
    console.error(e);
  }
  clearInterval(tick);
  chatBusy = false; streamingText = ''; chatAbort = null;
  if (tab === 'chat') { renderChat(); down(); }
  autoPhotos();
}

// ---------------------------------------------------------------- Einstellungen
// „in 40 Sekunden“, „in 12 Minuten“, „morgen um 02:00 Uhr (in etwa 6 Stunden)“, in der Zeitzone des Geräts.
function whenText(t) {
  const sec = Math.max(1, Math.ceil((t - Date.now()) / 1000));
  if (sec < 90) return `in ${sec} Sekunden`;
  if (sec < 3600) return `in ${Math.ceil(sec / 60)} Minuten`;
  const d = new Date(t), h = Math.round(sec / 3600);
  return `${d.toDateString() === new Date().toDateString() ? 'heute' : 'morgen'} um ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr (in etwa ${h} ${h === 1 ? 'Stunde' : 'Stunden'})`;
}
function quotaPauseText() {
  if (!chat.quotaPaused()) return '';
  return `<p class="muted">Das Kontingent war zuletzt voll. Die Bilder- und Videosuche versucht es ${whenText(chat.quotaPausedUntil())} wieder.</p>`;
}
function quotaText(list) {
  const ok = list.filter(r => r.state === 'ok'), full = list.filter(r => r.until);
  const head = ok.length ? 'Gemini hat noch Kontingent. Fehlende Bilder werden jetzt gesucht.'
    : full.length ? `Kontingent aufgebraucht. Weiter geht es ${whenText(Math.min(...full.map(r => r.until)))}.`
    : 'Das Kontingent lässt sich gerade nicht prüfen.';
  const state = r => ({ ok: 'frei', day: 'Tageslimit erreicht', minute: 'zu viele Anfragen pro Minute', none: 'im kostenlosen Kontingent nicht enthalten' }[r.state] || r.text);
  return `<p><b>${head}</b></p><p class="muted">${list.map(r => `${/lite/.test(r.model) ? 'Flash Lite' : 'Flash'}: ${esc(state(r))}`).join('<br>')}</p>`;
}
function offlineHtml() {
  const st = offline.state(APP_VERSION), p = offline.progress();
  const text = { none: 'Dieser Browser kann nichts vorab laden.', done: 'Alle Bilder und das 3D-Modell sind auf dem Gerät. Nur Videos und der Coach brauchen Internet.',
    run: `Lädt Bilder und 3D-Modell${p?.total ? ` … ${p.done} von ${p.total}` : ' …'}`, failed: 'Es fehlen noch Bilder. Die App versucht es beim nächsten Start wieder.',
    open: 'Bilder und 3D-Modell (rund 9 MB) lädt die App nach dem Start von selbst.' }[st];
  return `<p class="muted small">${text}</p>${st === 'failed' || st === 'open' ? '<button style="width:100%" data-action="offline-load">Jetzt laden</button>' : ''}`;
}
offline.onProgress(() => { const b = document.getElementById('offline-box'); if (b) b.innerHTML = offlineHtml(); });
function settingsModal() {
  const s = get();
  openModal('Einstellungen', `
    <h3>Profil (für den Coach)</h3>
    <label class="f"><span>Ziel</span><input id="p-goal" value="${esc(s.profile.goal)}"></label>
    <label class="f"><span>Niveau</span><input id="p-level" value="${esc(s.profile.level)}"></label>
    <label class="f"><span>Ausstattung</span><input id="p-eq" value="${esc(s.profile.equipment)}"></label>
    <label class="f"><span>Beschwerden / Einschränkungen</span><input id="p-lim" value="${esc(s.profile.limits)}" placeholder="z. B. Knie links empfindlich"></label>

    <h3>Audio</h3>
    <label class="toggle"><input type="checkbox" id="s-intro" ${s.settings.audioIntro ? 'checked' : ''}> Anleitung beim ersten Satz einer Übung am Tag vorlesen</label>
    <label class="toggle"><input type="checkbox" id="s-mix" ${s.settings.bgTimer ? '' : 'checked'}> Musik (z. B. Spotify) weiterlaufen lassen</label>
    <p class="muted small">An: Deine Musik läuft weiter, die Ansagen kommen darüber (Musik wird dabei kurz leiser). Der Pausen-Timer piept dann nur bei offenem Bildschirm – der bleibt im Training ohnehin an.<br>Aus: Der Pausen-Timer piept auch bei gesperrtem iPhone, pausiert dafür aber deine Musik.</p>
    <label class="toggle"><input type="checkbox" id="s-wake" ${s.settings.wakeLock ? 'checked' : ''}> Bildschirm während des Trainings anlassen</label>
    <label class="f"><span>Stimme (Gemini)</span><select id="s-gvoice">${audio.GEMINI_VOICES.map(([k, l]) => `<option value="${k}" ${k === (s.settings.geminiVoice || 'Kore') ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <p class="muted small">Die Ansagen kommen von Gemini und nutzen deinen Gemini-Schlüssel (unten). Jede Ansage wird einmal erzeugt und dann auf dem iPhone gespeichert; beim ersten Training brauchst du Internet. Ist das kostenlose Kontingent aufgebraucht, bleiben neue Ansagen stumm. <span id="tts-err"></span></p>
    <button style="width:100%" data-action="test-voice">Stimme testen</button>

    <h3>Satz per Siri abschließen</h3>
    <p class="muted small">„Hey Siri, Satz fertig“ hakt den Satz ab, ohne dass du das iPhone anfasst.</p>
    <button style="width:100%" data-action="siri">${s.settings.siriOn ? 'Eingerichtet · Anleitung und Test' : 'Einrichten'}</button>

    <h3>Coach (KI)</h3>
    <label class="f"><span>Anbieter</span><select id="s-prov">
      <option value="gemini" ${s.settings.provider === 'gemini' ? 'selected' : ''}>Google Gemini (kostenloses Kontingent)</option>
      <option value="claude" ${s.settings.provider === 'claude' ? 'selected' : ''}>Anthropic Claude</option></select></label>
    <label class="f"><span>Gemini API-Schlüssel</span><input id="s-gkey" class="secret" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" value="${esc(s.settings.geminiKey)}" placeholder="AIza…"></label>
    <p class="muted small">Kostenlos unter <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com</a> → „Get API key" → „Create API key". Hinweis: Im kostenlosen Kontingent darf Google die Chats zur Verbesserung seiner Modelle verwenden.</p>
    <label class="f"><span>Gemini-Modell</span><input id="s-gmodel" list="gmodels" value="${esc(s.settings.geminiModel)}"><datalist id="gmodels"></datalist></label>
    <button style="width:100%" data-action="test-gemini">Gemini-Verbindung testen</button> <p id="gtest" class="small"></p>
    <button style="width:100%" data-action="check-quota">Gemini-Kontingent prüfen</button>
    <div id="gquota" class="small" aria-live="polite">${quotaPauseText()}</div>
    <label class="f"><span>Anthropic API-Schlüssel (für Claude)</span><input id="s-key" class="secret" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" value="${esc(s.settings.apiKey)}" placeholder="sk-ant-…"></label>
    <p class="muted small">Schlüssel bleiben nur auf diesem Gerät und gehen direkt an den jeweiligen Anbieter.</p>

    <button class="primary big" data-action="save-settings" style="margin-top:10px">Speichern</button>

    <h3>3D-Modelle</h3>
    ${no3d().length ? `<p class="muted small">${no3d().length === 1 ? 'Eine eigene Übung hat' : `${no3d().length} eigene Übungen haben`} noch kein 3D-Modell. Kopiere die Liste und schick sie an Claude.</p>
    <button style="width:100%" data-action="copy-no3d">Übungen ohne 3D-Modell kopieren (${no3d().length})</button>` : '<p class="muted small">Alle deine Übungen haben ein 3D-Modell.</p>'}

    <h3>Videoausschnitte</h3>
    <div id="clips-box">${clipsHtml()}</div>

    <h3>Eigene Übungen an Claude schicken</h3>
    ${shareHtml()}

    <h3>Ohne Internet</h3>
    <div id="offline-box">${offlineHtml()}</div>

    <h3>Sicherung</h3>
    <p class="muted small">Plan, Favoriten, eigene Übungen, Videos, Verlauf und Chat liegen nur in diesem Browser. ${s.settings.lastBackup ? `Letzte Sicherung: <b>${new Date(s.settings.lastBackup).toLocaleDateString('de-DE')}</b>.` : '<b>Noch keine Sicherung.</b>'}</p>
    <label class="toggle"><input type="checkbox" id="b-keys"> API-Schlüssel mitsichern (Datei dann nicht weitergeben)</label>
    <div class="btn-row">
      <button data-action="export">Sichern</button>
      <label class="btn">Wiederherstellen<input type="file" id="import" accept=".json,application/json,text/plain" hidden></label>
    </div>
    <p class="muted small">„Sichern“ öffnet am iPhone das Teilen-Menü: dort „In Dateien sichern“ (Save to Files) wählen, z. B. in iCloud Drive. Zum Wiederherstellen die Datei dort auswählen.</p>
    <button class="danger" style="width:100%;margin-top:6px" data-action="reset">Alles zurücksetzen</button>

    <h3>App-Version</h3>
    <div class="row"><span class="grow">Version <b>${APP_VERSION}</b> <span id="ver-remote" class="muted small"></span></span>
    <button data-action="force-reload">Neu laden</button></div>
    <p class="muted small">Lädt alle App-Dateien frisch von GitHub. Dein Plan, Verlauf und deine Schlüssel bleiben erhalten.</p>
`);
  remoteVersion().then(v => { const el = document.getElementById('ver-remote'); if (el && v) el.textContent = v === APP_VERSION ? '(aktuell)' : `(neu verfügbar: ${v})`; });
  // Alles sofort speichern: „Speichern“ steht mitten im Fenster, mit ✕ gingen Änderungen sonst verloren.
  for (const id of ['p-goal', 'p-level', 'p-eq', 'p-lim', 's-intro', 's-mix', 's-wake', 's-gvoice', 's-gkey', 's-key', 's-gmodel', 's-prov'])
    document.getElementById(id).addEventListener('change', () => { saveSettings(); toast('Gespeichert'); });
  for (const id of ['s-gvoice']) document.getElementById(id).addEventListener('change', () => document.querySelector('[data-action="test-voice"]').click());
  document.getElementById('import').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let b;
    try { b = store.parseBackup(await f.text()); } catch { return toast('Datei ist keine gültige Sicherung'); }
    const m = b.summary;
    const when = b.createdAt ? ` vom ${new Date(b.createdAt).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}` : '';
    if (!confirm(`Sicherung${when} einspielen?\n\n${m.items} Übungen im Plan, ${m.favs} Favoriten, ${m.custom} eigene Übungen, ${m.log} Sätze im Verlauf.\n\nDeine aktuellen Daten auf diesem Gerät werden dabei ersetzt${session ? ' und das laufende Training beendet' : ''}.${m.keys ? '' : ' Deine API-Schlüssel bleiben erhalten.'}`)) return;
    // Ein laufendes Training passt nicht mehr zum eingespielten Plan, also beenden (die Sätze stehen im Verlauf).
    if (session) endSession();
    store.restoreBackup(b.data); closeModal(); render(); toast('Wiederhergestellt');
  });
}

// ---------------------------------------------------------------- Modal
function openModal(title, html) {
  $modal.innerHTML = `<div class="modal-bg" data-action="modal-bg"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="mh"><h2>${esc(title)}</h2><button data-action="close" aria-label="Schließen">✕</button></div>${html}</div></div>`;
  if (mobileModal()) {
    if (!document.body.classList.contains('modal-open')) { modalReturnY = window.scrollY; document.body.classList.add('modal-open'); }
    window.scrollTo(0, 0);
  } else document.body.style.overflow = 'hidden';
}
function closeModal() {
  mediaView.id = null;
  const was = document.body.classList.contains('modal-open');
  $modal.innerHTML = ''; document.body.style.overflow = ''; document.body.classList.remove('modal-open');
  siri.stop(); siriSync();
  if (was && mobileModal()) window.scrollTo(0, modalReturnY);
}
let modalReturnY = 0;
// Scrollposition im offenen Fenster lesen (ohne Argument) oder setzen.
function modalScroll(y) {
  const m = $modal.querySelector('.modal');
  if (y == null) return mobileModal() ? window.scrollY : (m?.scrollTop || 0);
  if (mobileModal()) window.scrollTo(0, y); else if (m) m.scrollTop = y;
}
const mobileModal = () => !matchMedia('(min-width: 800px)').matches;

// ---------------------------------------------------------------- Events
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.action === 'day-title') update(s => { s.days[t.dataset.day].title = t.value || 'Training'; });
});

// Haptik bei jedem Tipp, und eine schwebende Taste, um eine laufende Ansage abzubrechen.
installHaptics();


// Höhe der fixierten Kopfzeile messen, damit der Inhalt direkt darunter beginnt.
{ const hdr = document.querySelector('header.top'); const nav = document.querySelector('nav.tabs'); // Höhe 0 = gerade ausgeblendet (Fenster offen), alten Wert behalten
  const setH = () => { for (const [k, el] of [['--hdr-h', hdr], ['--nav-h', nav]]) if (el.offsetHeight) document.body.style.setProperty(k, el.offsetHeight + 'px'); };
  setH(); const ro = new ResizeObserver(setH); ro.observe(hdr); ro.observe(nav); }

// Sichtbares Drück-Feedback: Element kurz einfärben, auch nach dem Loslassen noch einen Moment.
document.addEventListener('pointerdown', e => {
  const el = e.target.closest?.('button, .btn, .lib-item, .ex-row, .fav-strip > div');
  if (!el) return;
  el.classList.add('pressed');
  const off = () => setTimeout(() => el.classList.remove('pressed'), 160);
  el.addEventListener('pointerup', off, { once: true });
  el.addEventListener('pointercancel', () => el.classList.remove('pressed'), { once: true });
  el.addEventListener('pointerleave', () => el.classList.remove('pressed'), { once: true });
}, { passive: true });
document.addEventListener('touchstart', () => { }, { passive: true }); // aktiviert :active in iOS Safari
{
  const b = document.createElement('button');
  b.id = 'speak-stop';
  b.dataset.action = 'stop-speaking';
  b.textContent = '■ Ansage stoppen';
  b.hidden = true;
  document.body.appendChild(b);
  audio.onSpeakingChange(on => { b.hidden = !on; });
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action],[data-tab]');
  if (!el) return;
  if (el.dataset.tab && !el.dataset.action) return go(el.dataset.tab);
  const a = el.dataset.action, d = el.dataset;
  if (handleBodyMapAction(a, el, exById)) return;
  switch (a) {
    case 'modal-bg': if (e.target === el) closeModal(); break;
    case 'stop-speaking': audio.stopSpeaking(); break;
    case 'close': closeModal(); break;
    case 'redo-clip': {
      e.preventDefault();
      const ex = exById(d.id), vId = ytId(videoLink(ex)), old = videos.clipFor(d.id, vId);
      if (!ex || !vId || !get().settings.geminiKey) break;
      update(s => { delete s.clips?.[d.id]; });
      const refresh = () => { if ($modal.querySelector(`[data-detail="${CSS.escape(d.id)}"]`)) { const sc = modalScroll(); detailModal(d.id); modalScroll(sc); } };
      videos.findClip(ex, vId, old).then(c => { if (!c) toast('Keinen anderen Ausschnitt gefunden'); refresh(); }, err => { toast('Ausschnitt: ' + (err?.message || err).slice(0, 120)); refresh(); });
      refresh();
      break;
    }
    case 'media-view': {
      mediaView.v = d.v;
      const box = el.closest('.modal') || $modal;
      box.querySelectorAll('[data-action=media-view]').forEach(b => b.classList.toggle('on', b === el));
      const m = box.querySelector('.m3d'), alt = box.querySelector('.media-alt');
      if (m) { m.classList.toggle('off', d.v !== '3d'); if (d.v === '3d') mountModel(m, exById(mediaView.id)); }
      if (alt) { alt.hidden = d.v === '3d'; if (!alt.hidden) videos.mountClips(alt); }
      const note = box.querySelector('.clip-note'); if (note) note.hidden = d.v !== '3d';
      break;
    }
    case 'loop-toggle': { el.classList.toggle('paused'); const b = el.querySelector('.badge'); if (b) b.textContent = el.classList.contains('paused') ? 'Angehalten' : 'Bewegung'; break; }
    case 'go': go(d.tab); break;
    case 'settings': settingsModal(); break;
    case 'siri': siriModal(); break;
    case 'copy-no3d': { const t = no3dText(); navigator.clipboard.writeText(t).then(() => toast('Liste kopiert'), () => prompt('Liste kopieren:', t)); break; }
    case 'clips-all': findAllClips(); break;
    case 'clips-stop': videos.stopBatch(); el.disabled = true; el.textContent = 'Stoppt nach dem laufenden Video …'; break;
    case 'clips-copy': { const t = videos.clipsText(APP_VERSION); navigator.clipboard.writeText(t).then(() => toast('Kopiert. Jetzt im Chat mit Claude einfügen.'), () => prompt('Ausschnitte kopieren:', t)); break; }
    case 'share-copy': navigator.clipboard.writeText(share.ownExercises(APP_VERSION)).then(() => toast('Kopiert. Jetzt im Chat mit Claude einfügen.'), () => toast('Kopieren ging nicht. Nimm „Als Datei“.')); break;
    case 'share-file': shareFile(`eigene-uebungen-${today()}.json`, share.ownExercises(APP_VERSION)).then(ok => ok && toast('Datei gesichert')); break;
    case 'siri-copy': navigator.clipboard.writeText(siri.triggerUrl()).then(() => toast('Adresse kopiert'), () => prompt('Adresse kopieren:', siri.triggerUrl())); break;
    case 'siri-off': update(s => { s.settings.siriOn = false; }); closeModal(); if (tab === 'workout' && session) renderWorkout(); toast('Siri ausgeschaltet'); break;
    case 'detail': detailModal(d.id); break;
    case 'detail-name': { const ex = allExercises().find(e => e.name === d.name); if (ex) detailModal(ex.id); else toast('Übung nicht mehr vorhanden'); break; }
    case 'edit-item': editItemModal(d.day, d.uid); break;
    case 'add-ex': pickerModal(d.day); break;
    case 'pick': {
      if (d.swap) update(s => { const it = s.days[d.day].items.find(x => x.uid === d.swap); Object.assign(it, { ...newItem(d.id), uid: it.uid }); });
      else addToDay(d.day, d.id);
      closeModal(); render(); toast(`${exById(d.id).name} · ${DAYS.find(x => x.key === d.day).name}`);
      break;
    }
    case 'save-item': update(s => {
      const it = s.days[d.day].items.find(x => x.uid === d.uid);
      it.sets = Math.min(30, Math.max(1, parseInt(document.getElementById('f-sets').value) || 1));
      it.reps = document.getElementById('f-reps').value || '10';
      it.weight = decimal(document.getElementById('f-weight').value);
      it.rest = Math.min(3600, Math.max(0, parseInt(document.getElementById('f-rest').value) || 0));
      it.note = document.getElementById('f-note').value;
    }); closeModal(); render(); break;
    case 'swap-item': pickerModal(d.day, d.uid); break;
    case 'del-item': update(s => { s.days[d.day].items = s.days[d.day].items.filter(x => x.uid !== d.uid); if (!s.days[d.day].items.length) s.days[d.day].title = 'Ruhetag'; }); closeModal(); render(); break;
    case 'move': update(s => { const arr = s.days[d.day].items; const i = +d.i, j = i + +d.dir; [arr[i], arr[j]] = [arr[j], arr[i]]; }); render(); break;
    case 'copy-day': openModal('Tag kopieren nach…', '<div class="btn-list">' + DAYS.filter(x => x.key !== d.day).map(x => `<button data-action="copy-to" data-from="${d.day}" data-to="${x.key}"><span class="d">${x.short}</span> ${esc(get().days[x.key].title)}</button>`).join('') + '</div><p class="note">Der Zieltag wird ersetzt.</p>'); break;
    case 'copy-to': if (get().days[d.to].items.length && !confirm(`${DAYS.find(x => x.key === d.to).name} hat schon ${get().days[d.to].items.length} Übungen. Ersetzen?`)) break; update(s => { const src = s.days[d.from]; s.days[d.to] = { ...s.days[d.to], title: src.title, items: src.items.map(it => ({ ...it, uid: uid() })) }; }); closeModal(); render(); break;
    case 'start': startWorkout(d.day); break;
    case 'reset-day':
      if (!confirm('Heutige Sätze für diesen Tag löschen? Das lässt sich nicht rückgängig machen.')) break;
      if (session?.day === d.day) endSession();
      resetToday(d.day); render(); toast('Zurückgesetzt'); break;
    case 'restart': if (confirm('Von vorne beginnen? Bisherige Sätze bleiben gespeichert.')) startWorkout(d.day, true); break;
    case 'fav': {
      toggleFav(d.id);
      const on = isFav(d.id);
      if (d.detail) { // Detailfenster neu aufbauen, Scrollposition behalten
        const sc = modalScroll();
        detailModal(d.id);
        modalScroll(sc);
      } else if (tab === 'library' && libFilter.muscle !== 'fav') { // nur Stern umschalten, Liste nicht neu sortieren (sonst springt die Seite)
        for (const b of $view.querySelectorAll(`.fav-btn[data-id="${CSS.escape(d.id)}"]`)) { b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; b.setAttribute('aria-pressed', on); } // steht evtl. in mehreren Abschnitten
        const chip = $view.querySelector('[data-m="fav"]'); if (chip) chip.textContent = `★ Favoriten · ${get().favs.length}`;
      } else { const y = window.scrollY; render(); window.scrollTo(0, y); }
      toast(on ? 'Zu Favoriten hinzugefügt' : 'Aus Favoriten entfernt');
      break;
    }
    case 'clear-plan': if (confirm('Alle Übungen aus dem Wochenplan entfernen? Favoriten, Sport und Verlauf bleiben.')) { update(s => { for (const k in s.days) Object.assign(s.days[k], { title: 'Ruhetag', items: [] }); }); render(); } break;
    case 'lib-g': libFilter = { ...libFilter, group: d.g, sub: '', muscle: libFilter.muscle === 'fav' && d.g ? 'fav' : '' }; renderLibrary(); break;
    case 'lib-m': case 'lib-s': {
      const x = el.parentElement.scrollLeft;
      if (a === 'lib-s') Object.assign(libFilter, { sub: d.s, muscle: '' });
      else Object.assign(libFilter, { muscle: d.m === 'fav' && libFilter.muscle === 'fav' ? '' : d.m, sub: '' });
      renderLibrary();
      $view.querySelector('.chips.subs').scrollLeft = x; // Leiste nicht zurückspringen lassen
      break;
    }
    case 'speak': audio.unlock(); { const ex = exById(d.id); audio.speak(introText(ex)); } break;
    case 'add-from-detail': addFromDetailModal(d.id); break;
    case 'drop-photo': e.preventDefault(); update(s => { const x = s.custom.find(x => x.id === d.id); if (x) x.photo = null; }); detailModal(d.id); toast('Foto entfernt'); autoPhotos(); break;
    case 'other-video': searchVideo(exById(d.id), true); break;
    case 'save-video': {
      const raw = v('vid-url').trim(), url = cleanUrl(raw);
      if (raw && !ytId(url)) { toast('Das ist kein YouTube-Link'); break; }
      update(s => { if (url) s.videos[d.id] = url; else delete s.videos[d.id]; });
      detailModal(d.id); toast(url ? 'Video gespeichert' : 'Standardvideo wiederhergestellt');
      break;
    }
    case 'new-custom': customModal(null, d.day); break;
    case 'edit-custom': customModal(d.id); break;
    case 'del-custom': if (confirm('Übung löschen? Sie verschwindet auch aus Plan und Favoriten.')) { update(s => { s.favs = s.favs.filter(x => x !== d.id); for (const map of [s.videos, s.clips, s.videoTried]) if (map) delete map[d.id]; s.custom = s.custom.filter(x => x.id !== d.id); for (const k in s.days) s.days[k].items = s.days[k].items.filter(it => it.exId !== d.id); }); closeModal(); render(); } break;
    case 'save-custom': {
      const old = d.id ? exById(d.id) : null;
      const name = document.getElementById('c-name').value.trim();
      if (!name) return toast('Name fehlt');
      const img = cleanUrl(v('c-img')), video = cleanUrl(v('c-vid'));
      if (v('c-img').trim() && !img) return toast('Die Bild-URL ist keine Webadresse');
      if (v('c-vid').trim() && !ytId(video)) return toast('Das ist kein YouTube-Link');
      const lines = id => document.getElementById(id).value.split('\n').map(x => x.trim()).filter(Boolean);
      const group = document.getElementById('c-group').value;
      const ex = {
        ...(old || {}), id: d.id || 'c_' + uid(), custom: true, name,
        equipment: document.getElementById('c-eq').value, level: old?.level || '',
        primary: [...document.getElementById('c-prim').selectedOptions].map(o => o.value), secondary: old?.secondary || [],
        pattern: document.getElementById('c-pat').value || null,
        groups: group && group === old?.groups?.[0] ? old.groups : group ? [group] : [],
        tense: document.getElementById('c-tense').value.trim(), back: document.getElementById('c-back').value.trim(),
        why: document.getElementById('c-why').value.trim(), setup: document.getElementById('c-setup').value, steps: lines('c-steps'), cues: lines('c-cues'), mistakes: old?.mistakes || [],
        audio: document.getElementById('c-audio').value, imageUrl: img, video,
        photo: old?.name === name ? old.photo : null, // neuer Name: neu zuordnen
        defaults: old?.defaults || { sets: 3, reps: '10', weight: 0, rest: 90 },
      };
      update(s => { const i = s.custom.findIndex(x => x.id === ex.id); if (i >= 0) s.custom[i] = ex; else s.custom.push(ex); });
      if (d.day && !d.id) addToDay(d.day, ex.id);
      closeModal(); render(); toast('Gespeichert'); autoPhotos();
      break;
    }
    case 'ask-coach': go('chat'); if (chat.hasKey() && !chat.displayMessages().length) sendChat('Macht mein Plan Sinn für einen guten Ganzkörperausgleich? Was fehlt oder ist zu viel?'); break;
    // Training
    case 'set-done': setDone(); break;
    case 'add-sport': sportPicker(d.day); break;
    case 'pick-sport': sportModal(d.day, d.id); break;
    case 'edit-sport': sportModal(d.day, null, d.uid); break;
    case 'new-sport': newSportModal(d.day); break;
    case 'save-own-sport': {
      const name = v('sp-name').trim(), muscles = [...document.querySelectorAll('.muscle-pick input:checked')].map(i => i.value);
      if (!name) { toast('Name fehlt'); break; }
      const known = sports.findSport(name), id = known?.id || 's_' + uid();
      if (!known) update(s => s.sports.push({ id, name, muscles }));
      sportModal(d.day, id);
      break;
    }
    case 'save-sport': {
      const entry = store.cleanSport({ uid: d.uid || uid(), id: d.id, min: v('sp-min'), level: +v('sp-level') });
      update(s => { const list = s.days[d.day].sport, i = list.findIndex(x => x.uid === d.uid); if (i >= 0) list[i] = entry; else list.push(entry); });
      closeModal(); render(); toast(`${sports.sportName(d.id)} · ${DAYS.find(x => x.key === d.day).name}`);
      break;
    }
    case 'del-sport': update(s => { s.days[d.day].sport = s.days[d.day].sport.filter(x => x.uid !== d.uid); }); closeModal(); render(); break;
    case 'del-own-sport': if (confirm('Sportart löschen? Sie verschwindet auch aus dem Plan.')) { update(s => { s.sports = s.sports.filter(x => x.id !== d.id); for (const k in s.days) s.days[k].sport = s.days[k].sport.filter(x => x.id !== d.id); }); closeModal(); render(); } break;
    case 'sport-done': { const a = get().days[d.day].sport.find(x => x.uid === d.uid); if (a) { store.toggleSportDone(a); const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'history': historyModal(d.id); break;
    case 'edit-set': editSetModal(d.id, d.back); break;
    case 'save-set': {
      const l = get().log.find(x => x.id === d.id);
      if (!l) break;
      const reps = v('e-reps').trim().slice(0, 40), weight = decimal(v('e-weight'));
      if (session && lastSet() === l) session.weights[l.uid] = weight; // nächster Satz startet mit dem richtigen Gewicht
      update(() => Object.assign(l, { reps, weight }));
      if (session) persistSession();
      afterSetEdit(l.exId, d.back); toast('Geändert');
      break;
    }
    case 'undo-set': {
      const l = get().log.find(x => x.id === d.id);
      if (!l || (d.back && !confirm('Diesen Satz löschen?'))) break;
      undoSet(d.id); afterSetEdit(l.exId, d.back); toast('Satz zurückgenommen');
      break;
    }
    case 'take-last': {
      const l = get().log.find(x => x.id === d.id);
      if (l) { document.getElementById('wo-reps').value = l.reps; document.getElementById('wo-weight').value = fmt(Number(l.weight)); }
      break;
    }
    case 'backup-later': store.backupLater(); render(); break;
    case 'offline-load': offline.preload(APP_VERSION); break;
    case 'rest-skip': if (session?.restEnd) endRest(true); break;
    case 'rest-add': if (!session?.restEnd) break; session.restEnd += 30000; session.restTotal += 30; audio.startRestAudio(Math.ceil((session.restEnd - Date.now()) / 1000)); persistSession(); tickRest(); break;
    case 'wo-next': if (!syncSession()) { renderWorkout(); break; } audio.stopRestAudio(); session.restEnd = 0; if (session.idx < get().days[session.day].items.length - 1) { openExercise(session.idx + 1); persistSession(); renderWorkout(); announce(true); } else finishWorkout(); break;
    case 'wo-prev': if (!syncSession()) { renderWorkout(); break; } audio.stopRestAudio(); session.restEnd = 0; openExercise(Math.max(0, session.idx - 1)); persistSession(); renderWorkout(); announce(true); break;
    case 'wo-stop': if (confirm('Training beenden? Bisherige Sätze bleiben gespeichert, du kannst heute dort weitermachen.')) { endSession(); renderWorkout(); } break;
    // Chat
    case 'chat-send': sendChat(); break;
    case 'quick': sendChat(d.q); break;
    case 'voice': toggleVoice(); break;
    case 'chat-stop': chatAbort?.abort(); break;
    case 'chat-retry': sendChat(null, true); break;
    case 'chat-discard': chat.discardUnanswered(); chatError = ''; renderChat(); break;
    case 'chat-clear': if (confirm('Chatverlauf löschen?')) { chat.clearChat(); pendingProposal = null; chatError = ''; renderChat(); } break;
    case 'apply-proposal': update(s => { for (const k in pendingProposal.days) Object.assign(s.days[k], pendingProposal.days[k]); }); // Sport bleibt stehen
      pendingProposal = null; toast('Neuer Plan übernommen'); renderChat(); break;
    case 'discard-proposal': pendingProposal = null; renderChat(); break;
    // Einstellungen
    case 'test-voice': audio.unlock(); update(s => { Object.assign(s.settings, { geminiVoice: v('s-gvoice'), geminiKey: v('s-gkey').trim() }); });
      audio.speak('Hallo! So klingt deine Trainingsstimme. Füße hüftbreit, Bauch fest.').then(() => { const e = document.getElementById('tts-err'); if (e) e.textContent = audio.lastTtsError ? `Achtung: Gemini-Stimme ging nicht (${audio.lastTtsError}).` : ''; }); break;
    case 'save-settings': saveSettings(); closeModal(); render(); toast('Gespeichert'); break;
    case 'export': exportBackup(); break;
    case 'check-quota': {
      const out = document.getElementById('gquota'), key = v('s-gkey').trim();
      if (!key) { out.innerHTML = '<p>Trage zuerst deinen Gemini-Schlüssel ein.</p>'; break; }
      el.disabled = true; out.innerHTML = '<p>prüfe…</p>';
      chat.checkQuota(key).then(list => {
        out.innerHTML = quotaText(list);
        if (list.some(r => r.state === 'ok')) autoPhotos({ now: true });
      }).finally(() => { el.disabled = false; });
      break;
    }
    case 'test-gemini': {
      const out = document.getElementById('gtest');
      out.textContent = ' teste…';
      chat.testGemini(document.getElementById('s-gkey').value.trim()).then(models => {
        document.getElementById('gmodels').innerHTML = models.map(m => `<option value="${esc(m)}">`).join('');
        const want = document.getElementById('s-gmodel').value.trim();
        out.textContent = models.includes(want) ? `Schlüssel ok, Modell „${want}" verfügbar.` : `Achtung: Schlüssel ok, aber „${want}" nicht gefunden. Verfügbar z. B.: ${models.filter(m => m.includes('flash')).slice(0, 4).join(', ')}`;
      }).catch(err => { out.textContent = 'Fehler: ' + (err?.message || err); });
      break;
    }
    case 'force-reload': forceReload(); break;
    case 'reset': if (confirm('Wirklich alles löschen (Plan, Favoriten, Verlauf, Chat)?')) { if (session) endSession(); store.reset(); closeModal(); render(); } break;
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $modal.firstChild) closeModal(); });
// Nach dem Ändern eines Satzes: zurück zum Verlauf oder zur Seite darunter
function afterSetEdit(exId, back) {
  if (!back && $modal.firstChild) closeModal();
  if (tab === 'workout' && finished && !session) finishView(); else render();
  if (back) historyModal(exId);
}
// Übungen, für die es noch keine 3D-Bewegung gibt, als Text mit allem, was man zum Nachbauen braucht.
function no3d() { return allExercises().filter(ex => !motionFor(ex)); }
function no3dText() {
  const list = no3d().map((ex, i) => [
    `${i + 1}. ${ex.name}${ex.en ? ` (${ex.en})` : ''}`,
    ex.equipment && `Ausrüstung: ${ex.equipment}`,
    `Anspannen: ${safetyFor(ex).tense}`,
    `Rücken: ${safetyFor(ex).back}`,
    ex.setup && `Ausgangsposition: ${ex.setup}`,
    ex.steps?.length && `Ablauf: ${ex.steps.join(' ')}`,
    ex.video && `Video: ${ex.video}`,
  ].filter(Boolean).join('\n'));
  return `Übungen ohne 3D-Modell (App-Version ${APP_VERSION}):\n\n${list.join('\n\n')}`;
}

// ---------------------------------------------------------------- Videoausschnitte auf Vorrat
function clipsHtml() {
  const run = videos.batchState(), miss = videos.clipsMissing().length;
  const status = `<p class="muted small">${videos.clipsReady()} von ${allExercises().length} Übungen haben schon einen Ausschnitt.`;
  const copy = !run && videos.clipsText(APP_VERSION) ? '<button style="width:100%;margin-top:8px" data-action="clips-copy">Ausschnitte für Claude kopieren</button>' : '';
  if (run) return `${status} Gemini schaut gerade Video ${Math.min(run.done + 1, run.total)} von ${run.total} an. Lass die App offen.</p>
    <button style="width:100%" data-action="clips-stop"${run.stop ? ' disabled' : ''}>${run.stop ? 'Stoppt nach dem laufenden Video …' : 'Stoppen'}</button>`;
  if (!miss) return `${status}</p>${copy}`;
  if (!get().settings.geminiKey) return `${status} Für die übrigen braucht die App einen Gemini-Schlüssel.</p>${copy}`;
  return `${status} Such die übrigen einmal auf Vorrat, dann musst du beim Öffnen nicht mehr warten. Die App muss dabei offen bleiben. Ist das Gemini-Kontingent leer, machst du später dort weiter.</p>
    <button style="width:100%" data-action="clips-all">${miss === 1 ? 'Einen Ausschnitt' : `${miss} Ausschnitte`} suchen</button>${copy}`;
}
async function findAllClips() {
  if (navigator.onLine === false) return toast('Dafür brauchst du Internet');
  const r = await videos.findAllClips(() => { const box = document.getElementById('clips-box'); if (box) box.innerHTML = clipsHtml(); });
  if (!r) return;
  toast(r.error?.quota ? `Gemini-Kontingent leer, noch ${r.left} offen` : r.left ? `Noch ${r.left} Ausschnitte offen` : 'Alle Ausschnitte gefunden');
}

// ---------------------------------------------------------------- Eigene Übungen an Claude schicken
function shareHtml() {
  const n = get().custom.length;
  if (!n) return '<p class="muted small">Du hast noch keine eigenen Übungen.</p>';
  return `<p class="muted small">Claude vergleicht sie mit den eingebauten und führt doppelte zusammen. Kopiere sie und füge sie im Chat ein. Dabei sind nur die Übungen selbst, nicht Plan, Verlauf, Chat oder Schlüssel.</p>
    <button style="width:100%" data-action="share-copy">${n === 1 ? 'Eine eigene Übung' : `${n} eigene Übungen`} kopieren</button>
    <button style="width:100%;margin-top:8px" data-action="share-file">Als Datei sichern</button>`;
}

// Datei am iPhone über das Teilen-Menü (In Dateien sichern), sonst als Download. false = abgebrochen.
async function shareFile(name, json) {
  const file = new File([json], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return true; }
    catch (err) { if (err?.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return true;
}
async function exportBackup() {
  const json = JSON.stringify(store.makeBackup(APP_VERSION, !!document.getElementById('b-keys')?.checked), null, 2);
  if (await shareFile(`fitness-sicherung-${today()}.json`, json)) { store.markBackup(); toast('Gesichert'); if (tab === 'plan') render(); }
}

function saveSettings() {
  update(s => {
    s.profile = { goal: v('p-goal'), level: v('p-level'), equipment: v('p-eq'), limits: v('p-lim') };
    Object.assign(s.settings, { audioIntro: c('s-intro'), bgTimer: !c('s-mix'), wakeLock: c('s-wake'), geminiVoice: v('s-gvoice'), apiKey: v('s-key').trim(), provider: v('s-prov'), geminiKey: v('s-gkey').trim(), geminiModel: v('s-gmodel').trim() || 'gemini-flash-latest' });
  });
  audio.applyAudioSession();
}
const v = id => document.getElementById(id).value;
const c = id => document.getElementById(id).checked;

// Laufendes Training nach Neuladen wiederherstellen
try {
  const s = JSON.parse(localStorage.getItem('wo') || 'null');
  // älter als 3 Stunden: Einstieg über die gespeicherten Sätze
  if (get().days[s?.day]?.items.length && Date.now() - s.at < 3 * 3600e3) { session = { weights: {}, readyAt: Date.now(), ...s }; syncSession(); }
} catch { }
// Nach einem App-Neustart ist der Ton gesperrt, bis man einmal tippt.
if (session) document.addEventListener('click', () => { audio.unlock(); audio.keepAwake(true); }, { once: true, capture: true });
siriSync();
audio.applyAudioSession();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });

// ---------------------------------------------------------------- Version / Update
async function remoteVersion() {
  try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(8000) }); return (await r.json()).version; } catch { return null; }
}
// GitHub Pages schickt max-age=600: ohne cache:'reload' kämen JS-Dateien bis zu 10 Minuten
// aus dem Browser-Cache, die alte Version bliebe aktiv und der Hinweis käme endlos wieder.
async function forceReload() {
  const spin = on => document.querySelector('.gear.refresh')?.classList.toggle('spin', on);
  spin(true);
  // Ohne Netz nichts löschen: Der Offline-Speicher wäre weg und die App bliebe bis zum nächsten Empfang leer.
  if (!await remoteVersion()) { spin(false); return toast('Kein Internet. Die App läuft weiter mit der gespeicherten Version.'); }
  toast('Lade neu…');
  try {
    if ('serviceWorker' in navigator) await (await navigator.serviceWorker.getRegistration())?.unregister();
    if ('caches' in window) for (const k of await caches.keys()) if (k.startsWith('training-') && k !== 'training-media') await caches.delete(k); // unter lee11lee.github.io liegen auch andere Apps
    const files = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest',
      ...[...document.querySelectorAll('script[type=module][src]')].map(s => s.getAttribute('src')),
      ...performance.getEntriesByType('resource').map(e => e.name).filter(u => u.startsWith(location.origin) && /\.(js|css)(\?|$)/.test(u))];
    await Promise.all([...new Set(files)].map(u => fetch(u, { cache: 'reload' }).catch(() => { })));
  } catch { }
  location.replace(location.pathname + '?v=' + Date.now() + location.hash);
}
// Beim Start prüfen, ob auf GitHub eine neuere Version liegt, und dann einen Hinweis zeigen.
// Schutz gegen Schleifen: hat ein Neuladen für dieselbe Version schon nichts gebracht,
// wird der Hinweis höchstens alle 10 Minuten wieder gezeigt (dann ist GitHub sicher fertig).
let updChecked = 0;
function checkUpdate() { updChecked = Date.now(); remoteVersion().then(v => {
  if (document.querySelector('.toast.upd')) return;
  if (!v || v === APP_VERSION) { localStorage.removeItem('updTry'); return; }
  document.querySelector('.gear.refresh')?.classList.add('has-update');
  let last = null; try { last = JSON.parse(localStorage.getItem('updTry') || 'null'); } catch { }
  if (last && last.v === v && Date.now() - last.t < 10 * 60 * 1000) {
    if (!last.told) { toast('Update wird noch bereitgestellt – in ein paar Minuten nochmal öffnen'); localStorage.setItem('updTry', JSON.stringify({ ...last, told: true })); }
    return;
  }
  const bar = document.createElement('div');
  bar.className = 'toast upd'; bar.style.cursor = 'pointer';
  bar.textContent = `Neue Version ${v} verfügbar – tippen zum Aktualisieren`;
  bar.onclick = () => { localStorage.setItem('updTry', JSON.stringify({ v, t: Date.now() })); forceReload(); };
  document.body.appendChild(bar);
}); }
checkUpdate();
// Die App bleibt oft tagelang offen: beim Zurückkommen höchstens stündlich nachsehen, nie im Training.
document.addEventListener('visibilitychange', () => { if (!document.hidden && !session && Date.now() - updChecked > 3600e3) checkUpdate(); });
store.onStorageFull(() => toast('Speicher voll! Bitte jetzt unter Einstellungen → Sicherung sichern.'));
navigator.storage?.persist?.().catch(() => { }); // bittet den Browser, die Daten nicht von sich aus aufzuräumen
render();
if (tab === 'chat') { chatDown(); document.fonts?.ready.then(chatDown); }
setTimeout(autoPhotos, 3000);
const loadOffline = () => { if (offline.state(APP_VERSION) !== 'done') offline.preload(APP_VERSION); };
setTimeout(loadOffline, 6000);
window.addEventListener('online', () => setTimeout(loadOffline, 3000));

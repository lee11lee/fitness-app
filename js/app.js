import { EXERCISES, MUSCLES, PATTERNS, GROUPS, groupsOf, imgUrls as ownImgUrls, youtubeSearchUrl } from './exercises.js';
import { anatomyHtml, initBodyMap, handleBodyMapAction } from './bodymap.js';
import { motionFor, motionKey } from './motions3d-coach.js';
import './motions3d-flow.js';
import { safetyFor, braceFor } from './safety.js';
import * as store from './store.js';
import { todayItems, shortSets, setShort, swapToday, unswap, partner, setPlan, DAYS, get, update, exById, allExercises, newItem, today, todayKey, lastLog, setsToday, dayProgress, resetToday, uid, isFav, toggleFav, isFavSport, toggleFavSport, cleanUrl } from './store.js';
import { analyze, fmt, planAsText } from './analysis.js';
import * as audio from './audio.js';
import { installHaptics } from './haptics.js';
import * as chat from './chat.js';
import { APP_VERSION } from './version.js';
import { UPDATES } from './updates.js';
import * as videos from './videos.js';
import * as voice from './voice.js';
import { fillPhotos } from './photos.js';
import * as siri from './siri.js';
import * as share from './share.js';
import * as sports from './sports.js';
import * as offline from './offline.js';
import { search, sections } from './find.js';
import { esc, decimal, repsUnit, dateDe, setTxt, weightTxt, FEEL } from './format.js';
import { PLANS, planDays, planFor, startWeight } from './plans.js';
import { sportOnly, sportWarm, suggestWarmup, warmAmount, warmGear, warmMinutes, warmSets } from './warmup.js';
import { suggestion, effort } from './progress.js';
import { GOALS, DEFAULT_GOAL, setGoal, canGoal, goalOk, goalValues, weightHints, explosiveSwaps, sortItems } from './goals.js';
import { traits, equal, MOVES, BASICS, GRADE } from './traits.js';
import { reviewHtml, shiftMonth } from './review.js';
import * as planlink from './planlink.js';
import { installSort } from './sort.js';
import { alternatives, needOf } from './alternatives.js';
import { minutes, shorten } from './short.js';
import { profileHtml, bindProfile, profileSummary } from './profile.js';
import { installSwipe } from './swipe.js';

const $view = document.getElementById('view');
const $modal = document.getElementById('modal');
const $scroll = document.getElementById('scroll') || document.scrollingElement; // der einzige scrollende Bereich (Rückfall: kurz nach einem Update noch die alte index.html)
const $title = document.getElementById('title');
const $meta = document.getElementById('meta');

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
// Vorschaubild einer Sportart (tools/sportbilder), eigene Sportarten teilen sich eines
const sportThumb = id => `img/sport/${sports.SPORTS.some(x => x.id === id) ? id : 'eigene'}.jpg`;
// Lieblingssportarten zuerst, sonst alphabetisch wie allSports()
const sportsFavFirst = () => { const all = sports.allSports(); return [...all.filter(x => isFavSport(x.id)), ...all.filter(x => !isFavSport(x.id))]; };
const favFirst = list => [...list.filter(e => isFav(e.id)), ...list.filter(e => !isFav(e.id))];
// iPhone/iPad oder nicht: Texte, Siri und die Installation unterscheiden sich
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const INSTALLED = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const DEVICE = IOS ? 'iPhone' : 'Handy';

let tab = ['plan', 'library', 'workout', 'balance', 'chat'].find(t => t === location.hash.slice(1)) || 'plan';
let libFilter = { q: '', muscle: '', group: '', sub: '' };
let pickGroup = '', pickSub = '';
let reviewDay = '';      // gewählter Tag im Rückblick, leer = Balance des Plans
let offeredPlan = null;  // Startplan oder Plan aus einem Link, wartet auf „Übernehmen“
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

// Hinweis mit „Rückgängig“, bleibt länger stehen. Es gibt immer nur einen.
function undoToast(msg, undo) {
  document.querySelector('.toast.undo')?.remove();
  const t = document.createElement('div');
  t.className = 'toast undo'; t.setAttribute('role', 'status');
  const text = document.createElement('span'), b = document.createElement('button');
  text.textContent = msg; b.textContent = 'Rückgängig';
  b.onclick = () => { t.remove(); undo(); };
  t.append(text, b); document.body.appendChild(t);
  setTimeout(() => t.remove(), 7000);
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
  if (tab === 'balance') return `${DAYS.filter(d => store.shownDays()[d.key].items.length).length} Trainingstage`;
  if (tab === 'workout') return session ? 'läuft' : '';
  if (tab === 'chat') return chat.providerName();
  return '';
}
function go(t) {
  finished = null;
  if (t !== 'chat') voice.cancel();
  if (t !== tab) store.setWeek(0); // anderswo gilt immer die laufende Woche
  tab = t; history.replaceState(null, '', '#' + t); render();
  if (t === 'chat') chatDown(); else $scroll.scrollTo(0, 0);
}
function render() {
  if (!session && store.rollWeek()) offeredPlan = null;
  store.unswap(); // gestern getauschte Übungen stehen heute wieder wie geplant da
  document.body.classList.toggle('tab-chat', tab === 'chat');
  $title.textContent = TITLES[tab] || '';
  $meta.textContent = headerMeta();
  document.querySelectorAll('nav.tabs button').forEach(b => { b.classList.toggle('active', b.dataset.tab === tab); b.ariaCurrent = b.dataset.tab === tab ? 'page' : null; });
  ({ plan: renderPlan, library: renderLibrary, balance: renderBalance, workout: renderWorkout, chat: renderChat }[tab] || renderPlan)();
}

// ---------------------------------------------------------------- Plan
const filledDays = (days = store.shownDays()) => DAYS.map(d => d.key).filter(k => days[k].items.length || days[k].sport.length);
const WEEK_NAMES = ['Diese Woche', 'Nächste Woche', 'Übernächste Woche'];
const weekName = n => WEEK_NAMES[n] || (n > 0 ? `In ${n} Wochen` : n === -1 ? 'Letzte Woche' : `Vor ${-n} Wochen`);
const shortDate = iso => { const [, m, d] = iso.split('-'); return `${+d}.${+m}.`; };
const lower = t => t[0].toLowerCase() + t.slice(1);
const weekRef = n => (WEEK_NAMES[n] ? lower(WEEK_NAMES[n]) : `die Woche ab ${shortDate(store.weekStart(n))}`); // im Satz
// Wochenauswahl in einem Fenster. data: weitere Attribute der Knöpfe
const weekPick = (cur, action, data) => `<div class="chips week-pick">${Array.from({ length: store.WEEKS_AHEAD + 1 }, (_, i) => `<button class="${i === cur ? 'on' : ''}" data-action="${action}" data-n="${i}" ${data}>${WEEK_NAMES[i] || `Ab ${shortDate(store.weekStart(i))}`}</button>`).join('')}</div>`;
const weekRange = start => `${shortDate(start)} – ${shortDate(store.addDays(start, 6))}`;
const weekBar = () => { const n = store.week(); return `<div class="week-bar"><button data-action="week" data-n="${n - 1}" ${n > store.firstWeek() ? '' : 'disabled'} aria-label="Woche zurück">‹</button><button class="now" data-action="week" data-n="0" aria-live="polite" aria-label="${weekName(n)}, ${weekRange(store.weekStart())}. Zu dieser Woche"><b>${weekName(n)}</b> <span>${weekRange(store.weekStart())}</span></button><button data-action="week" data-n="${n + 1}" ${n < store.WEEKS_AHEAD ? '' : 'disabled'} aria-label="Woche vor">›</button></div>`; };
// Leere Woche: gemeinsam mit dem Coach planen, die Vorwoche kopieren oder einen Startplan nehmen
function emptyWeekHtml() {
  if (store.week() < 0) return '<p class="empty">In dieser Woche war nichts geplant.</p>';
  const old = store.weekBefore(), next = old && store.addDays(old.of, 7) === store.weekStart();
  return `<div class="intro"><div class="lead">${old || store.week() ? `${weekName(store.week())} ist noch leer` : 'Plan ist noch leer'}</div>${old || store.week() ? 'Plan sie zusammen mit dem Coach, übernimm eine frühere Woche oder füge selbst Übungen hinzu.' : 'Nimm einen fertigen Startplan und pass ihn an, oder füge an einem Tag selbst Übungen mit „+ Übung“ hinzu.'}
    <div class="btn-row"><button class="${old ? 'primary' : ''}" data-action="plan-coach">Mit dem Coach planen</button>${old ? `<button data-action="copy-week">${next ? 'Vorwoche kopieren' : `Woche ab ${shortDate(old.of)} kopieren`}</button>` : '<button class="primary" data-action="plans">Startplan wählen</button>'}</div></div>`;
}
// Zugeklappter Tag: ein Farbquadrat je Übungsart, die darin vorkommt
const dayDots = day => `<span class="dots">${[...new Set([...day.sport.map(() => 'sport'), ...day.items.map(it => exById(it.exId)).filter(Boolean).map(kindOf)])].map(k => `<i class="kind-dot" data-kind="${k}"></i>`).join('')}</span>`;
function renderPlan() {
  const live = !store.week(), old = store.week() < 0; // trainieren geht nur in der laufenden Woche, frühere kann man nur ansehen
  const pre = store.previewWeek(), days = pre || store.weekDays(), look = old || !!pre; // look: nur ansehen
  const full = filledDays(days), empty = !full.length, allFolded = full.every(store.isFolded);
  $view.innerHTML = backupHtml() + undoPlanHtml() + programHtml(empty, !!pre) + (empty && !store.programWeek() ? emptyWeekHtml() : '') + `<div class="week-head"><span class="section-label">${full.length ? `${full.length} ${full.length === 1 ? 'Tag' : 'Tage'} geplant` : 'Tage'}</span>${full.length > 1 ? `<button class="ghost small" data-action="fold-all">${allFolded ? 'Alle aufklappen' : 'Alle zuklappen'}</button>` : ''}</div>` + DAYS.map(d => {
    const day = days[d.key], date = store.dayDate(d.key), isToday = date === today(), did = store.isPast(date) ? get().log.filter(l => l.date === date).length : 0, filled = full.includes(d.key), folded = filled && store.isFolded(d.key);
    const items = folded ? '' : day.items.map((it, i) => {
      const ex = exById(it.exId);
      if (!ex) return '';
      const mate = partner(day.items, i), up = look ? null : suggestion(it, day.goal);
      return `<div class="ex-row ${mate < 0 ? '' : mate > i ? 'ss ss-a' : 'ss ss-b'}" data-kind="${kindOf(ex)}" data-uid="${it.uid}" ${look ? '' : 'data-swipe="items"'} data-day="${d.key}">
        <img src="${thumb(ex)}" alt="" loading="lazy" data-action="detail" data-id="${ex.id}">
        <div class="grow" ${look ? `data-action="detail" data-id="${ex.id}"` : `data-action="edit-item" data-day="${d.key}" data-uid="${it.uid}"`}>
          <div class="name">${esc(ex.name)}</div>${it.swap ? `<div class="meta swap">Nur heute statt ${esc(exById(it.swap.exId)?.name || 'der geplanten Übung')}</div>` : ''}
          <div class="meta"><span class="n">${esc(it.sets)} × ${esc(it.reps)}</span> · ${weightTxt(it.weight)} · ${mate > i ? 'ohne Pause weiter' : `Pause ${esc(it.rest)}s`}${it.warm ? ` · ${it.warm} Aufwärm${it.warm > 1 ? 'sätze' : 'satz'}` : ''}${it.note ? ' · ' + esc(it.note) : ''}${up ? ` <span class="up">↑ ${esc(upTxt(up))}</span>` : ''}</div>
        </div>
        ${day.items.length > 1 && !look ? `<button class="ghost grip" data-day="${d.key}" data-i="${i}" aria-label="${esc(ex.name)} verschieben, Pfeiltasten oder ziehen"><svg viewBox="0 0 20 14" width="20" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 2h18M1 7h18M1 12h18"/></svg></button>` : ''}
      </div>`;
    }).join('');
    const sets = day.items.reduce((n, it) => n + (Number(it.sets) || 0), 0);
    return `<div class="day ${isToday ? 'today' : ''} ${live && isDone(d.key) ? 'done' : ''} ${filled ? '' : 'rest'} ${folded ? 'folded' : ''}">
      <div class="day-head">
        <span class="dname" ${filled ? `data-action="fold" data-day="${d.key}"` : ''}>${d.short}<small>${shortDate(date)}</small></span>
        <input class="grow" value="${esc(!day.items.length && day.sport.length && day.title === 'Ruhetag' ? 'Sport' : day.title)}" data-action="day-title" data-day="${d.key}" ${look ? 'readonly' : ''} aria-label="Titel ${d.name}">
        ${folded ? dayDots(day) : ''}
        ${folded && live && isDone(d.key) ? '<span class="cnt" aria-label="Erledigt">✓</span>' : ''}
        ${isToday ? '<span class="pill fill">Heute</span>' : (did ? `<span class="cnt">✓ ${did} ${did === 1 ? 'Satz' : 'Sätze'}</span>` : day.items.length ? `<span class="cnt">${day.items.length} Üb${folded ? '' : ` · ${sets} Sätze`}</span>` : '')}
        ${day.items.length || look ? '' : `<button class="add" data-action="add-ex" data-day="${d.key}" aria-label="Übung hinzufügen">+ Übung</button>`}
        ${filled ? `<button class="ghost fold" data-action="fold" data-day="${d.key}" aria-expanded="${!folded}" aria-label="${d.name} ${folded ? 'aufklappen' : 'zuklappen'}"><svg viewBox="0 0 16 10" width="16" height="10" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 2l6 6 6-6"/></svg></button>` : ''}
      </div>${folded ? '' : `
      ${live ? dayBanner(d.key) : ''}
      ${look ? '' : goalBar(day, d.key)}
      ${look ? '' : warmupRow(day, d.key)}
      ${day.sport.map(a => sportRow(a, d.key, isToday, old)).join('')}
      ${items}
      ${!day.items.length && day.sport.length && !day.warmup.length && !look ? `<div class="day-foot"><button data-action="warmup-add" data-day="${d.key}">+ Aufwärmen</button><button data-action="move-day" data-day="${d.key}" data-n="${store.week()}">Verschieben</button></div>` : ''}
      ${day.items.length && !look ? `<div class="day-foot">
        <button data-action="add-ex" data-day="${d.key}">+ Übung</button>
        ${day.warmup.length ? '' : `<button data-action="warmup-add" data-day="${d.key}">+ Aufwärmen</button>`}
        <button data-action="day-more" data-day="${d.key}">Mehr</button>
        <span class="grow"></span>
        ${live ? `<button class="primary" data-action="start" data-day="${d.key}">${isPartial(d.key) ? 'Weitermachen' : isDone(d.key) ? 'Nochmal trainieren' : 'Starten'}</button>` : ''}
      </div>` : ''}`}
    </div>`;
  }).join('') + (old ? '<p class="note">Frühere Wochen bleiben gespeichert, zum Nachschauen. Was du genau trainiert hast, steht unter Balance im Rückblick.</p>' : `<p class="note">${pre ? 'Tippe aufs Bild für die Anleitung. Zum Ändern tippst du oben auf „Jetzt anpassen“.' : 'Tippe auf eine Übung, um Sätze, Wiederholungen und Gewicht zu ändern. Tippe aufs Bild für die Anleitung. Am Griff rechts ziehst du Übungen in eine andere Reihenfolge, nach links gewischt verschwinden sie vom Tag.'}</p>
    <div class="plan-foot"><button data-action="plans">Startpläne</button>${DAYS.some(d => store.weekDays()[d.key].items.length) ? `${get().program || store.week() < 0 ? '' : '<button data-action="prog-start">Als 8-Wochen-Programm</button>'}<button data-action="share-plan">Plan teilen</button><button class="danger" data-action="clear-plan">Woche leeren</button>` : ''}</div>`) + weekBar();
}
function undoPlanHtml() {
  const u = get().undoPlan;
  if (!u || session || (u.of || store.weekStart(0)) !== store.weekStart() || Date.now() - u.at > 3 * 864e5) return '';
  return `<div class="intro"><div class="lead">${esc(u.label)}</div>Dein vorheriger Plan ist noch da.
    <div class="btn-row"><button data-action="undo-plan-ok">So lassen</button><button data-action="undo-plan">Zurückholen</button></div></div>`;
}
const upTxt = up => (up.weight ? `${fmt(up.weight)} kg` : up.reps);

// ---------------------------------------------------------------- Aufwärmen
// Laufendes Programm: Zeile oben im Plan, nach Woche 8 die Frage, wie es weitergeht
function programHtml(empty, pre) {
  const p = get().program, n = store.programWeek();
  if (!p || !n) return '';
  if (pre || empty && store.week() >= 0) return `<div class="intro"><div class="lead">${esc(p.name)} · Woche ${n}${n > p.weeks ? '' : ` von ${p.weeks}`}</div>${pre ? `Vorschau: Die Woche entsteht am Montag, ${shortDate(store.weekStart())}, von selbst. Deine Änderungen und Gewichte bis dahin kommen mit.` : 'Für diese Woche steht noch nichts im Plan.'}
    <div class="btn-row"><button data-action="plan-coach">Mit dem Coach planen</button><button class="${pre ? '' : 'primary'}" data-action="copy-week">${pre ? 'Jetzt anpassen' : 'Jetzt anlegen'}</button></div></div>`;
  if (!store.week() && n > p.weeks) return `<div class="intro"><div class="lead">${p.weeks} Wochen geschafft</div>${esc(p.name)} läuft weiter, bis du etwas anderes wählst. Ein neues Ziel stellst du oben am Trainingstag ein.
    <div class="btn-row"><button data-action="plans">Anderer Plan</button><button class="primary" data-action="prog-again">Nochmal 8 Wochen</button></div></div>`;
  return `<button class="prog-row" data-action="program"><b>${esc(p.name)}</b><span>Woche ${n}${n > p.weeks ? '' : ` von ${p.weeks}`}${store.easyWeek() ? ' · Einstieg' : ''}</span><span class="chev">›</span></button>`;
}
function programModal() {
  const p = get().program; if (!p) return;
  const n = store.programWeek(store.weekStart(0));
  openModal(p.name, `<div class="progress"><i style="width:${Math.min(100, Math.max(0, n) / p.weeks * 100)}%"></i></div>
    <p>${n ? `Woche ${n} von ${p.weeks}` : 'Beginnt'}${n ? ', begonnen' : ''} am ${dateDe(p.start).replace(/\.$/, '')}.</p>
    <p>Jeden Montag entsteht die neue Woche aus deiner letzten, mit deinen Änderungen und den zuletzt benutzten Gewichten. Im Wochenplan blätterst du bis zu 8 Wochen voraus. Wochen, die du selbst geplant hast, bleiben.</p>
    ${p.ease ? '<p>In den ersten zwei Wochen haben die ersten zwei Übungen einen Satz weniger. Ab Woche 3 kommt der volle Umfang.</p>' : ''}
    <p>Schaffst du überall die obere Wiederholungszahl, schlägt dir die App mehr Gewicht vor.</p>
    <p class="note">Schrittweise steigern ist gut begründet. Der sanfte Einstieg und die Dauer von 8 Wochen sind Trainingskonvention.</p>
    <button class="danger" style="width:100%" data-action="prog-end">Programm beenden</button>
    <p class="note">Beim Beenden bleiben alle geplanten Wochen stehen, es kommen nur keine neuen dazu.</p>`);
}
// Trainingsziel eines Tages und geschätzte Dauer
const dayMinutes = day => minutes(day.items, {}) + (day.warmup.length ? warmMinutes(day.warmup.filter(exById).length) : 0);
function goalBar(day, dayKey) {
  if (!day.items.length || !canGoal(day)) return '';
  const hints = day.askW ? weightHints(day) : [], boom = day.goal === 'pow' ? explosiveSwaps(day) : [];
  return `<div class="goal-box"><div class="goals" role="group" aria-label="Trainingsziel">${Object.entries(GOALS).map(([g, x]) => `<button data-action="goal" data-day="${dayKey}" data-goal="${g}" class="${day.goal === g ? 'on' : goalOk(day, g) ? '' : 'off'}" aria-pressed="${day.goal === g}">${x.name}</button>`).join('')}</div>
    <div class="goal-line"><span class="grow">ca. ${dayMinutes(day)} Min${day.goal ? '' : ' · eigene Werte'}</span>
      <button data-action="goal-info" data-day="${dayKey}" aria-label="Was bedeuten die Ziele?">i</button></div>
    ${hints.length ? `<div class="goal-ask"><b>Gewichte zum Ziel</b>${hints.map(h => `<div class="row small"><span class="grow">${esc(h.ex.name)}</span><span>${fmt(h.from)} → <b class="up">${fmt(h.to)} kg</b></span></div>`).join('')}
      <p class="note">Vorsichtig geschätzt aus deinem Verlauf oder dem Plangewicht. Fühlt es sich zu schwer an, nimm weniger.</p>
      <div class="btn-row"><button data-action="w-no" data-day="${dayKey}">So lassen</button><button class="primary" data-action="w-take" data-day="${dayKey}">Übernehmen</button></div></div>` : ''}
    ${boom.length ? `<div class="goal-ask"><b>Explosive Varianten</b>${boom.map(b => `<div class="small">${esc(exById(day.items.find(it => it.uid === b.uid).exId).name)} → ${esc(exById(b.to).name)}</div>`).join('')}<div class="btn-row"><button data-action="boom" data-day="${dayKey}">Einsetzen</button></div></div>` : ''}
  </div>`;
}
function goalInfoModal(dayKey) {
  const day = store.weekDays()[dayKey];
  openModal('Trainingsziele', `${Object.entries(GOALS).map(([g, x]) => `<div class="card"><div class="lead">${x.name}${day.goal === g ? ' · gewählt' : ''}</div><p>${x.text}</p><p class="muted small">${x.load} · ${x.reserve}</p><p class="note">${x.proof}</p></div>`).join('')}
    <p class="note">„Maximum“ ist das Gewicht, das du genau einmal sauber schaffst. Die App schätzt es nur. Die Zahl der Aufwärmsätze ist Konvention, Studien dazu sind gemischt. Quelle: <a href="https://acsm.org/wp-content/uploads/2026/03/Pronouncement-ppt-deck_resistance-training-ps.pdf" target="_blank" rel="noopener">ACSM-Leitlinie 2026</a>, zu den Pausen <a href="https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full" target="_blank" rel="noopener">Übersichtsarbeit 2024</a>.</p>
    ${day.vals?.own && day.goal ? `<button style="width:100%" data-action="goal" data-day="${dayKey}" data-goal="own">Meine Werte von vorher zurückholen</button>` : ''}`);
}
// Ändert einen Tag und bietet Rückgängig an. fn bekommt den Tag
function changeDay(dayKey, msg, fn) {
  const start = store.weekStart(), old = JSON.stringify(store.weekDays()[dayKey]), stay = () => { if (session && !store.week() && session.day === dayKey) { session.warm = 0; syncSession(); persistSession(); } const y = $scroll.scrollTop; render(); $scroll.scrollTo(0, y); };
  update(() => fn(store.weekDays()[dayKey])); stay();
  undoToast(msg, () => { update(() => { store.weekDays(start)[dayKey] = JSON.parse(old); }); stay(); });
}
function warmupRow(day, dayKey) {
  if (!day.warmup.length || !(day.items.length || day.sport.length)) return '';
  const n = day.warmup.length;
  return `<button class="warm-row" data-action="warmup" data-day="${dayKey}"><b>Aufwärmen</b> ${n} ${n === 1 ? 'Übung' : 'Übungen'} · ca. ${warmMinutes(n)} Min<span class="chev">›</span></button>`;
}
function warmupModal(dayKey) {
  const day = store.weekDays()[dayKey];
  const sports = sportOnly(day) ? sportWarm(day) : [];
  openModal(sports.length ? `Aufwärmen für ${sports.map(s => s.name).join(' und ')}` : `Aufwärmen am ${DAYS.find(d => d.key === dayKey).name}`, `<p class="muted small">${sports.length ? `${sports[0].go} Dann diese Übungen einmal durch, ohne Pause${day.warmup.some(warmGear) ? '' : ' und ohne Geräte'}:` : 'Zuerst 2 bis 3 Minuten locker in Bewegung kommen, zum Beispiel zügig gehen, Rad oder Rudergerät. Dann diese Übungen einmal durch, ohne Pause:'}</p>
    ${day.warmup.map(id => { const ex = exById(id); return ex ? `<div class="ex-row"><img src="${thumb(ex)}" alt="" data-action="detail" data-id="${id}"><div class="grow" data-action="detail" data-id="${id}"><div class="name">${esc(ex.name)}</div><div class="meta"><span class="n">${esc(warmAmount(id))}</span></div></div>
      <button class="small" data-action="warmup-swap" data-day="${dayKey}" data-id="${id}">Tauschen</button><button class="small" data-action="warmup-del" data-day="${dayKey}" data-id="${id}" aria-label="${esc(ex.name)} entfernen">✕</button></div>` : ''; }).join('')}
    ${sports.map(s => `<p class="muted small">${sports.length > 1 ? `<b>${esc(s.name)}:</b> ` : ''}${s.end}</p>`).join('')}
    <div class="btn-row"><button data-action="warmup-more" data-day="${dayKey}">+ Noch eine</button><button data-action="warmup-new" data-day="${dayKey}">Neu zum ${sports.length ? 'Sport' : 'Tag'} passend</button></div>
    <p class="note">Aufwärmen zählt nicht in Balance und Verlauf.${day.items.length ? ' Beim Start des Trainings kommt es als erste Seite.' : ''}</p>
    <button class="primary big" data-action="close">Fertig</button>
    <button class="ghost small danger" style="margin-top:8px" data-action="warmup-clear" data-day="${dayKey}">Aufwärmen entfernen</button>`);
}
// Erste Seite des Trainings: alles auf einmal zum Abhaken, ohne Pausen-Timer
function prepHtml(day) {
  const ids = day.warmup.filter(exById), left = ids.filter(id => !session.prep.includes(id)).length;
  return `<div class="wo-top"><span class="grow">${esc(day.title)} · Aufwärmen</span><button class="danger" data-action="wo-stop">Beenden</button></div>
    <p class="muted small">Zuerst 2 bis 3 Minuten locker in Bewegung kommen, zum Beispiel zügig gehen, Rad oder Rudergerät.</p>
    ${ids.map(id => { const ex = exById(id), on = session.prep.includes(id); return `<div class="ex-row prep ${on ? 'on' : ''}"><img src="${thumb(ex)}" alt="" data-action="detail" data-id="${id}"><div class="grow" data-action="prep-tick" data-id="${id}"><div class="name">${esc(ex.name)}</div><div class="meta"><span class="n">${esc(warmAmount(id))}</span></div></div>
      <button class="small ${on ? 'on' : ''}" data-action="prep-tick" data-id="${id}" aria-pressed="${on}" aria-label="${esc(ex.name)} abhaken">${on ? '✓' : 'Fertig'}</button></div>`; }).join('')}
    <button class="big ${left ? '' : 'primary'}" style="margin-top:14px" data-action="prep-done">${left ? 'Weiter zum Training' : 'Training starten'}</button>
    ${siriButton()}`;
}
const siriButton = () => (IOS ? `<button class="ghost small" id="siri-state" data-action="siri">${siriStatus()}</button>` : '');

// ---------------------------------------------------------------- Startpläne und Plan per Link
function plansModal() {
  const fit = planFor(get().profile);
  openModal('Startpläne', `<p class="muted small">Zum Loslegen und Anpassen. Die Gewichte sind bewusst leicht angesetzt.</p>
    <div class="btn-list plans">${[...PLANS].sort((a, b) => (b.id === fit) - (a.id === fit)).map(p => `<button class="${p.id === fit ? 'on' : ''}" data-action="plan-show" data-id="${p.id}"><span class="grow">${p.id === fit ? '<em>Passt zu deinen Angaben</em>' : ''}<b>${esc(p.name)}</b><small>${esc(p.info)}</small></span><span class="chev">›</span></button>`).join('')}</div>
    <h3>Plan von jemand anderem</h3>
    <div class="row" style="gap:0"><input id="plan-link" class="grow" style="border-right:0" autocapitalize="off" autocorrect="off" autocomplete="off" placeholder="Link einfügen"><button style="align-self:stretch" data-action="plan-open">Öffnen</button></div>`);
}
// Vorschau, bevor ein Plan übernommen wird. p: { name, about, days, custom, link, missing }
function planPreview(p) {
  offeredPlan = p;
  const goal = p.plan && !p.plan.noGoal ? p.goal : null, first = Object.values(p.days).find(x => x.items.length);
  const full = DAYS.some(d => store.weekDays()[d.key].items.length);
  openModal(p.name, `<p>${esc(p.about)}</p>
    ${goal ? `<div class="goals" role="group" aria-label="Trainingsziel">${Object.entries(GOALS).map(([g, x]) => `<button data-action="plan-goal" data-goal="${g}" class="${goal === g ? 'on' : goalOk(first, g) ? '' : 'off'}" aria-pressed="${goal === g}">${x.name}</button>`).join('')}</div><p class="muted small">${GOALS[goal].text}</p>` : ''}
    ${p.link ? '' : `<p class="small">Läuft als Programm über mindestens 8 Wochen.${goal && !p.plan.body ? ' In den ersten zwei Wochen haben die ersten zwei Übungen einen Satz weniger als hier.' : ''}</p>`}
    ${p.custom?.length ? `<p class="small">Dabei ${p.custom.length === 1 ? 'ist eine eigene Übung' : `sind ${p.custom.length} eigene Übungen`}: ${p.custom.map(ex => esc(ex.name)).join(', ')}. Die Anleitung hat der Absender geschrieben.</p>` : ''}
    ${p.missing ? `<p class="small">${p.missing} Übungen kennt diese App-Version nicht, sie fehlen hier.</p>` : ''}
    ${p.link && IOS && !INSTALLED ? '<div class="card warn small">Hast du die App schon auf dem Home-Bildschirm? Dann übernimm den Plan dort, denn Safari speichert getrennt: Link kopieren, App öffnen, „Startpläne“ antippen und einfügen.<div class="btn-row"><button data-action="plan-copy">Link kopieren</button></div></div>' : ''}
    ${DAYS.filter(d => p.days[d.key].items.length).map(d => `<div class="card"><div class="row"><div class="lead grow">${d.short} · ${esc(p.days[d.key].title)}</div><span class="muted small">ca. ${dayMinutes(p.days[d.key])} Min</span></div>${p.days[d.key].items.map(it => `<div class="row small"><span class="grow">${esc((exById(it.exId) || p.custom.find(ex => ex.id === it.exId)).name)}</span><span class="muted">${it.sets} × ${esc(it.reps)}${it.weight ? ` · ${fmt(it.weight)} kg` : ''}${it.warm ? ` · ${it.warm} Aufwärm${it.warm > 1 ? 'sätze' : 'satz'}` : ''}</span></div>`).join('')}</div>`).join('')}
    <p class="note">${full ? 'Ersetzt die Übungen dieser Woche (${weekRange(store.weekStart())}). Du kannst deinen bisherigen Plan danach drei Tage lang zurückholen. Sport' : 'Sport'}, Favoriten und Verlauf bleiben.</p>
    <button class="primary big" data-action="plan-take">Übernehmen</button>
    ${p.link ? '' : '<button style="width:100%;margin-top:8px" data-action="plans">Zurück zur Auswahl</button>'}`);
}
async function openPlanLink(code) {
  try { planPreview({ name: 'Geteilter Plan', about: 'Jemand hat dir diesen Wochenplan geschickt. Schau ihn dir an, bevor du ihn übernimmst.', link: code, ...(await planlink.readPlan(code)) }); }
  catch (e) { console.warn(e); toast('Dieser Plan-Link ist unvollständig oder kaputt'); }
}
function sharePlanModal() {
  openModal('Plan teilen', `<p>Der Link enthält deine Übungen mit Sätzen und Pausen. Wer ihn öffnet, sieht den Plan und kann ihn übernehmen.</p>
    <label class="toggle"><input type="checkbox" id="pl-own"> Meine Gewichte und Notizen mitschicken</label>
    <p class="note">Sport, Verlauf, Profil und Schlüssel sind nie dabei. Der Plan steckt im Link selbst und liegt auf keinem Server.</p>
    <button class="primary big" data-action="share-plan-go">Link teilen</button>`);
}

function profileModal(next, nextText) { openModal('Über dich', profileHtml(next, nextText)); bindProfile($modal.querySelector('.profile'), toast); }

// ---------------------------------------------------------------- Begrüßung beim ersten Start
let installPrompt = null; // Android/Chrome: Installieren direkt aus der App
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; const b = document.getElementById('inst-btn'); if (b) b.hidden = false; });
function welcomeModal() {
  const empty = !DAYS.some(d => get().days[d.key].items.length);
  openModal('Willkommen', `<p>Dein Trainingsplan in einer App. So geht es los:</p>
    <ol class="steps"><li><b>Plan</b>: Nimm einen fertigen Startplan oder stell dir die Woche selbst zusammen.</li>
      <li><b>Training</b>: Die App führt dich Satz für Satz, zählt die Pause und merkt sich deine Gewichte.</li>
      <li><b>Balance und Coach</b>: Du siehst, welche Muskeln zu kurz kommen. Der Coach antwortet auf Fragen, dafür brauchst du einen kostenlosen Schlüssel von Google.</li></ol>
    ${INSTALLED ? '' : `<h3>Zuerst auf den Home-Bildschirm</h3><p>${IOS ? 'Tippe in Safari auf Teilen und dann auf „Zum Home-Bildschirm“ (Add to Home Screen). Mach das vor dem Eintragen: Die App auf dem Home-Bildschirm speichert getrennt von Safari.' : 'Tippe im Browser-Menü auf „App installieren“ oder „Zum Startbildschirm hinzufügen“. Dann startet sie wie eine normale App.'}</p>
      ${IOS ? '' : `<button id="inst-btn" style="width:100%" data-action="install" ${installPrompt ? '' : 'hidden'}>App installieren</button>`}`}
    <h3>Gut zu wissen</h3><p>Alles bleibt auf diesem Gerät, es gibt kein Konto. Mach ab und zu eine Sicherung in den Einstellungen. Die App ersetzt weder Arzt noch Trainer: Bei Schmerzen hör auf und lass es abklären.</p>
    ${empty ? '<h3>Willst du etwas über dich angeben?</h3><p>Ziel, Erfahrung, Ausstattung und Körper, alles freiwillig. Dann zeigt dir die App den passenden Startplan, und der Coach kennt dich. Später geht es auch, in den Einstellungen.</p><button class="primary big" data-action="welcome-done" data-next="profile">Angaben machen</button><button style="width:100%;margin-top:8px" data-action="welcome-done" data-next="plans">Direkt zu den Startplänen</button><button style="width:100%;margin-top:8px" data-action="welcome-done">Selbst zusammenstellen</button><button class="ghost small" style="margin-top:8px" data-action="welcome-done" data-next="restore">Ich habe schon eine Sicherung</button>' : '<button class="primary big" data-action="welcome-done">Los geht’s</button>'}`);
}
function sportRow(a, dayKey, isToday, old) {
  const done = isToday && store.sportDone(a);
  return `<div class="ex-row sport-row" data-kind="sport" ${old ? '' : 'data-swipe="sport"'} data-day="${dayKey}" data-uid="${a.uid}"><div class="grow sport-tap" ${old ? '' : 'data-action="edit-sport"'} data-day="${dayKey}" data-uid="${a.uid}"><img src="${sportThumb(a.id)}" alt="" loading="lazy">
      <div><div class="name">${esc(sports.sportName(a.id))}</div><div class="meta"><span class="n">${a.min} Min</span> · ${sports.LEVELS[a.level]}</div></div></div>
    ${isToday ? `<button class="small ${done ? 'on' : ''}" data-action="sport-done" data-day="${dayKey}" data-uid="${a.uid}" aria-pressed="${done}">${done ? '✓ Gemacht' : 'Abhaken'}</button>` : ''}</div>`;
}
// Sportart für einen Tag wählen
function sportPicker(dayKey) {
  openModal(`Sport am ${DAYS.find(d => d.key === dayKey).name}`, `<p class="muted small">Sport zählt im Balance-Check mit, und der Coach plant den Ausgleich dazu.</p>
    <div class="btn-list">${sportsFavFirst().map(x => `<button data-action="pick-sport" data-day="${dayKey}" data-id="${x.id}"><img class="thumb" src="${sportThumb(x.id)}" alt="" loading="lazy">${esc(x.name)}${isFavSport(x.id) ? ' <span style="color:var(--accent)">★</span>' : ''}<span class="chev" style="margin-left:auto">›</span></button>`).join('')}</div>
    <button style="width:100%;margin-top:10px" data-action="new-sport" data-day="${dayKey}">+ Andere Sportart</button>`);
}
function sportModal(dayKey, id, itemUid) {
  const a = store.weekDays()[dayKey].sport.find(x => x.uid === itemUid) || sports.newSport(id);
  const x = sports.sportById(a.id);
  openModal(sports.sportName(a.id), `<img class="sport-pic" src="${sportThumb(a.id)}" alt="">
    <p class="muted small">${DAYS.find(d => d.key === dayKey).name}, ${shortDate(store.dayDate(dayKey))}</p>
    <label class="f"><span>Dauer (Minuten)</span><input id="sp-min" inputmode="numeric" autocomplete="off" value="${a.min}"></label>
    <label class="f"><span>Wie anstrengend?</span><select id="sp-level">${Object.entries(sports.LEVELS).map(([k, l]) => `<option value="${k}" ${+k === a.level ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${x?.why ? `<p class="note">${esc(x.why)}</p>` : ''}
    <button class="primary big" style="margin-top:12px" data-action="save-sport" data-day="${dayKey}" data-id="${a.id}" data-uid="${itemUid || ''}">Speichern</button>
    ${itemUid ? `<div class="btn-row"><button class="danger" data-action="del-sport" data-day="${dayKey}" data-uid="${itemUid}">Aus dem Plan entfernen</button></div>` : ''}
    ${x?.custom ? `<button class="ghost small danger" data-action="del-own-sport" data-id="${a.id}">Sportart ganz löschen</button>` : ''}`);
}
function newSportModal(dayKey) {
  openModal('Andere Sportart', `<label class="f"><span>Name</span><input id="sp-name" maxlength="60" placeholder="z. B. Einrad"></label>
    <span class="label">Welche Muskeln werden müde?</span>
    <div class="muscle-pick">${Object.entries(MUSCLES).map(([k, l]) => `<label><input type="checkbox" value="${k}"><span>${esc(l.split(' (')[0])}</span></label>`).join('')}</div>
    <button class="primary big" style="margin-top:14px" data-action="save-own-sport" data-day="${dayKey || ''}">Weiter</button>`);
}

function backupHtml() {
  if (session || !store.backupDue()) return '';
  const last = get().settings.lastBackup, days = Math.floor((Date.now() - Date.parse(last)) / 864e5);
  return `<div class="intro"><div class="lead">${last ? `Letzte Sicherung vor ${days} Tagen` : 'Noch keine Sicherung'}</div>Plan und Verlauf liegen nur auf diesem Gerät. Löschst du die App, sind sie weg.
    <div class="btn-row"><button data-action="backup-later">Später</button><button class="primary" data-action="export">Jetzt sichern</button></div></div>`;
}

function editItemModal(dayKey, itemUid) {
  const items = store.weekDays()[dayKey].items, i = items.findIndex(x => x.uid === itemUid), it = items[i];
  const ex = exById(it.exId);
  const last = lastLog(it.exId), up = suggestion(it, store.weekDays()[dayKey].goal);
  const mate = partner(items, i) >= 0 ? partner(items, i) : items[i + 1] ? i + 1 : i - 1; // Supersatz mit der nächsten, bei der letzten mit der davor
  openModal(ex.name, `
    <div class="row"><img class="thumb" src="${thumb(ex)}"><span class="label dim" style="margin:0">${esc(ex.equipment || '')}</span>
    <span class="grow"></span><button data-action="detail" data-id="${ex.id}">Anleitung</button></div>
    <div class="inputs" style="grid-template-columns:1fr 1fr">
      <label class="f"><span>Sätze</span><input id="f-sets" type="number" inputmode="numeric" min="1" max="30" value="${esc(it.sets)}"></label>
      <label class="f"><span>Wiederholungen</span><input id="f-reps" value="${esc(it.reps)}"></label>
      <label class="f"><span>Gewicht (kg, 0 = Körpergewicht)</span><input id="f-weight" inputmode="decimal" autocomplete="off" value="${fmt(Number(it.weight))}"></label>
      <label class="f"><span>Pause (Sek.)</span><input id="f-rest" type="number" inputmode="numeric" step="15" value="${esc(it.rest)}"></label>
    </div>
    ${up ? `<div class="last-time"><span class="grow">Letztes Mal alles geschafft. Nächster Schritt: <b class="up">${esc(upTxt(up))}</b></span><button data-action="up-form" data-w="${up.weight || ''}" data-r="${esc(up.reps || '')}">Eintragen</button></div>` : ''}
    ${last ? `<p class="muted small">Zuletzt: ${esc(last.reps)} ${esc(last.unit || repsUnit(it.reps))} mit ${weightTxt(last.weight)} am ${dateDe(last.date)}</p>` : ''}
    <label class="f"><span>Aufwärmsätze davor (zählen nicht mit)</span><select id="f-warm">${[0, 1, 2, 3, 4].map(n => `<option value="${n}" ${n === (it.warm || 0) ? 'selected' : ''}>${n ? `${n} · ${warmSets({ ...it, warm: n }).map(w => (w.weight ? `${fmt(w.weight)} kg` : Number(it.weight) ? 'ohne Gewicht' : w.reps)).join(', ')}` : 'keine'}</option>`).join('')}</select></label>
    ${mate >= 0 ? `<label class="toggle"><input type="checkbox" id="f-ss" data-mate="${items[mate].uid}" ${partner(items, i) >= 0 ? 'checked' : ''}> Supersatz: im Wechsel mit ${esc(exById(items[mate].exId)?.name || 'Übung')}</label>` : ''}
    <label class="f"><span>Notiz</span><input id="f-note" value="${esc(it.note)}" placeholder="z. B. Tempo 3-1-1, Sitzhöhe 4"></label>
    <button class="primary big" style="margin-top:12px" data-action="save-item" data-day="${dayKey}" data-uid="${itemUid}">Speichern</button>
    <div class="btn-row">
      <button data-action="swap-item" data-day="${dayKey}" data-uid="${itemUid}">Tauschen</button>
      <button class="danger" data-action="del-item" data-day="${dayKey}" data-uid="${itemUid}">Entfernen</button>
    </div>`);
}

const dayIds = dayKey => store.weekDays()[dayKey].items.map(x => x.exId);
const altRow = (e, attrs, of) => `<div class="ex-row" data-id="${e.id}" ${attrs}><img src="${thumb(e)}" alt="" loading="lazy"><div class="grow"><div class="name">${esc(e.name)}</div><div class="meta">${esc(e.equipment || '')}${of && !equal(of, e) ? ' · <span class="other">andere Bewegung</span>' : ''}${motionFor(e) ? '' : ' · noch ohne 3D-Ansicht'}</div></div><span class="chev">›</span></div>`;
// Alternativen als Liste. attrs: was beim Antippen passiert
function altHtml(id, skip, attrs) {
  const { fits, others } = alternatives(id, skip);
  if (!fits.length && !others.length) return '';
  const of = exById(id);
  return fits.map(e => altRow(e, attrs, of)).join('') + (others.length ? `<h3 class="lib-h">Braucht andere Geräte</h3>${others.map(e => altRow(e, attrs, of)).join('')}` : '');
}
// Im Training: Gerät fehlt oder ist besetzt
function altModal(dayKey, itemUid) {
  const it = get().days[dayKey].items.find(x => x.uid === itemUid); if (!it) return;
  const html = altHtml(it.exId, [...dayIds(dayKey), it.swap?.exId], `data-action="swap-today" data-day="${dayKey}" data-uid="${itemUid}"`);
  openModal('Gerät fehlt?', `<p class="muted small">Ersatz für ${esc(exById(it.exId).name)}, nur für heute. Nächstes Mal steht wieder die geplante Übung da. Was schon geschafft ist, zählt.</p>
    ${html || '<p class="empty">Dafür habe ich keinen guten Ersatz. Mit › geht es zur nächsten Übung.</p>'}
    <p class="note">Gleichwertige Übungen stehen oben. „Andere Bewegung“ trifft ähnliche Muskeln, ist aber nicht dasselbe. Deine Ausstattung trägst du unter „Über dich“ ein.</p>`);
}
function pickerModal(dayKey, swapUid) {
  openModal(swapUid ? 'Übung tauschen' : 'Übung hinzufügen', `
    <label class="search"><span>Suche</span><input id="pick-q" type="search" placeholder="Name, Muskel oder Gerät" autocomplete="off" autocorrect="off" spellcheck="false"></label>
    <div class="chips groups" id="pick-groups"></div>
    <div class="chips subs" id="pick-subs"></div>
    <button style="width:100%" data-action="new-custom" data-day="${dayKey}">+ Eigene Übung anlegen</button>
    ${swapUid ? '' : `<button style="width:100%;margin-top:6px" data-action="add-sport" data-day="${dayKey}">+ Sport eintragen (Bouldern, Schwimmen …)</button>`}
    <div id="pick-list" style="margin-top:8px"></div>`);
  const cur = swapUid && store.weekDays()[dayKey].items.find(x => x.uid === swapUid)?.exId, alt = cur && alternatives(cur, dayIds(dayKey));
  const list = () => {
    const q = document.getElementById('pick-q').value, { note, parts } = findExercises({ q, muscle: '', group: pickGroup, sub: pickSub });
    if (alt && !q.trim() && !pickGroup) parts.unshift(...[{ name: `Passt als Ersatz für ${exById(cur).name}`, list: alt.fits }, { name: 'Passt auch, braucht andere Geräte', list: alt.others }].filter(p => p.list.length), { name: 'Alle Übungen', list: [] });
    const row = e => `<div class="ex-row" data-action="pick" data-day="${dayKey}" data-id="${e.id}" data-swap="${swapUid || ''}">
        <img src="${thumb(e)}" loading="lazy"><div class="grow"><div class="name">${esc(e.name)}${isFav(e.id) ? ' <span style="color:var(--accent)">★</span>' : ''}</div>
        <div class="meta">${(e.primary || []).map(m => MUSCLES[m]).join(', ')}${alt ? `<br>${esc(e.equipment || '')}${[...alt.fits, ...alt.others].includes(e) && !equal(exById(cur), e) ? ' · andere Bewegung' : ''}` : ''}</div></div></div>`;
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

// Übung im Plan tauschen. Gleichwertiger Ersatz behält Sätze, Wiederholungen und Pause des Ziels.
function swapPlanned(day, it, exId) {
  const old = exById(it.exId), ex = exById(exId), keep = day.goal && old && equal(old, ex) && repsUnit(it.reps) === repsUnit(newItem(exId).reps);
  const { sets, rest, warm } = it, each = /pro \S+/.exec(newItem(exId).reps)?.[0], reps = it.reps.replace(/ pro \S+/, '') + (each ? ` ${each}` : '');
  Object.assign(it, newItem(exId), { uid: it.uid, swap: undefined, plain: undefined }, keep && { sets, reps, rest, warm });
}
function sameTarget(dayKey, itemUid, exId) {
  const day = get().days[dayKey], it = { ...day.items.find(x => x.uid === itemUid) };
  if (!day.goal || !it.exId || !equal(exById(it.exId), exById(exId))) return undefined;
  swapPlanned(day, it, exId);
  return { reps: it.reps, rest: it.rest };
}
function addToDay(dayKey, exId) {
  store.keepPreview();
  store.fold([dayKey], false); // sonst sähe man die neue Übung nicht
  update(() => {
    const day = store.weekDays()[dayKey], it = newItem(exId);
    if (!day.items.length) day.goal = canGoal({ items: [it] }) ? DEFAULT_GOAL : undefined;
    day.items.push(it);
    if (day.goal && day.goal !== DEFAULT_GOAL) Object.assign(it, goalValues(day.items, day.goal).at(-1)); // bei Hypertrophie passt die Empfehlung der Übung
  });
  if (store.weekDays()[dayKey].title === 'Ruhetag') update(s => { store.weekDays()[dayKey].title = 'Training'; });
}

// ---------------------------------------------------------------- Übungen
const inGroup = (e, g) => !g || groupsOf(e).includes(g);
// Favoriten zuerst, danach Übungen, deren Hauptgruppe die gewählte ist (sonst stünde Yoga vor Surf)
const sorted = (list, g) => favFirst(g ? [...list].sort((a, b) => (groupsOf(b)[0] === g) - (groupsOf(a)[0] === g)) : list);
// Hauptgruppe einer Übung, bestimmt die Farbe der Karte und der Zeile im Plan (Farben: --kind in style.css)
const kindOf = e => groupsOf(e)[0];
const groupChips = (attr, cur, colors = false) => [['', 'Alle'], ...Object.entries(GROUPS)].map(([k, v]) => `<button class="${cur === k ? 'on' : ''}" ${attr}="${k}">${colors && k ? `<i class="kind-dot" data-kind="${k}"></i>` : ''}${esc(v)}</button>`).join('');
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
  const favs = !group && !muscle ? get().favs.map(exById).filter(Boolean) : [], favSports = !group && (!muscle || muscle === 'fav') ? sports.allSports().filter(x => isFavSport(x.id)) : [];
  if (muscle === 'fav') return { note: '', parts: [{ list: base, sport: favSports }] };
  if (favs.length || favSports.length) return { note: '', parts: [{ name: `Favoriten · ${favs.length + favSports.length}`, list: favs, sport: favSports }, { name: 'Alle anderen', list: base.filter(e => !isFav(e.id)) }] };
  return { note: '', parts: [{ list: base }] };
}
const subChips = (attr, group, cur) => [{ key: '', name: `Alles aus ${groupLabel(group)}` }, ...sections(allExercises(), group)]
  .map(x => `<button class="${cur === x.key ? 'on' : ''}" ${attr}="${x.key}">${esc(x.name)}${x.list ? ` · ${x.list.length}` : ''}</button>`).join('');

// Zahl am Favoriten-Knopf: unter „Alle“ Übungen und Sport zusammen, sonst nur, was die Auswahl zeigen kann
const favChip = () => {
  const ex = get().favs.filter(exById).length, sp = get().favSports.filter(sports.sportById).length;
  return `★ Favoriten · ${libFilter.group === 'sport' ? sp : libFilter.group ? ex : ex + sp}`;
};
// Stern umschalten, ohne die Liste neu zu sortieren (sonst springt die Seite). Er steht evtl. in mehreren Abschnitten.
function markStar(action, id, on) {
  for (const b of $view.querySelectorAll(`.fav-btn[data-action="${action}"][data-id="${CSS.escape(id)}"]`)) { b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; b.setAttribute('aria-pressed', on); }
  const chip = $view.querySelector('[data-m="fav"]'); if (chip) chip.textContent = favChip();
}
function renderLibrary() {
  $view.innerHTML = `
    <label class="search"><span>Suche</span><input id="lib-q" type="search" placeholder="z. B. Brust Kurzhantel, ohne Geräte" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(libFilter.q)}"></label>
    <div class="chips groups">${groupChips('data-action="lib-g" data-g', libFilter.group, true).replace(/(?=<button[^>]*data-g="mobility")/, `<button class="${libFilter.group === 'sport' ? 'on' : ''}" data-action="lib-g" data-g="sport"><i class="kind-dot" data-kind="sport"></i>Sport</button>`)}</div>
    <div class="chips subs">
      ${libFilter.group ? '' : `<button class="${!libFilter.muscle ? 'on' : ''}" data-action="lib-m" data-m="">Alle Muskeln</button>`}
      <button class="${libFilter.muscle === 'fav' ? 'on' : ''}" data-action="lib-m" data-m="fav">${favChip()}</button>
      ${libFilter.group === 'sport' ? '' : libFilter.group ? subChips('data-action="lib-s" data-s', libFilter.group, libFilter.muscle === 'fav' ? null : libFilter.sub)
        : Object.entries(MUSCLES).map(([k, v]) => `<button class="${libFilter.muscle === k ? 'on' : ''}" data-action="lib-m" data-m="${k}">${esc(v.split(' (')[0])}</button>`).join('')}
    </div>
    <div id="lib-list"></div>
    ${libFilter.group === 'sport' ? '<button style="margin-top:14px;width:100%" data-action="new-sport">+ Andere Sportart</button>' : '<button style="margin-top:14px;width:100%" data-action="new-custom">+ Eigene Übung anlegen</button>'}`;
  const inp = document.getElementById('lib-q');
  inp.addEventListener('input', () => { libFilter.q = inp.value; renderLibraryList(); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
  renderLibraryList();
}
// Sportarten für die Suche, die Favoriten und die Auswahl „Sport“
function findSports(q, onlyFavs) {
  const t = q.trim().toLowerCase();
  return sportsFavFirst().filter(x => (!onlyFavs || isFavSport(x.id)) && (!t || `${x.name} ${x.also} sport`.toLowerCase().includes(t)));
}
const sportCards = list => list.map(x => `
      <div class="lib-item sport-item" data-kind="sport" data-action="sport-day" data-id="${x.id}">
        <img src="${sportThumb(x.id)}" loading="lazy" alt="">
        <div class="foot">
          <div class="t">${esc(x.name)}</div>
          <div class="s">${Object.entries(x.load).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m]) => esc(MUSCLES[m].split(' (')[0])).join(', ')}</div>
          <button class="fav-btn ${isFavSport(x.id) ? 'on' : ''}" data-action="fav-sport" data-id="${x.id}" aria-label="${esc(x.name)} als Favorit" aria-pressed="${isFavSport(x.id)}">${isFavSport(x.id) ? '★' : '☆'}</button>
          <button class="add-btn" aria-label="${esc(x.name)} zu einem Tag hinzufügen">+</button>
        </div>
      </div>`).join('');
const sportGrid = list => (list.length ? `<div class="lib-grid">${sportCards(list)}</div>` : '');
function renderLibraryList() {
  const onlyFavs = libFilter.muscle === 'fav';
  if (libFilter.group === 'sport') {
    const found = findSports(libFilter.q, onlyFavs), favs = found.filter(x => isFavSport(x.id));
    const rows = favs.length && !onlyFavs && !libFilter.q.trim() ? `<h3 class="lib-h">Favoriten · ${favs.length}</h3>${sportGrid(favs)}<h3 class="lib-h">Alle anderen</h3>${sportGrid(found.slice(favs.length))}` : sportGrid(found);
    document.getElementById('lib-list').innerHTML = `<p class="muted small">Tippe auf einen Sport und wähle den Tag. Er zählt im Balance-Check mit, und der Coach plant den Ausgleich dazu.</p>${rows || `<p class="empty">${onlyFavs && !libFilter.q.trim() ? 'Noch kein Sport in den Favoriten. Tippe auf den Stern bei einer Sportart.' : 'Keine Sportart gefunden.'}</p>`}`;
    return;
  }
  const { note, parts } = findExercises(libFilter), hits = libFilter.q.trim().length > 2 && !libFilter.group && (!libFilter.muscle || onlyFavs) ? sportGrid(findSports(libFilter.q, onlyFavs)) : '';
  const card = e => `
      <div class="lib-item" data-kind="${kindOf(e)}" data-action="detail" data-id="${e.id}">
        <img src="${thumb(e)}" loading="lazy" alt="">
        <div class="foot">
          <div class="t">${esc(e.name)}</div>
          <div class="s">${(e.primary || []).map(m => MUSCLES[m]?.split(' (')[0]).join(', ')}</div>
          <button class="fav-btn ${isFav(e.id) ? 'on' : ''}" data-action="fav" data-id="${e.id}" aria-label="Favorit" aria-pressed="${isFav(e.id)}">${isFav(e.id) ? '★' : '☆'}</button>
          <button class="add-btn" data-action="add-from-detail" data-id="${e.id}" aria-label="${esc(e.name)} zu einem Tag hinzufügen">+</button>
        </div>
      </div>`;
  document.getElementById('lib-list').innerHTML = (hits ? `<h3 class="lib-h">Sport</h3>${hits}<h3 class="lib-h">Übungen</h3>` : '') + (note ? `<p class="muted small">${note}</p>` : '')
    + parts.map(p => `${p.name ? `<h3 class="lib-h">${esc(p.name)}</h3>` : ''}<div class="lib-grid">${p.list.map(card).join('')}${sportCards(p.sport || [])}</div>`).join('')
    + (parts.some(p => p.list.length || p.sport?.length) ? '' : `<p class="empty">${libFilter.muscle === 'fav' && !libFilter.q.trim() ? 'Noch keine Favoriten. Tippe auf den Stern bei einer Übung oder Sportart.' : 'Keine Übung gefunden.'}</p>`);
}

let mediaView = { id: null, v: null }; // v: vom Nutzer gewählte Ansicht der offenen Übung ('img' | '3d')
// 3D-Modell erst laden, wenn es zu sehen ist. Bis dahin steht das Vorschaubild da.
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
  stage.innerHTML = `${poster(ex)}<div class="m3d-hint">Lädt …</div>`;
  const slow = setTimeout(() => fail('Zeitüberschreitung'), 30000);
  import('./muscle3d.js').then(m => m.mount3d(box, ex, fail, alive, null, leverFor(ex))).catch(fail).finally(() => clearTimeout(slow));
}

// Last- und Kraftarm (Option): Gewicht aus dem Plan dieser Woche, sonst der Richtwert der Übung
function leverFor(ex) {
  const s = get();
  if (!s.settings.levers || !motionFor(ex)?.levers) return null;
  const kg = Object.values(s.days).flatMap(d => d.items).find(i => i.exId === ex.id && i.weight > 0)?.weight || ex.defaults?.weight;
  return { kg: Number(kg) || 0, body: Number(s.profile.weight) || 0, nums: !!s.settings.leverNums, on: !s.settings.leversHidden, save: on => update(x => { x.settings.leversHidden = !on; }) };
}

const poster = ex => `<img class="m3d-poster" src="${thumb(ex)}" alt="">`;
// Figur im Training. Sie überlebt das Neuzeichnen der Seite (nach jedem Satz), in der Pause und unter offenen Fenstern steht sie still.
let figure = null; // { id, el, off }
function figureFor(ex) {
  if (!motionFor(ex) || figure?.off === ex.id) return null;
  if (figure?.id === ex.id && figure.el.isConnected) return figure.el;
  const el = document.createElement('div'), me = figure = { id: ex.id, el };
  el.className = 'm3d wo-fig';
  Object.assign(el.dataset, { action: 'detail', id: ex.id });
  el.innerHTML = `<div class="m3d-stage">${poster(ex)}</div>`;
  const fail = e => { // ohne Netz oder 3D: wie früher die Fotos
    console.warn('3D im Training', e);
    if (figure === me) figure.off = ex.id;
    if (el.isConnected) el.outerHTML = photoBox(ex);
  };
  setTimeout(() => import('./muscle3d.js').then(m => m.mount3d(el, ex, fail, () => figure === me, () => !!session?.restEnd || !!$modal.firstChild)).catch(fail));
  return el;
}
const photoBox = ex => `<div class="ex-imgs anim" style="margin-top:12px" data-action="detail" data-id="${ex.id}">${imgTags(ex)}</div>`;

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

// Kacheln mit kurzen Angaben; leere Einträge fallen weg
function facts(list) {
  const l = list.filter(Boolean);
  return l.length ? `<div class="facts">${l.map(([k, v]) => `<div><div class="pl">${k}</div><div class="pv">${v}</div></div>`).join('')}</div>` : '';
}

// Detailseite: oben, was man zum Trainieren braucht. Alles zum Nachschlagen klappt darunter auf.
// Offene Abschnitte bleiben offen, wenn die Seite neu aufgebaut wird (z. B. Video gefunden).
let detailOpen = { id: null, keys: new Set() };
const section = (key, title, hint, html) => `<details data-sec="${key}"${detailOpen.keys.has(key) ? ' open' : ''}><summary>${title}${hint ? ` <span class="muted small">${esc(hint)}</span>` : ''}</summary>${html}</details>`;

function detailModal(id) {
  const ex = exById(id);
  if (detailOpen.id !== id) detailOpen = { id, keys: new Set() };
  const trained = store.history(ex.id).length, alts = altHtml(ex.id, [], 'data-action="detail"');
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
    : !get().settings.geminiKey ? ''
    : videos.quotaPaused() ? 'Das Gemini-Kontingent ist gerade aufgebraucht, der Videoausschnitt kommt später.' : '';
  // Alles zur Figur liegt im Bild: Umschalter oben, Pause, Tempo und Info unten. Erklärungen nur auf Antippen.
  openModal(ex.name, `<div data-detail="${esc(ex.id)}"></div>
    <div class="media">
    ${mo && hasAlt ? `<div class="media-switch"><button class="${view3d ? '' : 'on'}" data-action="media-view" data-v="img">${clip ? 'Video' : 'Fotos'}</button><button class="${view3d ? 'on' : ''}" data-action="media-view" data-v="3d">3D</button></div>` : ''}
    ${mo ? `<div class="m3d${view3d ? '' : ' off'}">
      <div class="m3d-view">
      <div class="m3d-stage"></div>
      <div class="m3d-info" hidden><div class="m3d-phase"></div>${colorKey(ex)}<p class="lv-say" hidden></p></div>
      <div class="m3d-ctrl">
        <button data-m3d-play aria-label="Pause"></button>
        <button data-m3d-speed aria-label="Tempo ändern">½×</button>
        <span class="grow"></span>
        <button data-m3d-full aria-label="Vollbild"></button>
        <button data-m3d-info aria-label="Farben und Bewegung erklären" aria-expanded="false">i</button>
      </div>
      </div>
      ${leverFor(ex) ? '<div class="lever-bar" hidden><div class="lv-key"></div><button data-m3d-lever></button></div><div class="lever" hidden></div>' : ''}
    </div>` : ''}
    <div class="media-alt"${mo && view3d ? ' hidden' : ''}>
    ${clip ? `<div class="ex-imgs anim loop ex-clip" data-clip="${clip.v}" data-s="${clip.s}" data-e="${clip.e}"><span class="badge">Video</span>${imgTags(ex)}<div class="clip-slot"></div></div>
    <p class="note" style="margin:6px 0 0">Ausschnitt aus dem Video unten (${clip.s}–${clip.e} s), stumm in Schleife. Antippen zum Anhalten. <a href="#" data-action="redo-clip" data-id="${ex.id}">Passt nicht? Anderen Ausschnitt suchen</a></p>`
    : imgs.length > 1 ? `<div class="ex-imgs anim loop" data-action="loop-toggle"><span class="badge">Bewegung</span>${imgTags(ex)}</div>
    <p class="note" style="margin:6px 0 0">Start- und Endposition im Wechsel. ${noClip || 'Antippen zum Anhalten.'}</p>`
    : ownImgUrls(ex).length ? `<div class="ex-imgs anim"><img src="${esc(imgs[0])}" alt=""></div>` : ''}
    </div>
    ${mo && hasAlt && noClip ? `<p class="note clip-note"${view3d ? '' : ' hidden'}>${noClip}</p>` : ''}
    </div>
    <div class="actions">
      <button class="primary" data-action="add-from-detail" data-id="${ex.id}">+ Zum Plan</button>
      <button class="ic${isFav(ex.id) ? ' on' : ''}" data-action="fav" data-id="${ex.id}" data-detail="1" aria-label="Favorit" aria-pressed="${isFav(ex.id)}">${isFav(ex.id) ? '★' : '☆'}</button>
      <button class="ic" data-action="speak" data-id="${ex.id}" aria-label="Anleitung anhören"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg></button>
      ${trained ? `<button class="ic" data-action="history" data-id="${ex.id}" aria-label="Verlauf, ${trained} Sätze"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 4v16h16M8 15l4-5 3 3 5-7"/></svg></button>` : ''}
    </div>
    ${facts([ex.defaults && ['Empfehlung', `${esc(ex.defaults.sets)} × ${esc(ex.defaults.reps)}`], ex.defaults && ['Pause', `${esc(ex.defaults.rest)}<span class="unit"> s</span>`], ex.equipment && ['Gerät', esc(ex.equipment)]])}
    ${ex.stretch ? '' : `<p class="muted small">${(t => `${MOVES[t.move]} · ${t.multi ? 'mehrgelenkig' : 'eingelenkig'} · Nervensystem ${GRADE[t.cns]} · Technik ${GRADE[t.skill]}`)(traits(ex))}</p>`}
    ${alts ? `<div class="more alts">${section('ersatz', needOf(ex)?.some(o => !o.length) ? 'Ähnliche Übungen' : 'Kein Gerät? Alternativen', '', alts)}</div>` : ''}
    ${ex.byCoach ? '<p class="muted small">Vom Coach erstellt. Bitte die Anleitung mit dem Video gegenprüfen.</p>' : ''}

    ${safetyHtml(ex)}
    ${ex.setup ? `<h3>Ausgangsposition</h3><p>${esc(ex.setup)}</p>` : ''}
    ${ex.steps?.length ? `<h3>Ausführung</h3><ol class="steps">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    ${ex.cues?.length ? `<h3>Darauf achten</h3><ul class="ticks">${ex.cues.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
    ${ex.mistakes?.length ? `<h3>Häufige Fehler</h3><ul class="ticks bad">${ex.mistakes.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}

    <h3>Video</h3>
    ${!vId && videos.isSearching(ex.id) ? '<p class="note" data-video-wait>Suche passendes Video …</p>' : ''}
    ${vId ? `<div class="video"><div data-yt="${vId}"></div></div>` : ''}
    ${!vId && !videos.canSearch() ? '<p class="muted small">Mit Gemini-Schlüssel in den Einstellungen sucht die App automatisch ein passendes Video.</p>' : ''}
    <div class="btn-row"><a class="btn yt" href="${esc(vid || youtubeSearchUrl(ex))}" target="_blank" rel="noopener">${vid ? 'In YouTube öffnen' : 'Auf YouTube suchen'}</a></div>

    <div class="more">
    ${section('muskeln', 'Muskeln', (ex.primary || []).filter(m => MUSCLES[m]).map(m => MUSCLES[m].split(' (')[0]).join(', '), `${anatomyHtml(ex)}
      ${facts([ex.level && ['Niveau', esc(ex.level)], ex.pattern && ['Muster', esc(PATTERNS[ex.pattern]?.name)]])}`)}
    ${section('video', 'Video ändern', '', `
      <div class="row" style="gap:0"><input id="vid-url" class="grow" style="border-right:0" placeholder="YouTube-Link einfügen" value="${esc(get().videos[ex.id] || '')}">
      <button style="align-self:stretch" data-action="save-video" data-id="${ex.id}">Speichern</button></div>
      <p class="muted small">Ein gespeicherter Link wird hier direkt eingebettet. Leer speichern stellt das Standardvideo wieder her. Videos starten mit doppelter Geschwindigkeit (im Player änderbar).</p>
      ${vId && videos.canSearch() ? `<button class="small" data-action="other-video" data-id="${ex.id}" ${videos.isSearching(ex.id) ? 'disabled' : ''}>${videos.isSearching(ex.id) ? 'Suche läuft …' : 'Anderes Video suchen'}</button>` : ''}`)}
    ${section('quellen', 'Bildquellen', '', `
      ${ex.custom && ex.photo && !ex.imageUrl ? `<p class="muted small">Foto automatisch zugeordnet, aus free-exercise-db (Public Domain). <a href="#" data-action="drop-photo" data-id="${ex.id}">Foto passt nicht</a></p>` : ''}
      ${ex.custom || ex.img.startsWith('3d/') ? '' : '<p class="muted small">Bilder: free-exercise-db (Public Domain).</p>'}
      <p class="muted small">Körperkarte: js-rich-body-highlighter (MIT-Lizenz).${mo ? ' 3D-Muskelmodell: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan (vereinfacht und animiert).' : ''}</p>`)}
    </div>
    ${ex.custom ? `<div class="btn-row" style="margin-top:14px"><button data-action="edit-custom" data-id="${ex.id}">Bearbeiten</button><button class="danger" data-action="del-custom" data-id="${ex.id}">Löschen</button></div>` : ''}`);
  $modal.querySelectorAll('.more > details').forEach(d => d.addEventListener('toggle', () => { d.open ? detailOpen.keys.add(d.dataset.sec) : detailOpen.keys.delete(d.dataset.sec); }));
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
  return `<div class="ex-row"><img src="${thumb(e)}" alt="" data-action="detail" data-id="${id}"><div class="grow" data-action="detail" data-id="${id}"><div class="name">${esc(e.name)}</div><div class="meta">${esc(e.equipment)}${motionFor(e) ? '' : ' · noch ohne 3D-Ansicht'}</div></div><button data-action="add-from-detail" data-id="${id}" aria-label="Zum Plan">+</button></div>`;
}
function renderBalance() {
  const seg = `<div class="media-switch"><button class="${reviewDay ? '' : 'on'}" data-action="rev-off">Plan</button><button class="${reviewDay ? 'on' : ''}" data-action="rev-on">Rückblick</button></div>`;
  if (reviewDay) { $view.innerHTML = seg + reviewHtml(reviewDay); return; }
  const a = analyze(store.shownDays());
  const color = a.score >= 80 ? 'var(--ink)' : a.score >= 55 ? 'var(--accent)' : 'var(--bad)';
  $view.innerHTML = `${seg}
    <div class="score-plate">
      <div class="sc"><div class="score" style="color:${color}">${a.score}</div><div class="sl">Balance</div></div>
      <div class="facts">
        <div><div class="pl">Tage</div><div class="pv big">${a.trainingDays}</div></div>
        <div><div class="pl">Sätze / Woche</div><div class="pv big">${a.totalSets}</div></div>
        <div><div class="pl">Drücken</div><div class="pv big">${a.push}</div></div>
        <div><div class="pl">Ziehen</div><div class="pv big">${a.pull}</div></div>
      </div>
    </div>
    <span class="section-label">Die sechs Grundmuster</span>
    <div class="card">${BASICS.map(k => `<div class="pat"><i class="mark ${a.basics[k] ? 'on' : 'miss'}"></i><span class="grow">${MOVES[k]}</span><span class="${a.basics[k] ? 'muted' : 'miss-txt'}">${a.basics[k] ? `${a.basics[k]} Sätze` : 'fehlt'}</span></div>`).join('')}
    <p class="note">Es zählen nur mehrgelenkige Übungen. Drücken zu Ziehen etwa 1:1 ist ein Richtwert aus der Praxis, dafür gibt es keinen klaren Beleg.</p></div>
    ${a.gaps.map(g => `<div class="card warn small"><b>${g.name}, ${esc(g.title)}:</b> Es fehlt ${g.missing.map(m => m.name).join(', ')}.${g.missing.map(m => m.options.map(balanceRow).join('')).join('')}</div>`).join('')}
    ${a.warnings.map(w => `<div class="card warn small">${esc(w)}</div>`).join('')}

    ${a.sportHelp.map(s => `<span class="section-label" style="margin-top:22px">Ausgleich zu ${esc(s.title)}</span><div class="card"><div class="muted small">${esc(s.why)}</div>
      ${s.options.length ? s.options.map(balanceRow).join('') : '<p class="small">✓ Die passenden Übungen stehen schon in deinem Plan.</p>'}</div>`).join('')}
    ${a.suggestions.length ? `<span class="section-label" style="margin-top:22px">Das fehlt für einen guten Ausgleich</span>` + a.suggestions.map(s => `
      <div class="card">
        <div class="lead">${esc(s.title)}</div><div class="muted small">${esc(s.why)}</div>
        ${s.options.map(balanceRow).join('')}
      </div>`).join('') : '<div class="card warn plain">Alle wichtigen Bewegungsmuster und Muskelgruppen sind abgedeckt.</div>'}

    <span class="section-label" style="margin-top:22px">Alle Bewegungsmuster im Detail</span>
    <div class="card">${Object.entries(PATTERNS).map(([k, p]) => `<div class="pat"><i class="mark ${a.patterns[k] ? 'on' : (k === 'carry' ? 'opt' : 'miss')}"></i><span class="grow">${esc(p.name)}</span><span class="muted">${a.patterns[k]} Sätze</span></div>`).join('')}
    <p class="note">Tragen ist optional, aber gut für Griff und Rumpf.</p></div>

    <span class="section-label" style="margin-top:22px">Sätze pro Muskelgruppe und Woche</span>
    <div class="card">${a.muscles.map(m => `<div class="mrow">
      <div class="row"><span class="grow">${esc(m.name)}</span><span class="muted">${m.sport ? `<span class="small">Sport ${fmt(Math.round(m.sport * 2) / 2)} · </span>` : ''}${fmt(Math.round(m.sets * 2) / 2)} / ~${m.target}</span></div>
      <div class="bar"><i class="${m.status}" style="width:${Math.min(100, m.ratio * 100 / 1.5)}%"></i></div></div>`).join('')}
    <p class="note">Hauptmuskel zählt einen Satz, Hilfsmuskel einen halben. Richtwerte für Einsteiger bis Mittel, Fortgeschrittene brauchen meist mehr. Blass = wenig, Rot = fehlt fast, Hell = sehr viel.${a.sport.count ? ' Sport ist grob geschätzt und auf Sätze umgerechnet.' : ''}</p></div>
    <button class="big primary" data-action="ask-coach">Plan mit dem Coach besprechen</button>${weekBar()}`;
}

function sportDayModal(id) {
  if (store.week() < 0) store.setWeek(0);
  const days = store.shownDays();
  openModal(`${sports.sportName(id)} hinzufügen`, `<span class="section-label">An welchem Tag?</span>${weekPick(store.week(), 'pick-week', `data-id="${id}" data-kind-of="sport"`)}<div class="btn-list">
    ${DAYS.map(d => `<button class="${store.dayDate(d.key) === today() ? 'on' : ''}" data-action="pick-sport" data-day="${d.key}" data-id="${id}"><span class="d">${d.short}</span> <span class="dt">${shortDate(store.dayDate(d.key))}</span> ${esc(days[d.key].title)} <span class="x">${days[d.key].sport.map(a => esc(sports.sportName(a.id))).join(', ')}</span></button>`).join('')}</div>
    <p class="note">Danach gibst du Dauer und Anstrengung an.</p>`);
}
function addFromDetailModal(id) {
  if (store.week() < 0) store.setWeek(0);
  const ex = exById(id), days = store.shownDays();
  openModal(`${ex.name} hinzufügen`, `<span class="section-label">An welchem Tag?</span>${weekPick(store.week(), 'pick-week', `data-id="${id}" data-kind-of="ex"`)}<div class="btn-list">
    ${DAYS.map(d => `<button class="${store.dayDate(d.key) === today() ? 'on' : ''}" data-action="pick" data-day="${d.key}" data-id="${id}" data-swap="">
      <span class="d">${d.short}</span> <span class="dt">${shortDate(store.dayDate(d.key))}</span> ${esc(days[d.key].title)} <span class="x">${days[d.key].items.length} Übungen</span></button>`).join('')}</div>`);
}

// ---------------------------------------------------------------- Training
const isPartial = dayKey => { const p = dayProgress(dayKey); return p.sets > 0 && p.sets < p.total; };
const isDone = dayKey => { const p = dayProgress(dayKey); return p.sets > 0 && p.sets >= p.total; };
// Zeile unter dem Tagestitel: heutiger Stand und Zurücksetzen.
function dayBanner(dayKey) {
  const p = dayProgress(dayKey);
  const short = shortSets(dayKey) ? `<div class="day-state"><span class="grow">Heute kurz: ${p.total} Sätze, etwa ${minutes(todayItems(dayKey), {}, p.done)} Minuten</span><button class="ghost small muted" data-action="short-off" data-day="${dayKey}">Alles trainieren</button></div>` : '';
  if (!p.sets) return short;
  return `${short}<div class="day-state"><span class="grow">${isDone(dayKey) ? '✓ Erledigt' : 'Angefangen'} · ${p.sets}/${p.total} Sätze</span>
    <button class="ghost small muted" data-action="reset-day" data-day="${dayKey}">Zurücksetzen</button></div>`;
}
function dayStatus(dayKey) {
  const p = dayProgress(dayKey);
  if (!p.sets) return `${todayItems(dayKey).filter(it => Number(it.sets)).length} Übungen${dayKey === todayKey() ? ' · heute' : ''}`;
  return p.sets < p.total ? `Weitermachen · ${p.sets}/${p.total} Sätze` : `✓ Erledigt · ${p.sets}/${p.total} Sätze`;
}
// Der Plan kann sich während des Trainings ändern (bearbeitet, vom Coach ersetzt, zurückgesetzt).
// Hält die Sitzung an der richtigen Übung fest. false = kein Training (mehr).
function syncSession() {
  if (!session) return false;
  const items = get().days[session.day] ? todayItems(session.day) : [];
  const i = session.uid ? items.findIndex(it => it.uid === session.uid) : session.idx;
  const it = items[i];
  if (it && exById(it.exId) && Number(it.sets) && (!session.exId || session.exId === it.exId)) {
    Object.assign(session, { idx: i, uid: it.uid, exId: it.exId, set: Math.min(session.set, Number(it.sets) || 1) });
    return true;
  }
  // Übung entfernt, getauscht oder für heute gestrichen: dort weiter, wo noch etwas offen ist
  audio.stopRestAudio();
  session.restEnd = 0;
  const next = it && exById(it.exId) && Number(it.sets) ? i : nextOpen(-1);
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
    prefetchFirst();
    const tk = todayKey();
    const s = get();
    const partial = DAYS.filter(d => isPartial(d.key));
    $view.innerHTML = `
      <span class="section-label">Welcher Tag?</span>
      ${DAYS.some(d => s.days[d.key].items.length) ? `<div class="btn-list">${DAYS.filter(d => s.days[d.key].items.length).map(d => `<button class="${d.key === tk ? 'on' : ''}" data-action="start" data-day="${d.key}">
          <span class="d">${d.short}</span> ${esc(s.days[d.key].title)} <span class="x">${dayStatus(d.key)}</span><span class="chev">›</span></button>`).join('')}</div>${partial.map(d => `<button class="ghost small" data-action="restart" data-day="${d.key}">${d.name} von vorne beginnen</button>`).join('')}` : store.hasPlan(s.days) ? '<div class="intro"><div class="lead">Noch kein Trainingstag</div>Leg im Plan zuerst Übungen an einem Tag an.</div>' : emptyWeekHtml()}
      <details class="small" style="margin-top:22px"><summary>So funktioniert der Ton</summary><div class="muted" style="margin-top:8px">
        Mit Gemini-Schlüssel (Einstellungen) liest dir die App beim ersten Satz einer Übung am Tag vor, wie du dich hinstellst und worauf du achten musst. Der Bildschirm bleibt dafür während des Trainings an.<br><br>
        Der Pausen-Timer läuft als Audio und piept auch, wenn du das ${DEVICE} sperrst oder in eine andere App wechselst. Dafür kann deine Musik anhalten. Willst du Spotify nebenher hören, schalte in den Einstellungen „Musik weiterlaufen lassen“ ein.
      </div></details>`;
    return;
  }
  const day = { ...get().days[session.day], items: todayItems(session.day) };
  if (session.prep && !day.warmup.some(exById)) session.prep = null; // inzwischen entfernt
  if (session.prep) { $view.innerHTML = prepHtml(day); return; }
  const it = day.items[session.idx];
  const ex = exById(it.exId);
  const pair = partner(day.items, session.idx), mate = pair >= 0 && Number(day.items[pair].sets) ? pair : -1;
  const open = day.items.filter(x => Number(x.sets)), pos = open.indexOf(it), fig = figureFor(ex);
  const resting = session.restEnd && Date.now() < session.restEnd;
  const doneN = resting ? session.set : session.set - 1;
  const dots = Array.from({ length: it.sets }, (_, i) => `<i class="${i < doneN ? 'done' : i === doneN ? 'cur' : ''}"></i>`).join('');
  const next = resting ? nextStep() : -1;
  const nextInfo = next === session.idx ? `Gleich: Satz ${session.set + 1} von ${it.sets}` : (next >= 0 ? `Gleich: ${esc(exById(day.items[next].exId).name)}` : 'Letzter Satz geschafft!');
  const prevWeight = session.weights[it.uid] ?? it.weight;

  $view.innerHTML = `
    <div class="wo-top"><span class="grow">${esc(day.title)} · Übung ${pos + 1}/${open.length}</span>
      <button data-action="wo-prev" ${pos === 0 ? 'disabled' : ''} aria-label="Vorherige Übung">‹</button>
      <button data-action="wo-next" aria-label="Nächste Übung">›</button>
      <button class="danger" data-action="wo-stop">Beenden</button></div>
    <div class="progress"><i style="width:${(pos / open.length) * 100}%"></i></div>
    <div class="wo-ex">
      ${fig ? '<div id="fig"></div>' : photoBox(ex)}
      <h2>${esc(ex.name)}</h2>
      ${it.swap ? `<p class="small ss-note">Nur heute statt ${esc(exById(it.swap.exId)?.name || 'der geplanten Übung')} · <a href="#" data-action="swap-back" data-uid="${it.uid}">Zurück</a></p>` : ''}
      ${mate >= 0 ? `<p class="small ss-note">Supersatz mit ${esc(exById(day.items[mate].exId)?.name || '')}</p>` : ''}
      <div class="setdots">${dots}</div>
      ${resting ? `
        <span class="section-label" style="text-align:center;margin-top:18px">Pause</span>
        <div class="timer" id="timer">--</div>
        <div class="progress"><i id="rest-bar" style="width:0%"></i></div>
        <p class="muted" style="text-align:center">${nextInfo}</p>
        <div class="btn-row"><button data-action="rest-add">+30 s</button><button class="primary" data-action="rest-skip">Weiter</button></div>
        ${lastSetHtml(true)}
      ` : session.hold ? holdHtml(it) : session.warm ? warmSetHtml(it, prevWeight) : `
        <div class="facts target">
          <div class="fill"><div class="pl">Satz</div><div class="pv big">${session.set}<span class="unit"> / ${esc(it.sets)}</span></div></div>
          <div><div class="pl">Ziel</div><div class="pv big">${esc(it.reps)}${/\d$/.test(it.reps) ? '<span class="unit"> Wdh.</span>' : ''}</div></div>
          <div><div class="pl">Gewicht</div>${Number(prevWeight) ? `<div class="pv big">${fmt(Number(prevWeight))}<span class="unit"> kg</span></div>` : '<div class="pv">Körper&shy;gewicht</div>'}</div>
        </div>
        ${goalHint(day.goal, ex)}
        ${it.note ? `<p class="muted small">${esc(it.note)}</p>` : ''}
        ${lastTimeHtml(ex.id, upNow(it, prevWeight))}
        <div class="inputs">
          <label class="f"><span>Geschafft (${repsUnit(it.reps)})</span><input id="wo-reps" inputmode="numeric" value="${firstNumber(it.reps)}"></label>
          <label class="f"><span>Gewicht (kg)</span><input id="wo-weight" inputmode="decimal" autocomplete="off" value="${fmt(decimal(prevWeight))}"></label>
        </div>
        ${holdFor(it) ? `<button class="big primary" data-action="hold-start">Timer starten<span class="unit"> · ${esc(holdTxt(it))}</span></button><button style="width:100%;margin-top:8px" data-action="set-done">Satz fertig ohne Timer</button>` : '<button class="big primary" data-action="set-done">Satz fertig</button>'}
        ${siriButton()}
        ${lastSetHtml(!session.restTotal)}
        <div class="btn-row">
          <button data-action="speak" data-id="${ex.id}">Anleitung</button>
          <a class="btn yt" href="${esc(videoLink(ex) || youtubeSearchUrl(ex))}" target="_blank" rel="noopener">Video</a>
        </div>
        <div class="btn-row tight"><button class="ghost" data-action="alts">Gerät fehlt oder besetzt?</button><button class="ghost" data-action="short" data-day="${session.day}">Wenig Zeit?</button></div>`}
    </div>`;
  if (fig) document.getElementById('fig').replaceWith(fig);
  tickRest(); tickHold();
}

// ---------------------------------------------------------------- Haltetimer
// Für Übungen mit Sekunden: 5 Sekunden zum Einrichten, dann herunterzählen, bei „pro Seite“ mit Seitenwechsel. Am Ende zählt der Satz von selbst.
const LEAD = 5, SWITCH = 5;
function holdFor(it) {
  if (repsUnit(it.reps) !== 'Sek.') return null;
  const m = /(\d+)(?:\s*[-–]\s*(\d+))?/.exec(it.reps), secs = Math.min(1800, Number(m?.[2] || m?.[1]) || 0);
  return secs ? { secs, min: m[2] ? Number(m[1]) : 0, sides: /seite|bein|arm/i.test(it.reps) ? 2 : 1 } : null;
}
const holdTxt = it => { const h = holdFor(it); return `${h.sides > 1 ? '2 × ' : ''}${h.secs} s`; };
// Wo der Timer zum Zeitpunkt at steht: { side, left, held, phase: 'lead' | 'hold' | 'switch' | 'end' }
function holdState(h, at = Date.now()) {
  const t = (at - h.start) / 1000, second = h.secs + SWITCH;
  if (t < 0) return { phase: 'lead', side: 1, left: -t, held: 0 };
  if (t < h.secs) return { phase: 'hold', side: 1, left: h.secs - t, held: t };
  if (h.sides === 1 || t >= second + h.secs) return { phase: 'end', side: h.sides, left: 0, held: h.secs };
  if (t < second) return { phase: 'switch', side: 1, left: second - t, held: h.secs };
  return { phase: 'hold', side: 2, left: second + h.secs - t, held: t - second };
}
const holdEnd = h => h.start + (h.sides * h.secs + (h.sides - 1) * SWITCH) * 1000;
// Pieptöne ab Start des Timers: hoch = los, tief = unteres Ziel geschafft, lang = Ende
function holdBeeps(h) {
  return Array.from({ length: h.sides }, (_, i) => LEAD + i * (h.secs + SWITCH)).flatMap(t => [audio.BEEP(t), ...(h.min ? [audio.BEEP(t + h.min, 620)] : []), audio.BEEP(t + h.secs, 990, 0.45)]);
}
function startHold() {
  if (!syncSession()) return renderWorkout();
  const it = todayItems(session.day)[session.idx], h = holdFor(it);
  if (!h || session.hold || session.restEnd) return;
  session.weights[it.uid] = decimal(document.getElementById('wo-weight')?.value ?? session.weights[it.uid] ?? it.weight);
  session.hold = { ...h, start: Date.now() + LEAD * 1000 };
  audio.unlock(); audio.stopSpeaking();
  audio.startRestAudio(LEAD + (holdEnd(session.hold) - session.hold.start) / 1000, holdBeeps(h));
  persistSession(); renderWorkout();
}
function stopHold() { if (session?.hold) { session.hold = null; audio.stopRestAudio(); } }
function holdHtml(it) {
  const h = session.hold;
  return `<span class="section-label" style="text-align:center;margin-top:18px" id="hold-label"></span>
    <div class="timer" id="hold-n">--</div>
    <div class="progress"><i id="hold-bar" style="width:0%"></i></div>
    <p class="muted" style="text-align:center">Satz ${session.set} von ${esc(it.sets)} · ${esc(it.reps)}${h.min ? `<br>Tiefer Ton: ${h.min} s geschafft` : ''}</p>
    <div class="btn-row"><button data-action="hold-stop">Abbrechen</button><button class="primary" data-action="set-done" id="hold-done">Fertig</button></div>
    ${siriButton()}`;
}
let holdSeen = 0; // bis hierhin gepiept (nur ohne Audiodatei nötig)
function tickHold() {
  const h = session?.hold;
  if (!h) return;
  const now = Date.now(), s = holdState(h, now), $ = id => document.getElementById(id);
  if (audio.mixMusic()) {
    const zero = h.start - LEAD * 1000, due = holdBeeps(h).filter(b => zero + b.at * 1000 <= now && zero + b.at * 1000 > Math.max(holdSeen, now - 1000)).at(-1);
    if (due) audio.beep(due.freq, due.dur);
    holdSeen = now;
  }
  if (s.phase === 'end' && now > holdEnd(h) + 500) return setDone(holdEnd(h)); // der Schlusston darf ausklingen
  if (!$('hold-n')) return;
  const left = Math.ceil(s.left);
  $('hold-n').textContent = s.phase === 'hold' ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : s.phase === 'end' ? '0:00' : left;
  $('hold-label').textContent = s.phase === 'lead' ? 'Mach dich bereit' : s.phase === 'switch' ? 'Seite wechseln' : h.sides > 1 ? `Halten · Seite ${s.side} von 2` : 'Halten';
  $('hold-bar').style.width = `${s.phase === 'hold' ? s.held / h.secs * 100 : s.phase === 'end' ? 100 : 0}%`;
  $('hold-done').disabled = s.phase === 'lead';
}

// ---------------------------------------------------------------- Wenig Zeit
function shortModal(dayKey) {
  const { items } = get().days[dayKey], done = session?.day === dayKey && session.repeat ? items.map((_, i) => doneSets(i)) : dayProgress(dayKey).done;
  const full = minutes(items, {}, done), seen = new Set();
  const row = min => {
    const sets = shorten(items, min, done), rest = items.filter((it, i) => sets[it.uid] > (done[i] || 0)), key = JSON.stringify(sets);
    if (seen.has(key)) return ''; // zwei Zeiten, gleiches Ergebnis: die kürzere reicht
    seen.add(key);
    return `<button data-action="short-set" data-day="${dayKey}" data-min="${min}"><span class="d">${min}<span class="unit"> min</span></span><span class="grow small">${rest.map(it => `${sets[it.uid] - (done[items.indexOf(it)] || 0)} × ${esc(exById(it.exId).name)}`).join('<br>')}</span></button>`;
  };
  const rows = [15, 20, 30, 45, 60].filter(m => m < full - 2).map(row).join('');
  openModal('Wie viel Zeit hast du?', `${rows ? `<p class="muted small">Die wichtigsten Übungen bleiben. ${done.some(Boolean) ? 'Alles, was noch offen ist, dauert' : 'Das ganze Training dauert'} etwa ${full} Minuten. Dein Plan ändert sich nicht, morgen steht wieder alles da.</p><div class="btn-list short-list">${rows}</div>` : `<p>Der Rest dauert nur noch etwa ${Math.max(1, full)} Minuten, kürzer geht es kaum.</p>`}
    ${shortSets(dayKey) ? `<button style="width:100%;margin-top:10px" data-action="short-off" data-day="${dayKey}">Doch alles trainieren</button>` : ''}`);
}
function applyShort(dayKey, sets) {
  setShort(dayKey, sets); closeModal();
  if (session?.day === dayKey) { syncSession(); persistSession(); }
  const y = $scroll.scrollTop; render(); $scroll.scrollTo(0, tab === 'workout' ? 0 : y);
}

// Eine Zeile zum Ziel des Tages im Training. Prozente nur bei Grundübungen, für Isolation gilt nur die Reserve
function goalHint(goal, ex) {
  if (!goal || ex.stretch) return '';
  const t = traits(ex), g = GOALS[goal];
  if (t.move === 'core') return '';
  return `<p class="goal-hint small"><b>${g.name}</b> · ${goal === 'pow' ? 'so schnell wie möglich, stopp, sobald du langsamer wirst' : `${t.multi && (goal !== 'max' || t.heavy) ? `${g.load}, ` : ''}${g.reserve}`}</p>`;
}
// Leichter Satz vor den Arbeitssätzen. Wird nicht gespeichert.
function warmSetHtml(it, weight) {
  const list = warmSets(it, Number(weight)), w = list[session.warm - 1];
  return `<div class="facts target"><div class="fill"><div class="pl">Aufwärmsatz</div><div class="pv big">${session.warm}<span class="unit"> / ${list.length}</span></div></div>
      <div><div class="pl">Ziel</div><div class="pv big">${esc(w.reps)}${/\d$/.test(w.reps) ? '<span class="unit"> Wdh.</span>' : ''}</div></div>
      <div><div class="pl">Gewicht</div>${w.weight ? `<div class="pv big">${fmt(w.weight)}<span class="unit"> kg</span></div>` : `<div class="pv">${Number(weight) ? 'ohne' : 'Körper&shy;gewicht'}</div>`}</div></div>
    <p class="muted small">Locker und sauber, das zählt noch nicht mit. Danach kommen ${it.sets} ${it.sets === 1 ? 'Satz' : 'Sätze'} mit ${weightTxt(weight)}.</p>
    <button class="big primary" data-action="set-done">Aufwärmsatz fertig</button>
    <button style="width:100%;margin-top:8px" data-action="warm-skip">Aufwärmsätze überspringen</button>
    <div class="btn-row tight"><button class="ghost" data-action="alts">Gerät fehlt oder besetzt?</button><button class="ghost" data-action="short" data-day="${session.day}">Wenig Zeit?</button></div>
    ${siriButton()}`;
}
// Steigerung anbieten, solange noch kein Satz gemacht ist
const upNow = (it, weight) => (session.set > 1 || session.repeat ? null : suggestion({ ...it, weight }, get().days[session.day].goal));
// Was beim letzten Training dieser Übung geschafft wurde. „Übernehmen“ trägt den gleichen Satz von damals ein.
function lastTimeHtml(exId, up) {
  const last = store.lastTime(exId);
  if (!last) return '';
  const same = last.sets[Math.min(session.set, last.sets.length) - 1];
  const felt = effort(last.sets), hint = up ? `${felt === 'easy' ? 'War leicht' : 'Alles geschafft'}, heute <b class="up">${esc(upTxt(up))}</b>?` : felt === 'hard' ? 'War hart, bleib heute dabei' : '';
  return `<div class="last-time ${up ? 'up-box' : ''}"><div class="grow" data-action="history" data-id="${exId}"><span class="pl">Letztes Mal · ${dateDe(last.date)}</span>${last.sets.map(l => `<span class="${l === same ? 'cur' : ''}">${esc(setTxt(l))}</span>`).join(' ')}${hint && `<br>${hint}`}</div>
    ${up ? `<button data-action="up-take" data-w="${up.weight || ''}" data-r="${esc(up.reps || '')}">Steigern</button>` : `<button data-action="take-last" data-id="${same.id}">Übernehmen</button>`}</div>`;
}
// Zuletzt abgehakter Satz dieses Trainings, zum Korrigieren oder Zurücknehmen
let finished = null; // eben beendetes Training, falls der letzte Satz ein Versehen war
function lastSet() {
  const s = session || finished, l = get().log.at(-1);
  return s && l && l.day === s.day && setsToday().includes(l) ? l : null;
}
// Wie schwer war's? Freiwillig: Ohne Antippen läuft alles von selbst weiter. Nochmal antippen nimmt die Antwort zurück.
const feelRow = l => (exById(l.exId)?.stretch ? '' : `<div class="feel" data-id="${l.id}"><span class="small muted">Wie schwer war's?</span>${Object.entries(FEEL).map(([n, t]) => `<button data-action="feel" data-id="${l.id}" data-v="${n}" class="${l.feel === +n ? 'on' : ''}" aria-pressed="${l.feel === +n}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>`);
function lastSetHtml(ask) {
  const l = lastSet();
  if (!l) return '';
  return `${ask ? feelRow(l) : ''}<div class="last-set"><span class="grow">Zuletzt: ${esc(exById(l.exId)?.name || '')}, Satz&nbsp;${esc(l.set)}<br><b>${esc(setTxt(l))}</b></span>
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
        <div class="hist-sets">${d.sets.map(l => `<button data-action="edit-set" data-id="${l.id}" data-back="1">${esc(setTxt(l))}${l.feel ? ` <span class="muted">${FEEL[l.feel]}</span>` : ''}</button>`).join('')}</div></div>`;
    }).join('')}` : '<p class="empty">Noch keine Sätze.</p>'}`);
}
function editSetModal(id, back) {
  const l = get().log.find(x => x.id === id);
  if (!l) return;
  openModal('Satz ändern', `<div class="lead">${esc(exById(l.exId)?.name || 'Übung')}</div><p class="muted small">${dateDe(l.date)} · Satz ${esc(l.set)}</p>
    <div class="inputs"><label class="f"><span>Geschafft (${esc(l.unit || 'Wdh.')})</span><input id="e-reps" inputmode="numeric" autocomplete="off" value="${esc(l.reps)}"></label>
      <label class="f"><span>Gewicht (kg)</span><input id="e-weight" inputmode="decimal" autocomplete="off" value="${fmt(Number(l.weight))}"></label></div>
    ${feelRow(l)}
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
  if (session?.counts?.[l.uid]) session.counts[l.uid]--;
  if (session?.day !== l.day) return;
  const items = todayItems(session.day), i = items.findIndex(it => it.uid === l.uid && it.exId === l.exId);
  if (i < 0 || (!wasLast && (i !== session.idx || session.repeat))) return;
  audio.stopRestAudio(); audio.stopSpeaking();
  session.restEnd = 0;
  openExercise(i);
  session.warm = 0; // die Aufwärmsätze sind da längst vorbei
  if (wasLast) session.set = Math.min(l.set, Number(items[i].sets));
  persistSession();
}

// Setzt beim nächsten offenen Satz von heute fort. restart = bewusst von vorne.
async function startWorkout(dayKey, restart = false) {
  finished = null;
  audio.unlock(); // im Tap-Handler, damit iOS Audio erlaubt
  if (restart || session?.day !== dayKey) {
    const p = dayProgress(dayKey);
    const items = todayItems(dayKey);
    session = { day: dayKey, idx: 0, set: 1, restEnd: 0, restTotal: 0, weights: {}, counts: {}, warmed: {}, readyAt: Date.now(), repeat: restart || p.sets >= p.total };
    if ((!p.sets || session.repeat) && get().days[dayKey].warmup.some(exById)) session.prep = []; // abgehakte Aufwärmübungen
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
  const texts = workoutTexts(dayKey); // vor announce(), das die Anleitung schon als gehört vermerkt
  if (!session.restEnd && !session.prep) announce(true);
  audio.prefetchSpeech(texts); // restliche Ansagen im Hintergrund vorbereiten, ohne das Ende der ersten abzuwarten
}

// Alle Ansagen eines Trainingstags (für das Vorab-Erzeugen der Gemini-Stimme).
function workoutTexts(dayKey) {
  const out = [];
  const items = todayItems(dayKey);
  for (const [i, it] of items.entries()) {
    const ex = exById(it.exId);
    if (!ex) continue;
    out.push(newExerciseText(it)); // nur die Fassung, die heute auch drankommt: spart Kontingent
    const pair = partner(items, i) >= 0;
    if (pair) out.push(`${ex.name}.`);
    if (it.warm) out.push(setText(1, it));
    for (let n = 2; n <= Number(it.sets) && !pair; n++) out.push(setText(n, it));
  }
  out.push(DONE_TEXT);
  return out;
}
const DONE_TEXT = 'Training geschafft. Stark!';
const guideDue = ex => get().settings.audioIntro && !(get().spoken[today()] || []).includes(ex.id);
function newExerciseText(it) {
  const ex = exById(it.exId);
  return exerciseText(ex, it, Number(session?.weights[it.uid] ?? it.weight), guideDue(ex));
}
// Die Ansage nach der Pause, mit dem gerade benutzten Gewicht: wird während der Pause erzeugt und kommt dann sofort.
function upcomingText() {
  const items = todayItems(session.day), i = nextStep();
  if (i < 0) return DONE_TEXT;
  if (i === session.idx) return setText(session.set + 1, items[i]);
  return partner(items, i) >= 0 && doneSets(i) ? `${exById(items[i].exId).name}.` : newExerciseText(items[i]);
}
// Erste Ansage von heute schon beim Öffnen des Trainings-Reiters holen, bevor auf den Tag getippt wird.
function prefetchFirst() {
  const day = todayKey();
  if (dayProgress(day).sets) return;
  const it = todayItems(day).find(x => exById(x.exId) && Number(x.sets));
  if (it) audio.prefetchSpeech([newExerciseText(it)]);
}

// Nächste Übung nach idx, die heute noch offene Sätze hat (-1 = keine mehr).
function nextOpen(idx) {
  const items = todayItems(session.day);
  const { done } = dayProgress(session.day);
  return items.findIndex((it, i) => i > idx && exById(it.exId) && Number(it.sets) && (session.repeat || done[i] < Number(it.sets)));
}
// Heute (beim Wiederholen: in diesem Durchgang) erledigte Sätze einer Übung
function doneSets(idx) {
  return session.repeat ? session.counts?.[todayItems(session.day)[idx].uid] || 0 : dayProgress(session.day).done[idx];
}
// Was nach einem Satz der laufenden Übung kommt: gleiche Übung, Partner im Supersatz, nächste offene Übung oder -1.
function nextStep() {
  const items = todayItems(session.day), i = session.idx, j = partner(items, i);
  if (j >= 0 && exById(items[j].exId)) {
    const open = [i, j].filter(k => doneSets(k) < Number(items[k].sets)).sort((a, b) => doneSets(a) - doneSets(b) || a - b);
    if (open.length) return open[0];
  }
  return session.set < Number(items[i].sets) ? i : nextOpen(Math.max(i, j));
}
// Zur Übung wechseln, beim ersten offenen Satz (ist sie schon fertig: Satz 1).
function openExercise(idx) {
  const it = todayItems(session.day)[idx];
  stopHold();
  if (session.repeat && doneSets(idx) >= Number(it.sets)) session.counts[it.uid] = 0;
  const n = doneSets(idx);
  session.warm = !n && it.warm && !session.warmed?.[it.uid] ? 1 : 0;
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
  if (partner(day.items, session.idx) >= 0 && doneSets(session.idx)) return audio.speak(`${ex.name}.`); // Wechsel im Supersatz: nur der Name
  const text = newExerciseText(it), d = today();
  if (guideDue(ex)) update(st => { st.spoken = { [d]: [...(st.spoken[d] || []), ex.id] }; });
  await audio.speak(text);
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
  if (session.prep) { // per Siri: die nächste Aufwärmübung abhaken
    const next = day.warmup.find(id => exById(id) && !session.prep.includes(id));
    if (!next) return endPrep();
    session.prep.push(next); session.readyAt = Date.now(); persistSession(); return renderWorkout();
  }
  const it = day.items[session.idx];
  if (session.warm) return warmDone(session.warm >= it.warm);
  // Haltetimer: gezählt wird, was bis dahin gehalten wurde. Vor dem Start gibt es nichts zu zählen
  const held = session.hold && Math.round(holdState(session.hold, at).held);
  if (held === 0) return;
  const auto = session.hold && at >= holdEnd(session.hold);
  if (auto) session.hold = null; else stopHold();
  const reps = held ? String(held) : document.getElementById('wo-reps')?.value ?? firstNumber(it.reps);
  const field = !held && document.getElementById('wo-weight');
  const weight = field ? decimal(field.value) : Number(session.weights[it.uid] ?? it.weight);
  session.weights[it.uid] = weight;
  update(s => s.log.push({ id: uid(), date: today(), day: session.day, uid: it.uid, exId: it.exId, set: session.set, reps, weight, ...(repsUnit(it.reps) !== 'Wdh.' && { unit: repsUnit(it.reps) }) }));
  session.counts = { ...session.counts, [it.uid]: (session.counts?.[it.uid] || 0) + 1 };
  const next = nextStep();
  if (next < 0) return finishWorkout();
  // Im Supersatz geht es ohne Pause zum Partner, solange der in dieser Runde noch dran ist. 0 = ohne Pause weiter
  const sameRound = next !== session.idx && next === partner(day.items, session.idx) && doneSets(next) < doneSets(session.idx);
  session.restTotal = sameRound ? 0 : Number(it.rest) || 0;
  session.restEnd = at + session.restTotal * 1000;
  if (session.restEnd > Date.now()) audio.startRestAudio(Math.ceil((session.restEnd - Date.now()) / 1000));
  audio.prefetchSpeech([upcomingText()]);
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
  const i = nextStep();
  if (i < 0) return finishWorkout();
  if (i !== session.idx) {
    openExercise(i); session.readyAt = readyAt; persistSession(); renderWorkout(); announce(true);
  } else { session.set++; session.readyAt = readyAt; persistSession(); renderWorkout(); announce(false); }
}

function warmDone(all) {
  const it = todayItems(session.day)[session.idx];
  if (all) { session.warm = 0; session.warmed = { ...session.warmed, [it.uid]: true }; } else session.warm++;
  session.readyAt = Date.now();
  persistSession(); renderWorkout();
  if (all) announce(false);
}
function endPrep() {
  session.prep = null; session.readyAt = Date.now();
  persistSession(); renderWorkout(); $scroll.scrollTo(0, 0); announce(true);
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
setInterval(() => { tickRest(); tickHold(); }, 250); // auch in anderen Reitern, sonst fehlen Piepton und Ansage am Pausenende
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && session) { audio.keepAwake(true); tickRest(); tickHold(); }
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
  if (session.restEnd || at + 2000 < session.readyAt || (session.hold && at < session.hold.start + 1000)) return;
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
  audio.speak(DONE_TEXT);
  finishView();
}
function finishView() {
  const day = get().days[finished.day], n = setsToday().length;
  $meta.textContent = headerMeta();
  $view.innerHTML = `<div class="empty"><span class="section-label">Training geschafft</span><div class="done-n">${n}</div><div class="label dim" style="margin:6px 0 18px">Sätze heute</div><h2 style="margin:0 0 18px">${esc(day.title)}</h2>
    <button class="primary big" data-action="go" data-tab="plan">Zum Plan</button><button style="width:100%;margin-top:8px" data-action="rev-on">Wochenrückblick</button></div>${lastSetHtml(true)}`;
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
      : 'Für den Chat mit Claude brauchst du einen Anthropic-API-Schlüssel (console.anthropic.com → API Keys).'} Er wird nur auf diesem Gerät gespeichert.<br><button class="primary" style="margin-top:10px" data-action="settings" data-sec="set-key">Schlüssel eintragen</button></div>` : ''}
    ${hasMsgs && !chatBusy ? '<button class="ghost small muted chat-clear" data-action="chat-clear">Verlauf löschen</button>' : ''}
    ${noKey && !hasMsgs ? '<p class="muted small">Mit Schlüssel beantwortet der Coach Fragen zu deinem Plan, schlägt einen neuen vor, legt Übungen mit Anleitung an und trägt Sport ein. Alles andere in der App geht auch ohne.</p>' : ''}
    ${hasMsgs || noKey ? '' : `<button style="width:100%;margin-bottom:12px" data-action="profile">Über dich: Ziele und Angaben für den Coach</button><span class="section-label">Frag zum Beispiel</span><div class="quick">
      <button data-action="quick" data-q="Lass uns gemeinsam die nächste Woche planen.">Nächste Woche planen</button>
      <button data-action="quick" data-q="Macht mein Plan Sinn? Was würdest du verbessern?">Macht mein Plan Sinn?</button>
      <button data-action="quick" data-q="Welche Übungen fehlen mir für einen guten Ganzkörperausgleich? Schlag mir einen verbesserten Plan vor.">Was fehlt mir?</button>
      <button data-action="quick" data-q="Wie sollte ich Gewicht und Wiederholungen in den nächsten Wochen steigern?">Wie steigern?</button>
      <button data-action="quick" data-q="Ich habe nur 45 Minuten pro Training. Passt das so?">Nur 45 Minuten</button>
    </div>`}
    <div class="chat">${bubbles.join('')}</div>
    ${chatError || open ? `<div class="card warn small" id="chat-err" style="margin-top:10px"><b>${chatError ? 'Fehler' : 'Keine Antwort erhalten'}</b><br>${esc(chatError || 'Die letzte Anfrage wurde unterbrochen.')}
      ${open === 'tools' ? '<br><span class="muted">Was oben als erledigt steht, ist gespeichert.</span>' : ''}
      ${open ? '<div class="btn-row" style="margin-top:10px"><button data-action="chat-discard">Verwerfen</button><button class="primary" data-action="chat-retry">Nochmal versuchen</button></div>' : ''}</div>` : ''}
    ${pendingProposal ? `<div class="card proposal" style="margin-top:12px"><span class="section-label">Planvorschlag · ${weekRange(pendingProposal.start)}</span><p class="small">${esc(pendingProposal.summary || '')}</p>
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
  const end = () => { if (tab === 'chat' && !document.body.classList.contains('modal-open')) $scroll.scrollTo(0, $scroll.scrollHeight); };
  end(); requestAnimationFrame(end);
}
const chatAtEnd = () => $scroll.clientHeight + $scroll.scrollTop > $scroll.scrollHeight - 120;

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
// Die angesehene Woche gemeinsam mit dem Coach planen. Ohne Schlüssel oder mitten in einer Antwort steht die Nachricht zum Abschicken bereit.
function planWithCoach() {
  const msg = `Lass uns gemeinsam die Woche ${weekRange(store.weekStart())} planen (${lower(weekName(store.week()))}).`, ready = chat.hasKey() && !chatBusy && !voiceState;
  if (!ready) chatDraft = msg;
  go('chat');
  if (ready) sendChat(msg);
}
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
function settingsModal(sec) {
  const s = get();
  openModal('Einstellungen', `
    <p class="muted small">Änderungen gelten sofort.</p>
    <h3>Training und Ton</h3>
    <label class="toggle"><input type="checkbox" id="s-mix" ${s.settings.bgTimer ? '' : 'checked'}> Musik (z. B. Spotify) weiterlaufen lassen</label>
    <p class="muted small">An: Deine Musik läuft weiter, Ansagen kommen darüber. Der Pausen-Timer piept dann nur bei offenem Bildschirm.<br>Aus: Der Pausen-Timer piept auch bei gesperrtem ${DEVICE}, kann aber deine Musik anhalten.</p>
    <label class="toggle"><input type="checkbox" id="s-wake" ${s.settings.wakeLock ? 'checked' : ''}> Bildschirm während des Trainings anlassen</label>
    <label class="toggle"><input type="checkbox" id="s-intro" ${s.settings.audioIntro ? 'checked' : ''}> Anleitung beim ersten Satz einer Übung am Tag vorlesen</label>
    <label class="f"><span>Stimme</span><select id="s-gvoice">${audio.GEMINI_VOICES.map(([k, l]) => `<option value="${k}" ${k === (s.settings.geminiVoice || 'Kore') ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f"><span>Sprechtempo</span><select id="s-rate">${audio.SPEECH_RATES.map(r => `<option value="${r}" ${r === (s.settings.speechRate || 1) ? 'selected' : ''}>${r === 1 ? 'Normal' : `${String(r).replace('.', ',')}× so schnell`}</option>`).join('')}</select></label>
    <p class="muted small">Die Ansagen macht Gemini mit deinem Schlüssel (unten bei Coach). Jede wird einmal erzeugt und dann gespeichert, beim ersten Mal brauchst du Internet. Ohne Schlüssel oder bei leerem Kontingent bleiben sie stumm, der Piepton kommt trotzdem. <span id="tts-err"></span></p>
    <button style="width:100%" data-action="test-voice">Stimme testen</button>

    ${IOS ? `<h3>Satz per Siri abschließen</h3>
    <p class="muted small">„Hey Siri, Satz fertig“ hakt den Satz ab, ohne dass du das iPhone anfasst.</p>
    <button style="width:100%" data-action="siri">${s.settings.siriOn ? 'Eingerichtet · Anleitung und Test' : 'Einrichten'}</button>` : ''}

    <h3>3D-Modell</h3>
    <label class="toggle"><input type="checkbox" id="s-levers" ${s.settings.levers ? 'checked' : ''}> Hebel und Widerstandskurve anzeigen</label>
    <p class="muted small">Bei Übungen mit klarem Hebel zeigt das 3D-Modell Lastarm, Kraftarm und die Widerstandskurve: wo die Übung schwer ist und wo leicht. Unter dem Modell kannst du das jederzeit aus- und einblenden. Bei Dehnungen, Sprüngen und Übungen mit Schwung gibt es keine Hebel.</p>
    <label class="toggle"><input type="checkbox" id="s-levernums" ${s.settings.leverNums ? 'checked' : ''}> Dazu Längen und Nm anzeigen</label>
    <p class="muted small">Nur Richtwerte: Sie hängen von Körperbau und Gewicht ab und sind bei jedem anders.</p>

    <h3 id="set-key">Coach</h3>
    <label class="f"><span>Gemini-Schlüssel (kostenlos)</span><input id="s-gkey" class="secret" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" value="${esc(s.settings.geminiKey)}" placeholder="AIza…"></label>
    <p class="muted small">Gibt es unter <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com</a> → „Get API key" → „Create API key". Er bleibt auf diesem Gerät. Im kostenlosen Kontingent darf Google die Chats zur Verbesserung seiner Modelle verwenden.</p>
    <button style="width:100%" data-action="test-gemini">Verbindung testen</button> <p id="gtest" class="small"></p>

    <h3>Über dich</h3>
    <p class="muted small">${esc(profileSummary())}</p>
    <button style="width:100%" data-action="profile">Ziele, Training und Körper angeben</button>

    <h3 id="set-backup">Sicherung</h3>
    <p class="muted small">Plan, Favoriten, eigene Übungen, Videos, Verlauf und Chat liegen nur auf diesem Gerät. ${s.settings.lastBackup ? `Letzte Sicherung: <b>${new Date(s.settings.lastBackup).toLocaleDateString('de-DE')}</b>.` : '<b>Noch keine Sicherung.</b>'}</p>
    <label class="toggle"><input type="checkbox" id="b-keys"> API-Schlüssel mitsichern (Datei dann nicht weitergeben)</label>
    <div class="btn-row">
      <button data-action="export">Sichern</button>
      <label class="btn">Wiederherstellen<input type="file" id="import" accept=".json,application/json,text/plain" hidden></label>
    </div>
    <p class="muted small">${IOS ? '„Sichern“ öffnet das Teilen-Menü: dort „In Dateien sichern“ (Save to Files) wählen, z. B. in iCloud Drive.' : '„Sichern“ öffnet das Teilen-Menü oder lädt eine Datei herunter. Leg sie am besten in deine Cloud.'} Zum Wiederherstellen die Datei dort auswählen.</p>

    <h3>App</h3>
    <div class="row"><span class="grow">Version <b>${APP_VERSION}</b> <span id="ver-remote" class="muted small"></span></span>
    <button data-action="force-reload">Neu laden</button></div>
    <div id="offline-box">${offlineHtml()}</div>

    <details><summary>Erweitert</summary>
    <h3>KI-Anbieter</h3>
    <label class="f"><span>Anbieter für den Coach</span><select id="s-prov">
      <option value="gemini" ${s.settings.provider === 'gemini' ? 'selected' : ''}>Google Gemini (kostenloses Kontingent)</option>
      <option value="claude" ${s.settings.provider === 'claude' ? 'selected' : ''}>Anthropic Claude</option></select></label>
    <label class="f"><span>Gemini-Modell</span><input id="s-gmodel" list="gmodels" value="${esc(s.settings.geminiModel)}"><datalist id="gmodels"></datalist></label>
    <button style="width:100%" data-action="check-quota">Gemini-Kontingent prüfen</button>
    <div id="gquota" class="small" aria-live="polite">${quotaPauseText()}</div>
    <label class="f"><span>Anthropic API-Schlüssel (für Claude)</span><input id="s-key" class="secret" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" value="${esc(s.settings.apiKey)}" placeholder="sk-ant-…"></label>

    <h3>Videoausschnitte</h3>
    <div id="clips-box">${clipsHtml()}</div>

    <h3>Eigene Übungen an Claude schicken</h3>
    ${shareHtml()}

    <h3>3D-Modelle</h3>
    ${no3d().length ? `<p class="muted small">${no3d().length === 1 ? 'Eine eigene Übung hat' : `${no3d().length} eigene Übungen haben`} noch kein 3D-Modell. Kopiere die Liste und schick sie an Claude.</p>
    <button style="width:100%" data-action="copy-no3d">Übungen ohne 3D-Modell kopieren (${no3d().length})</button>` : '<p class="muted small">Alle deine Übungen haben ein 3D-Modell.</p>'}

    <h3>Zurücksetzen</h3>
    <button style="width:100%" data-action="welcome">Begrüßung nochmal zeigen</button>
    <button class="danger" style="width:100%;margin-top:8px" data-action="reset">Alles löschen</button>
    </details>
`);
  if (sec) document.getElementById(sec)?.scrollIntoView();
  remoteVersion().then(v => { const el = document.getElementById('ver-remote'); if (el && v) el.textContent = v === APP_VERSION ? '(aktuell)' : `(neu verfügbar: ${v})`; });
  for (const id of ['s-intro', 's-mix', 's-wake', 's-levers', 's-levernums', 's-gvoice', 's-rate', 's-gkey', 's-key', 's-gmodel', 's-prov'])
    document.getElementById(id).addEventListener('change', () => { saveSettings(); render(); toast('Gespeichert'); });
  for (const id of ['s-gvoice', 's-rate']) document.getElementById(id).addEventListener('change', () => document.querySelector('[data-action="test-voice"]').click());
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
  $modal.querySelector('.week-pick .on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); // acht Wochen passen nicht nebeneinander
  // Android: Die Zurück-Taste schließt das Fenster statt die App (CloseWatcher kennt nur Chrome, iOS braucht es nicht)
  if ('CloseWatcher' in window && !closer) { closer = new CloseWatcher(); closer.onclose = () => { closer = null; closeModal(); }; }
  if (mobileModal()) {
    if (!document.body.classList.contains('modal-open')) { modalReturnY = $scroll.scrollTop; document.body.classList.add('modal-open'); }
    $scroll.scrollTo(0, 0);
  } else $scroll.style.overflow = 'hidden';
}
let closer = null;
function closeModal() {
  closer?.destroy(); closer = null;
  mediaView.id = null;
  const was = document.body.classList.contains('modal-open');
  $modal.innerHTML = ''; $scroll.style.overflow = ''; document.body.classList.remove('modal-open');
  siri.stop(); siriSync();
  if (was && mobileModal()) $scroll.scrollTo(0, modalReturnY);
}
let modalReturnY = 0;
// Scrollposition im offenen Fenster lesen (ohne Argument) oder setzen.
function modalScroll(y) {
  const m = $modal.querySelector('.modal');
  if (y == null) return mobileModal() ? $scroll.scrollTop : (m?.scrollTop || 0);
  if (mobileModal()) $scroll.scrollTo(0, y); else if (m) m.scrollTop = y;
}
const mobileModal = () => !matchMedia('(min-width: 800px)').matches;

// ---------------------------------------------------------------- Events
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.action === 'day-title') update(() => { store.weekDays()[t.dataset.day].title = t.value || 'Training'; });
});

// Haptik bei jedem Tipp, und eine schwebende Taste, um eine laufende Ansage abzubrechen.
installHaptics();


// Höhe der fixierten Kopfzeile messen, damit der Inhalt direkt darunter beginnt.
{ const hdr = document.querySelector('header.top'); const nav = document.querySelector('nav.tabs'); // Höhe 0 = gerade ausgeblendet (Fenster offen), alten Wert behalten
  const setH = () => { for (const [k, el] of [['--hdr-h', hdr], ['--nav-h', nav]]) if (el.offsetHeight) document.body.style.setProperty(k, el.offsetHeight + 'px'); };
  setH(); const ro = new ResizeObserver(setH); ro.observe(hdr); ro.observe(nav); }

// iOS schiebt für die Tastatur das ganze Dokument hoch und manchmal nicht zurück. Es scrollt sonst nie, also zurück auf 0.
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches('input, textarea, select') && $scroll !== document.scrollingElement && window.scrollY) window.scrollTo(0, 0); }, 120));

// Sichtbares Drück-Feedback: Element kurz einfärben, auch nach dem Loslassen noch einen Moment.
document.addEventListener('pointerdown', e => {
  const el = e.target.closest?.('button, .btn, .lib-item, .ex-row');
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
    case 'settings': settingsModal(d.sec); break;
    case 'news': newsModal(); break;
    case 'plans': plansModal(); break;
    case 'welcome': welcomeModal(); break;
    case 'profile': profileModal(); break;
    case 'fold': store.fold([d.day], !store.isFolded(d.day)); renderPlan(); $view.querySelector(`.fold[data-day="${d.day}"]`)?.focus({ preventScroll: true }); break;
    case 'fold-all': { const k = filledDays(); store.fold(k, !k.every(store.isFolded)); renderPlan(); break; }
    case 'week': store.setWeek(d.n); render(); $scroll.scrollTo(0, 0); break;
    case 'pick-week': store.setWeek(d.n); if (d.kindOf === 'sport') sportDayModal(d.id); else addFromDetailModal(d.id); break;
    case 'copy-week': store.copyWeek(); render(); toast('Angelegt. Jetzt kannst du die Woche anpassen.'); break;
    case 'plan-coach': planWithCoach(); break;
    case 'day-more': dayMoreModal(d.day); break;
    case 'program': programModal(); break;
    case 'prog-start': store.startProgram('Mein Plan', false, store.weekStart()); render(); $scroll.scrollTo(0, 0); toast('Läuft jetzt 8 Wochen'); break;
    case 'prog-again': store.startProgram(get().program.name, false, store.weekStart(0)); render(); toast('Wieder Woche 1 von 8'); break;
    case 'prog-end': store.endProgram(); closeModal(); render(); toast('Programm beendet'); break;
    case 'goal': {
      const day = store.weekDays()[d.day], g = d.goal;
      if (day.goal === g) { goalInfoModal(d.day); break; }
      if (g !== 'own' && !goalOk(day, g)) { toast('Maximalkraft braucht Gewichte'); break; }
      if ($modal.firstChild) closeModal();
      changeDay(d.day, g === 'own' ? 'Deine Werte sind zurück' : `Ziel: ${GOALS[g].name}`, day => setGoal(day, g, store.easyWeek()));
      break;
    }
    case 'goal-info': goalInfoModal(d.day); break;
    case 'w-no': update(() => { store.weekDays()[d.day].askW = undefined; }); { const y = $scroll.scrollTop; render(); $scroll.scrollTo(0, y); } break;
    case 'w-take': changeDay(d.day, 'Gewichte übernommen', day => { for (const h of weightHints(day)) { day.items.find(it => it.uid === h.uid).weight = h.to; if (session && !store.week()) delete session.weights[h.uid]; } day.askW = undefined; }); break;
    case 'boom': changeDay(d.day, 'Explosive Varianten eingesetzt', day => { for (const b of explosiveSwaps(day)) { const it = day.items.find(x => x.uid === b.uid); it.plain = { exId: it.exId, weight: it.weight }; it.exId = b.to; it.weight = startWeight(exById(b.to)); } day.items = sortItems(day.items); }); break;
    case 'sort-day': closeModal(); changeDay(d.day, 'Nach den Regeln sortiert', day => { day.items = sortItems(day.items); }); break;
    case 'move-day': moveDayModal(d.day, +d.n); break;
    case 'move-to': moveDay(d.day, d.to, +d.n); break;
    case 'clear-day': clearDay(d.day); break;
    case 'plan-show': { const p = PLANS.find(p => p.id === d.id); planPreview({ name: p.name, about: p.about, plan: p, goal: DEFAULT_GOAL, days: planDays(p) }); break; }
    case 'plan-goal': { const { plan } = offeredPlan, days = planDays(plan, d.goal); if (!goalOk(Object.values(days).find(x => x.items.length), d.goal)) { toast('Maximalkraft braucht Gewichte'); break; } const y = modalScroll(); planPreview({ ...offeredPlan, goal: d.goal, days }); modalScroll(y); break; }
    case 'plan-open': { const code = planlink.planCode(v('plan-link')); if (code) openPlanLink(code); else toast('Das ist kein Plan-Link'); break; }
    case 'plan-copy': { const t = `${location.origin}${location.pathname}#plan=${offeredPlan.link}`; navigator.clipboard.writeText(t).then(() => toast('Link kopiert'), () => prompt('Link kopieren:', t)); break; }
    case 'plan-take': {
      if (session && !confirm('Das laufende Training wird beendet. Deine Sätze bleiben gespeichert. Plan übernehmen?')) break;
      if (session) endSession();
      const p = offeredPlan; offeredPlan = null;
      if (p.custom?.length) update(s => { s.custom.push(...p.custom.filter(ex => !s.custom.some(x => x.id === ex.id))); });
      setPlan(p.plan ? planDays(p.plan, p.goal, true) : p.days, `Neuer Plan: ${p.name}`, store.weekStart(), { name: p.plan ? p.name : 'Mein Plan', ease: !!p.plan && !p.plan.body && !p.plan.noGoal }); // die ersten zwei Wochen etwas leichter
      closeModal(); go('plan'); toast('Plan übernommen, Woche 1 von 8');
      break;
    }
    case 'undo-plan': if (session) break; store.undoPlan(); render(); toast('Vorheriger Plan ist zurück'); break;
    case 'undo-plan-ok': update(s => { s.undoPlan = null; }); render(); break;
    case 'share-plan': sharePlanModal(); break;
    case 'share-plan-go': sharePlan(c('pl-own')); break;
    case 'install': installPrompt?.prompt(); installPrompt = null; el.hidden = true; break;
    case 'welcome-done': update(s => { s.settings.welcomed = true; }); if (!get().settings.lastBackup) store.backupLater(); // nicht gleich am ersten Tag erinnern
      closeModal(); render(); if (d.next === 'plans') plansModal(); if (d.next === 'profile') profileModal('plans', 'Weiter zu den Startplänen'); if (d.next === 'restore') settingsModal('set-backup'); break;
    case 'warmup-add': case 'warmup-new': setWarmup(d.day, day => suggestWarmup(day)); if (a === 'warmup-add') toast(`Aufwärmen passend zum ${sportOnly(store.weekDays()[d.day]) ? 'Sport' : 'Tag'} hinzugefügt`); else warmupModal(d.day); break;
    case 'warmup': warmupModal(d.day); break;
    case 'warmup-more': { const n = store.weekDays()[d.day].warmup.length; setWarmup(d.day, day => [...day.warmup, ...suggestWarmup(day, 1, day.warmup)]); if (store.weekDays()[d.day].warmup.length === n) toast('Mehr passende Übungen gibt es nicht'); { const y = modalScroll(); warmupModal(d.day); modalScroll(y); } break; }
    case 'warmup-swap': {
      const seen = (swapped[d.day] ||= []); seen.push(d.id);
      const day = store.weekDays()[d.day], rest = day.warmup.filter(id => id !== d.id);
      let [neu] = suggestWarmup(day, 1, rest, seen);
      if (!neu) { swapped[d.day] = [d.id]; [neu] = suggestWarmup(day, 1, rest, [d.id]); } // einmal durch: von vorne
      if (neu) setWarmup(d.day, day => day.warmup.map(id => (id === d.id ? neu : id)));
      const y = modalScroll(); warmupModal(d.day); modalScroll(y);
      break;
    }
    case 'warmup-del': { setWarmup(d.day, day => day.warmup.filter(id => id !== d.id)); if (!store.weekDays()[d.day].warmup.length) { closeModal(); break; } const y = modalScroll(); warmupModal(d.day); modalScroll(y); break; }
    case 'warmup-clear': setWarmup(d.day, () => []); closeModal(); break;
    case 'prep-tick': { const p = session?.prep; if (!p) break; if (p.includes(d.id)) p.splice(p.indexOf(d.id), 1); else p.push(d.id); persistSession(); const y = $scroll.scrollTop; renderWorkout(); $scroll.scrollTo(0, y); break; }
    case 'prep-done': audio.unlock(); if (session) endPrep(); break;
    case 'warm-skip': if (session?.warm) warmDone(true); break;
    case 'up-form': if (d.w) document.getElementById('f-weight').value = fmt(+d.w); else document.getElementById('f-reps').value = d.r; toast('Eingetragen. Mit „Speichern“ übernehmen.'); break;
    case 'up-take': {
      if (!syncSession()) { renderWorkout(); break; }
      update(s => { const it = s.days[session.day].items[session.idx]; if (d.w) it.weight = +d.w; else it.reps = d.r; });
      if (d.w) session.weights[session.uid] = +d.w;
      persistSession(); { const y = $scroll.scrollTop; renderWorkout(); $scroll.scrollTo(0, y); } toast('Gesteigert, auch im Plan');
      break;
    }
    case 'rev-on': reviewDay = today(); go('balance'); break;
    case 'rev-off': reviewDay = ''; render(); break;
    case 'rev-day': case 'rev-month': { reviewDay = d.date || shiftMonth(reviewDay, +d.n); if (reviewDay > today()) reviewDay = today(); const y = $scroll.scrollTop; render(); $scroll.scrollTo(0, y); break; }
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
      if (d.swap) update(s => { const it = store.weekDays()[d.day].items.find(x => x.uid === d.swap); swapPlanned(store.weekDays()[d.day], it, d.id); });
      else addToDay(d.day, d.id);
      closeModal(); { const y = $scroll.scrollTop; if (tab !== 'library') render(); $scroll.scrollTo(0, y); } // die Übungsliste bleibt, wie sie ist
      const start = store.weekStart(), text = `${exById(d.id).name} · ${DAYS.find(x => x.key === d.day).name}`, added = store.weekDays()[d.day].items.at(-1).uid;
      if (d.swap) toast(text);
      else undoToast(text, () => {
        update(() => { const day = store.weekDays(start)[d.day]; day.items = day.items.filter(x => x.uid !== added); if (!day.items.length) day.title = 'Ruhetag'; });
        if (tab !== 'library') render();
      });
      break;
    }
    case 'save-item': update(s => {
      const it = store.weekDays()[d.day].items.find(x => x.uid === d.uid);
      const sets = Math.min(30, Math.max(1, parseInt(document.getElementById('f-sets').value) || 1));
      if (sets !== Number(it.sets)) delete it.ease; // selbst gewählt: bleibt auch nach den Einstiegswochen
      it.sets = sets;
      it.reps = document.getElementById('f-reps').value || '10';
      it.weight = decimal(document.getElementById('f-weight').value);
      it.rest = Math.min(3600, Math.max(0, parseInt(document.getElementById('f-rest').value) || 0));
      it.note = document.getElementById('f-note').value;
      it.warm = +v('f-warm');
      const box = document.getElementById('f-ss'), items = store.weekDays()[d.day].items, was = partner(items, items.indexOf(it)) >= 0;
      if (box && box.checked !== was) { if (box.checked) it.ss = items.find(x => x.uid === box.dataset.mate).ss = uid(); else delete it.ss; }
    }); closeModal(); render(); break;
    case 'swap-item': pickerModal(d.day, d.uid); break;
    case 'alts': altModal(session.day, session.uid); break;
    case 'hold-start': startHold(); break;
    case 'hold-stop': stopHold(); persistSession(); renderWorkout(); break;
    case 'feel': {
      const l = get().log.find(x => x.id === d.id), n = +d.v;
      if (!l) break;
      update(() => { l.feel = l.feel === n ? undefined : n; });
      document.querySelectorAll(`.feel[data-id="${l.id}"] button`).forEach(b => { const on = +b.dataset.v === l.feel; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      break;
    }
    case 'short': shortModal(d.day); break;
    case 'short-set': {
      const { items } = get().days[d.day], done = session?.day === d.day && session.repeat ? items.map((_, i) => doneSets(i)) : dayProgress(d.day).done;
      applyShort(d.day, shorten(items, +d.min, done)); toast(`Heute gekürzt auf etwa ${d.min} Minuten`); break;
    }
    case 'short-off': applyShort(d.day, null); toast('Wieder das ganze Training'); break;
    case 'swap-today': case 'swap-back': {
      if (d.action === 'swap-back') unswap(d.uid);
      else swapToday(d.day, d.uid, d.id, Number(lastLog(d.id)?.weight ?? startWeight(exById(d.id))) || 0, sameTarget(d.day, d.uid, d.id));
      closeModal();
      if (session?.uid === d.uid) { // neue Übung von vorn, ohne Gewicht und Zähler der alten
        delete session.weights[d.uid]; delete session.warmed?.[d.uid]; if (session.counts) delete session.counts[d.uid];
        openExercise(session.idx); persistSession(); audio.stopSpeaking(); renderWorkout(); announce(true);
      } else render();
      break;
    }
    case 'del-item': closeModal(); removeFromDay(d.day, 'items', d.uid); break;
    case 'copy-day': openModal('Tag kopieren nach…', '<div class="btn-list">' + DAYS.filter(x => x.key !== d.day).map(x => `<button data-action="copy-to" data-from="${d.day}" data-to="${x.key}"><span class="d">${x.short}</span> ${esc(store.weekDays()[x.key].title)}</button>`).join('') + '</div><p class="note">Der Zieltag wird ersetzt.</p>'); break;
    case 'copy-to': if (store.weekDays()[d.to].items.length && !confirm(`${DAYS.find(x => x.key === d.to).name} hat schon ${store.weekDays()[d.to].items.length} Übungen. Ersetzen?`)) break; update(s => { const src = store.weekDays()[d.from]; store.weekDays()[d.to] = { ...store.weekDays()[d.to], title: src.title, warmup: [...src.warmup], goal: src.goal, vals: undefined, askW: undefined, items: src.items.map(it => ({ ...it, uid: uid() })) }; }); closeModal(); render(); break;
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
      } else if (tab === 'library' && libFilter.muscle !== 'fav') markStar('fav', d.id, on);
      else { const y = $scroll.scrollTop; render(); $scroll.scrollTo(0, y); }
      toast(on ? 'Zu Favoriten hinzugefügt' : 'Aus Favoriten entfernt');
      break;
    }
    case 'fav-sport': {
      toggleFavSport(d.id);
      const on = isFavSport(d.id);
      if (libFilter.muscle !== 'fav') markStar('fav-sport', d.id, on);
      else { const y = $scroll.scrollTop; render(); $scroll.scrollTo(0, y); }
      toast(on ? 'Zu Favoriten hinzugefügt' : 'Aus Favoriten entfernt');
      break;
    }
    case 'clear-plan': if (confirm(`Alle Übungen der Woche ${weekRange(store.weekStart())} entfernen? Favoriten, Sport und Verlauf bleiben.${get().program && !store.week() ? ' Das Programm endet damit.' : ''}`)) { setPlan(Object.fromEntries(DAYS.map(x => [x.key, { warmup: [] }])), 'Plan geleert', store.weekStart(), store.week() ? undefined : null); render(); } break;
    case 'lib-g': libFilter = { ...libFilter, group: d.g, sub: '', muscle: libFilter.muscle === 'fav' && d.g ? 'fav' : '' }; renderLibrary(); break;
    case 'lib-m': case 'lib-s': {
      const x = el.parentElement.scrollLeft;
      if (a === 'lib-s') Object.assign(libFilter, { sub: d.s, muscle: '' });
      else Object.assign(libFilter, { muscle: d.m === 'fav' && libFilter.muscle === 'fav' ? '' : d.m, sub: '' });
      renderLibrary();
      $view.querySelector('.chips.subs').scrollLeft = x; // Leiste nicht zurückspringen lassen
      break;
    }
    case 'speak':
      if (!get().settings.geminiKey) { toast('Zum Vorlesen brauchst du einen kostenlosen Gemini-Schlüssel. Er kommt in die Einstellungen.'); break; }
      audio.unlock();
      audio.speak(introText(exById(d.id))).then(() => { if (audio.lastTtsError) toast('Vorlesen ging nicht: ' + audio.lastTtsError.slice(0, 120)); });
      break;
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
    case 'del-custom': if (confirm('Übung löschen? Sie verschwindet auch aus Plan und Favoriten.')) { update(s => { s.favs = s.favs.filter(x => x !== d.id); for (const map of [s.videos, s.clips, s.videoTried]) if (map) delete map[d.id]; s.custom = s.custom.filter(x => x.id !== d.id); for (const w of store.allWeeks()) for (const day of Object.values(w)) { day.items = day.items.filter(it => it.exId !== d.id); day.warmup = day.warmup.filter(id => id !== d.id); } }); closeModal(); render(); } break;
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
    case 'sport-day': sportDayModal(d.id); break;
    case 'pick-sport': sportModal(d.day, d.id); break;
    case 'edit-sport': sportModal(d.day, null, d.uid); break;
    case 'new-sport': newSportModal(d.day); break;
    case 'save-own-sport': {
      const name = v('sp-name').trim(), muscles = [...document.querySelectorAll('.muscle-pick input:checked')].map(i => i.value);
      if (!name) { toast('Name fehlt'); break; }
      const known = sports.findSport(name), id = known?.id || 's_' + uid();
      if (!known) update(s => s.sports.push({ id, name, muscles }));
      if (d.day) sportModal(d.day, id); else sportDayModal(id);
      break;
    }
    case 'save-sport': {
      const entry = store.cleanSport({ uid: d.uid || uid(), id: d.id, min: v('sp-min'), level: +v('sp-level') });
      update(s => { const list = store.weekDays()[d.day].sport, i = list.findIndex(x => x.uid === d.uid); if (i >= 0) list[i] = entry; else list.push(entry); });
      store.fold([d.day], false);
      closeModal(); render(); toast(`${sports.sportName(d.id)} · ${DAYS.find(x => x.key === d.day).name}`);
      break;
    }
    case 'del-sport': closeModal(); removeFromDay(d.day, 'sport', d.uid); break;
    case 'del-own-sport': if (confirm('Sportart löschen? Sie verschwindet auch aus dem Plan.')) { update(s => { s.sports = s.sports.filter(x => x.id !== d.id); s.favSports = s.favSports.filter(x => x !== d.id); for (const w of store.allWeeks()) for (const day of Object.values(w)) day.sport = day.sport.filter(x => x.id !== d.id); }); closeModal(); render(); } break;
    case 'sport-done': { const a = get().days[d.day].sport.find(x => x.uid === d.uid); if (a) { store.toggleSportDone(a); const y = $scroll.scrollTop; render(); $scroll.scrollTo(0, y); } break; }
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
    case 'wo-next': case 'wo-prev': {
      if (!syncSession()) { renderWorkout(); break; }
      const items = todayItems(session.day), ok = i => Number(items[i].sets) && exById(items[i].exId), next = d.action === 'wo-next';
      let i = session.idx; do i += next ? 1 : -1; while (items[i] && !ok(i)); // für heute gestrichene Übungen überspringen
      stopHold(); audio.stopRestAudio(); session.restEnd = 0;
      if (!items[i]) { if (next) finishWorkout(); else renderWorkout(); break; }
      openExercise(i); persistSession(); renderWorkout(); announce(true); break;
    }
    case 'wo-stop': if (confirm('Training beenden? Bisherige Sätze bleiben gespeichert, du kannst heute dort weitermachen.')) { endSession(); renderWorkout(); } break;
    // Chat
    case 'chat-send': sendChat(); break;
    case 'quick': sendChat(d.q); break;
    case 'voice': toggleVoice(); break;
    case 'chat-stop': chatAbort?.abort(); break;
    case 'chat-retry': sendChat(null, true); break;
    case 'chat-discard': chat.discardUnanswered(); chatError = ''; renderChat(); break;
    case 'chat-clear': if (confirm('Chatverlauf löschen?')) { chat.clearChat(); pendingProposal = null; chatError = ''; renderChat(); } break;
    case 'apply-proposal': {
      const { days, start } = pendingProposal, n = Array.from({ length: store.WEEKS_AHEAD + 1 }, (_, i) => i).find(i => store.weekStart(i) === start);
      if (n === undefined) { toast('Diese Woche ist schon vorbei'); break; }
      setPlan(days, 'Neuer Plan vom Coach', start, get().program ? undefined : { name: 'Plan vom Coach' }); // ein laufendes Programm läuft mit dem neuen Plan weiter
      pendingProposal = null; toast(`Übernommen für ${weekRef(n)}`); renderChat(); break;
    }
    case 'discard-proposal': pendingProposal = null; renderChat(); break;
    // Einstellungen
    case 'test-voice': audio.unlock(); update(s => { Object.assign(s.settings, { geminiVoice: v('s-gvoice'), geminiKey: v('s-gkey').trim() }); });
      audio.speak('Hallo! So klingt deine Trainingsstimme. Füße hüftbreit, Bauch fest.').then(() => { const e = document.getElementById('tts-err'); if (e) e.textContent = audio.lastTtsError ? `Achtung: Gemini-Stimme ging nicht (${audio.lastTtsError}).` : ''; }); break;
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
// Aufwärmliste eines Tages ändern. swapped: beim Tauschen schon gezeigte Übungen
const swapped = {};
function setWarmup(dayKey, fn) { update(s => { store.weekDays()[dayKey].warmup = fn(store.weekDays()[dayKey]); }); const y = $scroll.scrollTop; render(); if (!$modal.firstChild) $scroll.scrollTo(0, y); }
async function sharePlan(personal) {
  const url = await planlink.planUrl(personal);
  if (navigator.share) { try { await navigator.share({ title: 'Mein Trainingsplan', text: 'Mein Trainingsplan zum Übernehmen:', url }); closeModal(); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  navigator.clipboard.writeText(url).then(() => { closeModal(); toast('Link kopiert'); }, () => prompt('Link kopieren:', url));
}
// Übung oder Sport von einem Tag nehmen. list: 'items' oder 'sport'
function removeFromDay(dayKey, list, itemUid) {
  const start = store.weekStart(), day = store.weekDays()[dayKey], i = day[list].findIndex(x => x.uid === itemUid), title = day.title;
  if (i < 0) return render();
  const [gone] = day[list].slice(i, i + 1), stay = () => { const y = $scroll.scrollTop; render(); $scroll.scrollTo(0, y); };
  update(() => { day[list].splice(i, 1); if (list === 'items' && !day.items.length) day.title = 'Ruhetag'; });
  stay();
  undoToast(`${list === 'sport' ? sports.sportName(gone.id) : exById(gone.exId)?.name || 'Übung'} entfernt`, () => {
    const now = store.weekDays(start)[dayKey]; // der Plan kann inzwischen ein anderer sein
    update(() => { if (!now[list].some(x => x.uid === gone.uid)) now[list].splice(i, 0, gone); if (now.title === 'Ruhetag') now.title = title; });
    stay();
  });
}
function dayMoreModal(dayKey) {
  const day = store.weekDays()[dayKey], n = day.items.length;
  const gone = [`${n} ${n === 1 ? 'Übung' : 'Übungen'}`, day.sport.length && 'Sport', day.warmup.length && 'Aufwärmen'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' und $1');
  openModal(`${DAYS.find(d => d.key === dayKey).name}: ${day.title}`, `<div class="btn-list"><button data-action="copy-day" data-day="${dayKey}">Auf einen anderen Tag kopieren<span class="chev" style="margin-left:auto">›</span></button>
    <button data-action="move-day" data-day="${dayKey}" data-n="${store.week()}">Auf einen anderen Tag verschieben<span class="chev" style="margin-left:auto">›</span></button>
    ${n > 1 ? `<button data-action="sort-day" data-day="${dayKey}">Reihenfolge ordnen<span class="x">Schweres zuerst, Rumpf zuletzt</span></button>` : ''}
    ${store.dayDate(dayKey) === today() ? `<button data-action="short" data-day="${dayKey}">Heute wenig Zeit<span class="x">nur das Wichtigste</span></button>` : ''}
    <button class="danger" data-action="clear-day" data-day="${dayKey}">Tag leeren<span class="x">${gone}</span></button></div>
    <p class="note">Was du schon abgehakt hast, bleibt beim Leeren im Verlauf.</p>`);
}
// Ganzen Tag verschieben: Übungen, Sport und Aufwärmen. Belegte Tage tauschen, damit nichts verloren geht. n: Woche des Ziels
function moveDayModal(dayKey, n) {
  const start = store.weekStart(n), days = store.shownDays(start), own = store.dayDate(dayKey);
  const free = DAYS.filter(d => { const date = store.dayDate(d.key, start); return date !== own && !store.isPast(date); });
  openModal(`${DAYS.find(d => d.key === dayKey).name} verschieben`, `${weekPick(n, 'move-day', `data-day="${dayKey}"`)}
    ${free.length ? `<div class="btn-list">${free.map(d => { const day = days[d.key], full = day.items.length || day.sport.length; return `<button data-action="move-to" data-day="${dayKey}" data-to="${d.key}" data-n="${n}"><span class="d">${d.short}</span> <span class="dt">${shortDate(store.dayDate(d.key, start))}</span> ${esc(full && day.title === 'Ruhetag' ? 'Sport' : day.title)}<span class="x">${full ? 'tauscht' : 'frei'}</span></button>`; }).join('')}</div>` : '<p class="empty">In dieser Woche ist kein Tag mehr übrig.</p>'}
    <p class="note">Übungen, Sport und Aufwärmen ziehen zusammen um. Steht am anderen Tag schon etwas, tauschen die beiden Tage.</p>`);
}
function moveDay(dayKey, toKey, n) {
  if (!store.week() && session?.day === dayKey || !n && session?.day === toKey) { toast('An dem Tag läuft gerade ein Training'); return; }
  const from = { start: store.weekStart(), key: dayKey }, to = { start: store.weekStart(n), key: toKey }, stay = () => { const y = $scroll.scrollTop; render(); $scroll.scrollTo(0, y); };
  const swapped = store.hasPlan({ x: store.shownDays(to.start)[toKey] });
  store.swapDays(from, to); closeModal();
  if (n === store.week()) store.fold([toKey], false);
  stay();
  undoToast(`${swapped ? 'Getauscht mit' : 'Verschoben auf'} ${DAYS.find(d => d.key === toKey).name}, ${shortDate(store.dayDate(toKey, to.start))}`, () => {
    if (session && [from, to].some(x => x.start === store.weekStart(0) && x.key === session.day)) return toast('An dem Tag läuft gerade ein Training');
    store.swapDays(from, to); stay();
  });
}
// Übungen, Sport und Aufwärmen eines Tages entfernen. Erledigtes bleibt in log und sportLog
function clearDay(dayKey) {
  if (!store.week() && session?.day === dayKey) { if (!confirm('An diesem Tag läuft gerade ein Training. Beenden und den Tag leeren?')) return; endSession(); }
  const start = store.weekStart(), { title, items, sport, warmup, goal, vals } = store.weekDays()[dayKey], put = v => { update(() => Object.assign(store.weekDays(start)[dayKey], v)); const y = $scroll.scrollTop; render(); $scroll.scrollTo(0, y); };
  closeModal();
  put({ title: 'Ruhetag', items: [], sport: [], warmup: [], goal: undefined, vals: undefined, askW: undefined });
  undoToast(`${DAYS.find(d => d.key === dayKey).name} geleert`, () => {
    if (store.hasPlan({ x: store.weekDays(start)[dayKey] }) && !confirm('An dem Tag steht schon etwas Neues. Durch das Alte ersetzen?')) return;
    put({ title, items, sport, warmup, goal, vals });
  });
}
installSwipe($view, row => removeFromDay(row.dataset.day, row.dataset.swipe, row.dataset.uid));
// Übungen im Plan per Griff sortieren
installSort($view, (dayKey, from, to) => {
  update(s => { const list = store.weekDays()[dayKey].items; list.splice(to, 0, ...list.splice(from, 1)); });
  const y = $scroll.scrollTop; render(); $scroll.scrollTo(0, y);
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
    Object.assign(s.settings, { audioIntro: c('s-intro'), bgTimer: !c('s-mix'), wakeLock: c('s-wake'), levers: c('s-levers'), leverNums: c('s-levernums'), geminiVoice: v('s-gvoice'), speechRate: Number(v('s-rate')), apiKey: v('s-key').trim(), provider: v('s-prov'), geminiKey: v('s-gkey').trim(), geminiModel: v('s-gmodel').trim() || 'gemini-flash-latest' });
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

// ---------------------------------------------------------------- Letzte Updates
const BUGS = 'https://trello.com/b/6b2d96a645265e73339672e6'; // Link zum Trello-Board (nicht der Einladungslink: das Repo ist öffentlich, damit käme jeder ins Board)
function newsModal() {
  openModal('Letzte Updates', `<div class="btn-row"><a class="btn" id="bug-new" href="${BUGS}" target="_blank" rel="noopener">Fehler melden</a></div>
    <p class="muted small">Öffnet das Trello-Board. Schreib am besten Version ${APP_VERSION} dazu.</p>
    ${UPDATES.map(u => `<div class="news-item"><div class="lead">${esc(u.t)}</div><p>${esc(u.x)}</p><p class="muted small">${u.d} · v${u.v}</p></div>`).join('')}`);
}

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
// Plan-Link: beim Start oder wenn die App schon offen ist. Danach raus aus der Adresse, sonst käme er beim Neuladen wieder.
function takePlanLink() {
  const code = planlink.planCode(location.hash);
  if (code) { history.replaceState(null, '', '#' + tab); openPlanLink(code); }
  return !!code;
}
window.addEventListener('hashchange', takePlanLink);
if (!takePlanLink() && !get().settings.welcomed) welcomeModal();
if (tab === 'chat') { chatDown(); document.fonts?.ready.then(chatDown); }
setTimeout(autoPhotos, 3000);
const loadOffline = () => { if (offline.state(APP_VERSION) !== 'done') offline.preload(APP_VERSION); };
setTimeout(loadOffline, 6000);
window.addEventListener('online', () => setTimeout(loadOffline, 3000));

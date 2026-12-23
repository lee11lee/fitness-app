// Körperkarte und Anatomie-Abschnitt in der Übungs-Detailansicht.
// Vorderseite immer, Rückseite nur wenn nötig. Mit beiden Seiten dreht sich die Figur alle paar Sekunden
// weich um (Überblendung mit leichter Drehung). Antippen der Figur oder des Schalters wechselt von Hand
// und stoppt das automatische Drehen.
import { MUSCLES } from './exercises.js';
import { ANATOMY, bodyMapFor, groupForPath } from './anatomy.js';
import { deepFor, sourcesFor } from './anatomy-coach.js';
import { PATHS, VIEWBOX } from './bodypaths.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VIEW_NAME = { front: 'Vorne', back: 'Hinten' };
const [, , VW, VH] = VIEWBOX.split(' ');
const AUTO_MS = 3600;

function viewSvg(view, level, on) {
  const paths = Object.entries(PATHS[view]).filter(([id]) => level[id])
    .map(([id, { t, d }]) => `<path class="l${level[id]}" data-action="bm-muscle" data-p="${id}" transform="translate(${t[0]} ${t[1]})" d="${d}"/>`).join('');
  return `<svg class="bm-view${on ? ' on' : ''}" data-view="${view}" viewBox="${VIEWBOX}" role="img" aria-label="Körper ${VIEW_NAME[view]}">
    <image href="img/anatomy/${view}.webp" width="${VW}" height="${VH}"/>${paths}</svg>`;
}

const chip = (m, cls) => `<button class="pill ${cls}" data-action="anat-m" data-m="${m}">${esc((MUSCLES[m] || m).split(' (')[0])}</button>`;

// Ein Muskel mit Ursprung, Ansatz, Funktion und Links zum Nachlesen
const partHtml = p => `<div class="anat-part">
        <div class="an">${esc(p.name)} <span class="muted">${esc(p.latin)}</span></div>
        <dl><dt>Ursprung</dt><dd>${esc(p.origin)}</dd><dt>Ansatz</dt><dd>${esc(p.insertion)}</dd><dt>Funktion</dt><dd>${esc(p.function)}</dd></dl>
        <p class="muted small anat-src">Nachlesen: ${sourcesFor(p.latin).map(q => `<a href="${esc(q.url)}" target="_blank" rel="noopener">${esc(q.name)}</a>`).join(' · ')}</p>
      </div>`;

export function anatomyHtml(ex) {
  const prim = (ex.primary || []).filter(m => MUSCLES[m]);
  const sec = (ex.secondary || []).filter(m => MUSCLES[m] && !prim.includes(m));
  if (!prim.length && !sec.length) return ex.why ? `<h3>Warum so?</h3><p>${esc(ex.why)}</p>` : '';
  const { level, views } = bodyMapFor(ex);
  const muscles = [...prim, ...sec].filter(m => ANATOMY[m]);
  return `
    <div class="anat" data-ex-id="${esc(ex.id)}">
      <div class="bm${views.length > 1 ? ' auto' : ''}" data-views="${views.join(',')}">
        <div class="bm-stage" data-action="bm-flip">${views.map((v, i) => viewSvg(v, level, i === 0)).join('')}</div>
        ${views.length > 1 ? `<div class="bm-switch">${['front', 'back'].map(v => `<button class="${v === views[0] ? 'on' : ''}" data-action="bm-view" data-v="${v}">${VIEW_NAME[v]}</button>`).join('')}</div>` : `<div class="bm-switch single"><span>${VIEW_NAME[views[0]]}</span></div>`}
      </div>
      <div class="anat-side">
        ${prim.length ? `<span class="label">Hauptmuskeln</span><div>${prim.map(m => chip(m, 'p')).join('')}</div>` : ''}
        ${sec.length ? `<span class="label dim">Hilfsmuskeln</span><div>${sec.map(m => chip(m, '')).join('')}</div>` : ''}
        <p class="muted small">Antippen zeigt Ursprung, Ansatz und Funktion.</p>
      </div>
    </div>
    ${ex.why ? `<h3>Warum so?</h3><p>${esc(ex.why)}</p>` : ''}
    <h3>Muskeln im Detail</h3>
    <div class="anat-list">${muscles.map(m => `<details id="anat-${m}" data-m="${m}">
      <summary>${esc(MUSCLES[m])}${prim.includes(m) ? '' : ' <span class="muted small">Hilfsmuskel</span>'}</summary>
      ${ANATOMY[m].parts.map(partHtml).join('')}
    </details>`).join('')}${deepFor(ex.id).map(p => `<details><summary>${esc(p.name)} <span class="muted small">Tiefer Muskel</span></summary>${partHtml(p)}</details>`).join('')}</div>`;
}

// Nach dem Einfügen in die Seite aufrufen: startet das automatische Umdrehen.
let timer = null;
export function initBodyMap(root = document) {
  clearInterval(timer);
  const bm = root.querySelector('.bm.auto');
  if (!bm || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  timer = setInterval(() => {
    if (!bm.isConnected) return clearInterval(timer);
    if (!bm.classList.contains('auto') || document.hidden) return;
    flip(bm);
  }, AUTO_MS);
}

function show(bm, view) {
  const cur = bm.querySelector('.bm-view.on');
  if (!cur || cur.dataset.view === view) return;
  const next = bm.querySelector(`.bm-view[data-view="${view}"]`);
  if (!next) return;
  // Drehrichtung: nach hinten nach links weg, nach vorne nach rechts weg.
  bm.classList.toggle('to-back', view === bm.dataset.views.split(',')[1]);
  cur.classList.remove('on'); cur.classList.add('off');
  next.classList.remove('off'); next.classList.add('on');
  bm.querySelectorAll('.bm-switch button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
}
function flip(bm) {
  const views = bm.dataset.views.split(',');
  const cur = bm.querySelector('.bm-view.on')?.dataset.view;
  show(bm, views[(views.indexOf(cur) + 1) % views.length]);
}

function selectGroup(m, open = true) {
  const modal = document.querySelector('.modal');
  if (!modal || !ANATOMY[m]) return;
  const ids = [...ANATOMY[m].front, ...ANATOMY[m].back];
  modal.querySelectorAll('.bm path').forEach(p => p.classList.toggle('sel', ids.includes(p.dataset.p)));
  modal.querySelectorAll('.anat-side .pill').forEach(b => b.classList.toggle('sel', b.dataset.m === m));
  const bm = modal.querySelector('.bm');
  if (bm && bm.dataset.views.includes(',')) {
    // Zur Seite drehen, auf der der Muskel liegt.
    const view = ANATOMY[m].needs === 'back' || !ANATOMY[m].front.length ? 'back' : 'front';
    if (bm.dataset.views.includes(view)) { bm.classList.remove('auto'); show(bm, view); }
  }
  if (open) {
    const det = modal.querySelector(`#anat-${m}`);
    if (det) { det.open = true; det.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  }
}

// Klick-Aktionen der Karte. Gibt true zurück, wenn die Aktion hierher gehört.
export function handleBodyMapAction(a, el, exById) {
  const bm = el.closest('.bm');
  switch (a) {
    case 'bm-flip': if (bm) { bm.classList.remove('auto'); flip(bm); } return true;
    case 'bm-view': if (bm) { bm.classList.remove('auto'); show(bm, el.dataset.v); } return true;
    case 'bm-muscle': {
      const id = document.querySelector('.modal [data-ex-id]')?.dataset.exId;
      const ex = id && exById(id);
      const m = ex && groupForPath(ex, el.dataset.p);
      if (m) selectGroup(m);
      return true;
    }
    case 'anat-m': selectGroup(el.dataset.m); return true;
  }
  return false;
}

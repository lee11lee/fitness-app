// Rückblick im Balance-Reiter: Kalender, gewählter Tag und die Woche dazu
import { get, exById, today, isoDate } from './store.js';
import { MUSCLES } from './exercises.js';
import { TARGET, fmt } from './analysis.js';
import { sportText } from './sports.js';
import { esc, setTxt, dateDe } from './format.js';
import { week, mondayOf, addDays, dateOf } from './progress.js';

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
// Erster Tag des Monats n Monate weiter
export const shiftMonth = (iso, n) => { const d = dateOf(iso); return isoDate(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)); };

function calendar(sel) {
  const s = get(), d = dateOf(sel), month = d.getMonth(), now = today(), mon = mondayOf(sel);
  const trained = new Set(s.log.map(l => l.date)), sport = new Set(s.sportLog.map(l => l.date));
  let cells = '';
  for (let day = mondayOf(shiftMonth(sel, 0)); day < shiftMonth(sel, 1) || dateOf(day).getDay() !== 1; day = addDays(day, 1)) {
    const x = dateOf(day), what = [trained.has(day) && 'Training', sport.has(day) && 'Sport'].filter(Boolean);
    cells += `<button class="${[x.getMonth() !== month && 'out', trained.has(day) && 'tr', sport.has(day) && 'sp', day === sel && 'sel', day === now && 'now', mondayOf(day) === mon && 'wk'].filter(Boolean).join(' ')}"
      data-action="rev-day" data-date="${day}" aria-label="${dateDe(day)}${what.length ? ' ' + what.join(' und ') : ''}" ${day > now ? 'disabled' : ''}>${x.getDate()}</button>`;
  }
  return `<div class="cal-head"><button data-action="rev-month" data-n="-1" aria-label="Voriger Monat">‹</button><b class="grow">${MONTHS[month]} ${d.getFullYear()}</b>
      <button data-action="rev-month" data-n="1" aria-label="Nächster Monat" ${shiftMonth(sel, 1) > now ? 'disabled' : ''}>›</button></div>
    <div class="cal">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => `<span>${x}</span>`).join('')}${cells}</div>
    <p class="note cal-key"><i class="tr"></i>Training <i class="sp"></i>Sport</p>`;
}
function dayHtml(sel) {
  const s = get(), log = s.log.filter(l => l.date === sel), sport = s.sportLog.filter(l => l.date === sel);
  if (!log.length && !sport.length) return '';
  const by = Map.groupBy ? Map.groupBy(log, l => l.exId) : log.reduce((m, l) => m.set(l.exId, [...(m.get(l.exId) || []), l]), new Map());
  return `<div class="card"><div class="lead">${dateDe(sel)}</div>${sport.map(a => `<div class="small">Sport: ${esc(sportText(a))}</div>`).join('')}
    ${[...by].map(([id, sets]) => `<div class="rev-ex" data-action="history" data-id="${esc(id)}"><b>${esc(exById(id)?.name || 'Gelöschte Übung')}</b><span class="muted small">${sets.map(l => esc(setTxt(l))).join(' · ')}</span></div>`).join('')}</div>`;
}
export function reviewHtml(sel) {
  const mon = mondayOf(sel), w = week(mon), prev = week(addDays(mon, -7));
  const running = mon === mondayOf(today()); // laufende Woche nicht mit einer ganzen vergleichen
  const diff = (a, b) => (running || (!a && !b) ? '' : `<span class="unit"> ${a === b ? '±0' : (a > b ? '+' : '−') + Math.abs(a - b)}</span>`);
  const rows = Object.keys(TARGET).filter(m => w.muscles[m]).sort((a, b) => w.muscles[b] / TARGET[b] - w.muscles[a] / TARGET[a]);
  const none = Object.keys(TARGET).filter(m => !w.muscles[m]);
  return `${calendar(sel)}${dayHtml(sel)}
    <span class="section-label" style="margin-top:20px">${running ? 'Diese Woche' : 'Woche'} · ${dateDe(mon)} bis ${dateDe(addDays(mon, 6))}</span>
    <div class="facts"><div class="fill"><div class="pl">Trainings</div><div class="pv big">${w.days}${diff(w.days, prev.days)}</div></div>
      <div><div class="pl">Sätze</div><div class="pv big">${w.sets}${diff(w.sets, prev.sets)}</div></div>
      <div><div class="pl">Sport</div><div class="pv big">${w.sportMin}<span class="unit"> Min</span></div></div></div>
    ${running ? '' : '<p class="note">Die kleine Zahl zeigt den Unterschied zur Woche davor.</p>'}
    ${w.bests.length ? `<span class="section-label">Neue Bestwerte</span><div class="card">${w.bests.map(b => `<div class="mrow" data-action="history" data-id="${esc(b.ex.id)}"><div class="row"><span class="grow">${esc(b.ex.name)}</span><span class="up">${fmt(b.now)} ${esc(b.unit)}</span></div><div class="note">vorher ${fmt(b.before)} ${esc(b.unit)}</div></div>`).join('')}</div>` : ''}
    ${rows.length ? `<span class="section-label">Trainierte Sätze pro Muskel</span><div class="card">${rows.map(m => `<div class="mrow"><div class="row"><span class="grow">${esc(MUSCLES[m])}</span><span class="muted">${fmt(w.muscles[m])} / ~${TARGET[m]}</span></div>
      <div class="bar"><i style="width:${Math.min(100, w.muscles[m] / TARGET[m] * 100)}%"></i></div></div>`).join('')}
      ${none.length ? `<p class="note">${running ? 'Noch nicht dran' : 'Nicht dran'}: ${none.map(m => esc(MUSCLES[m].split(' (')[0])).join(', ')}.</p>` : ''}</div>`
      : `<p class="empty">${running ? 'Diese Woche hast du noch keine Sätze abgehakt.' : 'In dieser Woche hast du keine Sätze abgehakt.'}</p>`}`;
}

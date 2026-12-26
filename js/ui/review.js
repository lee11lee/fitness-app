// Rückblick im Reiter „Balance“: Kalender, gewählter Tag und die Woche dazu
import { get, exById } from '../store.js';
import { DAYS, addDays, dateOf, isoDate, mondayOf, today } from '../dates.js';
import { MUSCLES } from '../exercises.js';
import { TARGET } from '../analysis.js';
import { LEVELS, dayTitle, sportName, sportText } from '../sports.js';
import { openItems, sportDone } from '../log.js';
import { plannedDay } from '../weeks.js';
import { count, dateDe, esc, fmt, fmtHalf, muscleName, setTxt } from '../format.js';
import { weekReview } from '../progress.js';
import { fact, unit } from './parts.js';

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
// Abschnitt mit Überschrift und Karte
const card = (label, html) => `<span class="section-label">${label}</span><div class="card">${html}</div>`;

// Erster Tag des Monats n Monate weiter
export function shiftMonth(iso, n) {
  const date = dateOf(iso);
  return isoDate(new Date(date.getFullYear(), date.getMonth() + n, 1, 12));
}

// Kompletter Rückblick zum gewählten Tag
export function reviewHtml(selected) {
  const monday = mondayOf(selected);
  return calendarHtml(selected) + dayHtml(selected) + missedHtml(monday) + weekHtml(monday);
}

// ---------------------------------------------------------------- Kalender
// Monat mit Markierungen für Training und Sport
function calendarHtml(selected) {
  const date = dateOf(selected);
  const now = today();
  const nextMonth = shiftMonth(selected, 1);
  const cells = calendarDays(selected).map(day => cellHtml(day, selected, now));
  return `<div class="cal-head"><button data-action="rev-month" data-n="-1" aria-label="Voriger Monat">‹</button><b class="grow">${MONTHS[date.getMonth()]} ${date.getFullYear()}</b>
      <button data-action="rev-month" data-n="1" aria-label="Nächster Monat" ${nextMonth > now ? 'disabled' : ''}>›</button></div>
    <div class="cal">${DAYS.map(d => `<span>${d.short}</span>`).join('')}${cells.join('')}</div>
    <p class="note cal-key"><i class="tr"></i>Training <i class="sp"></i>Sport</p>`;
}
// Alle Tage des Monats, aufgefüllt zu ganzen Wochen
function calendarDays(selected) {
  const end = shiftMonth(selected, 1);
  const days = [];
  for (let day = mondayOf(shiftMonth(selected, 0)); day < end || days.length % 7; day = addDays(day, 1)) days.push(day);
  return days;
}
// Ein Tag im Kalender
function cellHtml(day, selected, now) {
  const { log, sportLog } = get();
  const trained = log.some(entry => entry.date === day);
  const sport = sportLog.some(entry => entry.date === day);
  const classes = [
    dateOf(day).getMonth() !== dateOf(selected).getMonth() && 'out',
    trained && 'tr',
    sport && 'sp',
    day === selected && 'sel',
    day === now && 'now',
    mondayOf(day) === mondayOf(selected) && 'wk',
  ].filter(Boolean).join(' ');
  const done = [trained && 'Training', sport && 'Sport'].filter(Boolean).join(' und ');
  return `<button class="${classes}"
      data-action="rev-day" data-date="${day}" aria-label="${dateDe(day)}${done ? ' ' + done : ''}" ${day > now ? 'disabled' : ''}>${dateOf(day).getDate()}</button>`;
}

// ---------------------------------------------------------------- Gewählter Tag
// Was am gewählten Tag gemacht wurde. Sport lässt sich hier ändern und nachtragen
function dayHtml(day) {
  const log = get().log.filter(entry => entry.date === day);
  const sport = get().sportLog.filter(entry => entry.date === day);
  const exerciseRow = exId => {
    const sets = log.filter(entry => entry.exId === exId).map(entry => esc(setTxt(entry)));
    return `<div class="rev-ex" data-action="history" data-id="${esc(exId)}"><b>${esc(exById(exId)?.name || 'Gelöschte Übung')}</b><span class="muted small">${sets.join(' · ')}</span></div>`;
  };
  const sportRow = entry => `<div class="rev-ex" data-action="edit-log-sport" data-date="${day}" data-uid="${esc(entry.uid)}"><b>${esc(sportName(entry.id))}</b><span class="muted small">${entry.min} Min · ${LEVELS[entry.level]} · Ändern</span></div>`;
  const exIds = [...new Set(log.map(entry => entry.exId))];
  return `<div class="card"><div class="lead">${dateDe(day)}</div>${log.length || sport.length ? '' : '<p class="muted small">Nichts abgehakt.</p>'}
    ${sport.map(sportRow).join('')}${exIds.map(exerciseRow).join('')}
    <div class="btn-row"><button class="small" data-action="log-sport" data-date="${day}">+ Sport</button><button class="small" data-action="log-exercise" data-date="${day}">+ Übung</button></div></div>`;
}
// Was bis heute in der Woche geplant war und noch keinen Haken hat: Sport und Trainings ohne einen einzigen Satz
function missedHtml(monday) {
  const dates = DAYS.map((d, i) => addDays(monday, i)).filter(date => date <= today());
  const row = (text, date, attributes) => `<div class="row missed"><span class="grow">${esc(text)}<br><span class="muted small">${dateDe(date)}</span></span>
      <button class="small" data-date="${date}" ${attributes}>Abhaken</button></div>`;
  const rows = dates.flatMap(date => {
    const day = plannedDay(date);
    if (!day) return [];
    const sport = day.sport.filter(entry => !sportDone(entry, date));
    const open = openItems(day.items, date);
    const isMissed = open.length && !get().log.some(entry => entry.date === date);
    return [
      ...sport.map(entry => row(sportText(entry), date, `data-action="sport-done" data-uid="${esc(entry.uid)}"`)),
      ...(isMissed ? [row(`${dayTitle(day)}, ${count(open.length, 'Übung', 'Übungen')}`, date, 'data-action="log-day"')] : []),
    ];
  });
  return rows.length ? card('Geplant, ohne Haken', rows.join('')) : '';
}

// ---------------------------------------------------------------- Woche
// Zahlen der Woche mit Vergleich zur Woche davor
function weekHtml(monday) {
  const isRunning = monday === mondayOf(today()); // die laufende Woche nicht mit einer ganzen vergleichen
  const review = weekReview(monday);
  const before = isRunning ? null : weekReview(addDays(monday, -7));
  const withChange = key => review[key] + (before && (review[key] || before[key]) ? unit(changeText(review[key] - before[key])) : '');
  return `
    <span class="section-label" style="margin-top:20px">${isRunning ? 'Diese Woche' : 'Woche'} · ${dateDe(monday)} bis ${dateDe(addDays(monday, 6))}</span>
    <div class="facts">${fact('Trainings', withChange('days'), { fill: true })}
      ${fact('Sätze', withChange('sets'))}
      ${fact('Sport', review.sportMin + unit('Min'))}</div>
    ${isRunning ? '' : '<p class="note">Die kleine Zahl zeigt den Unterschied zur Woche davor.</p>'}
    ${review.bests.length ? card('Neue Bestwerte', review.bests.map(bestHtml).join('')) : ''}
    ${musclesHtml(review, isRunning)}`;
}
// „+3“, „−2“ oder „±0“
function changeText(change) {
  if (!change) return '±0';
  return (change > 0 ? '+' : '−') + Math.abs(change);
}
// Zeile für einen neuen Bestwert
const bestHtml = ({ ex, now, before, unit: name }) => `<div class="mrow" data-action="history" data-id="${esc(ex.id)}"><div class="row"><span class="grow">${esc(ex.name)}</span><span class="up">${fmt(now)} ${esc(name)}</span></div><div class="note">vorher ${fmt(before)} ${esc(name)}</div></div>`;

// Balken je Muskel, der am besten trainierte zuerst. sets: alle Sätze, sport: davon aus Sport geschätzt
function musclesHtml({ muscles: sets, sport }, isRunning) {
  const LEAST = 0.25; // weniger würde als 0 angezeigt
  const share = muscle => sets[muscle] / TARGET[muscle];
  const trained = Object.keys(TARGET).filter(muscle => sets[muscle] >= LEAST).sort((a, b) => share(b) - share(a));
  const missing = Object.keys(TARGET).filter(muscle => sets[muscle] < LEAST).map(muscle => esc(muscleName(muscle)));
  if (!trained.length) return `<p class="empty">${isRunning ? 'Diese Woche hast du noch nichts abgehakt.' : 'In dieser Woche hast du nichts abgehakt.'}</p>`;
  const row = muscle => `<div class="mrow"><div class="row"><span class="grow">${esc(MUSCLES[muscle])}</span><span class="muted">${sport[muscle] >= LEAST ? `<span class="small">Sport ${fmtHalf(sport[muscle])} · </span>` : ''}${fmtHalf(sets[muscle])} / ~${TARGET[muscle]}</span></div>
      <div class="bar"><i style="width:${Math.min(100, share(muscle) * 100)}%"></i></div></div>`;
  const missingText = missing.length ? `<p class="note">${isRunning ? 'Noch nicht dran' : 'Nicht dran'}: ${missing.join(', ')}.</p>` : '';
  const sportNote = trained.some(muscle => sport[muscle] >= LEAST) ? '<p class="note">Sport ist nach Dauer und Anstrengung grob geschätzt und auf Sätze umgerechnet.</p>' : '';
  return card('Belastung pro Muskel in Sätzen', trained.map(row).join('') + missingText + sportNote);
}

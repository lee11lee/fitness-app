// Texte und Leisten rund um die angesehene Woche
import * as weeks from '../weeks.js';
import { addDays } from '../dates.js';

const WEEK_NAMES = ['Diese Woche', 'Nächste Woche', 'Übernächste Woche'];
// Erster Buchstabe klein
const lowerFirst = text => text[0].toLowerCase() + text.slice(1);

// n: Abstand zur laufenden Woche
function weekName(n) {
  if (WEEK_NAMES[n]) return WEEK_NAMES[n];
  if (n > 0) return `In ${n} Wochen`;
  return n === -1 ? 'Letzte Woche' : `Vor ${-n} Wochen`;
}
// Name mitten im Satz: „nächste Woche“
export const weekNameInText = n => lowerFirst(weekName(n));
// „24.12.“
export function shortDate(iso) {
  const [, month, day] = iso.split('-');
  return `${+day}.${+month}.`;
}
// „21.12. – 27.12.“
export const weekRange = start => `${shortDate(start)} – ${shortDate(addDays(start, 6))}`;

// Wochenauswahl in einem Fenster. data: weitere Attribute der Knöpfe
export function weekPicker(current, action, data) {
  const label = n => WEEK_NAMES[n] || `Ab ${shortDate(weeks.weekStart(n))}`;
  const button = n => `<button class="${n === current ? 'on' : ''}" data-action="${action}" data-n="${n}" ${data}>${label(n)}</button>`;
  return `<div class="chips week-pick">${Array.from({ length: weeks.WEEKS_AHEAD + 1 }, (_, n) => button(n)).join('')}</div>`;
}

// Leiste unten im Plan und in der Balance zum Blättern. Die Balance nennt für die laufende Woche einen eigenen Zeitraum
export function weekBar(title = weekName(weeks.week()), first = weeks.weekStart()) {
  const n = weeks.week();
  const range = weekRange(first);
  return `<div class="week-bar"><button data-action="week" data-n="${n - 1}" ${n > weeks.firstWeek() ? '' : 'disabled'} aria-label="Woche zurück">‹</button>
    <button class="now" data-action="week" data-n="0" aria-live="polite" aria-label="${title}, ${range}. Zu dieser Woche"><b>${title}</b> <span>${range}</span></button>
    <button data-action="week" data-n="${n + 1}" ${n < weeks.WEEKS_AHEAD ? '' : 'disabled'} aria-label="Woche vor">›</button></div>`;
}

// Leere Woche: von der App oder mit dem Coach planen, die Vorwoche kopieren oder einen Startplan nehmen
export function emptyWeekHtml() {
  const n = weeks.week();
  if (n < 0) return '<p class="empty">In dieser Woche war nichts geplant.</p>';
  const earlier = weeks.weekBefore();
  const isPreviousWeek = earlier && addDays(earlier.of, 7) === weeks.weekStart();
  const isNewUser = !earlier && !n;
  const title = isNewUser ? 'Plan ist noch leer' : `${weekName(n)} ist noch leer`;
  const text = isNewUser
    ? 'Lass dir von der App eine Woche zusammenstellen, nimm einen fertigen Startplan oder füge an einem Tag selbst Übungen mit „+ Übung“ hinzu.'
    : 'Lass sie von der App planen, besprich sie mit dem Coach, übernimm eine frühere Woche oder füge selbst Übungen hinzu.';
  const other = earlier
    ? `<button data-action="copy-week">${isPreviousWeek ? 'Vorwoche kopieren' : `Woche ab ${shortDate(earlier.of)} kopieren`}</button>`
    : '<button data-action="plans">Startplan wählen</button>';
  return `<div class="intro"><div class="lead">${title}</div>${text}
    <div class="btn-row"><button class="primary" data-action="week-plan">Woche planen</button><button data-action="plan-coach">Mit dem Coach</button>${other}</div></div>`;
}

// Bausteine, die in mehreren Ansichten vorkommen
import { esc } from '../format.js';
import { GOALS, goalOk } from '../goals.js';

// Kachel mit kleiner Überschrift und Wert. size 'big' = große Zahl, fill = farbig hinterlegt
export const fact = (label, value, { size = 'big', fill = false } = {}) =>
  `<div${fill ? ' class="fill"' : ''}><div class="pl">${label}</div><div class="pv${size ? ' ' + size : ''}">${value}</div></div>`;
// Kleine Einheit hinter einer Zahl
export const unit = text => `<span class="unit"> ${text}</span>`;

// Große Anzeige der Wiederholungen. Endet die Angabe mit einer Zahl, also ohne Einheit, steht „Wdh.“ dahinter
export const bigReps = reps => `${esc(reps)}${/\d$/.test(reps) ? unit('Wdh.') : ''}`;

// Kleine Kacheln in einer Reihe: [[Überschrift, Wert], …]. Leere Einträge fallen weg
export function facts(entries) {
  const shown = entries.filter(Boolean);
  return shown.length ? `<div class="facts">${shown.map(([label, value]) => fact(label, value, { size: '' })).join('')}</div>` : '';
}

// Umschalter mit zwei oder drei Knöpfen: [[Text, Attribute, gewählt], …]
export const switcher = buttons => `<div class="media-switch">${buttons.map(([label, attributes, on]) => `<button class="${on ? 'on' : ''}" aria-pressed="${on}" ${attributes}>${label}</button>`).join('')}</div>`;

// Knöpfe für die Trainingsziele. action und attributes gelten für jeden Knopf
export function goalButtons(action, selected, day, attributes = '') {
  const button = ([key, goal]) => `<button data-action="${action}" ${attributes} data-goal="${key}" class="${selected === key ? 'on' : goalOk(day, key) ? '' : 'off'}" aria-pressed="${selected === key}">${goal.name}</button>`;
  return `<div class="goals" role="group" aria-label="Trainingsziel">${Object.entries(GOALS).map(button).join('')}</div>`;
}

export const STAR = '<span style="color:var(--accent)">★</span>';
// Stern zum Merken als Favorit
export const starButton = (action, id, on, label) =>
  `<button class="fav-btn ${on ? 'on' : ''}" data-action="${action}" data-id="${id}" aria-label="${esc(label)}" aria-pressed="${on}">${on ? '★' : '☆'}</button>`;

// Einträge einer Auswahlliste aus [[Wert, Text], …]
export const options = (entries, selected) =>
  entries.map(([value, label]) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`).join('');

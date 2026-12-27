// Ein Muskel aus der Balance: wie viel er in der Woche bekommt, was schon mitzählt und welche Übungen passen
import { allExercises, exById } from '../store.js';
import { balanceDays, week } from '../weeks.js';
import { dayName, keyOf } from '../dates.js';
import { MUSCLE_WORDS } from '../exercises.js';
import { analyze } from '../analysis.js';
import { needsNoGear, withOwnGear } from '../alternatives.js';
import { isGentle } from '../fit.js';
import { planned } from '../today.js';
import { count, esc, fmtHalf } from '../format.js';
import { actions } from '../ui/actions.js';
import { modal } from '../ui/modal.js';
import { LEVEL_NAMES, levelOf } from '../ui/balance-figure.js';
import { thumb } from '../ui/exercise-media.js';
import { gearSwitch, setGear, withGear } from './offers.js';

const SUGGESTIONS = 4;
const HEADLINES = { ok: 'Bekommt genug', low: 'Etwas mehr wäre gut', missing: 'Kommt kaum dran' };

// Was in der Balance den Muskel trifft, geplant oder ungeplant gemacht: [{ name, day, sets, isMain }]
function contributions(muscle) {
  return Object.values(balanceDays()).flatMap(({ date, items }) => items.map(planned).flatMap(it => {
    const ex = exById(it.exId);
    if (!ex || ex.stretch) return [];
    const isMain = ex.primary.includes(muscle);
    if (!isMain && !ex.secondary?.includes(muscle)) return [];
    return [{ name: ex.name, day: dayName(keyOf(date)), sets: Number(it.sets) * (isMain ? 1 : 0.5), isMain }];
  }));
}
// Übungen mit diesem Muskel als Hauptmuskel, die noch nicht im Plan stehen, leichte zuerst
function fitting(muscle) {
  const inPlan = new Set(Object.values(balanceDays()).flatMap(day => day.items.map(it => it.exId)));
  const levels = ['Einsteiger', 'Mittel', 'Fortgeschritten'];
  const open = allExercises().filter(ex => !ex.stretch && ex.primary.includes(muscle) && !inPlan.has(ex.id) && isGentle(ex));
  return (withGear() ? withOwnGear(open.filter(ex => !needsNoGear(ex))) : open.filter(ex => needsNoGear(ex)))
    .sort((a, b) => levels.indexOf(a.level) - levels.indexOf(b.level))
    .slice(0, SUGGESTIONS);
}

// Öffnet das Fenster zu einem Muskel
function openMuscle(muscle) {
  const entry = analyze(balanceDays()).muscles.find(({ key }) => key === muscle);
  const level = levelOf(entry);
  const contributionRow = ({ name, day, sets, isMain }) => `<div class="rev-ex"><b>${esc(name)}</b><span class="muted small">${day} · ${fmtHalf(sets)} ${sets === 1 ? 'Satz' : 'Sätze'}${isMain ? '' : ', hilft nur mit und zählt halb'}</span></div>`;
  const sportRow = entry.sport ? `<div class="rev-ex"><b>Dein Sport</b><span class="muted small">etwa so viel wie ${count(Math.max(1, Math.round(entry.sport)), 'Satz', 'Sätze')}, grob geschätzt</span></div>` : '';
  const exerciseRow = ex => `<div class="ex-row"><img src="${thumb(ex)}" alt="" data-action="detail" data-id="${ex.id}"><div class="grow" data-action="detail" data-id="${ex.id}"><div class="name">${esc(ex.name)}</div><div class="meta">${esc(ex.equipment)}</div></div><button data-action="add-from-detail" data-id="${ex.id}" aria-label="${esc(ex.name)} eintragen">+</button></div>`;
  const inPlan = contributions(muscle).map(contributionRow).join('') + sportRow;
  const options = fitting(muscle).map(exerciseRow).join('');
  modal.open(MUSCLE_WORDS[muscle], `<div class="lead"><i class="lv-dot ${level}" title="${LEVEL_NAMES[level]}"></i>${HEADLINES[level]}</div>
    <p class="muted">${fmtHalf(entry.sets)} Sätze zählen ${week() ? 'in dieser Woche' : 'in den nächsten 7 Tagen'}, geplant oder schon gemacht. Gut sind etwa ${entry.target}.</p>
    <span class="section-label">Das zählt schon mit</span>${inPlan || '<p class="muted small">Noch nichts.</p>'}
    <span class="section-label">Das passt dazu</span>${gearSwitch('muscle-gear').replaceAll('data-action=', `data-m="${muscle}" data-action=`)}
    ${options || '<p class="muted small">Dafür kennt die App hier keine weitere Übung. Schau beim anderen Knopf.</p>'}
    <button style="width:100%;margin-top:14px" data-action="muscle-list" data-m="${muscle}">Alle Übungen für diesen Muskel</button>`);
}

actions.register({
  muscle: data => openMuscle(data.m),
  'muscle-gear': data => {
    setGear(data.on);
    openMuscle(data.m);
  },
});

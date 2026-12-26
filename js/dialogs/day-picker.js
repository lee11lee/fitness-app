// „An welchem Tag?“ Übung oder Sport aus der Liste in den Plan eintragen
import { exById } from '../store.js';
import { week, setWeek, shownDays, dayDate } from '../weeks.js';
import { DAYS, today } from '../dates.js';
import { dayTitle, sportName } from '../sports.js';
import { esc } from '../format.js';
import { actions } from '../ui/actions.js';
import { modal } from '../ui/modal.js';
import { shortDate, weekPicker } from '../ui/week-texts.js';

// Was sich zwischen Übung (ex) und Sport unterscheidet. info: was am Tag schon steht
const KINDS = {
  ex: {
    name: id => exById(id).name,
    attributes: id => `data-action="pick" data-id="${id}" data-swap=""`,
    info: day => `${day.items.length} Übungen`,
    note: '',
  },
  sport: {
    name: sportName,
    attributes: id => `data-action="pick-sport" data-id="${id}"`,
    info: day => day.sport.map(a => esc(sportName(a.id))).join(', '),
    note: '<p class="note">Danach gibst du Dauer und Anstrengung an.</p>',
  },
};

// Fragt nach Woche und Tag. kind: 'ex' für eine Übung, 'sport' für eine Sportart
export function openDayPicker(kind, id) {
  if (week() < 0) setWeek(0); // in früheren Wochen lässt sich nichts eintragen
  const { name, attributes, info, note } = KINDS[kind];
  const days = shownDays();
  const button = d => `<button class="${dayDate(d.key) === today() ? 'on' : ''}" data-day="${d.key}" ${attributes(id)}>
      <span class="d">${d.short}</span> <span class="dt">${shortDate(dayDate(d.key))}</span> ${esc(dayTitle(days[d.key]))} <span class="x">${info(days[d.key])}</span></button>`;
  modal.open(`${name(id)} hinzufügen`, `<span class="section-label">An welchem Tag?</span>${weekPicker(week(), 'pick-week', `data-id="${id}" data-kind-of="${kind}"`)}<div class="btn-list">
    ${DAYS.map(button).join('')}</div>
    ${note}`);
}

actions.register({
  'pick-week': data => {
    setWeek(data.n);
    openDayPicker(data.kindOf, data.id);
  },
});

// Übungsvorschläge, die man auf einen Tag legt: in der Balance und bei den Vorschlägen des Coachs.
// Beide teilen sich den gewählten Tag und die Wahl „Ohne Geräte“ oder „Mit Geräten“.
import { get, update, exById } from '../store.js';
import * as weeks from '../weeks.js';
import { DAYS, addDays, dayName, keyOf, mondayOf, trainDay } from '../dates.js';
import { cleanSets } from '../validate.js';
import { count, esc } from '../format.js';
import { workout } from '../training/workout.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { undoToast } from '../ui/notify.js';
import { shortDate } from '../ui/week-texts.js';
import { thumb } from '../ui/exercise-media.js';
import { switcher } from '../ui/parts.js';
import { addToDay } from './plan-item.js';

let chosenDate = ''; // zuletzt gewählter Tag

// ---------------------------------------------------------------- Tag und Geräte
// Tage zur Auswahl: die nächsten sieben ab heute, in einer kommenden Woche deren Tage. In früheren Wochen keine
function offerDates() {
  const n = weeks.week();
  if (n < 0) return [];
  const daysFrom = first => DAYS.map((_, i) => addDays(first, i));
  const soon = daysFrom(trainDay());
  const shown = daysFrom(weeks.weekStart());
  if (n === 0) return soon;
  return n === 1 ? [...new Set([...soon, ...shown])] : shown;
}
// Gewählter Tag. Er liegt immer in der gezeigten Woche, damit Vorschlag und Figur zusammenpassen
export function offerDate() {
  const start = weeks.weekStart();
  const inWeek = offerDates().filter(date => mondayOf(date) === start);
  return inWeek.includes(chosenDate) ? chosenDate : inWeek[0];
}
// „heute“, „morgen“ oder „am Freitag“
export function dayText(date) {
  if (date === trainDay()) return 'heute';
  return date === addDays(trainDay(), 1) ? 'morgen' : `am ${dayName(keyOf(date))}`;
}
// Knöpfe Heute, Morgen und die Tage danach
export function dayChoice() {
  const names = { [trainDay()]: 'Heute', [addDays(trainDay(), 1)]: 'Morgen' };
  const button = date => {
    const isOn = date === offerDate();
    return `<button class="${isOn ? 'on' : ''}" aria-pressed="${isOn}" data-action="offer-day" data-date="${date}">${names[date] || `${DAYS.find(day => day.key === keyOf(date)).short} ${shortDate(date)}`}</button>`;
  };
  return `<div class="chips offer-days" role="group" aria-label="An welchem Tag?">${offerDates().map(button).join('')}</div>`;
}
// Mit Geräten? Gilt auch für den kurzen Ausgleich, bis man es ändert
export const withGear = () => !!get().settings.counterGear;
// Umschalter „Ohne Geräte“ und „Mit Geräten“
export const gearSwitch = (action = 'offer-gear') => switcher([
  ['Ohne Geräte', `data-action="${action}" data-on=""`, !withGear()],
  ['Mit Geräten', `data-action="${action}" data-on="1"`, withGear()],
]);
// Merkt sich die Wahl der Geräte
export const setGear = on => update(s => { s.settings.counterGear = !!on; });

// ---------------------------------------------------------------- Übungen
// Attribute eines Knopfs, der Übungen einträgt: [{ id, values }], values wie bei addToDay
const addAttributes = entries => `data-action="offer-add" data-entries="${esc(JSON.stringify(entries))}"`;
// Zeile für eine Übung mit Plus-Knopf. info: zweite Zeile, extra: weiterer Knopf davor
export function offerRow({ id, values }, info, extra = '') {
  const ex = exById(id);
  const open = `data-action="detail" data-id="${esc(id)}"`;
  const day = weeks.shownDays()[keyOf(offerDate())];
  const button = day.items.some(it => it.exId === id)
    ? `<button disabled aria-label="${esc(ex.name)} steht schon ${dayText(offerDate())}">✓</button>`
    : `<button ${addAttributes([{ id, values }])} aria-label="${esc(ex.name)} ${dayText(offerDate())} eintragen">+</button>`;
  return `<div class="ex-row offer"><img src="${thumb(ex)}" alt="" ${open}><div class="grow" ${open}><div class="name">${esc(ex.name)}</div><div class="meta">${info}</div></div>${extra}${button}</div>`;
}
// Großer Knopf für alle Übungen auf einmal
export function addAllButton(entries, style = '') {
  const words = ['', 'Übung', 'Beide', 'Alle drei', 'Alle vier'];
  return `<button class="big ${style}" ${addAttributes(entries)}>${words[entries.length] || 'Alle'} ${dayText(offerDate())} eintragen</button>`;
}

// Trägt Übungen am gewählten Tag ein, mit „Rückgängig“. Die Ansicht bleibt offen und zeigt gleich den neuen Stand
function addOffers(entries) {
  const known = entries.filter(({ id }) => exById(id));
  const date = offerDate();
  if (!known.length || !date) return;
  const start = weeks.weekStart();
  const key = keyOf(date);
  const { title, goal } = weeks.shownDays()[key];
  const uids = known.map(({ id, values }) => addToDay(key, id, values && cleanSets(values)));
  const refresh = () => {
    if (start === weeks.weekStart(0)) workout.planChanged(key);
    router.renderInPlace();
  };
  refresh();
  const what = known.length === 1 ? exById(known[0].id).name : count(known.length, 'Übung', 'Übungen');
  undoToast(`${what} ${dayText(date)} eingetragen`, () => {
    const day = weeks.weekDays(start)[key];
    update(() => {
      day.items = day.items.filter(it => !uids.includes(it.uid));
      if (!day.items.length) Object.assign(day, { title, goal });
    });
    refresh();
  });
}

actions.register({
  'offer-day': ({ date }) => {
    chosenDate = date;
    weeks.setWeek(mondayOf(date) === weeks.weekStart(0) ? 0 : Math.max(1, weeks.week()));
    router.renderInPlace();
  },
  'offer-gear': data => {
    setGear(data.on);
    router.renderInPlace();
  },
  'offer-add': data => addOffers(JSON.parse(data.entries)),
});

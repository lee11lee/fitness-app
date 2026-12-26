// „Kurz gegensteuern“: kurzer Ausgleich für heute oder morgen (Reiter Balance) oder für einen Tag mit Sport (Plan)
import { get, update, exById } from '../store.js';
import * as weeks from '../weeks.js';
import { addDays, dayName, keyOf, mondayOf, today } from '../dates.js';
import { counterItem, suggestCounter, swapCounter, weekWith } from '../counter.js';
import { analyze } from '../analysis.js';
import { minutes } from '../short.js';
import { sportName } from '../sports.js';
import { esc } from '../format.js';
import { workout } from '../training/workout.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast, undoToast } from '../ui/notify.js';
import { shortDate } from '../ui/week-texts.js';
import { thumb } from '../ui/exercise-media.js';

// Offener Vorschlag. isFixed: Tag kommt aus dem Plan, seen: beim Tauschen schon gezeigte Übungen
let draft = { date: '', isFixed: false, onlyStretch: false, ids: [], seen: [] };

// Mit Geräten? Gilt, bis man es ändert. Am Anfang ohne, denn das geht überall
const withGear = () => !!get().settings.counterGear;
// Eintrag für den Plan, passend zur Wahl der Geräte
const itemOf = id => counterItem(id, withGear());

// Neuer Vorschlag mit geänderten Angaben
function propose(changes) {
  draft = { ...draft, ...changes, seen: [] };
  draft.ids = suggestCounter(draft.date, { onlyStretch: draft.onlyStretch, withGear: withGear() });
}

// Öffnet den Vorschlag. Ohne date wählt man zwischen heute und morgen
function openCounter({ date }) {
  propose({ date: date || today(), isFixed: !!date, onlyStretch: false });
  showDraft();
}
// Umschalter mit zwei Knöpfen: [[Text, Attribute, gewählt], …]
const switcher = buttons => `<div class="media-switch">${buttons.map(([label, attributes, on]) => `<button class="${on ? 'on' : ''}" aria-pressed="${on}" ${attributes}>${label}</button>`).join('')}</div>`;

// Zeichnet das Fenster
function showDraft() {
  const { date, isFixed, onlyStretch, ids } = draft;
  const items = ids.map(itemOf);
  const sports = weeks.shownDays(mondayOf(date))[keyOf(date)].sport.map(entry => sportName(entry.id));
  const day = `${dayName(keyOf(date))}, ${shortDate(date)}`;
  const intro = sports.length
    ? `Kräftigt, was bei ${esc([...new Set(sports)].join(' und '))} und in deiner Woche zu kurz kommt, und dehnt, was müde wird.`
    : 'Kräftigt, was in deiner Woche zu kurz kommt, und dehnt, was viel arbeitet.';
  const row = it => {
    const ex = exById(it.exId);
    const open = `data-action="detail" data-id="${ex.id}"`;
    return `<div class="ex-row"><img src="${thumb(ex)}" alt="" ${open}><div class="grow" ${open}><div class="name">${esc(ex.name)}</div><div class="meta"><span class="n">${it.sets} × ${esc(it.reps)}</span>${it.weight ? ` · ${it.weight} kg` : ''}</div></div>
      <button class="small" data-action="counter-swap" data-id="${ex.id}">Tauschen</button><button class="small" data-action="counter-del" data-id="${ex.id}" aria-label="${esc(ex.name)} entfernen">✕</button></div>`;
  };
  modal.open('Kurzer Ausgleich', `${isFixed ? `<p class="muted small">${day}</p>` : switcher([0, 1].map(n => {
    const target = addDays(today(), n);
    return [n ? 'Morgen' : 'Heute', `data-action="counter-date" data-date="${target}"`, target === date];
  }))}
    ${switcher([['Kraft + Dehnen', 'data-action="counter-kind" data-stretch=""', !onlyStretch], ['Nur Dehnen', 'data-action="counter-kind" data-stretch="1"', onlyStretch]])}
    ${onlyStretch ? '' : switcher([['Ohne Geräte', 'data-action="counter-gear" data-on=""', !withGear()], ['Mit Geräten', 'data-action="counter-gear" data-on="1"', withGear()]])}
    <p class="muted small">${onlyStretch ? 'Dehnt, was am meisten arbeitet.' : intro}</p>
    ${items.map(row).join('') || '<p class="empty">Keine Übung ausgewählt.</p>'}
    <p class="note">Ca. ${minutes(items, {})} Minuten. ${scoreText(date, items)}</p>
    <button class="primary big" data-action="counter-add" ${items.length ? '' : 'disabled'}>Am ${day} eintragen</button>`);
}
// Was der Vorschlag an der Balance der Woche ändert
function scoreText(date, items) {
  const before = analyze(weekWith(date, [])).score;
  const after = analyze(weekWith(date, items)).score;
  return after > before ? `Balance der Woche: ${before} → ${after}.` : 'Dehnen und einzelne Sätze ändern die Punktzahl der Balance kaum.';
}

// Tauscht eine Übung. Sind alle gezeigt, geht es von vorne los
function swap(id) {
  draft.seen.push(id);
  let next = swapCounter(draft.date, draft.ids, id, draft.seen, withGear());
  if (!next) {
    draft.seen = [id];
    next = swapCounter(draft.date, draft.ids, id, [], withGear());
  }
  if (next) draft.ids = draft.ids.map(other => (other === id ? next : other));
  else toast('Mehr passende Übungen gibt es nicht');
  modal.redraw(showDraft);
}

// Trägt den Ausgleich ein und zeigt den Tag im Plan
function addCounter() {
  const start = mondayOf(draft.date);
  const key = keyOf(draft.date);
  const items = draft.ids.map(itemOf);
  const uids = new Set(items.map(it => it.uid));
  const refresh = () => {
    if (start === weeks.weekStart(0)) workout.planChanged(key);
    router.renderInPlace();
  };
  weeks.keepPreview(start);
  update(() => weeks.weekDays(start)[key].items.push(...items));
  modal.close();
  weeks.setWeek(start > weeks.weekStart(0) ? 1 : 0);
  weeks.fold([key], false);
  router.go('plan');
  refresh();
  undoToast(`Ausgleich am ${dayName(key)} eingetragen`, () => {
    const day = weeks.weekDays(start)[key];
    update(() => { day.items = day.items.filter(it => !uids.has(it.uid)); });
    refresh();
  });
}

actions.register({
  counter: openCounter,
  'counter-date': data => {
    propose({ date: data.date });
    showDraft();
  },
  'counter-kind': data => {
    propose({ onlyStretch: !!data.stretch });
    showDraft();
  },
  'counter-gear': data => {
    update(s => { s.settings.counterGear = !!data.on; });
    propose({});
    showDraft();
  },
  'counter-swap': data => swap(data.id),
  'counter-del': data => {
    draft.ids = draft.ids.filter(id => id !== data.id);
    modal.redraw(showDraft);
  },
  'counter-add': addCounter,
});

// „Kurz gegensteuern“: kurzer Ausgleich für heute oder morgen (Reiter Balance) oder für einen Tag mit Sport (Plan)
import { update, exById } from '../store.js';
import * as weeks from '../weeks.js';
import { addDays, dayName, keyOf, mondayOf, today } from '../dates.js';
import { counterChoices, counterItem, hasCounter, moreCounter, suggestCounter, swapCounter, weekWith, withExercise } from '../counter.js';
import { analyze } from '../analysis.js';
import { rateWeek } from '../rating.js';
import { minutes } from '../short.js';
import { sportName } from '../sports.js';
import { MUSCLE_WORDS } from '../exercises.js';
import { pains } from '../fit.js';
import { esc } from '../format.js';
import { workout } from '../training/workout.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast, undoToast } from '../ui/notify.js';
import { shortDate } from '../ui/week-texts.js';
import { thumb } from '../ui/exercise-media.js';
import { switcher } from '../ui/parts.js';
import { openExercise } from './exercise-dialog.js';
import { gearSwitch, setGear, withGear } from './offers.js';

const NOTHING_MORE = { strength: 0, stretch: 0 };
// Offener Vorschlag. isFixed: Tag kommt aus dem Plan, seen: beim Tauschen schon gezeigte Übungen,
// more: so viele Übungen hat man dazugenommen, isChoosing: Liste zum Aussuchen ist offen,
// isLooking: man sieht sich gerade eine Übung daraus genauer an
let draft = { date: '', isFixed: false, onlyStretch: false, ids: [], seen: [], more: NOTHING_MORE, isChoosing: false, isLooking: false };

// Eintrag für den Plan, passend zur Wahl der Geräte
const itemOf = id => counterItem(id, withGear());

// Neuer Vorschlag mit geänderten Angaben. Er bleibt so lang, wie man ihn gemacht hat
function propose(changes) {
  draft = { ...draft, ...changes, seen: [] };
  draft.ids = suggestCounter(draft.date, { onlyStretch: draft.onlyStretch, withGear: withGear(), more: draft.more });
}

// Öffnet den Vorschlag. Ohne date wählt man zwischen heute und morgen
function openCounter({ date }) {
  propose({ date: date || today(), isFixed: !!date, onlyStretch: false, more: NOTHING_MORE, isChoosing: false, isLooking: false });
  showDraft();
}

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
    return exerciseRow(ex, `<span class="n">${it.sets} × ${esc(it.reps)}</span>${it.weight ? ` · ${it.weight} kg` : ''}`, `<button class="small" data-action="counter-swap" data-id="${ex.id}">Tauschen</button><button class="small" data-action="counter-del" data-id="${ex.id}" aria-label="${esc(ex.name)} entfernen">✕</button>`);
  };
  const isMore = hasCounter(date);
  modal.open(isMore ? 'Ausgleich erweitern' : 'Kurzer Ausgleich', `${isFixed ? `<p class="muted small">${day}</p>` : switcher([0, 1].map(n => {
    const target = addDays(today(), n);
    return [n ? 'Morgen' : 'Heute', `data-action="counter-date" data-date="${target}"`, target === date];
  }))}
    ${switcher([['Kraft + Dehnen', 'data-action="counter-kind" data-stretch=""', !onlyStretch], ['Nur Dehnen', 'data-action="counter-kind" data-stretch="1"', onlyStretch]])}
    ${onlyStretch ? '' : gearSwitch('counter-gear')}
    ${isMore ? '<p class="muted small">Was schon eingetragen ist, bleibt. Das hier kommt dazu.</p>' : ''}
    <p class="muted small">${onlyStretch ? 'Dehnt, was am meisten arbeitet.' : intro}</p>
    ${items.map(row).join('') || '<p class="empty">Keine Übung ausgewählt.</p>'}
    ${moreHtml()}
    ${pains().length ? `<p class="note">Rücksicht genommen auf: ${esc(pains().join(', '))}. Bei Schmerzen lass das bitte abklären.</p>` : ''}
    <p class="note">Ca. ${minutes(items, {})} Minuten. ${scoreText(date, items)}</p>
    <button class="primary big" data-action="counter-add" ${items.length ? '' : 'disabled'}>Am ${day} eintragen</button>`);
}
// Zeile einer Übung. info: zweite Zeile, buttons: Knöpfe rechts
function exerciseRow(ex, info, buttons) {
  const open = `data-action="counter-detail" data-id="${ex.id}"`;
  return `<div class="ex-row"><img src="${thumb(ex)}" alt="" ${open}><div class="grow" ${open}><div class="name">${esc(ex.name)}</div><div class="meta">${info}</div></div>
      ${buttons}</div>`;
}
// Mehr Übungen: die App wählt eine dazu, oder man sucht selbst aus
function moreHtml() {
  const { onlyStretch, isChoosing } = draft;
  return `<div class="btn-row">
      ${onlyStretch ? '' : '<button data-action="counter-more" data-stretch="">+ Kraft</button>'}
      <button data-action="counter-more" data-stretch="1">+ Dehnen</button>
      <button class="${isChoosing ? 'on' : ''}" data-action="counter-choose" aria-expanded="${isChoosing}">Aussuchen</button>
    </div>${isChoosing ? choicesHtml() : ''}`;
}
// Liste zum Aussuchen, das Nützlichste zuerst
function choicesHtml() {
  const { strength, stretch } = counterChoices(draft.date, draft.ids, withGear());
  const row = id => {
    const ex = exById(id);
    return exerciseRow(ex, ex.primary.map(muscle => MUSCLE_WORDS[muscle]).join(', '), `<button data-action="counter-pick" data-id="${id}" aria-label="${esc(ex.name)} dazunehmen">+</button>`);
  };
  const part = (title, ids) => (ids.length ? `<h3 class="lib-h">${title}</h3>${ids.map(row).join('')}` : '');
  const html = (draft.onlyStretch ? '' : part('Kraft', strength)) + part('Dehnen', stretch);
  return `<div class="counter-choices">${html || '<p class="empty">Du hast schon alles dabei.</p>'}</div>`;
}
// Was der Vorschlag an der Balance der Woche ändert
function scoreText(date, items) {
  const before = rateWeek(analyze(weekWith(date, [])));
  const after = rateWeek(analyze(weekWith(date, items)));
  if (!after || after.points <= (before?.points || 0)) return 'Dehnen und einzelne Sätze ändern die Balance der Woche kaum.';
  const name = after.name.toLowerCase();
  return after.level > (before?.level ?? 0) ? `Damit wird die Balance der Woche ${name}.` : `Die Balance der Woche wird etwas besser, bleibt aber ${name}.`;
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

// Merkt sich, dass man eine Übung mehr (1) oder weniger (-1) will
function countMore(id, change) {
  const kind = exById(id).stretch ? 'stretch' : 'strength';
  draft.more = { ...draft.more, [kind]: Math.max(0, draft.more[kind] + change) };
}
// Nimmt eine Übung in den Vorschlag auf
function include(id) {
  draft.ids = withExercise(draft.ids, id);
  countMore(id, 1);
}
// Die App legt eine Übung dazu. Bringt keine mehr etwas, öffnet sich die Liste zum Aussuchen
function addMore(stretch) {
  const id = moreCounter(draft.date, draft.ids, { stretch, withGear: withGear() });
  if (id) include(id);
  else {
    draft.isChoosing = true;
    toast(stretch ? 'Mehr passende Dehnungen gibt es nicht' : 'Mehr Kraft braucht deine Woche gerade nicht. Such dir sonst selbst etwas aus.');
  }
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
  weeks.setWeek(weeks.offsetOf(start));
  weeks.fold([key], false);
  router.go('plan');
  refresh();
  undoToast(`Ausgleich am ${dayName(key)} eingetragen`, () => {
    const day = weeks.weekDays(start)[key];
    update(() => { day.items = day.items.filter(it => !uids.has(it.uid)); });
    refresh();
  });
}

// Zeigt eine Übung genauer. Schließt man sie, steht der Vorschlag wieder da wie vorher
function look(id) {
  draft.isLooking = true;
  openExercise(id);
}
modal.onClose(() => {
  if (!draft.isLooking) return;
  draft.isLooking = false;
  const { tab } = router;
  queueMicrotask(() => { // erst danach steht fest, ob man in einen anderen Reiter gegangen ist
    if (router.tab === tab && !modal.isOpen) showDraft();
  });
});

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
    setGear(data.on);
    propose({});
    showDraft();
  },
  'counter-swap': data => swap(data.id),
  'counter-del': data => {
    draft.ids = draft.ids.filter(id => id !== data.id);
    countMore(data.id, -1);
    modal.redraw(showDraft);
  },
  'counter-detail': data => look(data.id),
  'counter-more': data => addMore(!!data.stretch),
  'counter-choose': () => {
    draft.isChoosing = !draft.isChoosing;
    modal.redraw(showDraft);
  },
  'counter-pick': data => {
    include(data.id);
    modal.redraw(showDraft);
  },
  'counter-add': addCounter,
});

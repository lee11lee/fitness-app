// Fenster „Zeit und Geräte“: einen Tag für dieses eine Datum umstellen, auch noch kurz vor dem Training. Der eigentliche Plan
// bleibt gemerkt, und die nächste Programmwoche entsteht wieder aus ihm.
import { update, exById } from '../store.js';
import * as weeks from '../weeks.js';
import { dayName } from '../dates.js';
import { itemStates } from '../log.js';
import { fullItems } from '../today.js';
import { adaptDay, isBareDay } from '../adapt.js';
import { minutes } from '../short.js';
import { bareWarmup } from '../warmup.js';
import { dayTitle } from '../sports.js';
import { esc, weightTxt } from '../format.js';
import { workout } from '../training/workout.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { undoToast } from '../ui/notify.js';
import { switcher } from '../ui/parts.js';
import { thumb } from '../ui/exercise-media.js';
import { shortDate } from '../ui/week-texts.js';

const TIMES = [15, 20, 30, 45, 60, 75];
let choice = null; // offene Wahl: { key, bare, min }

// Geschaffte Sätze je uid
function doneSets(key) {
  const states = itemStates(weeks.weekDays()[key].items, weeks.dayDate(key));
  return Object.fromEntries(states.map(({ it, done }) => [it.uid, done]));
}

// Öffnet das Fenster für einen Tag der gezeigten Woche
function openAdaptDialog(key) {
  const day = weeks.weekDays()[key];
  choice = { key, bare: day.fit ? day.fit.bare : isBareDay(day.items), min: day.fit?.min || 0 };
  draw();
}
// Zeichnet Wahl und Ergebnis
function draw() {
  const { key, bare, min } = choice;
  const day = weeks.weekDays()[key];
  const done = doneSets(key);
  const whole = adaptDay(day, { bare, min: 0 }, done);
  const full = minutes(whole.items, {}, [], day.mix);
  const { items } = min ? adaptDay(day, { bare, min }, done) : whole;
  const timeButton = n => `<button class="${min === n ? 'on' : ''}" aria-pressed="${min === n}" data-action="adapt-time" data-min="${n}">${n ? `${n} Min` : `Alles, ca. ${full} Min`}</button>`;
  const row = it => {
    const ex = exById(it.exId);
    const instead = it.was && it.was !== it.exId ? `<br>statt ${esc(exById(it.was)?.name || 'der geplanten Übung')}` : '';
    return `<div class="ex-row"><img src="${thumb(ex)}" alt="" data-action="detail" data-id="${ex.id}"><div class="grow"><div class="name">${esc(ex.name)}</div><div class="meta">${esc(it.sets)} × ${esc(it.reps)} · ${weightTxt(it.weight)}${instead}</div></div></div>`;
  };
  modal.open('Zeit und Geräte', `<p class="muted small">${dayName(key)}, ${shortDate(weeks.dayDate(key))}: ${esc(dayTitle(day))}. Gilt nur für diesen Tag, dein eigentlicher Plan bleibt gemerkt.</p>
    ${switcher([
      ['Ohne Geräte', 'data-action="adapt-gear" data-on="1"', bare],
      ['Mit Geräten', 'data-action="adapt-gear" data-on=""', !bare],
    ])}
    <div class="chips adapt-times" role="group" aria-label="Wie viel Zeit?">${[0, ...TIMES.filter(n => n < full - 2)].map(timeButton).join('')}</div>
    <span class="section-label">So sieht der Tag dann aus · ca. ${minutes(items, {}, [], day.mix)} Min</span>
    ${items.map(row).join('') || '<p class="empty">Dafür finde ich keine passenden Übungen.</p>'}
    ${whole.dropped.length ? `<p class="note">Ohne guten Ersatz: ${whole.dropped.map(esc).join(', ')}.</p>` : ''}
    <button class="primary big" style="margin-top:12px" data-action="adapt-take" ${items.length ? '' : 'disabled'}>Übernehmen</button>
    ${day.fit ? '<button style="width:100%;margin-top:8px" data-action="adapt-off">Wieder wie geplant</button>' : ''}`);
}
// Ändert die Wahl und zeigt das Ergebnis
function choose(change) {
  Object.assign(choice, change);
  modal.redraw(draw);
}
// Stellt den Tag um. fit null: wieder wie geplant
function apply(fit) {
  const { key } = choice;
  const start = weeks.weekStart();
  const days = weeks.weekDays(start);
  const before = JSON.stringify(days[key]);
  const full = fullItems(days[key]);
  const wanted = fit || { bare: isBareDay(full), min: 0 };
  const { items } = adaptDay(days[key], wanted, doneSets(key));
  const isPlan = !wanted.min && wanted.bare === isBareDay(full);
  update(() => Object.assign(days[key], { items, short: undefined, full: isPlan ? undefined : full, fit: isPlan ? undefined : wanted }));
  if (wanted.bare) update(() => { days[key].warmup = bareWarmup(days[key]); });
  modal.close();
  const refresh = () => {
    if (start === weeks.weekStart(0)) workout.planChanged(key);
    router.renderInPlace();
  };
  refresh();
  undoToast(isPlan ? 'Wieder wie geplant' : `${dayName(key)} umgestellt`, () => {
    update(() => { weeks.weekDays(start)[key] = JSON.parse(before); });
    refresh();
  });
}

actions.register({
  adapt: data => openAdaptDialog(data.day),
  'adapt-gear': data => choose({ bare: !!data.on, min: 0 }),
  'adapt-time': data => choose({ min: Number(data.min) }),
  'adapt-take': () => apply({ bare: choice.bare, min: choice.min }),
  'adapt-off': () => apply(null),
});

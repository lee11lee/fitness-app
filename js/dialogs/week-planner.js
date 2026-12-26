// Fenster „Woche planen“: Die App stellt die gezeigte Woche selbst zusammen, sofort und ohne Coach.
import { exById } from '../store.js';
import * as weeks from '../weeks.js';
import { DAYS, isPast } from '../dates.js';
import { planWeek, suggestDays, suggestMinutes } from '../planner.js';
import { isBareDay } from '../adapt.js';
import { respectedText } from '../fit.js';
import { sportName } from '../sports.js';
import { esc, weightTxt } from '../format.js';
import { minutes } from '../short.js';
import { workout } from '../training/workout.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast } from '../ui/notify.js';
import { shortDate, weekRange } from '../ui/week-texts.js';
import { withGear } from './offers.js';

const TIMES = [20, 30, 45, 60, 75, 90];
const NEXT = { '': 'gear', gear: 'bare', bare: '' }; // Reihenfolge beim Antippen eines Tages
const LABEL = { '': 'Frei', gear: 'Mit Geräten', bare: 'Ohne Geräte' };
let plan = null; // offener Vorschlag: { start, choices: Tag -> 'gear' | 'bare', min, avoid, days }

// Öffnet den Planer für die gezeigte Woche. Tage ohne Geräte bleiben es
function openPlanner() {
  if (weeks.week() < 0) weeks.setWeek(0);
  const start = weeks.weekStart();
  const shown = weeks.shownDays(start);
  const gearOf = key => {
    const { items } = shown[key];
    return (items.length ? isBareDay(items) : !withGear() && isHomeOnly(shown)) ? 'bare' : 'gear';
  };
  plan = { start, choices: Object.fromEntries(suggestDays(start).map(key => [key, gearOf(key)])), min: suggestMinutes(), avoid: new Set() };
  draw();
}
// War bisher jeder Trainingstag ohne Geräte?
function isHomeOnly(days) {
  const trained = Object.values(days).filter(day => day.items.length);
  return trained.length > 0 && trained.every(day => isBareDay(day.items));
}

// Zeichnet Wahl und Vorschlag
function draw() {
  const { start, choices, min, avoid } = plan;
  const shown = weeks.shownDays(start);
  plan.days = planWeek(start, choices, min, avoid);
  const chosen = DAYS.filter(({ key }) => choices[key]);
  const times = [...new Set([...TIMES, min])].sort((a, b) => a - b);
  const dayRow = ({ key, name, short }) => {
    const sport = shown[key].sport.map(entry => sportName(entry.id)).join(', ');
    const over = isPast(weeks.dayDate(key, start));
    const value = choices[key] || '';
    return `<button class="${value ? 'on' : ''}" data-action="wp-day" data-day="${key}" aria-label="${name}: ${over ? 'vorbei' : LABEL[value]}" ${over ? 'disabled' : ''}><b>${short}</b><span class="grow">${shortDate(weeks.dayDate(key, start))}${sport ? ` · ${esc(sport)}` : ''}</span><span>${over ? 'Vorbei' : LABEL[value]}</span></button>`;
  };
  modal.open('Woche planen', `<p class="muted small">${weekRange(start)} · Tippe auf einen Tag, um zwischen „Mit Geräten“, „Ohne Geräte“ und „Frei“ zu wechseln.</p>
    <div class="wp-days">${DAYS.map(dayRow).join('')}</div>
    <span class="section-label" style="margin-top:14px">Zeit pro Training</span>
    <div class="chips wp-times" role="group" aria-label="Zeit pro Training">${times.map(n => `<button class="${n === min ? 'on' : ''}" aria-pressed="${n === min}" data-action="wp-time" data-min="${n}">${n} Min</button>`).join('')}</div>
    <span class="section-label">Vorschlag</span>
    ${chosen.map(day => previewHtml(day, plan.days[day.key], start)).join('') || '<p class="empty">Wähle oben mindestens einen Tag.</p>'}
    <p class="note">${esc(respectedText())}. Sport im Plan zählt mit.</p>
    ${chosen.length ? `<button class="primary big" data-action="wp-take">Übernehmen</button>
    <button style="width:100%;margin-top:8px" data-action="wp-other">Andere Übungen</button>` : ''}
    <p class="note">${Object.values(shown).some(day => day.items.length) ? 'Ersetzt die Übungen ab heute, Abgehaktes und Sport bleiben. ' : ''}Danach kannst du jede Übung tauschen und jeden Tag noch umstellen.</p>`);
}
// Ein Tag im Vorschlag
function previewHtml({ short }, day, start) {
  if (!day) return '';
  const row = it => `<div class="row small"><span class="grow">${esc(exById(it.exId).name)}</span><span class="muted">${esc(it.sets)} × ${esc(it.reps)}${it.weight ? ` · ${weightTxt(it.weight)}` : ''}</span></div>`;
  return `<div class="card" data-start="${start}"><div class="row"><div class="lead grow">${short} · ${esc(day.title)}</div><span class="muted small">ca. ${minutes(day.items, {})} Min</span></div>${day.items.map(row).join('')}</div>`;
}
// Ändert die Wahl und zeichnet neu
function change(values) {
  Object.assign(plan, values);
  modal.redraw(draw);
}
// Übernimmt den Vorschlag, der alte Plan lässt sich zurückholen
function takeWeek() {
  const { start, days } = plan;
  const isRunning = workout.session && start === weeks.weekStart(0);
  if (isRunning && !confirm('Das laufende Training wird beendet. Deine Sätze bleiben gespeichert. Plan übernehmen?')) return;
  if (isRunning) workout.end();
  weeks.setPlans([{ start, days: weeks.fillWeek(start, days) }], 'Woche von der App geplant', undefined, true);
  modal.close();
  router.go('plan');
  weeks.setWeek(Math.max(0, Array.from({ length: weeks.WEEKS_AHEAD + 1 }, (_, n) => weeks.weekStart(n)).indexOf(start)));
  router.render();
  toast('Woche geplant');
}

actions.register({
  'week-plan': openPlanner,
  'wp-day': ({ day }) => change({ choices: { ...plan.choices, [day]: NEXT[plan.choices[day] || ''] } }),
  'wp-time': data => change({ min: Number(data.min) }),
  'wp-other': () => change({ avoid: new Set([...plan.avoid, ...Object.values(plan.days).flatMap(day => day.items.map(it => it.exId))]) }),
  'wp-take': takeWeek,
});

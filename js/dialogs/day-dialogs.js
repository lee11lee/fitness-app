// Einen Tag im Wochenplan ändern: Trainingsziel, sortieren, kopieren, verschieben und leeren
import { update, exById } from '../store.js';
import * as weeks from '../weeks.js';
import { DAYS, dayName, today, isPast } from '../dates.js';
import { uid } from '../validate.js';
import { fullItems, planned } from '../today.js';
import { GOALS, setGoal, goalOk, weightHints, explosiveSwaps, sortItems } from '../goals.js';
import { startWeight } from '../plans.js';
import { dayTitle } from '../sports.js';
import { esc, count } from '../format.js';
import { workout } from '../training/workout.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast, undoToast } from '../ui/notify.js';
import { orderHint, orderSwitch } from './order-dialog.js';
import { shortDate, weekPicker } from '../ui/week-texts.js';

const RUNNING = 'An dem Tag läuft gerade ein Training';
const MORE = '<span class="chev" style="margin-left:auto">›</span>';
const isRunning = (dayKey, start = weeks.weekStart()) => workout.session?.day === dayKey && start === weeks.weekStart(0);

// Ändert einen Tag der angesehenen Woche und bietet „Rückgängig“ an. change bekommt den Tag
function changeDay(dayKey, message, change) {
  const start = weeks.weekStart();
  const before = JSON.stringify(weeks.weekDays()[dayKey]);
  const refresh = () => {
    if (weeks.week() === 0) workout.planChanged(dayKey, { skipWarmup: true });
    router.renderInPlace();
  };
  update(() => change(weeks.weekDays()[dayKey]));
  refresh();
  undoToast(message, () => {
    update(() => { weeks.weekDays(start)[dayKey] = JSON.parse(before); });
    refresh();
  });
}

// ---------------------------------------------------------------- Trainingsziel
const SOURCES = `„Maximum“ ist das Gewicht, das du genau einmal sauber schaffst. Die App schätzt es nur. Die Zahl der Aufwärmsätze ist Konvention, Studien dazu sind gemischt. Quelle: <a href="https://acsm.org/wp-content/uploads/2026/03/Pronouncement-ppt-deck_resistance-training-ps.pdf" target="_blank" rel="noopener">ACSM-Leitlinie 2026</a>, zu den Pausen <a href="https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full" target="_blank" rel="noopener">Übersichtsarbeit 2024</a>.`;

// Erklärt das Ziel des Tages und wie gut es belegt ist
function openGoalInfo(dayKey) {
  const day = weeks.weekDays()[dayKey];
  const card = ([key, goal]) => `<div class="card"><div class="lead">${goal.name}${day.goal === key ? ' · gewählt' : ''}</div><p>${goal.text}</p><p class="muted small">${goal.load} · ${goal.reserve}</p><p class="note">${goal.proof}</p></div>`;
  const hasOwnValues = day.vals?.own && day.goal;
  modal.open('Trainingsziele', `${Object.entries(GOALS).map(card).join('')}
    <p class="note">${SOURCES}</p>
    ${hasOwnValues ? `<button style="width:100%" data-action="goal" data-day="${dayKey}" data-goal="own">Meine Werte von vorher zurückholen</button>` : ''}`);
}
// goal 'own': die Werte vor der ersten Auswahl
function chooseGoal(dayKey, goal) {
  const day = weeks.weekDays()[dayKey];
  if (day.goal === goal) return openGoalInfo(dayKey);
  if (goal !== 'own' && !goalOk(day, goal)) return toast('Maximalkraft braucht Gewichte');
  if (modal.isOpen) modal.close();
  const message = goal === 'own' ? 'Deine Werte sind zurück' : `Ziel: ${GOALS[goal].name}`;
  changeDay(dayKey, message, d => setGoal(d, goal, weeks.easyWeek()));
}
// Übernimmt alle vorgeschlagenen Gewichte
function takeWeightHints(dayKey) {
  changeDay(dayKey, 'Gewichte übernommen', day => {
    for (const hint of weightHints(day)) {
      day.items.find(it => it.uid === hint.uid).weight = hint.to;
      if (workout.session && !weeks.week()) delete workout.session.weights[hint.uid];
    }
    day.askW = undefined;
  });
}
// Tauscht die ersten Beinübungen gegen ihre explosive Variante
function useExplosiveSwaps(dayKey) {
  changeDay(dayKey, 'Explosive Varianten eingesetzt', day => {
    for (const { uid: itemUid, to } of explosiveSwaps(day)) {
      const it = day.items.find(x => x.uid === itemUid);
      it.plain = { exId: it.exId, weight: it.weight }; // für den Weg zurück zu einem anderen Ziel
      it.exId = to;
      it.weight = startWeight(exById(to));
    }
    day.items = sortItems(day.items);
  });
}

// ---------------------------------------------------------------- Mehr
// Fenster „Mehr“ zu einem Tag
function openDayMenu(dayKey) {
  const day = weeks.weekDays()[dayKey];
  const n = day.items.length;
  const content = [count(n, 'Übung', 'Übungen'), day.sport.length && 'Sport', day.warmup.length && 'Aufwärmen'].filter(Boolean);
  const contentText = content.join(', ').replace(/, ([^,]*)$/, ' und $1');
  modal.open(`${dayName(dayKey)}: ${dayTitle(day)}`, `${n > 1 ? `<span class="section-label">Sätze machen</span>${orderSwitch('day-mix', !!day.mix, `data-day="${dayKey}"`)}<p class="note">${orderHint(!!day.mix, day.items)}</p>` : ''}
    <div class="btn-list"><button data-action="copy-day" data-day="${dayKey}">Auf einen anderen Tag kopieren${MORE}</button>
    <button data-action="move-day" data-day="${dayKey}" data-n="${weeks.week()}">Auf einen anderen Tag verschieben${MORE}</button>
    ${n > 1 ? `<button data-action="sort-day" data-day="${dayKey}">Reihenfolge ordnen<span class="x">Schweres zuerst, Rumpf zuletzt</span></button>` : ''}
    ${n && !isPast(weeks.dayDate(dayKey)) ? `<button data-action="adapt" data-day="${dayKey}">Zeit und Geräte<span class="x">nur für diesen Tag</span></button>` : ''}
    ${weeks.dayDate(dayKey) === today() ? `${n ? `<button data-action="log-day" data-date="${today()}">Ohne Timer abhaken${MORE}</button>` : ''}` : ''}
    <button class="danger" data-action="clear-day" data-day="${dayKey}">Tag leeren<span class="x">${contentText}</span></button></div>
    <p class="note">Was du schon abgehakt hast, bleibt beim Leeren im Verlauf.</p>`);
}

// Nacheinander oder im Wechsel, im Plan festgelegt. Läuft der Tag gerade, macht das Training gleich so weiter
function setDayMix(dayKey, on) {
  update(() => { weeks.weekDays()[dayKey].mix = on || undefined; });
  if (isRunning(dayKey)) workout.setMix(on);
  router.renderInPlace();
  modal.redraw(() => openDayMenu(dayKey));
}

// Fragt, auf welchen Tag kopiert wird
function openCopyDialog(dayKey) {
  const days = weeks.weekDays();
  const button = d => `<button data-action="copy-to" data-from="${dayKey}" data-to="${d.key}"><span class="d">${d.short}</span> ${esc(dayTitle(days[d.key]))}</button>`;
  const targets = DAYS.filter(d => d.key !== dayKey);
  modal.open('Tag kopieren nach…', `<div class="btn-list">${targets.map(button).join('')}</div><p class="note">Der Zieltag wird ersetzt.</p>`);
}
// Kopiert Übungen und Aufwärmen auf einen anderen Tag derselben Woche
function copyDay(fromKey, toKey) {
  const days = weeks.weekDays();
  const { title, warmup, goal, mix } = days[fromKey];
  const items = fullItems(days[fromKey]).map(planned); // der eigentliche Plan, ohne was nur für diesen Tag galt
  const replaced = days[toKey].items.length;
  if (replaced && !confirm(`${dayName(toKey)} hat schon ${replaced} Übungen. Ersetzen?`)) return;
  update(() => {
    days[toKey] = { ...days[toKey], title, warmup: [...warmup], goal, mix, vals: undefined, askW: undefined, short: undefined, full: undefined, fit: undefined, items: items.map(it => ({ ...it, uid: uid() })) };
  });
  modal.close();
  router.render();
}

// ---------------------------------------------------------------- Verschieben
// Übungen, Sport und Aufwärmen ziehen zusammen um. Belegte Tage tauschen, damit nichts verloren geht. n: Woche des Ziels
function openMoveDialog(dayKey, n) {
  const start = weeks.weekStart(n);
  const days = weeks.shownDays(start);
  const own = weeks.dayDate(dayKey);
  const targets = DAYS.map(d => ({ ...d, date: weeks.dayDate(d.key, start) })).filter(({ date }) => date !== own && !isPast(date));
  const button = ({ key, short, date }) => {
    const day = days[key];
    const isTaken = day.items.length || day.sport.length;
    return `<button data-action="move-to" data-day="${dayKey}" data-to="${key}" data-n="${n}"><span class="d">${short}</span> <span class="dt">${shortDate(date)}</span> ${esc(dayTitle(day))}<span class="x">${isTaken ? 'tauscht' : 'frei'}</span></button>`;
  };
  modal.open(`${dayName(dayKey)} verschieben`, `${weekPicker(n, 'move-day', `data-day="${dayKey}"`)}
    ${targets.length ? `<div class="btn-list">${targets.map(button).join('')}</div>` : '<p class="empty">In dieser Woche ist kein Tag mehr übrig.</p>'}
    <p class="note">Übungen, Sport und Aufwärmen ziehen zusammen um. Steht am anderen Tag schon etwas, tauschen die beiden Tage.</p>`);
}
// Verschiebt einen Tag. n: Wochen ab der laufenden
function moveDay(fromKey, toKey, n) {
  const from = { start: weeks.weekStart(), key: fromKey };
  const to = { start: weeks.weekStart(n), key: toKey };
  const isBlocked = () => [from, to].some(({ start, key }) => isRunning(key, start));
  if (isBlocked()) return toast(RUNNING);
  const wasTaken = weeks.hasPlan({ day: weeks.shownDays(to.start)[toKey] });
  weeks.swapDays(from, to);
  modal.close();
  if (n === weeks.week()) weeks.fold([toKey], false);
  router.renderInPlace();
  const target = `${dayName(toKey)}, ${shortDate(weeks.dayDate(toKey, to.start))}`;
  undoToast(`${wasTaken ? 'Getauscht mit' : 'Verschoben auf'} ${target}`, () => {
    if (isBlocked()) return toast(RUNNING);
    weeks.swapDays(from, to);
    router.renderInPlace();
  });
}

// ---------------------------------------------------------------- Leeren
// Entfernt Übungen, Sport und Aufwärmen. Erledigtes bleibt in log und sportLog
function clearDay(dayKey) {
  if (isRunning(dayKey)) {
    if (!confirm('An diesem Tag läuft gerade ein Training. Beenden und den Tag leeren?')) return;
    workout.end();
  }
  const start = weeks.weekStart();
  weeks.keepPreview(start);
  const { title, items, sport, warmup, goal, mix, vals, full, fit } = weeks.weekDays()[dayKey];
  const put = values => {
    update(() => Object.assign(weeks.weekDays(start)[dayKey], values));
    weeks.settleWeek(start);
    router.renderInPlace();
  };
  modal.close();
  put({ title: 'Ruhetag', items: [], sport: [], warmup: [], goal: undefined, mix: undefined, vals: undefined, askW: undefined, full: undefined, fit: undefined });
  undoToast(`${dayName(dayKey)} geleert`, () => {
    const isTaken = weeks.hasPlan({ day: weeks.weekDays(start)[dayKey] });
    if (isTaken && !confirm('An dem Tag steht schon etwas Neues. Durch das Alte ersetzen?')) return;
    put({ title, items, sport, warmup, goal, mix, vals, full, fit });
  });
}

actions.register({
  goal: data => chooseGoal(data.day, data.goal),
  'goal-info': data => openGoalInfo(data.day),
  'w-no': data => {
    update(() => { weeks.weekDays()[data.day].askW = undefined; });
    router.renderInPlace();
  },
  'w-take': data => takeWeightHints(data.day),
  boom: data => useExplosiveSwaps(data.day),
  'day-more': data => openDayMenu(data.day),
  'day-mix': data => setDayMix(data.day, !!data.on),
  'sort-day': data => {
    modal.close();
    changeDay(data.day, 'Nach den Regeln sortiert', day => { day.items = sortItems(day.items); });
  },
  'copy-day': data => openCopyDialog(data.day),
  'copy-to': data => copyDay(data.from, data.to),
  'move-day': data => openMoveDialog(data.day, Number(data.n)),
  'move-to': data => moveDay(data.day, data.to, Number(data.n)),
  'clear-day': data => clearDay(data.day),
});

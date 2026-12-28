// Nur für heute: Training kürzen („Wenig Zeit“) und Übungen ersetzen, wenn ein Gerät fehlt. Der Plan bleibt, wie er ist.
import { get, exById } from '../store.js';
import { lastLog } from '../log.js';
import { dayProgress, resetToday, setShort, shortSets, swapToday, unswap } from '../today.js';
import { minutes, shorten } from '../short.js';
import { startWeight } from '../plans.js';
import { esc } from '../format.js';
import { workout } from '../training/workout.js';
import { $scroll } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast } from '../ui/notify.js';
import { alternativesHtml } from './alternatives-list.js';
import { goalSetsFor } from './plan-item.js';

// ---------------------------------------------------------------- Wenig Zeit
const CHOICES = [15, 20, 30, 45, 60]; // Minuten

// Geschaffte Sätze je Übung. Beim Wiederholen zählt nur der laufende Durchgang
function doneSets(dayKey) {
  const { session } = workout;
  if (session?.day === dayKey && session.repeat) return session.items.map((_, i) => session.doneSets(i));
  return dayProgress(dayKey).done;
}

// Wird an dem Tag im Wechsel trainiert? Im laufenden Training gilt, was dort gewählt ist
const isMixed = dayKey => (workout.session?.day === dayKey ? workout.session.isMixed : !!get().days[dayKey].mix);

// Fragt, wie viel Zeit heute ist
function openShortDialog(dayKey) {
  const { items } = get().days[dayKey];
  const mix = isMixed(dayKey);
  const done = doneSets(dayKey);
  const full = minutes(items, {}, done, mix);
  const seen = new Set();
  const choice = min => {
    const sets = shorten(items, min, done, mix);
    const result = JSON.stringify(sets);
    if (seen.has(result)) return ''; // zwei Zeiten, gleiches Ergebnis: die kürzere reicht
    seen.add(result);
    const left = items.map((it, i) => ({ it, open: sets[it.uid] - (done[i] || 0) })).filter(x => x.open > 0);
    return `<button data-action="short-set" data-day="${dayKey}" data-min="${min}"><span class="d">${min}<span class="unit"> min</span></span><span class="grow small">${left.map(({ it, open }) => `${open} × ${esc(exById(it.exId).name)}`).join('<br>')}</span></button>`;
  };
  const choices = CHOICES.filter(min => min < full - 2).map(choice).join('');
  const intro = done.some(Boolean) ? 'Alles, was noch offen ist, dauert' : 'Das ganze Training dauert';
  const body = choices
    ? `<p class="muted small">Die wichtigsten Übungen bleiben. ${intro} etwa ${full} Minuten. Dein Plan ändert sich nicht, morgen steht wieder alles da.</p><div class="btn-list short-list">${choices}</div>`
    : `<p>Der Rest dauert nur noch etwa ${Math.max(1, full)} Minuten, kürzer geht es kaum.</p>`;
  const undo = shortSets(dayKey) ? `<button style="width:100%;margin-top:10px" data-action="short-off" data-day="${dayKey}">Doch alles trainieren</button>` : '';
  modal.open('Wie viel Zeit hast du?', `${body}
    ${undo}`);
}
// sets: Sätze je Übung, null = wieder das ganze Training
function applyShort(dayKey, sets) {
  setShort(dayKey, sets);
  modal.close();
  workout.planChanged(dayKey);
  router.renderInPlace();
  if (router.tab === 'workout') $scroll.scrollTo(0, 0);
}

// ---------------------------------------------------------------- Gerät fehlt
// Zeigt Ersatz für eine Übung, nur für heute
function openSwapDialog(dayKey, itemUid) {
  const { items } = get().days[dayKey];
  const it = items.find(x => x.uid === itemUid);
  if (!it) return;
  const inPlan = [...items.map(x => x.exId), it.swap?.exId];
  const list = alternativesHtml(it.exId, inPlan, `data-action="swap-today" data-day="${dayKey}" data-uid="${itemUid}"`);
  modal.open('Gerät fehlt?', `<p class="muted small">Ersatz für ${esc(exById(it.exId).name)}, nur für heute. Nächstes Mal steht wieder die geplante Übung da. Was schon geschafft ist, zählt.</p>
    ${list || '<p class="empty">Dafür habe ich keinen guten Ersatz. Mit › geht es zur nächsten Übung.</p>'}
    <p class="note">Gleichwertige Übungen stehen oben. „Andere Bewegung“ trifft ähnliche Muskeln, ist aber nicht dasselbe. Deine Ausstattung trägst du unter „Über dich“ ein.</p>`);
}
// Zeichnet neu und führt das laufende Training mit der getauschten Übung fort
function afterSwap(itemUid) {
  modal.close();
  if (!workout.itemSwapped(itemUid)) router.render();
}

actions.register({
  short: data => openShortDialog(data.day),
  'short-set': ({ day, min }) => {
    applyShort(day, shorten(get().days[day].items, Number(min), doneSets(day), isMixed(day)));
    toast(`Heute gekürzt auf etwa ${min} Minuten`);
  },
  'short-off': data => {
    applyShort(data.day, null);
    toast('Wieder das ganze Training');
  },
  alts: () => openSwapDialog(workout.session.day, workout.session.uid),
  'swap-today': ({ day, uid, id }) => {
    const weight = Number(lastLog(id)?.weight ?? startWeight(exById(id))) || 0;
    swapToday(day, uid, id, weight, goalSetsFor(day, uid, id));
    afterSwap(uid);
  },
  'swap-back': ({ uid }) => {
    unswap(uid);
    afterSwap(uid);
  },
  'reset-day': ({ day }) => {
    if (!confirm('Heutige Sätze für diesen Tag löschen? Das lässt sich nicht rückgängig machen.')) return;
    if (workout.session?.day === day) workout.end();
    resetToday(day);
    router.render();
    toast('Zurückgesetzt');
  },
});

// Aufwärmen eines Tages: vorschlagen, tauschen, ergänzen und entfernen
import { update, exById } from '../store.js';
import { weekDays } from '../weeks.js';
import { dayName } from '../dates.js';
import { sportOnly, sportWarm, suggestWarmup, warmAmount, warmGear } from '../warmup.js';
import { esc } from '../format.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast } from '../ui/notify.js';
import { thumb } from '../ui/exercise-media.js';

const LOOSEN_UP = 'Zuerst 2 bis 3 Minuten locker in Bewegung kommen, zum Beispiel zügig gehen, Rad oder Rudergerät. Dann diese Übungen einmal durch, ohne Pause:';
// Tag der gezeigten Woche
const dayOf = dayKey => weekDays()[dayKey];

// Fenster mit den Aufwärmübungen eines Tages
function openWarmup(dayKey) {
  const day = dayOf(dayKey);
  const sports = sportOnly(day) ? sportWarm(day) : [];
  const title = sports.length ? `Aufwärmen für ${sports.map(s => s.name).join(' und ')}` : `Aufwärmen am ${dayName(dayKey)}`;
  const intro = sports.length ? `${sports[0].go} Dann diese Übungen einmal durch, ohne Pause${day.warmup.some(warmGear) ? '' : ' und ohne Geräte'}:` : LOOSEN_UP;
  const row = ex => `<div class="ex-row"><img src="${thumb(ex)}" alt="" data-action="detail" data-id="${ex.id}"><div class="grow" data-action="detail" data-id="${ex.id}"><div class="name">${esc(ex.name)}</div><div class="meta"><span class="n">${esc(warmAmount(ex.id))}</span></div></div>
      <button class="small" data-action="warmup-swap" data-day="${dayKey}" data-id="${ex.id}">Tauschen</button><button class="small" data-action="warmup-del" data-day="${dayKey}" data-id="${ex.id}" aria-label="${esc(ex.name)} entfernen">✕</button></div>`;
  const sportEnd = s => `<p class="muted small">${sports.length > 1 ? `<b>${esc(s.name)}:</b> ` : ''}${s.end}</p>`;
  modal.open(title, `<p class="muted small">${intro}</p>
    ${day.warmup.map(exById).filter(Boolean).map(row).join('')}
    ${sports.map(sportEnd).join('')}
    <div class="btn-row"><button data-action="warmup-more" data-day="${dayKey}">+ Noch eine</button><button data-action="warmup-new" data-day="${dayKey}">Neu zum ${sports.length ? 'Sport' : 'Tag'} passend</button></div>
    <p class="note">Aufwärmen zählt nicht in Balance und Verlauf.${day.items.length ? ' Beim Start des Trainings kommt es als erste Seite.' : ''}</p>
    <button class="primary big" data-action="close">Fertig</button>
    <button class="ghost small danger" style="margin-top:8px" data-action="warmup-clear" data-day="${dayKey}">Aufwärmen entfernen</button>`);
}
// Baut das Fenster nach einer Änderung neu auf
const redrawWarmup = dayKey => modal.redraw(() => openWarmup(dayKey));

// Speichert die Liste und zeichnet neu
function setWarmup(dayKey, ids) {
  update(() => { dayOf(dayKey).warmup = ids; });
  if (modal.isOpen) router.render();
  else router.renderInPlace();
}

const shown = {}; // Tag -> beim Tauschen schon gezeigte Übungen

// Tauscht eine Übung gegen den nächstbesten Vorschlag
function swapWarmup(dayKey, exId) {
  const day = dayOf(dayKey);
  const rest = day.warmup.filter(id => id !== exId);
  const seen = (shown[dayKey] ||= []);
  seen.push(exId);
  let [next] = suggestWarmup(day, 1, rest, seen);
  if (!next) { // einmal durch: von vorne
    shown[dayKey] = [exId];
    [next] = suggestWarmup(day, 1, rest, [exId]);
  }
  if (next) setWarmup(dayKey, day.warmup.map(id => (id === exId ? next : id)));
  redrawWarmup(dayKey);
}

actions.register({
  warmup: data => openWarmup(data.day),
  'warmup-add': data => {
    const day = dayOf(data.day);
    setWarmup(data.day, suggestWarmup(day));
    toast(`Aufwärmen passend zum ${sportOnly(day) ? 'Sport' : 'Tag'} hinzugefügt`);
  },
  'warmup-new': data => {
    setWarmup(data.day, suggestWarmup(dayOf(data.day)));
    openWarmup(data.day);
  },
  'warmup-more': data => {
    const day = dayOf(data.day);
    const more = suggestWarmup(day, 1, day.warmup);
    setWarmup(data.day, [...day.warmup, ...more]);
    if (!more.length) toast('Mehr passende Übungen gibt es nicht');
    redrawWarmup(data.day);
  },
  'warmup-swap': data => swapWarmup(data.day, data.id),
  'warmup-del': data => {
    setWarmup(data.day, dayOf(data.day).warmup.filter(id => id !== data.id));
    if (dayOf(data.day).warmup.length) redrawWarmup(data.day);
    else modal.close();
  },
  'warmup-clear': data => {
    setWarmup(data.day, []);
    modal.close();
  },
});

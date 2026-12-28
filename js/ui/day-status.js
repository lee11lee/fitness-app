// Wie weit ist ein Trainingstag heute? Und wie lange dauert er?
import { get, exById } from '../store.js';
import { dayProgress, shortSets, todayItems } from '../today.js';
import { minutes } from '../short.js';
import { warmMinutes } from '../warmup.js';

// Geschätzte Dauer eines Plantags samt Aufwärmen
export const dayMinutes = day => minutes(day.items, {}, [], day.mix) + (day.warmup.length ? warmMinutes(day.warmup.filter(exById).length) : 0);

// 'none' = heute noch kein Satz, 'partial' = angefangen, 'done' = alles geschafft
export function dayState({ sets, total }) {
  if (!sets) return 'none';
  return sets < total ? 'partial' : 'done';
}

// Zeilen unter dem Tagestitel: heute gekürzt, heutiger Stand und Zurücksetzen. progress: dayProgress des Tages
export function dayBanner(dayKey, progress = dayProgress(dayKey)) {
  const row = (text, action, label) => `<div class="day-state"><span class="grow">${text}</span>
    <button class="ghost small muted" data-action="${action}" data-day="${dayKey}">${label}</button></div>`;
  const left = () => minutes(todayItems(dayKey), {}, progress.done, get().days[dayKey].mix);
  const short = shortSets(dayKey) ? row(`Heute kurz: ${progress.total} Sätze, etwa ${left()} Minuten`, 'short-off', 'Alles trainieren') : '';
  if (!progress.sets) return short;
  const state = dayState(progress) === 'done' ? '✓ Erledigt' : 'Angefangen';
  return short + row(`${state} · ${progress.sets}/${progress.total} Sätze`, 'reset-day', 'Zurücksetzen');
}

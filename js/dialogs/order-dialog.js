// Freie Reihenfolge im Training: antippen, was als Nächstes kommt, und nacheinander oder im Wechsel trainieren
import { exById } from '../store.js';
import { mixStage } from '../goals.js';
import { esc } from '../format.js';
import { workout } from '../training/workout.js';
import { actions } from '../ui/actions.js';
import { modal } from '../ui/modal.js';
import { switcher } from '../ui/parts.js';

// Umschalter „Nacheinander | Im Wechsel“. action und attributes gelten für beide Knöpfe
export const orderSwitch = (action, isMixed, attributes = '') => switcher([
  ['Nacheinander', `data-action="${action}" data-on="" ${attributes}`, !isMixed],
  ['Im Wechsel', `data-action="${action}" data-on="1" ${attributes}`, isMixed],
]);
// Erklärt die gewählte Art. Schwere Übungen werden genannt, denn sie wechseln nicht mit
export function orderHint(isMixed, items) {
  if (!isMixed) return 'Erst alle Sätze einer Übung, dann die nächste.';
  const heavy = items.filter((it, i) => exById(it.exId) && mixStage(items, i) === 0).map(it => esc(exById(it.exId).name));
  const first = heavy.length ? ` Schweres bleibt am Stück und kommt zuerst: ${heavy.join(', ')}.` : '';
  return `Von jeder Übung ein Satz, dann wieder von vorne.${first} Zwischen Übungen für verschiedene Muskeln ist die Pause halb so lang.`;
}

// Fenster mit allen Übungen des laufenden Trainings, offene in der Reihenfolge, in der sie drankommen
function openOrder() {
  if (!workout.sync()) return;
  const { session } = workout;
  const { items, idx } = session;
  const playable = items.map((it, i) => i).filter(i => session.canPlay(i));
  const next = session.upcoming().filter(i => i !== idx);
  const rest = playable.filter(i => i !== idx && !next.includes(i));
  // Zustand hinter dem Namen: jetzt, später, ausgelassen oder erledigt
  const stateOf = i => {
    if (i === idx) return 'jetzt · ';
    if (!session.isOpen(i)) return '✓ ';
    if (session.later.includes(items[i].uid)) return 'später · ';
    return session.skipped[items[i].uid] ? 'ausgelassen · ' : '';
  };
  const row = i => `<button class="${i === idx ? 'on' : ''}" data-action="order-pick" data-uid="${esc(items[i].uid)}" ${i !== idx && !session.isOpen(i) ? 'disabled' : ''}><span class="grow">${esc(exById(items[i].exId).name)}</span><span class="x">${stateOf(i)}${session.doneSets(i)}/${esc(items[i].sets)}</span></button>`;
  modal.open('Reihenfolge', `${orderSwitch('order-mix', session.isMixed)}
    <p class="note">${orderHint(session.isMixed, items)} Gilt nur für heute, für immer stellst du es im Plan unter „Mehr“ ein.</p>
    <span class="section-label">Was machst du als Nächstes?</span>
    <div class="btn-list">${[idx, ...next, ...rest].map(row).join('')}</div>
    <p class="note">Tipp eine Übung an, dann geht es gleich damit weiter. Was offen bleibt, kommt danach wieder dran.</p>`);
}

actions.register({
  'wo-order': openOrder,
  'order-mix': data => {
    workout.setMix(!!data.on);
    modal.redraw(openOrder);
  },
  'order-pick': data => {
    modal.close();
    workout.goTo(data.uid);
  },
});

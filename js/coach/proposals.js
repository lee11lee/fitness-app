// Planvorschläge des Coachs. Sie stehen im Zustand: Der offene übersteht so einen Neustart der App, und der Coach sieht
// bei jeder Nachricht, was er zuletzt vorgeschlagen hat und was daraus wurde.
import { get, update, exById } from '../store.js';
import { canUndoPlan, dayDate, fillWeek, setPlans, weekStart } from '../weeks.js';
import { addDays, isPast, today } from '../dates.js';
import { planAsText } from '../analysis.js';

const KEEP = 10; // so viele bleiben gespeichert, reicht für einen Vorschlag über alle acht Wochen
const STATUS = {
  open: 'OFFEN, der Nutzer hat noch nicht auf „Übernehmen“ getippt, steht also noch nicht im Plan',
  taken: 'ÜBERNOMMEN, vom Nutzer in den Plan eingetragen',
  discarded: 'VERWORFEN, vom Nutzer abgelehnt',
  over: 'VERFALLEN, nie übernommen, und seine Tage sind vorbei',
  undone: 'RÜCKGÄNGIG GEMACHT, vom Nutzer übernommen und wieder herausgenommen',
};

// Offen, aber alle Tage darin sind vorbei? Übernehmen würde nichts mehr ändern
const isOver = ({ start, days }) => Object.keys(days).every(key => isPast(dayDate(key, start)));
// Offene Vorschläge, höchstens einer je Woche, früheste zuerst
export const openProposals = () => get().proposals
  .filter(proposal => proposal.status === 'open' && proposal.start >= weekStart(0) && !isOver(proposal))
  .sort((a, b) => (a.start < b.start ? -1 : 1));

// Merkt sich einen Vorschlag { start, days: nur geänderte Tage, summary, once }. Er ersetzt den offenen für dieselbe Woche
export function addProposal(proposal) {
  update(s => {
    const others = s.proposals.filter(other => other.status !== 'open' || other.start !== proposal.start);
    s.proposals = [...others, { ...proposal, date: today(), status: 'open' }].slice(-KEEP);
  });
}
// Der Nutzer hat alle offenen Vorschläge verworfen
export const discardProposals = () => update(s => {
  for (const proposal of s.proposals) if (proposal.status === 'open') proposal.status = 'discarded';
});
// Trägt alle offenen Vorschläge in den Plan ein und merkt sich, was wirklich eingetragen wurde
export function takeProposals() {
  const taken = openProposals();
  const plans = taken.map(proposal => ({ ...proposal, days: fillWeek(proposal.start, proposal.days) }));
  // Ein laufendes Programm läuft mit dem neuen Plan weiter. Eine einmalige Ausnahme beginnt keines
  const program = get().program || plans.every(plan => plan.once) ? undefined : { name: 'Plan vom Coach' };
  setPlans(plans, 'Neuer Plan vom Coach', program, true);
  update(s => {
    taken.forEach((proposal, i) => {
      const days = Object.keys(proposal.days).map(key => [key, JSON.parse(JSON.stringify(plans[i].days[key]))]);
      Object.assign(proposal, { status: 'taken', at: s.undoPlan.at, days: Object.fromEntries(days) });
    });
  });
  return taken;
}
// Zuletzt übernommene Vorschläge, solange sie sich noch rückgängig machen lassen
export const undoableProposals = () => {
  const { undoPlan, proposals } = get();
  return canUndoPlan() ? proposals.filter(({ status, at }) => status === 'taken' && at === undoPlan.at) : [];
};
// Vergisst alle Vorschläge, zusammen mit dem Chatverlauf
export const forgetProposals = () => update(s => { s.proposals = []; });

// Die Vorschläge für den Systemprompt, neueste zuletzt
export function proposalsText() {
  const lines = get().proposals.map(proposal => {
    const { date, start, days, summary } = proposal;
    const status = proposal.status === 'open' && isOver(proposal) ? 'over' : proposal.status;
    const ids = Object.values(days).flatMap(day => day.items.map(it => it.exId)).filter(exById);
    return `### ${summary || 'Ohne Beschreibung'} (vom ${date}, Woche ${start} bis ${addDays(start, 6)})\nStand: ${STATUS[status]}\n${planAsText(days, start)}\nIDs: ${ids.join(', ')}`;
  });
  return lines.join('\n\n') || 'noch keine';
}

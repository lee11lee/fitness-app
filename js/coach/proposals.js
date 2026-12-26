// Planvorschläge des Coachs. Sie stehen im Zustand: Der offene übersteht so einen Neustart der App, und der Coach sieht
// bei jeder Nachricht, was er zuletzt vorgeschlagen hat und was daraus wurde.
import { get, update, exById } from '../store.js';
import { weekStart } from '../weeks.js';
import { addDays, today } from '../dates.js';
import { planAsText } from '../analysis.js';

const KEEP = 10; // so viele bleiben gespeichert, reicht für einen Vorschlag über alle acht Wochen
const STATUS = {
  open: 'OFFEN, der Nutzer hat noch nicht auf „Übernehmen“ getippt, steht also noch nicht im Plan',
  taken: 'ÜBERNOMMEN, vom Nutzer in den Plan eingetragen',
  discarded: 'VERWORFEN, vom Nutzer abgelehnt',
};

// Offene Vorschläge ab der laufenden Woche, höchstens einer je Woche, früheste zuerst
export const openProposals = () => get().proposals
  .filter(proposal => proposal.status === 'open' && proposal.start >= weekStart(0))
  .sort((a, b) => (a.start < b.start ? -1 : 1));

// Merkt sich einen Vorschlag { start, days: nur geänderte Tage, summary, once }. Er ersetzt den offenen für dieselbe Woche
export function addProposal(proposal) {
  update(s => {
    const others = s.proposals.filter(other => other.status !== 'open' || other.start !== proposal.start);
    s.proposals = [...others, { ...proposal, date: today(), status: 'open' }].slice(-KEEP);
  });
}
// Hält fest, was der Nutzer mit allen offenen Vorschlägen gemacht hat: 'taken' oder 'discarded'
export const settleProposals = status => update(s => {
  for (const proposal of s.proposals) if (proposal.status === 'open') proposal.status = status;
});
// Vergisst alle Vorschläge, zusammen mit dem Chatverlauf
export const forgetProposals = () => update(s => { s.proposals = []; });

// Die Vorschläge für den Systemprompt, neueste zuletzt
export function proposalsText() {
  const lines = get().proposals.map(({ date, start, days, summary, status }) => {
    const ids = Object.values(days).flatMap(day => day.items.map(it => it.exId)).filter(exById);
    return `### ${summary || 'Ohne Beschreibung'} (vom ${date}, Woche ${start} bis ${addDays(start, 6)})\nStand: ${STATUS[status]}\n${planAsText(days)}\nIDs: ${ids.join(', ')}`;
  });
  return lines.join('\n\n') || 'noch keine';
}

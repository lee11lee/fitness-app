// Fehlerbericht zum Coach als Text: was er über heute wusste, was im Plan steht und die letzten Nachrichten. Man kopiert ihn
// und gibt ihn weiter, damit sich eine falsche Antwort nachstellen lässt. Schlüssel, Profil und Verlauf der Sätze sind nie dabei.
import { get } from '../store.js';
import { weekDays, weekStart } from '../weeks.js';
import { today, trainDay } from '../dates.js';
import { planAsText } from '../analysis.js';
import { APP_VERSION } from '../version.js';
import { conversation } from './conversation.js';
import { nowText } from './prompt.js';
import { proposalsText } from './proposals.js';

const MESSAGES = 12; // so viele der letzten Nachrichten kommen mit
const MAX_LENGTH = 3000; // Zeichen je Nachricht

// Eine Nachricht lesbar: Text, Werkzeugaufrufe und ihre Ergebnisse
function messageText(message) {
  const blocks = message.parts || message.content;
  const lines = blocks.map(block => {
    const call = block.functionCall || (block.type === 'tool_use' && { name: block.name, args: block.input });
    if (call) return `[Werkzeug ${call.name}] ${JSON.stringify(call.args)}`;
    const result = block.functionResponse?.response?.ergebnis ?? (block.type === 'tool_result' ? block.content : undefined);
    return result === undefined ? block.text || '' : `[Ergebnis] ${result}`;
  });
  return `${message.role === 'user' ? 'NUTZER' : 'COACH'}: ${lines.filter(Boolean).join('\n').slice(0, MAX_LENGTH)}`;
}

// Der ganze Bericht
export function coachReport() {
  const { history, steps, sentNow } = conversation();
  const start = weekStart(0);
  const sections = {
    'Fehlerbericht Coach': `Version ${APP_VERSION}, ${new Date().toString()}\nHeute ${today()}, Trainingstag ${trainDay()}, Woche ab ${start}, gespeichert ${get().weekOf}\nModelle: ${steps.map(step => step.model).join(', ') || 'unbekannt'}`,
    'Das wusste der Coach bei der letzten Frage über heute': sentNow || 'nicht mehr bekannt, die App wurde seitdem neu geöffnet',
    'So steht es jetzt in der App': nowText(),
    'Plan dieser Woche': planAsText(weekDays(start), start),
    'Letzte Planvorschläge': proposalsText(),
    'Letzte Nachrichten': history.slice(-MESSAGES).map(messageText).join('\n\n'),
  };
  return Object.entries(sections).map(([title, text]) => `## ${title}\n${text}`).join('\n\n');
}

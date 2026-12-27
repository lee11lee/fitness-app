// Testplan ein- und ausschalten: Abschnitt in den Einstellungen und die Leiste in der Kopfzeile
import { STATE_KEY } from '../store.js';
import { isTest, startTest, stopTest } from '../test-mode.js';
import { testState } from '../test-data.js';
import { workout } from '../training/workout.js';
import { actions } from '../ui/actions.js';
import { toast } from '../ui/notify.js';

// Abschnitt in den Einstellungen
export const testPlanHtml = () => `<h3 id="set-test">Testplan</h3>
    <p class="muted small">${isTest
    ? 'Du siehst gerade Testdaten. Deine echten Daten liegen unverändert daneben. Beim Ausschalten verschwindet alles, was du seit dem Einschalten eingetragen oder umgestellt hast.'
    : 'Füllt die App zum Ausprobieren mit einem Beispielplan und fünf trainierten Wochen. Deine echten Daten bleiben unverändert und sind nach dem Ausschalten wieder da.'}</p>
    <button style="width:100%" data-action="${isTest ? 'test-off' : 'test-on'}">Testplan ${isTest ? 'ausschalten' : 'einschalten'}</button>
    ${isTest ? '' : '<button style="width:100%;margin-top:8px" data-action="test-guided">Testtag „Geführt“ einschalten</button><p class="muted small">Heute steht dann ein kurzer Tag mit Aufwärmen, einer Kraftübung und fünf Yoga-Übungen im Plan. „Geführt“ ist schon an.</p>'}`;

// Schaltet ein, nie mitten im Training. isGuided: mit dem kurzen geführten Tag
function switchOn(isGuided) {
  if (workout.session) return toast('Beende zuerst das laufende Training');
  try {
    startTest(STATE_KEY, testState(isGuided));
  } catch (e) {
    console.error(e);
    toast('Kein Platz für den Testplan. Deine Daten sind unverändert.');
  }
}
// Schaltet nach Rückfrage aus
function switchOff() {
  if (confirm('Testplan ausschalten? Deine Testeingaben werden verworfen, deine echten Daten sind wieder da.')) stopTest();
}

actions.register({ 'test-on': () => switchOn(false), 'test-guided': () => switchOn(true), 'test-off': switchOff });

// Siri im Training (Satz abhaken, Anleitung wiederholen): Einrichten, Test und das Mithören während des Trainings
import { isTest } from '../test-mode.js';
import { siri, isOn, triggerUrl } from '../siri.js';
import { update } from '../store.js';
import { confirmTone, lastTtsError } from '../audio.js';
import { workout } from '../training/workout.js';
import { byId } from '../ui/dom.js';
import { IOS } from '../ui/platform.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast, copyText } from '../ui/notify.js';

const GUIDE_MAX_AGE = 30e3; // eine ältere Bitte um die Anleitung passt nicht mehr zu dem, was gerade dran ist
const REPEAT_MS = 4000; // so kurz nacheinander ist es ein doppeltes Signal, kein neuer Befehl
const AFTER_SIRI_MS = 1500; // so lange braucht Siri etwa, bis sie ausgeredet hat

// ---------------------------------------------------------------- Anzeige
// Stand der Verbindung in Worten
function statusText() {
  if (!isOn()) return 'Freihändig per Siri abschließen';
  return siri.connected ? 'Siri bereit' : 'Siri nicht verbunden';
}
// Knopf im Training, gibt es nur auf dem iPhone
// Im Testplan nicht einrichten: Der Kurzbefehl hinge sonst an einem Kanal, der beim Ausschalten verschwindet
export const siriButton = () => (IOS && (!isTest || isOn()) ? `<button class="ghost small" id="siri-state" data-action="siri">${statusText()}</button>` : '');

// Anleitung zum Einrichten des Kurzbefehls
function openSiriDialog() {
  modal.open('Siri im Training', `
    <h3>„Satz fertig“</h3>
    <p>Du sagst „Hey Siri, Satz fertig“ in die AirPods, und die App hakt den Satz ab und startet die Pause. Sagst du es in der Pause, geht es sofort weiter. Einmal einrichten:</p>
    <ol class="steps">
      <li>Kopiere deine persönliche Adresse.<br><button data-action="siri-copy" style="margin-top:8px">Adresse kopieren</button></li>
      <li>Öffne einen neuen Kurzbefehl in der App „Shortcuts“.<br><a class="btn" style="margin-top:8px" href="shortcuts://create-shortcut">Shortcuts öffnen</a></li>
      <li>Suche die Aktion <b>Get Contents of URL</b>, tippe sie an und füge die Adresse ins Feld <b>URL</b> ein.</li>
      <li>Tippe oben auf den Namen, dann <b>Rename</b>, und nenne ihn <b>Satz fertig</b>. Der Name ist der Befehl, den du Siri sagst.</li>
      <li>Starte ihn einmal mit dem Play-Knopf und erlaube den Zugriff auf ntfy.sh (<b>Always Allow</b>, falls angeboten).</li>
      <li>Komm hierher zurück. Unten steht dann, ob es geklappt hat.</li>
    </ol>
    <div class="card" id="siri-test">${isOn() ? 'Siri ist eingerichtet. Zum Testen den Kurzbefehl nochmal starten.' : 'Warte auf das Signal vom Kurzbefehl …'}</div>
    <h3>„Anleitung“</h3>
    <p>Du sagst „Hey Siri, Anleitung“, und die App liest dir die Anleitung der laufenden Übung noch einmal vor, in der Pause die der nächsten. Dafür brauchst du einen zweiten Kurzbefehl:</p>
    <ol class="steps">
      <li>Kopiere die Adresse für die Anleitung.<br><button data-action="siri-copy" data-command="guide" style="margin-top:8px">Adresse für Anleitung kopieren</button></li>
      <li>Halte in der App „Shortcuts“ den Kurzbefehl „Satz fertig“ gedrückt und tippe auf <b>Duplicate</b>.<br><a class="btn" style="margin-top:8px" href="shortcuts://">Shortcuts öffnen</a></li>
      <li>Öffne die Kopie, lösche die alte Adresse im Feld <b>URL</b> und füge die neue ein.</li>
      <li>Nenne die Kopie über <b>Rename</b> genau <b>Anleitung</b>.</li>
      <li>Starte sie einmal mit dem Play-Knopf und komm hierher zurück.</li>
    </ol>
    <div class="card" id="siri-test-guide">Hier steht, sobald das Signal für die Anleitung ankommt.</div>
    <h3>Im Training</h3>
    <p>Lass die App offen und das iPhone entsperrt liegen. Gezählt werden die Wiederholungen und das Gewicht, die gerade eingetragen sind. In der Pause überspringt „Satz fertig“ den Rest der Pause. Ohne Internet geht es nicht.</p>
    <h3>Wenn es laut ist</h3>
    <p>Statt „Hey Siri“ zu rufen, kannst du den Stiel eines AirPods gedrückt halten und nur „Satz fertig“ oder „Anleitung“ sagen (falls „Press and Hold“ in den AirPods-Einstellungen auf Siri steht).</p>
    <p class="muted small">Das Signal läuft über den kostenlosen Dienst ntfy.sh. Übertragen wird nur, welcher Befehl es war, keine Trainingsdaten. Gib die Adresse nicht weiter, sonst können andere deine Sätze abhaken.</p>
    ${isOn() ? '<button class="ghost small danger" data-action="siri-off">Siri ausschalten</button>' : ''}`);
  restartListening();
}

// ---------------------------------------------------------------- Mithören
// Läuft, solange ein Training läuft oder das Einrichten-Fenster offen ist
function syncListening() {
  if (byId('siri-test')) siri.start(() => Date.now() - 10 * 60e3, onTestSignal);
  else if (workout.session && isOn()) siri.start(() => (workout.session?.readyAt || Date.now()) - 2000, onTrainingSignal);
  else siri.stop();
}
// Hört neu zu, mit Test-Empfänger im Fenster oder Trainings-Empfänger
function restartListening() {
  siri.stop();
  syncListening();
}

// Signal bei offenem Fenster: Die Einrichtung klappt
function onTestSignal(at, command) {
  update(s => { s.settings.siriOn = true; });
  const time = new Date(at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const [id, name] = command === 'guide' ? ['siri-test-guide', 'Anleitung'] : ['siri-test', 'Satz fertig'];
  const box = byId(id);
  if (box) box.innerHTML = `<b>Signal um ${time} angekommen. „${name}“ ist eingerichtet.</b>`;
}

// Signal im Training
const onTrainingSignal = (at, command) => (command === 'guide' ? onGuideSignal(at) : onSetSignal(at));

// Anleitung noch einmal vorlesen
async function onGuideSignal(at) {
  if (Date.now() - at > GUIDE_MAX_AGE) return;
  toast('Anleitung kommt nochmal');
  await new Promise(resolve => setTimeout(resolve, AFTER_SIRI_MS));
  const wasHeard = await workout.repeatGuide();
  if (!wasHeard && lastTtsError) toast('Vorlesen ging nicht: ' + lastTtsError.slice(0, 120));
}

// Satz fertig, in der Pause: weiter
function onSetSignal(at) {
  if (!workout.session) return;
  if (router.tab !== 'workout') router.go('workout');
  else workout.tick(); // beendet eine inzwischen abgelaufene Pause
  const { session } = workout;
  if (!session) return;
  // Doppelt gesagt, gerade erst von Hand abgehakt oder noch zur schon abgelaufenen Pause gehörig: nichts tun.
  const isRepeat = at < session.siriAt + REPEAT_MS || (session.isResting && at < session.restStart + REPEAT_MS);
  const isHoldNew = session.hold && at < session.hold.start + 1000;
  if (isRepeat || at < session.readyAt || isHoldNew) return;
  const { isResting } = session;
  session.siriAt = at;
  workout.setDone(Date.now() - at < 5000 ? Date.now() : at);
  toast(isResting ? 'Pause per Siri übersprungen' : 'Satz per Siri abgehakt');
  if (workout.session?.restEnd) setTimeout(confirmTone, 700); // Siri kurz ausreden lassen
}

// Beim Start der App einmal aufrufen
export function installSiri() {
  siri.onStatus(() => {
    const button = byId('siri-state');
    if (button) button.textContent = statusText();
  });
  workout.onSave(syncListening);
  modal.onClose(restartListening);
  syncListening();
}

actions.register({
  siri: openSiriDialog,
  'siri-copy': data => copyText(triggerUrl(data.command), 'Adresse kopiert', 'Adresse kopieren:'),
  'siri-off': () => {
    update(s => { s.settings.siriOn = false; });
    modal.close();
    if (router.tab === 'workout' && workout.session) router.view.render();
    toast('Siri ausgeschaltet');
  },
});

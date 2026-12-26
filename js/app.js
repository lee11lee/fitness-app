// Start der App. Zuerst nur der Plan, damit er schnell da ist, direkt danach alles andere (extras.js).
// Die Inhalte stehen in views/ (Reiter) und dialogs/ (Fenster), die Trainingssteuerung in training/, der Coach in coach/.
import { get, onStorageFull } from './store.js';
import { rollWeek, setWeek } from './weeks.js';
import { unswap } from './today.js';
import { applyAudioSession, keepAwake, onSpeakingChange, stopSpeaking, unlock } from './audio.js';
import { offline } from './system/offline.js';
import { updater } from './system/updater.js';
import { APP_VERSION } from './version.js';
import { isTest } from './test-mode.js';
import { workout } from './training/workout.js';
import { actions } from './ui/actions.js';
import { router } from './ui/router.js';
import { toast } from './ui/notify.js';
import { installHaptics } from './ui/haptics.js';
import { installTouch } from './ui/touch.js';
import { installImageFallback } from './ui/exercise-media.js';
import { planView } from './views/plan-view.js';

let extras = null; // Inhalt von extras.js, null = lädt noch

// ---------------------------------------------------------------- Reiter
router.add('plan', planView);
router.beforeRender = () => {
  if (!workout.session && rollWeek()) extras?.forgetOfferedPlan(); // eine neue Woche hat begonnen
  unswap(); // gestern getauschte Übungen stehen heute wieder wie geplant da
};
router.onGo((to, from) => {
  workout.finished = null;
  if (to !== from) setWeek(0); // anderswo gilt immer die laufende Woche
});

// ---------------------------------------------------------------- Bedienung
// Schwebende Taste, um eine laufende Ansage abzubrechen
function installStopButton() {
  const button = document.createElement('button');
  button.id = 'speak-stop';
  button.dataset.action = 'stop-speaking';
  button.textContent = '■ Ansage stoppen';
  button.hidden = true;
  document.body.appendChild(button);
  onSpeakingChange(isSpeaking => { button.hidden = !isSpeaking; });
  actions.register({ 'stop-speaking': stopSpeaking });
}
// Leiste in der Kopfzeile, solange der Testplan an ist. So verwechselt man ihn auf keinem Reiter mit den echten Daten
function installTestBar() {
  const button = document.createElement('button');
  button.id = 'test-bar';
  button.dataset.action = 'test-off';
  button.innerHTML = '<span>Testplan aktiv</span><span>Ausschalten</span>';
  document.querySelector('header.top').appendChild(button);
}
if (isTest) installTestBar();
installHaptics();
installTouch();
installImageFallback();
installStopButton();
applyAudioSession();

// ---------------------------------------------------------------- Speicher und Updates
onStorageFull(() => toast('Speicher voll! Bitte jetzt unter Einstellungen → Sicherung sichern.'));
navigator.storage?.persist?.().catch(() => {}); // bittet den Browser, die Daten nicht von sich aus aufzuräumen
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
updater.check();

// ---------------------------------------------------------------- Erste Anzeige
// Reicht der Plan für den ersten Blick? Die anderen Reiter und ein laufendes Training brauchen extras.js.
const isPlanEnough = !/^#(library|workout|balance|chat)$/.test(location.hash) && !workout.hasSaved;
if (isPlanEnough) router.render();

// Setzt ein Training fort, das beim Schließen der App noch lief
function resumeWorkout() {
  workout.restore();
  if (!workout.session) return;
  // Nach einem App-Neustart ist der Ton gesperrt, bis man einmal tippt.
  const wakeUp = () => {
    unlock();
    keepAwake(true);
  };
  document.addEventListener('click', wakeUp, { once: true, capture: true });
}

// Alles Weitere, sobald extras.js da ist
function startExtras(module) {
  extras = module;
  const { chatView, installSiri, openWelcome, takePlanLink } = extras;
  if (!isPlanEnough) {
    resumeWorkout();
    router.startAt(location.hash.slice(1));
    router.render();
  }
  installSiri();
  window.addEventListener('hashchange', takePlanLink); // ein Plan-Link, während die App schon offen ist
  if (!takePlanLink() && !get().settings.welcomed) openWelcome();
  if (router.tab === 'chat') {
    chatView.scrollToEnd();
    document.fonts?.ready.then(() => chatView.scrollToEnd());
  }
}
actions.whenReady = import('./extras.js').then(startExtras);
actions.whenReady.catch(error => {
  console.error(error);
  toast('Die App ist nicht ganz geladen. Bitte mit Internet neu öffnen.');
});

// ---------------------------------------------------------------- Im Hintergrund
// Bilder und 3D-Modell im Hintergrund aufs Gerät laden
function loadOffline() {
  if (offline.state(APP_VERSION) !== 'done') offline.preload(APP_VERSION);
}
setTimeout(() => extras?.findMissingPhotos(), 3000);
setTimeout(loadOffline, 6000);
window.addEventListener('online', () => setTimeout(loadOffline, 3000));

// Die App bleibt auf dem iPhone oft tagelang offen: beim Zurückkommen nachholen, was fehlt
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return extras?.chatView.stopVoice(); // iOS schaltet das Mikrofon ab: mit dem bisher Gesagten weitermachen
  workout.resume();
  extras?.findMissingPhotos();
  if (!workout.session) updater.checkIfDue(); // nie im Training
});

// Start der App: Reiter anmelden, Dienste starten, auf Ereignisse des Geräts reagieren. Die Inhalte stehen in
// views/ (Reiter) und dialogs/ (Fenster), die Trainingssteuerung in training/, der Coach in coach/.
import { get, onStorageFull } from './store.js';
import { rollWeek, setWeek } from './weeks.js';
import { unswap } from './today.js';
import { applyAudioSession, keepAwake, onSpeakingChange, stopSpeaking, unlock } from './audio.js';
import { offline } from './system/offline.js';
import * as voice from './voice.js';
import { installHaptics } from './ui/haptics.js';
import { APP_VERSION } from './version.js';
import { updater } from './system/updater.js';
import { workout } from './training/workout.js';
import { actions } from './ui/actions.js';
import { router } from './ui/router.js';
import { toast } from './ui/notify.js';
import { installTouch } from './ui/touch.js';
import { installImageFallback } from './ui/exercise-media.js';
import { planView } from './views/plan-view.js';
import { libraryView } from './views/library-view.js';
import { workoutView } from './views/workout-view.js';
import { balanceView } from './views/balance-view.js';
import { chatView } from './views/chat-view.js';
import { forgetOfferedPlan, takePlanLink } from './dialogs/plan-dialogs.js';
import { findMissingPhotos } from './dialogs/exercise-dialog.js';
import { openWelcome } from './dialogs/welcome-dialog.js';
import { installSiri } from './dialogs/siri-dialog.js';
// Diese Fenster öffnen sich nur über ihre Knöpfe (actions.register)
import './dialogs/custom-exercise.js';
import './dialogs/day-dialogs.js';
import './dialogs/sport-dialog.js';
import './dialogs/today-dialogs.js';
import './dialogs/warmup-dialog.js';

// ---------------------------------------------------------------- Reiter
router.add('plan', planView);
router.add('library', libraryView);
router.add('workout', workoutView);
router.add('balance', balanceView);
router.add('chat', chatView);

router.beforeRender = () => {
  if (!workout.session && rollWeek()) forgetOfferedPlan(); // eine neue Woche hat begonnen
  unswap(); // gestern getauschte Übungen stehen heute wieder wie geplant da
};
router.onGo((to, from) => {
  workout.finished = null;
  if (to !== 'chat') voice.cancel();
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
installHaptics();
installTouch();
installImageFallback();
installStopButton();

// ---------------------------------------------------------------- Training fortsetzen
workout.restore();
if (workout.session) {
  // Nach einem App-Neustart ist der Ton gesperrt, bis man einmal tippt.
  const wakeUp = () => {
    unlock();
    keepAwake(true);
  };
  document.addEventListener('click', wakeUp, { once: true, capture: true });
}
installSiri();
applyAudioSession();

// ---------------------------------------------------------------- Speicher und Updates
onStorageFull(() => toast('Speicher voll! Bitte jetzt unter Einstellungen → Sicherung sichern.'));
navigator.storage?.persist?.().catch(() => {}); // bittet den Browser, die Daten nicht von sich aus aufzuräumen
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
updater.check();

// ---------------------------------------------------------------- Erste Anzeige
router.startAt(location.hash.slice(1));
router.render();
window.addEventListener('hashchange', takePlanLink); // ein Plan-Link, während die App schon offen ist
if (!takePlanLink() && !get().settings.welcomed) openWelcome();
if (router.tab === 'chat') {
  chatView.scrollToEnd();
  document.fonts?.ready.then(() => chatView.scrollToEnd());
}

// ---------------------------------------------------------------- Im Hintergrund
// Bilder und 3D-Modell im Hintergrund aufs Gerät laden
function loadOffline() {
  if (offline.state(APP_VERSION) !== 'done') offline.preload(APP_VERSION);
}
setTimeout(findMissingPhotos, 3000);
setTimeout(loadOffline, 6000);
window.addEventListener('online', () => setTimeout(loadOffline, 3000));

// Die App bleibt auf dem iPhone oft tagelang offen: beim Zurückkommen nachholen, was fehlt
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return chatView.stopVoice(); // iOS schaltet das Mikrofon ab: mit dem bisher Gesagten weitermachen
  workout.resume();
  findMissingPhotos();
  if (!workout.session) updater.checkIfDue(); // nie im Training
});

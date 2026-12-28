// Alles außer dem Reiter „Plan“: die übrigen Reiter und alle Fenster. app.js lädt diese Datei, sobald der Plan zu sehen ist.
// Dadurch startet die App schneller. Wer schon vorher tippt, wird gleich danach bedient (whenReady in ui/actions.js).
import * as voice from './voice.js';
import { router } from './ui/router.js';
import { libraryView } from './views/library-view.js';
import { workoutView } from './views/workout-view.js';
import { balanceView } from './views/balance-view.js';
import { chatView } from './views/chat-view.js';
// Diese Fenster öffnen sich nur über ihre Knöpfe (actions.register)
import './dialogs/custom-exercise.js';
import './dialogs/adapt-dialog.js';
import './dialogs/counter-dialog.js';
import './dialogs/day-dialogs.js';
import './dialogs/log-dialog.js';
import './dialogs/muscle-dialog.js';
import './dialogs/muscle-finder.js';
import './dialogs/order-dialog.js';
import './dialogs/sport-dialog.js';
import './dialogs/test-plan.js';
import './dialogs/today-dialogs.js';
import './dialogs/warmup-dialog.js';
import './dialogs/week-planner.js';

export { chatView };
export { forgetOfferedPlan, takePlanLink } from './dialogs/plan-dialogs.js';
export { findMissingPhotos } from './dialogs/exercise-dialog.js';
export { openWelcome } from './dialogs/welcome-dialog.js';
export { installSiri } from './dialogs/siri-dialog.js';

router.add('library', libraryView);
router.add('workout', workoutView);
router.add('balance', balanceView);
router.add('chat', chatView);
router.onGo(to => {
  if (to !== 'chat') voice.cancel();
});

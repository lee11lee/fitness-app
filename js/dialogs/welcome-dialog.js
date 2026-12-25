// Begrüßung beim ersten Start, „Über dich“ und die Liste der letzten Updates
import { get, update } from '../store.js';
import { backupLater } from '../backup.js';
import { UPDATES } from '../updates.js';
import { APP_VERSION } from '../version.js';
import { bindProfile, profileHtml } from '../profile.js';
import { esc } from '../format.js';
import { byId } from '../ui/dom.js';
import { INSTALLED, IOS } from '../ui/platform.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast } from '../ui/notify.js';
import { openPlans } from './plan-dialogs.js';
import { openSettings } from './settings-dialog.js';

// next: Aktion des Knopfs unten, nextText: seine Beschriftung
function openProfile(next, nextText) {
  modal.open('Über dich', profileHtml(next, nextText));
  bindProfile(modal.find('.profile'), toast);
}

// ---------------------------------------------------------------- Begrüßung
let installPrompt = null; // Android/Chrome: Installieren direkt aus der App
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt = e;
  const button = byId('inst-btn');
  if (button) button.hidden = false;
});

// Anleitung für den Home-Bildschirm, solange die App im Browser läuft
function installHtml() {
  if (INSTALLED) return '';
  const steps = IOS
    ? 'Tippe in Safari auf Teilen und dann auf „Zum Home-Bildschirm“ (Add to Home Screen). Mach das vor dem Eintragen: Die App auf dem Home-Bildschirm speichert getrennt von Safari.'
    : 'Tippe im Browser-Menü auf „App installieren“ oder „Zum Startbildschirm hinzufügen“. Dann startet sie wie eine normale App.';
  const button = IOS ? '' : `<button id="inst-btn" style="width:100%" data-action="install" ${installPrompt ? '' : 'hidden'}>App installieren</button>`;
  return `<h3>Zuerst auf den Home-Bildschirm</h3><p>${steps}</p>
      ${button}`;
}
// Womit es weitergeht: mit leerem Plan die Angaben oder ein Startplan, sonst einfach los
function nextHtml() {
  const hasPlan = Object.values(get().days).some(day => day.items.length);
  if (hasPlan) return '<button class="primary big" data-action="welcome-done">Los geht’s</button>';
  return `<h3>Willst du etwas über dich angeben?</h3><p>Ziel, Erfahrung, Ausstattung und Körper, alles freiwillig. Dann zeigt dir die App den passenden Startplan, und der Coach kennt dich. Später geht es auch, in den Einstellungen.</p>
    <button class="primary big" data-action="welcome-done" data-next="profile">Angaben machen</button>
    <button style="width:100%;margin-top:8px" data-action="welcome-done" data-next="plans">Direkt zu den Startplänen</button>
    <button style="width:100%;margin-top:8px" data-action="welcome-done">Selbst zusammenstellen</button>
    <button class="ghost small" style="margin-top:8px" data-action="welcome-done" data-next="restore">Ich habe schon eine Sicherung</button>`;
}
// Begrüßung beim ersten Start
export function openWelcome() {
  modal.open('Willkommen', `<p>Dein Trainingsplan in einer App. So geht es los:</p>
    <ol class="steps"><li><b>Plan</b>: Nimm einen fertigen Startplan oder stell dir die Woche selbst zusammen.</li>
      <li><b>Training</b>: Die App führt dich Satz für Satz, zählt die Pause und merkt sich deine Gewichte.</li>
      <li><b>Balance und Coach</b>: Du siehst, welche Muskeln zu kurz kommen. Der Coach antwortet auf Fragen, dafür brauchst du einen kostenlosen Schlüssel von Google.</li></ol>
    ${installHtml()}
    <h3>Gut zu wissen</h3><p>Alles bleibt auf diesem Gerät, es gibt kein Konto. Mach ab und zu eine Sicherung in den Einstellungen. Dort schaltest du auch den Expertenmodus ein, mit Trainingszielen und mehr Details. Die App ersetzt weder Arzt noch Trainer: Bei Schmerzen hör auf und lass es abklären.</p>
    ${nextHtml()}`);
}
const NEXT_STEPS = {
  plans: openPlans,
  profile: () => openProfile('plans', 'Weiter zu den Startplänen'),
  restore: () => openSettings('set-backup'),
};
// Schließt die Begrüßung und geht zum gewählten nächsten Schritt
function finishWelcome(next) {
  update(s => { s.settings.welcomed = true; });
  if (!get().settings.lastBackup) backupLater(); // nicht gleich am ersten Tag erinnern
  modal.close();
  router.render();
  NEXT_STEPS[next]?.();
}

// ---------------------------------------------------------------- Letzte Updates
// Link zum Trello-Board (nicht der Einladungslink: das Repo ist öffentlich, damit käme jeder ins Board)
const BUG_BOARD = 'https://trello.com/b/6b2d96a645265e73339672e6';

// „Fehler melden“ und die Liste der letzten Updates
function openNews() {
  const item = ({ v, d, t, x }) => `<div class="news-item"><div class="lead">${esc(t)}</div><p>${esc(x)}</p><p class="muted small">${d} · v${v}</p></div>`;
  modal.open('Letzte Updates', `<div class="btn-row"><a class="btn" id="bug-new" href="${BUG_BOARD}" target="_blank" rel="noopener">Fehler melden</a></div>
    <p class="muted small">Öffnet das Trello-Board. Schreib am besten Version ${APP_VERSION} dazu.</p>
    ${UPDATES.map(item).join('')}`);
}

actions.register({
  welcome: openWelcome,
  'welcome-done': data => finishWelcome(data.next),
  install: (data, button) => {
    installPrompt?.prompt();
    installPrompt = null;
    button.hidden = true;
  },
  profile: () => openProfile(),
  news: openNews,
});

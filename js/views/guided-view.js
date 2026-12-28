// Anzeige des geführten Teils: große Figur, die von Übung zu Übung gleitet, darunter Name, Text der Stimme und Restzeit
import { get, update, exById } from '../store.js';
import { guided } from '../training/guided.js';
import { flowMinutes } from '../training/guided-plan.js';
import { esc, clock, count } from '../format.js';
import { isMuted, lastTtsError } from '../audio.js';
import { $view, $scroll, byId } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { motionFor } from '../motions3d-coach.js';
import { thumb } from '../ui/exercise-media.js';
import { refreshSoundButtons, soundButton } from './sound-button.js';

const TITLES = { warmup: 'Aufwärmen', flow: 'Yoga und Dehnen' };

// Zeichnet den geführten Teil. Das Gerüst bleibt stehen, nur sein Inhalt ändert sich, sonst würde die Figur neu laden
class GuidedView {
  #figure = null; // FlowFigure, null = Vorschaubild
  #shown = ''; // was die Figur gerade zeigt
  #side = 1;

  // Der geführte Teil beginnt: Ansicht nach vorn holen
  open() {
    this.#shown = '';
    if (router.tab === 'workout') this.render(true);
    else router.go('workout');
  }
  // Zeichnet die Seite, falls nötig mit neuem Gerüst
  render(isNew = false) {
    if (router.tab !== 'workout') return;
    if (isNew || !byId('guide')) {
      $view.innerHTML = this.#frameHtml();
      this.#startFigure();
      $scroll.scrollTo(0, 0);
    }
    this.update();
  }
  // Gerüst der Seite
  #frameHtml() {
    return `<div id="guide" class="guide">
      <div class="wo-top"><span class="grow" id="guide-top"></span>${soundButton()}<button data-action="guide-stop">Ohne Führung</button><button class="danger" data-action="wo-stop">Beenden</button></div>
      <div class="progress"><i id="guide-bar"></i></div>
      <div class="guide-stage" id="guide-stage"></div>
      <h2 id="guide-name"></h2>
      <div class="guide-load">
        <p id="guide-load-text" aria-live="polite"></p>
        <div class="progress"><i id="guide-load-bar"></i></div>
        <p class="muted small" id="guide-load-time"></p>
        <div class="btn-row"><button data-action="guide-stop">Abbrechen</button><button class="primary" data-action="guide-skip-load">Jetzt starten</button></div>
        <p class="muted small">Die übrigen Ansagen laden weiter, während du übst. Startest du früher, liest du am Anfang vielleicht mit.</p>
      </div>
      <div class="guide-line"><span id="guide-amount"></span><b id="guide-time"></b></div>
      <div class="btn-row guide-keys"><button data-action="guide-back" aria-label="Zurück">‹</button><button class="primary" data-action="guide-pause" id="guide-pause"></button><button data-action="guide-next" aria-label="Weiter">›</button></div>
      <p id="guide-text" aria-live="polite"></p>
      <p class="muted small" id="guide-note"></p>
      <p class="muted small" id="guide-then"></p>
    </div>`;
  }

  // ------------------------------------------------------------ Figur
  // Lädt die 3D-Figur, bis dahin und ohne 3D steht das Vorschaubild da
  #startFigure() {
    this.#figure = null;
    this.#shown = '';
    const stage = byId('guide-stage');
    this.#showPicture();
    import('../flow3d.js').then(({ FlowFigure }) => {
      if (!stage.isConnected || !guided.isActive) return;
      this.#figure = new FlowFigure(stage, error => {
        console.warn('3D im geführten Teil', error);
        this.#figure = null;
        this.#showPicture();
      });
      this.#shown = '';
      this.#syncFigure();
    }).catch(error => console.warn('3D im geführten Teil', error));
  }
  // Vorschaubild der Übung
  #showPicture() {
    const stage = byId('guide-stage');
    if (stage && guided.step) stage.innerHTML = `<img src="${thumb(exById(guided.step.exId))}" alt="">`;
  }
  // Bringt die Figur auf den Stand des Ablaufs: Übung, Seite, Pause
  #syncFigure() {
    const { step, side, index } = guided;
    const wanted = `${index}/${step.exId}`;
    if (!this.#figure || !motionFor(exById(step.exId))) {
      if (this.#shown !== wanted && !this.#figure) this.#showPicture();
      this.#shown = wanted;
      return;
    }
    if (this.#shown !== wanted) {
      this.#shown = wanted;
      this.#side = 1;
      this.#figure.show(exById(step.exId), step.isHold);
    }
    if (this.#side !== side) {
      this.#side = side;
      this.#figure.switchSide();
    }
    this.#figure.paused = guided.isPaused;
  }

  // ------------------------------------------------------------ Texte
  // Alles, was sich mit dem Schritt ändert
  update() {
    if (!byId('guide') || !guided.isActive) return;
    const { step, steps, index, phase, side, isPaused, kind } = guided;
    const next = steps[index + 1];
    const isPreparing = phase === 'prepare';
    this.#syncFigure();
    refreshSoundButtons(); // das Gerüst bleibt stehen, der Ton kann aber in den Einstellungen gewechselt haben
    byId('guide').classList.toggle('loading', isPreparing);
    byId('guide-top').textContent = `${TITLES[kind]} · ${index + 1}/${steps.length}`;
    byId('guide-name').textContent = exById(step.exId).name;
    byId('guide-amount').textContent = step.amount + (step.sides > 1 ? ` · Seite ${side} von 2` : '');
    byId('guide-text').textContent = guided.text;
    byId('guide-note').textContent = phase === 'stay' ? 'Bleib noch kurz in der Haltung, die nächste Ansage kommt gleich.' : guided.isSilent ? `${silentReason()}. Du kannst mitlesen.` : '';
    byId('guide-pause').textContent = isPaused ? 'Weiter' : 'Pause';
    byId('guide-then').textContent = next ? `Danach: ${exById(next.exId).name}` : kind === 'warmup' ? 'Danach beginnt dein Training' : 'Das ist die letzte Übung';
    for (const button of document.querySelectorAll('.guide-keys button')) button.disabled = phase === 'end';
    this.tick();
  }
  // Ladebalken, solange die ersten Ansagen entstehen
  #showLoading() {
    const { share, secsLeft, hasTexts, ready, count, quotaWait } = guided.loading;
    const label = hasTexts ? `Ansagen laden: ${ready} von ${count} fertig` : 'Deine Anleitung wird geschrieben';
    if (byId('guide-load-text').textContent !== label) byId('guide-load-text').textContent = label;
    byId('guide-load-bar').style.width = `${share * 100}%`;
    byId('guide-load-time').textContent = quotaWait ? `Googles Limit ist voll, weiter in ${clock(quotaWait)} Min` : secsLeft ? `Noch etwa ${secsLeft} Sekunden` : 'Dauert gerade etwas länger als sonst';
  }
  // Restzeit und Fortschritt
  tick() {
    if (!byId('guide') || !guided.isActive) return;
    const { step, steps, index, side, left, phase } = guided;
    if (phase === 'prepare') return this.#showLoading();
    const total = step.secs * step.sides;
    const done = phase === 'end' ? total : (side - 1) * step.secs + step.secs - left;
    const readSecs = Math.ceil((guided.readUntil - Date.now()) / 1000);
    const isTalking = (phase === 'talk' || phase === 'switch') && !guided.isPaused;
    byId('guide-time').textContent = isTalking ? (readSecs > 0 ? `Los in ${clock(readSecs)}` : 'Hör zu') : clock(Math.ceil(left));
    byId('guide-bar').style.width = `${((index + done / total) / steps.length) * 100}%`;
  }
}
// Warum keine Stimme zu hören ist
function silentReason() {
  if (isMuted()) return 'Der Ton ist aus';
  return `Ohne Stimme${lastTtsError ? `: ${lastTtsError}` : ''}`;
}
export const guidedView = new GuidedView();
guided.attach(guidedView);

// ---------------------------------------------------------------- Knöpfe außerhalb
// „Geführt aufwärmen · 5 Übungen, etwa 6 Min“, leer = hier gibt es nichts zu führen
export function guideButton() {
  const offer = guided.offer();
  if (!offer) return '';
  const { kind, steps } = offer;
  const exercises = new Set(steps.map(step => step.exId)).size;
  return `<button class="guide-start" data-action="guide-start"><b>${kind === 'warmup' ? 'Geführt aufwärmen' : 'Geführt weiter'}</b><span>Sanfte Stimme, ${count(exercises, 'Übung', 'Übungen')}, etwa ${flowMinutes(steps)} Min</span></button>`;
}
// Schalter beim Trainingsstart
export function guideSwitch() {
  const isOn = get().settings.guided;
  return `<button class="guide-start ${isOn ? 'on' : ''}" data-action="guide-toggle" aria-pressed="${!!isOn}"><b>Geführt: ${isOn ? 'an' : 'aus'}</b><span>Eine sanfte Stimme leitet dich durch Aufwärmen, Yoga und Dehnen, alles geht fließend ineinander über</span></button>`;
}

actions.register({
  'guide-start': () => guided.start(),
  'guide-pause': () => guided.togglePause(),
  'guide-next': () => guided.next(),
  'guide-back': () => guided.back(),
  'guide-stop': () => guided.stop(),
  'guide-skip-load': () => guided.skipLoading(),
  'guide-toggle': () => {
    update(s => { s.settings.guided = !s.settings.guided; });
    router.render();
  },
});

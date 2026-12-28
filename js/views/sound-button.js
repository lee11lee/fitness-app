// Knopf „Ton an / Ton aus“ im Training: schaltet Ansagen und Pieptöne komplett ab. Die Wahl bleibt gespeichert.
import { isMuted } from '../audio.js';
import { workout } from '../training/workout.js';
import { actions } from '../ui/actions.js';
import { toast } from '../ui/notify.js';

// Lautsprecher mit Schallwellen oder mit Kreuz
const icon = () => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/>${isMuted() ? '<path d="M17 9.5l5 5M22 9.5l-5 5"/>' : '<path d="M16.5 9a4.5 4.5 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>'}</svg>`;
// Beschriftung des breiten Schalters
const wideText = () => `<b>Ton: ${isMuted() ? 'aus' : 'an'}</b><span>${isMuted() ? 'Keine Ansagen und keine Pieptöne, deine Musik läuft weiter' : 'Ansagen und Pieptöne im Training'}</span>`;

// Kleiner Knopf für die obere Zeile im Training
export const soundButton = () => `<button class="sound-btn" data-action="sound" aria-label="Ton" aria-pressed="${!isMuted()}">${icon()}</button>`;
// Breiter Schalter beim Trainingsstart
export const soundSwitch = () => `<button class="guide-start ${isMuted() ? '' : 'on'}" data-action="sound" aria-pressed="${!isMuted()}">${wideText()}</button>`;

// Zeigt den neuen Stand direkt am Knopf, ohne die Seite neu zu zeichnen: Eingetragene Werte bleiben stehen
export function refreshSoundButtons() {
  for (const button of document.querySelectorAll('[data-action=sound]')) {
    const isWide = button.classList.contains('guide-start');
    button.setAttribute('aria-pressed', !isMuted());
    if (isWide) button.classList.toggle('on', !isMuted());
    button.innerHTML = isWide ? wideText() : icon();
  }
}

actions.register({
  sound: () => {
    workout.setSound(isMuted());
    refreshSoundButtons();
    toast(isMuted() ? 'Ton aus' : 'Ton an');
  },
});

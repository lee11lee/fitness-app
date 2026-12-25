// Spürbares Feedback beim Tippen. Android: Vibration-API. iPhone (iOS 18+): Safari hat keine Vibration-API,
// löst aber beim Umschalten eines <input switch> ein kurzes Haptik-Signal aus. Dafür wird bei jedem Tipp
// ein unsichtbarer Schalter kurz in <head> gehängt, angeklickt und wieder entfernt (wie die Bibliothek ios-haptics).
function haptic() {
  try {
    if (navigator.vibrate) {
      navigator.vibrate(12);
      return;
    }
    const label = document.createElement('label');
    label.ariaHidden = 'true';
    label.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.head.appendChild(label);
    label.click();
    label.remove();
  } catch {} // ohne Haptik geht alles andere weiter
}

// Nur bei echten Schaltflächen und Reitern. NIE bei Eingabefeldern, Auswahllisten oder Flächen,
// die nur Behälter sind (z. B. der Fensterhintergrund mit data-action="modal-bg"): Der Haptik-Klick
// stiehlt auf iOS sonst den Fokus, und Felder und Listen lassen sich nicht mehr antippen.
export function installHaptics() {
  document.addEventListener('click', e => {
    const { target } = e;
    if (!target.closest || target.closest('input, select, textarea, label.f, option')) return;
    const control = target.closest('button, .btn, [data-tab], label.toggle, summary, [data-action]');
    if (control && control.dataset.action !== 'modal-bg') haptic();
  }, true);
}

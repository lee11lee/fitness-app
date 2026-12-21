// Spürbares Feedback beim Tippen. Android: Vibration-API. iPhone (iOS 18+): Safari hat keine Vibration-API,
// löst aber beim Umschalten eines <input switch> ein kurzes Haptik-Signal aus – das nutzen wir unsichtbar.
let label = null;

export function haptic() {
  try {
    if (navigator.vibrate) { navigator.vibrate(12); return; }
    if (!label) {
      label = document.createElement('label');
      label.setAttribute('aria-hidden', 'true');
      label.dataset.haptic = '';
      label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      label.appendChild(input);
      document.body.appendChild(label);
    }
    label.click();
  } catch { }
}

// Bei jedem Tipp auf eine Schaltfläche, einen Reiter oder einen Schalter.
export function installHaptics() {
  document.addEventListener('click', e => {
    if (e.target.closest?.('[data-haptic]')) return;
    if (e.target.closest?.('button, .btn, [data-action], [data-tab], label.toggle, select, summary')) haptic();
  }, true);
}

// Kurze Hinweise am unteren Rand und das Kopieren in die Zwischenablage

// Kurzer Hinweis am unteren Rand
export function toast(message) {
  const box = document.createElement('div');
  box.className = 'toast';
  box.textContent = message;
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2200);
}

// Hinweis mit „Rückgängig“, bleibt länger stehen. Es gibt immer nur einen.
export function undoToast(message, undo) {
  document.querySelector('.toast.undo')?.remove();
  const box = document.createElement('div');
  const text = document.createElement('span');
  const button = document.createElement('button');
  box.className = 'toast undo';
  box.setAttribute('role', 'status');
  text.textContent = message;
  button.textContent = 'Rückgängig';
  button.onclick = () => {
    box.remove();
    undo();
  };
  box.append(text, button);
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 7000);
}

// Kopiert einen Text. Verbietet der Browser das, steht er in einem Fenster zum Kopieren von Hand. Liefert, ob es geklappt hat.
export async function copyText(text, doneMessage, promptTitle) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    prompt(promptTitle, text);
    return false;
  }
  toast(doneMessage);
  return true;
}

// Text einer Fehlermeldung, gekürzt für einen Hinweis
export const errorText = (error, max = Infinity) => String(error?.message || error).slice(0, max);

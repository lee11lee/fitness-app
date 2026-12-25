// Verteilt Tipps an die zuständigen Funktionen. Ein Element mit data-action="name" löst die Aktion „name“ aus,
// die ein Modul mit actions.register({ name: (data, element, event) => … }) angemeldet hat. data sind die data-Attribute.
class ActionRegistry {
  whenReady = Promise.resolve(); // erfüllt, sobald auch extras.js geladen ist
  #handlers = new Map();

  // Meldet Aktionen an: { Name: Funktion(data, Element, Ereignis) }
  register(handlers) {
    for (const [name, handler] of Object.entries(handlers)) {
      if (this.#handlers.has(name)) throw new Error(`Aktion doppelt angemeldet: ${name}`);
      this.#handlers.set(name, handler);
    }
  }

  // Führt die Aktion des angetippten Elements aus. Lädt ihr Modul beim Start noch, dann gleich danach
  run(element, event) {
    const runIfKnown = () => {
      const handler = this.#handlers.get(element.dataset.action);
      handler?.(element.dataset, element, event);
      return !!handler;
    };
    if (!runIfKnown()) this.whenReady.then(runIfKnown, () => {});
  }
}

export const actions = new ActionRegistry();

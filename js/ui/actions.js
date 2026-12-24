// Verteilt Tipps an die zuständigen Funktionen. Ein Element mit data-action="name" löst die Aktion „name“ aus,
// die ein Modul mit actions.register({ name: (data, element, event) => … }) angemeldet hat. data sind die data-Attribute.
class ActionRegistry {
  #handlers = new Map();

  // Meldet Aktionen an: { Name: Funktion(data, Element, Ereignis) }
  register(handlers) {
    for (const [name, handler] of Object.entries(handlers)) {
      if (this.#handlers.has(name)) throw new Error(`Aktion doppelt angemeldet: ${name}`);
      this.#handlers.set(name, handler);
    }
  }

  // Führt die Aktion des angetippten Elements aus
  run(element, event) {
    this.#handlers.get(element.dataset.action)?.(element.dataset, element, event);
  }
}

export const actions = new ActionRegistry();

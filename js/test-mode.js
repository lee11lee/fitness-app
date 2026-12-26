// Testplan: eine zweite, getrennte Ablage zum Ausprobieren. Solange er an ist, liest und schreibt die App nur dort.
// Die echten Daten liegen unberührt daneben und sind nach dem Ausschalten wieder da. Gewechselt wird immer mit Neuladen,
// damit nichts aus dem Arbeitsspeicher in die falsche Ablage gerät.
const FLAG = 'fitnessapp.testmode';
const SUFFIX = '.test';
const separateKeys = new Set(); // alle Einträge, die es doppelt gibt

// Läuft gerade der Testplan? Steht für die ganze Laufzeit fest
export const isTest = !!localStorage.getItem(FLAG);

// Name eines Eintrags im Speicher, im Testplan der getrennte
export function storageKey(name) {
  separateKeys.add(name);
  return isTest ? name + SUFFIX : name;
}

// Löscht nur die Einträge des Testplans
function clearTestData() {
  for (const name of separateKeys) localStorage.removeItem(name + SUFFIX);
}
// Lädt die App neu und beginnt beim Plan
function restart() {
  history.replaceState(null, '', '#plan');
  location.reload();
}

// Schaltet den Testplan mit diesem Zustand ein. Wirft, wenn der Speicher voll ist, dann bleibt alles beim Alten.
export function startTest(stateKey, state) {
  clearTestData();
  try {
    localStorage.setItem(stateKey + SUFFIX, JSON.stringify(state));
    localStorage.setItem(FLAG, '1');
  } catch (e) {
    clearTestData();
    throw e;
  }
  restart();
}
// Schaltet ihn aus und verwirft alles, was darin eingetragen wurde
export function stopTest() {
  localStorage.removeItem(FLAG);
  clearTestData();
  restart();
}

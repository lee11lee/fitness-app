// Was die Stimme im geführten Teil sagt. Gemini schreibt zu jeder Übung einmal einen Text, der an jeder Stelle eines Ablaufs passt.
// So wird jede Aufnahme nur einmal gemacht und an anderen Tagen wiederverwendet, das Kontingent für Sprache ist knapp. Ohne Gemini (kein Schlüssel, Kontingent leer, offline) baut die App sie aus den Übungstexten zusammen.
import { exById } from '../store.js';
import { storageKey } from '../test-mode.js';
import { safetyFor } from '../safety.js';
import { geminiText, backgroundAllowed, QUICK_THINKING, FLASH, FLASH_LITE } from '../coach/gemini-api.js';
import { POSTURE_NAMES } from './guided-plan.js';
import { CUES } from './guided-cues.js';

const SAVED_KEY = storageKey('guided-texts');
const VERSION = 3; // hochzählen, wenn sich die Aufgabe für Gemini ändert
const WAIT_MS = 25000; // länger wartet niemand gern auf den Anfang
const MIN_LENGTH = 30;
const MAX_LENGTH = 800;

export const END_TEXTS = {
  warmup: 'Wunderbar. Dein Körper ist wach, jetzt gehört die Bühne dem Training.',
  flow: 'Bleib noch einen Atemzug liegen oder sitzen. Schön, dass du dir diese Zeit genommen hast.',
};

// ---------------------------------------------------------------- Texte von Gemini
// Angaben zu einem Schritt, aus denen Gemini den Text schreibt
function describe(step, i) {
  const ex = exById(step.exId);
  const { tense, back } = safetyFor(ex);
  const { enter } = CUES[step.exId] || {};
  return [
    `${i + 1}. ${ex.name}, ${POSTURE_NAMES[step.posture]}`,
    ...(enter ? [`Genaue Anleitung: ${enter}`] : [`Start: ${ex.setup || ''}`, `Ablauf: ${(ex.steps || []).join(' ')}`]),
    `Anspannen: ${tense}`,
    `Rücken: ${back}`,
  ].join('\n');
}
// Aufgabe für Gemini
const task = steps => `Du bist eine warmherzige Yogalehrerin und führst eine einzelne Person per Stimme durch Yoga, Dehnen und Aufwärmen.
Schreibe auf Deutsch in der du-Form zu jeder der ${steps.length} Übungen einen Sprechtext, in genau dieser Reihenfolge.

So soll es klingen:
- sanft, persönlich und bildhaft, mit Atemführung („einatmen“, „ausatmen“) und nur ab und zu einem kleinen Augenzwinkern
- Die App stellt die Übungen jeden Tag neu zusammen. Jeder Text beginnt mit einem kurzen, sanften Übergang, der nach jeder anderen Übung und auch ganz am Anfang passt. Nenne keine andere Übung und begrüße nicht.
- nicht technisch: keine Sätze, keine Muskelnamen auf Latein, keine Aufzählung

Regeln:
- Die Person ist Anfänger, kennt die Haltung nicht und schaut dabei nicht auf den Bildschirm. Führe sie Schritt für Schritt hinein: welcher Fuß wohin, welches Knie beugt sich, was machen Arme und Blick.
- Übernimm aus der genauen Anleitung jeden Schritt und jedes Links und Rechts unverändert, in derselben Reihenfolge. Vertausche nie die Seiten.
- 4 bis 8 kurze Sätze, 300 bis 500 Zeichen.
- Nenne den Namen der Übung. Baue ein, was man anspannt und wie der Rücken bleibt.
- Halte dich genau an die Angaben. Erfinde keine anderen Haltungen und versprich keine Heilung.
- Zähle nicht mit und nenne keine Sekunden, die Zeit läuft in der App.
- Erwähne bei Übungen pro Seite keinen Seitenwechsel, den sagt die App an.
- Nur gesprochener Text, keine Regieanweisungen, Klammern oder Emojis.

Übungen:
${steps.map(describe).join('\n\n')}

Antworte nur mit einem JSON-Array aus ${steps.length} Texten.`;

// Text zum Vorlesen säubern, null = unbrauchbar
function usable(text) {
  if (typeof text !== 'string') return null;
  const clean = text.replace(/\[[^\]]*\]|\([^)]*\)|[*_#]/g, '').replace(/\s+/g, ' ').trim();
  return clean.length >= MIN_LENGTH && clean.length <= MAX_LENGTH ? clean : null;
}
// Lässt Gemini Texte zu diesen Übungen schreiben: { exId: Text }. Wirft, wenn die Antwort nicht passt
async function write(steps) {
  const answer = await geminiText([FLASH, FLASH_LITE], {
    contents: [{ role: 'user', parts: [{ text: task(steps) }] }],
    generationConfig: { temperature: 1, responseMimeType: 'application/json', ...QUICK_THINKING },
  });
  const texts = JSON.parse(answer.replace(/^\s*```(?:json)?|```\s*$/g, ''));
  if (!Array.isArray(texts) || texts.length !== steps.length) throw new Error('Gemini hat nicht zu jeder Übung einen Text geliefert');
  return Object.fromEntries(steps.map((step, i) => [step.exId, usable(texts[i])]).filter(([, text]) => text));
}

// ---------------------------------------------------------------- Merken
// Gemerkte Texte: { exId: Text }
function savedTexts() {
  try {
    const { version, texts } = JSON.parse(localStorage.getItem(SAVED_KEY)) || {};
    return version === VERSION && texts ? texts : {};
  } catch {
    return {};
  }
}
// Merkt sich neue Texte
function save(texts) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify({ version: VERSION, texts: { ...savedTexts(), ...texts } }));
  } catch {} // Speicher voll: beim nächsten Mal wird neu geschrieben
}

// ---------------------------------------------------------------- Texte ohne Gemini
const BRIDGES = ['Komm ganz in Ruhe in die nächste Haltung.', 'Atme aus und lass die Schultern sinken.', 'Nimm dir Zeit und atme ruhig weiter.', 'Lass alles andere kurz los.'];
// Nur der erste Satz, damit es kurz bleibt
const firstSentence = text => (/^.*?[.!?](?=\s|$)/.exec(text || '') || [text || ''])[0];
// Text aus den Angaben der Übung. Gleiche Übung, gleicher Text, damit die Aufnahme wieder passt
function fallbackText({ exId, round }) {
  const ex = exById(exId);
  if (round > 1) return `Noch einmal: ${ex.name}. Vielleicht geht es jetzt schon etwas leichter.`;
  const lead = BRIDGES[exId.length % BRIDGES.length];
  if (CUES[exId]) return `${lead} ${ex.name}. ${CUES[exId].enter}`;
  return [lead, `${ex.name}.`, firstSentence(ex.setup), firstSentence(ex.steps?.[0]), firstSentence(safetyFor(ex).tense), 'Atme ruhig weiter.'].filter(Boolean).join(' ');
}

// ---------------------------------------------------------------- Zusammenstellen
// Nennt der Text dieselbe Seite zuerst wie die genaue Anleitung? Sonst passt er nicht zur Figur
const firstSide = text => /\b(link|recht)(?=e|s)/i.exec(text)?.[1].toLowerCase();
function hasRightSide(text, exId) {
  const wanted = firstSide(CUES[exId]?.enter || '');
  return !wanted || firstSide(text) === wanted;
}
// Ein Sprechtext je Schritt aus den gemerkten Texten { exId: Text }, was fehlt oder nicht passt, wird durch den einfachen ersetzt.
// Ab der zweiten Runde reicht ein kurzer Satz
export const completeTexts = (steps, texts = savedTexts()) => steps.map(step => {
  const text = step.round === 1 && texts[step.exId];
  return text && hasRightSide(text, step.exId) ? text : fallbackText(step);
});
const writing = new Map(); // Texte, die gerade entstehen: Übungen -> Versprechen
// Ein Sprechtext je Schritt. Wirft nie. isPatient: auf Gemini warten, sonst gibt es nach WAIT_MS die einfachen Texte
export async function scriptFor(steps, isPatient = false) {
  const saved = savedTexts();
  const missing = steps.filter((step, i) => !saved[step.exId] && steps.findIndex(other => other.exId === step.exId) === i);
  if (!missing.length || !backgroundAllowed()) return completeTexts(steps);
  const key = missing.map(step => step.exId).join();
  if (!writing.has(key)) {
    // kommt die Antwort zu spät, ist sie beim nächsten Mal da
    writing.set(key, write(missing).then(save).catch(e => console.warn('Geführte Texte', e)).finally(() => writing.delete(key)));
  }
  const tooLate = isPatient ? [] : [new Promise(resolve => setTimeout(resolve, WAIT_MS))];
  await Promise.race([writing.get(key), ...tooLate]);
  return completeTexts(steps);
}

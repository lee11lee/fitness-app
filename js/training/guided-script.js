// Was die Stimme im geführten Teil sagt. Gemini schreibt die Texte passend zu den Übungen des Tages und ihrer Reihenfolge,
// ohne Gemini (kein Schlüssel, Kontingent leer, offline) baut die App sie aus den Übungstexten zusammen.
import { exById } from '../store.js';
import { storageKey } from '../test-mode.js';
import { safetyFor } from '../safety.js';
import { geminiText, backgroundAllowed, QUICK_THINKING, FLASH, FLASH_LITE } from '../coach/gemini-api.js';
import { POSTURE_NAMES } from './guided-plan.js';

const SAVED_KEY = storageKey('guided-texts');
const SAVED_MAX = 8; // so viele Abläufe merkt sich die App, ihre Aufnahmen liegen dann auch schon bereit
const VERSION = 1; // hochzählen, wenn sich die Aufgabe für Gemini ändert
const WAIT_MS = 15000; // länger wartet niemand gern auf den Anfang
const MIN_LENGTH = 30;
const MAX_LENGTH = 420;

export const SWITCH_TEXT = 'Und jetzt ganz in Ruhe die Seite wechseln.';
export const END_TEXTS = {
  warmup: 'Wunderbar. Dein Körper ist wach, jetzt gehört die Bühne dem Training.',
  flow: 'Bleib noch einen Atemzug liegen oder sitzen. Schön, dass du dir diese Zeit genommen hast.',
};

// ---------------------------------------------------------------- Texte von Gemini
// Angaben zu einem Schritt, aus denen Gemini den Text schreibt
function describe(step, i) {
  const ex = exById(step.exId);
  const { tense, back } = safetyFor(ex);
  return [
    `${i + 1}. ${ex.name}, ${POSTURE_NAMES[step.posture]}, Umfang: ${step.amount}${step.round > 1 ? `, ${step.round}. Runde` : ''}`,
    `Start: ${ex.setup || ''}`,
    `Ablauf: ${(ex.steps || []).join(' ')}`,
    `Anspannen: ${tense}`,
    `Rücken: ${back}`,
  ].join('\n');
}
// Aufgabe für Gemini
const task = (kind, steps) => `Du bist eine warmherzige Yogalehrerin und führst eine einzelne Person per Stimme durch ${kind === 'warmup' ? 'ihr Aufwärmen vor dem Training' : 'einen ruhigen Teil ihres Trainings mit Yoga und Dehnen'}.
Schreibe auf Deutsch in der du-Form zu jeder der ${steps.length} Übungen einen Sprechtext, in genau dieser Reihenfolge.

So soll es klingen:
- sanft, persönlich und bildhaft, mit Atemführung („einatmen“, „ausatmen“) und nur ab und zu einem kleinen Augenzwinkern
- wie eine zusammenhängende Stunde: Jeder Text beginnt mit dem Übergang aus der vorigen Übung in die neue. Der erste begrüßt kurz.
- nicht technisch: keine Sätze, keine Muskelnamen auf Latein, keine Aufzählung

Regeln:
- 2 bis 4 kurze Sätze, 150 bis 300 Zeichen. Ab der zweiten Runde einer Übung reichen 1 bis 2 Sätze.
- Nenne den Namen der Übung und sage, was man tut. Baue ein, was man anspannt und wie der Rücken bleibt.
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
// Lässt Gemini alle Texte schreiben. Wirft, wenn die Antwort nicht passt
async function write(kind, steps) {
  const answer = await geminiText([FLASH, FLASH_LITE], {
    contents: [{ role: 'user', parts: [{ text: task(kind, steps) }] }],
    generationConfig: { temperature: 1, responseMimeType: 'application/json', ...QUICK_THINKING },
  });
  const texts = JSON.parse(answer.replace(/^\s*```(?:json)?|```\s*$/g, ''));
  if (!Array.isArray(texts) || texts.length !== steps.length) throw new Error('Gemini hat nicht zu jeder Übung einen Text geliefert');
  return texts.map(usable);
}

// ---------------------------------------------------------------- Merken
// Kennung eines Ablaufs: dieselben Übungen in derselben Reihenfolge mit demselben Umfang
const keyOf = (kind, steps) => [VERSION, kind, ...steps.map(step => `${step.exId}:${step.amount}:${step.round}`)].join('|');
// Gemerkte Texte, neueste zuerst: [{ key, texts }]
function savedTexts() {
  try {
    const list = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(list) ? list.filter(entry => entry && Array.isArray(entry.texts)) : [];
  } catch {
    return [];
  }
}
// Merkt sich die Texte eines Ablaufs
function save(key, texts) {
  try {
    const others = savedTexts().filter(entry => entry.key !== key);
    localStorage.setItem(SAVED_KEY, JSON.stringify([{ key, texts }, ...others].slice(0, SAVED_MAX)));
  } catch {} // Speicher voll: beim nächsten Mal wird neu geschrieben
}

// ---------------------------------------------------------------- Texte ohne Gemini
const GREETINGS = { warmup: 'Schön, dass du da bist. Lass uns ganz in Ruhe wach werden.', flow: 'Jetzt wird es ruhiger. Atme einmal tief ein und lass alles los.' };
const BRIDGES = ['Löse dich langsam und komm in die nächste Haltung.', 'Wunderbar. Ausatmen, und wir fließen weiter.', 'Schön machst du das. Nimm den Atem mit in die nächste Übung.', 'Lass dir Zeit für den Übergang.'];
// Nur der erste Satz, damit es kurz bleibt
const firstSentence = text => (/^.*?[.!?](?=\s|$)/.exec(text || '') || [text || ''])[0];

// Text aus den Angaben der Übung
function fallbackText(kind, step, i) {
  const ex = exById(step.exId);
  const lead = i ? BRIDGES[(i - 1) % BRIDGES.length] : GREETINGS[kind];
  if (step.round > 1) return `${lead} Noch einmal: ${ex.name}. Vielleicht geht es jetzt schon etwas leichter.`;
  return [lead, `${ex.name}.`, firstSentence(ex.setup), firstSentence(ex.steps?.[0]), firstSentence(safetyFor(ex).tense), 'Atme ruhig weiter.'].filter(Boolean).join(' ');
}

// Ein Sprechtext je Schritt. Wirft nie und braucht höchstens WAIT_MS
export async function scriptFor(kind, steps) {
  const key = keyOf(kind, steps);
  const saved = savedTexts().find(entry => entry.key === key && entry.texts.length === steps.length);
  const complete = texts => steps.map((step, i) => usable(texts[i]) || fallbackText(kind, step, i));
  if (saved) {
    save(key, saved.texts); // wieder nach vorn
    return complete(saved.texts);
  }
  if (!backgroundAllowed()) return complete([]);
  const writing = write(kind, steps).then(texts => {
    save(key, texts); // kommt die Antwort zu spät, ist sie beim nächsten Mal da
    return texts;
  }).catch(e => {
    console.warn('Geführte Texte', e);
    return [];
  });
  const tooLate = new Promise(resolve => setTimeout(resolve, WAIT_MS, []));
  return complete(await Promise.race([writing, tooLate]));
}

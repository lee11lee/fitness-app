// Schickt die Einzelbilder an Gemini und liefert eine geprüfte Auswertung.
import { geminiRequest, textOf, FLASH, FLASH_LITE } from '../../js/coach/gemini-api.js';
import { get, exById } from '../../js/store.js';
import { safetyFor } from '../../js/safety.js';

const MODELS = [FLASH, FLASH_LITE];
export const EXERCISES = [
  { id: 'back_squat', view: 'Stell das Handy schräg vor dich, etwa auf Hüfthöhe. So sieht man Tiefe, Knie und Rücken.' },
  { id: 'deadlift', view: 'Stell das Handy genau seitlich von dir auf, etwa auf Hüfthöhe. So sieht man Rücken und Stangenweg.' },
  { id: 'pushup', view: 'Stell das Handy seitlich von dir auf, knapp über dem Boden. So sieht man die Linie von Kopf bis Ferse.' },
];

const text = { type: 'STRING' }, texts = { type: 'ARRAY', items: text };
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    zu_sehen: { type: 'BOOLEAN' }, gesehen: text, wiederholungen: { type: 'INTEGER' },
    urteil: { type: 'STRING', enum: ['gut', 'kleinigkeiten', 'aendern'] },
    fazit: text, gut: texts,
    tipps: { type: 'ARRAY', items: { type: 'OBJECT', properties: { titel: text, beobachtung: text, tipp: text, bild: { type: 'INTEGER' }, sicher: { type: 'BOOLEAN' } }, required: ['titel', 'beobachtung', 'tipp', 'bild', 'sicher'] } },
    nicht_beurteilbar: texts,
  },
  required: ['zu_sehen', 'gesehen', 'wiederholungen', 'urteil', 'fazit', 'gut', 'tipps', 'nicht_beurteilbar'],
};

function prompt(ex, n) {
  const { tense, back } = safetyFor(ex);
  return `Du bist ein erfahrener, ehrlicher Krafttrainer. Oben siehst du ${n} Einzelbilder einer Aufnahme in zeitlicher Reihenfolge, vor jedem Bild stehen Nummer und Zeit.
Die Person will diese Übung machen: ${ex.name} (${ex.en}).

So soll sie aussehen:
Ausgangsposition: ${ex.setup}
Ablauf: ${ex.steps.join(' ')}
Darauf achten: ${ex.cues.join(' ')}
Häufige Fehler: ${ex.mistakes.join(' ')}
Anspannen: ${tense}
Rücken: ${back}

Regeln:
- Beschreibe zuerst in "gesehen" sachlich, was die Bilder zeigen: Kamerawinkel, Übung, Ablauf.
- "zu_sehen" ist nur true, wenn eine Person genau diese Übung macht und du ihren Körper gut genug erkennst. Sonst false, erkläre den Grund in "fazit" und lass "gut" und "tipps" leer.
- Hinlaufen, Aufbauen und Weggehen gehören nicht zur Übung.
- Nenne nur Fehler, die du auf einem bestimmten Bild wirklich siehst. Die Liste der häufigen Fehler ist keine Vorgabe. Ist die Ausführung gut, bleibt "tipps" leer.
- Höchstens 3 Tipps, der wichtigste zuerst. "bild" ist die Nummer des Bildes, das den Punkt am besten zeigt.
- "sicher" ist false, wenn Winkel, Kleidung oder Unschärfe einen Irrtum möglich machen.
- "nicht_beurteilbar": was man aus diesem Winkel nicht erkennen kann, zum Beispiel ob der Bauch angespannt ist.
- "wiederholungen": vollständig sichtbare Wiederholungen.
- Keine medizinischen Aussagen und keine Aussage, dass etwas für den Rücken ungefährlich ist.
- Schreibe Deutsch in du-Form, kurz und konkret. "beobachtung" sagt, was zu sehen ist, "tipp" sagt, was die Person beim nächsten Satz anders machen soll.`;
}

export async function analyse(key, exId, frames) {
  const ex = exById(exId);
  get().settings.geminiKey = key; // nur im Speicher dieser Seite, die App-Daten bleiben unverändert
  const parts = frames.flatMap((f, i) => [
    { text: `Bild ${i + 1}, ${f.t.toFixed(1)} s` },
    { inlineData: { mimeType: 'image/jpeg', data: f.url.slice(f.url.indexOf(',') + 1) } },
  ]);
  const contents = [{ role: 'user', parts: [...parts, { text: prompt(ex, frames.length) }] }];
  const base = { responseMimeType: 'application/json', responseSchema: SCHEMA };
  // includeThoughts: Beim Nachdenken kommen laufend Daten, sonst hält geminiRequest die Stille für einen Abbruch.
  const full = { ...base, mediaResolution: 'MEDIA_RESOLUTION_MEDIUM', thinkingConfig: { includeThoughts: true } };
  let model = '', out;
  const ask = generationConfig => geminiRequest(MODELS, { contents, generationConfig }, { onModel: m => { model = m; } });
  try {
    // Kennt ein Modell die Zusatzangaben nicht (400), geht es auch ohne.
    out = await ask(full).catch(e => { if (/^Gemini 400/.test(e.message) && !/API.?key/i.test(e.message)) return ask(base); throw e; });
  } catch (e) {
    if (e.quota) throw new Error('Das kostenlose Gemini-Kontingent ist gerade aufgebraucht. Die Bilder bleiben hier, du kannst es später nochmal versuchen.');
    if (/API.?key/i.test(e.message)) throw new Error('Der Gemini-Schlüssel stimmt nicht. Prüfe ihn oben auf der Startseite.');
    throw e;
  }
  return { model, ...check(textOf(out), frames.length) };
}

// Die Antwort kommt von außen: nur bekannte Felder in der richtigen Form übernehmen.
function check(raw, n) {
  let j;
  try { j = JSON.parse(raw); } catch { throw new Error('Gemini hat unvollständig geantwortet. Versuch es nochmal.'); }
  const s = v => (typeof v === 'string' ? v.slice(0, 1000) : ''), l = v => (Array.isArray(v) ? v : []);
  const seen = j?.zu_sehen === true;
  return {
    seen, what: s(j?.gesehen), summary: s(j?.fazit), reps: Number.isInteger(j?.wiederholungen) ? Math.max(0, j.wiederholungen) : 0,
    verdict: ['gut', 'kleinigkeiten', 'aendern'].includes(j?.urteil) ? j.urteil : 'kleinigkeiten',
    good: seen ? l(j.gut).map(s).filter(Boolean) : [], unclear: l(j?.nicht_beurteilbar).map(s).filter(Boolean),
    tips: seen ? l(j.tipps).slice(0, 3).map(t => ({ title: s(t?.titel), saw: s(t?.beobachtung), tip: s(t?.tipp), sure: t?.sicher === true, frame: Number.isInteger(t?.bild) && t.bild >= 1 && t.bild <= n ? t.bild - 1 : null })) : [],
  };
}

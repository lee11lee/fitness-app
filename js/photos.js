// Ordnet eigenen Übungen (z. B. vom Coach angelegt) automatisch ein Foto aus der freien Sammlung
// free-exercise-db zu. Gemini wählt aus der Namensliste, nur Namen aus der Liste werden angenommen.
// Passt nichts, wird ein Video gesucht; sein Vorschaubild dient dann als Bild.
import { get, update } from './store.js';
import { geminiRequest, quotaPaused } from './chat.js';
import { findVideo, ytId } from './videos.js';

const MODELS = ['gemini-flash-lite-latest', 'gemini-flash-latest'];
let running = false;
let fails = 0; // pro Sitzung höchstens zwei Fehlversuche, sonst kostet es nur Kontingent

const hasVideo = ex => !!ytId(get().videos[ex.id] || ex.video);
const needsPhoto = ex => !ex.imageUrl && !ex.photo && ex.photoFor !== ex.name; // photoFor: für diesen Namen schon gesucht
const needsVideo = ex => !ex.imageUrl && !ex.photo && !hasVideo(ex) && ex.videoFor !== ex.name;
const patch = (id, o) => update(s => { const x = s.custom.find(x => x.id === id); if (x) Object.assign(x, o); });

function prompt(list, ids) {
  return 'Ordne jeder Übung das Foto zu, das genau diese Bewegung zeigt. Zur Auswahl stehen nur die Einträge der Liste unten.\n' +
    'Gleiche Körperhaltung (stehend, sitzend, liegend), gleiche Bewegung und möglichst gleiches Gerät. Zeigt kein Eintrag die Übung richtig, nimm null. Ein falsches Foto ist schlimmer als keins.\n' +
    'Antworte nur mit einem JSON-Objekt: Nummer der Übung als Schlüssel, exakter Listeneintrag oder null als Wert, z. B. {"1":"Face_Pull","2":null}.\n\n' +
    'Übungen:\n' + list.map((e, i) => `${i + 1}. ${e.name}${e.en ? ` (englisch: ${e.en})` : ''}; Gerät: ${e.equipment || '-'}; Ausgangsposition: ${(e.setup || '-').slice(0, 200)}`).join('\n') +
    '\n\nListe:\n' + ids.join('\n');
}

async function matchPhotos(list) {
  const ids = (await import('./photodb.js')).default;
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt(list, ids) }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json' },
  });
  const parts = await geminiRequest(get().settings.geminiKey, MODELS, body, () => { }, () => { });
  const answer = JSON.parse(parts.filter(p => p.text && !p.thought).map(p => p.text).join('').replace(/^\s*```(?:json)?|```\s*$/g, ''));
  const known = new Set(ids);
  list.forEach((e, i) => patch(e.id, { photo: known.has(answer?.[i + 1]) ? answer[i + 1] : null, photoFor: e.name }));
}

// Füllt alle fehlenden Bilder auf. onDone(id) nach jeder fertigen Übung.
export async function fillPhotos(onDone) {
  if (running || fails >= 2 || quotaPaused() || !get().settings.geminiKey || navigator.onLine === false) return;
  running = true;
  try {
    const list = get().custom.filter(needsPhoto).slice(0, 25);
    if (list.length) { await matchPhotos(list); list.forEach(e => onDone(e.id)); }
    for (const ex of get().custom.filter(needsVideo)) {
      await findVideo(ex);
      patch(ex.id, { videoFor: ex.name });
      onDone(ex.id);
    }
  } catch (e) {
    if (!e?.quota) fails++; // Kontingent leer zählt nicht als Fehler: nach der Pause wird es erneut versucht
    console.warn('Bildersuche:', e);
  } finally { running = false; }
}

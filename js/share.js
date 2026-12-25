// Eigene Übungen als Text oder Datei, damit Lee sie Claude im Chat geben kann (Vergleich mit den eingebauten).
// Bewusst ohne Upload: ntfy.sh lehnt das Senden von Webseiten auf github.io ab (403, seit v1.36.0 bekannt).
import { get } from './store.js';

const FIELDS = ['id', 'name', 'en', 'equipment', 'level', 'pattern', 'primary', 'secondary', 'groups', 'tense', 'back', 'why', 'setup', 'steps', 'cues', 'mistakes', 'audio', 'imageUrl', 'video', 'photo', 'byCoach', 'defaults'];

// Nur die Übungen selbst. Plan, Verlauf, Chat und Schlüssel sind nicht dabei.
export function ownExercises(appVersion) {
  const { custom, videos } = get();
  const pick = ex => Object.fromEntries(FIELDS.filter(key => key in ex).map(key => [key, ex[key]]));
  const exercises = custom.map(ex => ({ ...pick(ex), ownVideo: videos[ex.id] || '' }));
  return JSON.stringify({ type: 'fitnessapp-uebungen', appVersion, exercises });
}

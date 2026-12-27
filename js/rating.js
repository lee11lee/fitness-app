// Wie gut ist die Balance einer Woche? Eine von vier Stufen, eine Stelle auf dem Balken und zwei Sätze dazu.
// Balance-Seite, kurzer Ausgleich und Coach nehmen alle diese Bewertung.
import { MUSCLE_WORDS } from './exercises.js';
import { sentence } from './format.js';

// Stufen von unten nach oben, bis zu dieser Punktzahl
export const RATINGS = [{ name: 'Einseitig', max: 40 }, { name: 'Lückenhaft', max: 65 }, { name: 'Solide', max: 85 }, { name: 'Rund', max: 100 }];
const SOLID = 2; // ab dieser Stufe muss niemand etwas ändern
// Die großen Bereiche. Bleibt einer fast leer, ist die Balance höchstens lückenhaft, bei zweien einseitig
const AREAS = { Brust: ['chest'], Rücken: ['lats', 'upperback'], 'Oberschenkel vorne': ['quads'], Beinrückseite: ['hamstrings', 'glutes'], Bauch: ['abs'] };
const ENOUGH = 0.8; // ab diesem Anteil am Richtwert bekommt ein Muskel genug, wie in analysis.js
const EMPTY = 0.4; // darunter gilt er dort als fehlend

// Alltagsnamen von Muskeln, höchstens max, der Rest als Zahl
export function muscleList(keys, max = 3) {
  const isLong = keys.length > max + 1; // „und 1 weiterer“ wäre länger als der Name
  const words = keys.slice(0, isLong ? max : max + 1).map(key => MUSCLE_WORDS[key]);
  return sentence(isLong ? [...words, `${keys.length - max} weitere`] : words);
}

// Große Bereiche, für die kaum etwas dabei ist
function emptyAreas(muscles) {
  const ratio = Object.fromEntries(muscles.map(muscle => [muscle.key, muscle.ratio]));
  const average = keys => keys.reduce((sum, key) => sum + ratio[key], 0) / keys.length;
  return Object.keys(AREAS).filter(name => average(AREAS[name]) < EMPTY);
}
// Bewertet ein Ergebnis von analyze(): { level, name, points, empty, imbalance }. points: 0 bis 100, wie weit die Muskeln versorgt
// sind, große zählen mehr. level: Platz in RATINGS. null, wenn in der Woche nichts zählt
export function rateWeek({ muscles, warnings, totalSets, sport }) {
  if (!totalSets && !sport.count) return null;
  const all = muscles.reduce((sum, { target }) => sum + target, 0);
  const filled = muscles.reduce((sum, { target, ratio }) => sum + target * Math.min(1, ratio / ENOUGH), 0);
  const empty = emptyAreas(muscles);
  const imbalance = warnings.find(({ brief }) => brief)?.brief;
  const limits = [
    100,
    empty.length > 1 && RATINGS[0].max,
    empty.length === 1 && RATINGS[1].max,
    imbalance && RATINGS[2].max,
  ].filter(Boolean);
  const points = Math.round(Math.min((100 * filled) / all, ...limits.map(max => (max < 100 ? max - 1 : max))));
  const level = RATINGS.findIndex(({ max }) => points < max || max === 100);
  return { level, name: RATINGS[level].name, points, empty, imbalance };
}
// Stelle auf dem Balken in Prozent. Dort sind alle vier Stufen gleich breit
export function barPosition({ level, points }) {
  const from = level ? RATINGS[level - 1].max : 0;
  return 25 * (level + (points - from) / (RATINGS[level].max - from));
}

// Was am meisten fehlt: Muskeln unter dem Richtwert, die mit den meisten fehlenden Sätzen zuerst
const shortest = muscles => muscles.filter(({ ratio }) => ratio < ENOUGH).sort((a, b) => b.target - b.sets - (a.target - a.sets)).map(({ key }) => key);
// Die Bewertung in ein, zwei Sätzen: wie gut es ist und ob man etwas ändern muss. isPast: frühere Woche
export function ratingText(rating, { muscles }, isPast) {
  const { level, empty, imbalance } = rating;
  const isMost = empty.length > 3;
  const weak = isMost ? 'den größten Teil des Körpers' : empty.length ? sentence(empty) : muscleList(shortest(muscles).slice(0, 3));
  if (isPast) return [`Für ${weak} war kaum etwas dabei.`, `Ein Teil hat gepasst, zu wenig gab es für ${weak}.`, 'Das Wichtigste war abgedeckt.', 'Alles Wichtige war gut dabei.'][level];
  if (level === 0) return `Für ${weak} ist kaum etwas dabei. Hier solltest du wirklich etwas ändern.`;
  if (level === 1) return `Ein Teil passt schon, zu wenig gibt es für ${weak}. Das solltest du bald ausgleichen.`;
  const more = muscleList(shortest(muscles).slice(0, 2));
  if (level === SOLID) return `Das Wichtigste ist abgedeckt, du musst nichts dringend ändern. ${imbalance ? `Achte nur darauf: ${imbalance}.` : `Noch besser wird es mit etwas mehr für ${more}.`}`;
  return `Alles Wichtige ist gut dabei, du musst nichts ändern.${more ? ` Ein bisschen Luft ist noch bei ${more}.` : ''}`;
}

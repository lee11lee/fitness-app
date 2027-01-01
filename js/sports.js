// Sport neben dem Krafttraining (Bouldern, Schwimmen …). Steht im Wochenplan, zählt im Balance-Check mit
// und sagt dem Coach, was schon belastet ist.
import { MUSCLES } from './exercises.js';
import { get } from './store.js';
import { DAYS } from './dates.js';
import { mainItems } from './today.js';
import { uid } from './validate.js';

// load: grob geschätzte Belastung je Stunde bei mittlerer Intensität, umgerechnet in Kraftsätze. Keine Messwerte.
// pull/push: davon Ziehen und Drücken. help: Ausgleichsübungen, wichtigste zuerst.
export const SPORTS = [
  { id: 'boulder', name: 'Bouldern', also: 'boulder bouldering', load: { lats: 4, forearms: 5, biceps: 3, upperback: 3, abs: 1.5, obliques: 1 }, pull: 5, push: 0,
    why: 'Bouldern zieht viel und drückt kaum. Drücken und Außenrotation halten Schultern und Ellbogen im Gleichgewicht.', help: ['pushup', 'surf_band_er', 'face_pull', 'db_ohp', 'chest_stretch'] },
  { id: 'swim', name: 'Schwimmen', also: 'swimming kraulen', load: { lats: 4, upperback: 1.5, frontdelt: 1.5, reardelt: 1, triceps: 2, abs: 1, glutes: 1 }, pull: 4, push: 0,
    why: 'Der Armzug dreht die Schultern nach innen. Außenrotation, hintere Schulter und eine bewegliche Brustwirbelsäule gleichen das aus, dazu Kraft für die Beine.', help: ['surf_band_er', 'face_pull', 'open_book', 'goblet_squat', 'rdl'] },
  { id: 'surf', name: 'Surfen', also: 'surfing wellenreiten', load: { lats: 3, upperback: 2, lowerback: 2, triceps: 1.5, reardelt: 1, sidedelt: 1, frontdelt: 0.5, quads: 1, glutes: 1 }, pull: 3, push: 1,
    why: 'Langes Paddeln belastet Schultern und unteren Rücken in Streckung. Vorderer Rumpf, Außenrotation und Hüftbeweglichkeit helfen dagegen.', help: ['surf_band_er', 'dead_bug', 'open_book', 'surf_cossack', 'yoga_child'] },
  { id: 'run', name: 'Laufen', also: 'joggen running', load: { calves: 4, quads: 2, hamstrings: 2, glutes: 2, shin: 1 }, pull: 0, push: 0,
    why: 'Laufen fordert die Beine immer in derselben Richtung. Einbeinige Kraft, Gesäß und kräftige Waden helfen Knien und Achillessehne.', help: ['surf_sl_rdl', 'bulgarian', 'calf_raise', 'side_plank', 'tibialis_raise'] },
  { id: 'bike', name: 'Radfahren', also: 'fahrrad cycling rennrad mountainbike spinning', load: { quads: 4, glutes: 2, calves: 1.5, hamstrings: 1 }, pull: 0, push: 0,
    why: 'Auf dem Rad bleibt der Rücken rund und die Hüfte gebeugt. Rudern, Beinrückseite und Hüftstreckung gleichen das aus.', help: ['rdl', 'hip_thrust', 'cable_row', 'yoga_low_lunge', 'open_book'] },
  { id: 'hike', name: 'Wandern', also: 'hiking bergsteigen trekking', load: { quads: 2, glutes: 1.5, calves: 1.5, hamstrings: 1 }, pull: 0, push: 0,
    why: 'Bergab bremsen vor allem die Oberschenkel. Kontrolliertes Absteigen und stabile Hüften schonen die Knie.', help: ['step_up', 'reverse_lunge', 'calf_raise', 'side_plank'] },
  { id: 'ball', name: 'Fußball', also: 'soccer fussball', load: { quads: 2.5, hamstrings: 2.5, adductors: 2, calves: 2.5, glutes: 2 }, pull: 0, push: 0,
    why: 'Sprints und Richtungswechsel belasten Beinrückseite und Leiste. Genau die lassen sich gezielt kräftigen.', help: ['nordic_curl', 'copenhagen_plank', 'surf_sl_rdl', 'side_plank', 'pushup'] },
  { id: 'racket', name: 'Tennis / Padel', also: 'badminton squash paddle', load: { forearms: 2, frontdelt: 1.5, obliques: 2, quads: 2, calves: 2, glutes: 1.5 }, pull: 0, push: 1,
    why: 'Schläger-Sport ist einseitig. Hintere Schulter, Außenrotation und Übungen gegen Verdrehen bringen beide Seiten ins Gleichgewicht.', help: ['surf_band_er', 'face_pull', 'pallof', 'db_row', 'reverse_lunge'] },
  { id: 'volley', name: 'Volleyball', also: 'beachvolleyball', load: { quads: 3, calves: 2.5, glutes: 2, frontdelt: 1.5, triceps: 1, abs: 1 }, pull: 0, push: 1,
    why: 'Sprünge und Schläge fordern Knie und Schlagschulter. Außenrotation, Rudern und Beinrückseite geben Halt.', help: ['surf_band_er', 'cable_row', 'rdl', 'copenhagen_plank', 'tibialis_raise'] },
  { id: 'yogaclass', name: 'Yoga-Stunde', also: 'pilates', load: { abs: 1, obliques: 1, glutes: 1, quads: 1, frontdelt: 1 }, pull: 0, push: 1,
    why: 'Yoga stützt und drückt, zieht aber fast nie. Rudern und Klimmzüge ergänzen das.', help: ['cable_row', 'lat_pulldown', 'face_pull', 'rdl'] },
  { id: 'climb', name: 'Klettern', also: 'climbing seilklettern sportklettern klettersteig', load: { forearms: 5, lats: 3, upperback: 2, biceps: 2, abs: 1, calves: 1.5 }, pull: 4, push: 0,
    why: 'Lange Routen ermüden vor allem Unterarme und Zugmuskeln. Drücken und Außenrotation halten Schultern und Ellbogen im Gleichgewicht.', help: ['pushup', 'surf_band_er', 'face_pull', 'db_ohp', 'chest_stretch'] },
  { id: 'sup', name: 'Stand-up-Paddling', also: 'sup stand up paddle paddling', load: { lats: 2, upperback: 1.5, obliques: 2, abs: 1.5, frontdelt: 1, glutes: 1, quads: 1 }, pull: 2, push: 1,
    why: 'Das Paddeln dreht den Rumpf immer wieder auf dieselbe Weise. Rumpfkraft gegen Verdrehen und bewegliche Schultern gleichen das aus.', help: ['pallof', 'surf_band_er', 'open_book', 'side_plank', 'goblet_squat'] },
  { id: 'kayak', name: 'Kajak / Kanu', also: 'paddeln kayak canoe rafting', load: { lats: 3, upperback: 2.5, obliques: 2, forearms: 2, biceps: 1.5, lowerback: 1 }, pull: 4, push: 1,
    why: 'Im Sitzen ziehen die Arme viel und die Beine ruhen. Drücken, Hüftbeweglichkeit und Beinkraft ergänzen das.', help: ['pushup', 'surf_band_er', 'yoga_low_lunge', 'goblet_squat', 'hip_thrust'] },
  { id: 'rowing', name: 'Rudern', also: 'ruderergometer ergometer rower', load: { upperback: 3, lats: 2.5, quads: 3, glutes: 2, hamstrings: 1.5, lowerback: 2, biceps: 1.5 }, pull: 4, push: 0,
    why: 'Rudern zieht viel und belastet den unteren Rücken in Beugung. Drücken und ein stabiler vorderer Rumpf gehören dazu.', help: ['pushup', 'db_ohp', 'dead_bug', 'side_plank', 'yoga_low_lunge'] },
  { id: 'ski', name: 'Skifahren', also: 'ski skiing skitour abfahrt', load: { quads: 4, glutes: 2, adductors: 2, hamstrings: 1, abs: 1, lowerback: 1 }, pull: 0, push: 0,
    why: 'Die gebeugte Haltung fordert vor allem die Oberschenkel vorne. Beinrückseite, seitliche Hüfte und Rumpf schützen die Knie.', help: ['nordic_curl', 'rdl', 'copenhagen_plank', 'surf_skater', 'side_plank'] },
  { id: 'snowboard', name: 'Snowboarden', also: 'snowboard snowboarding', load: { quads: 3, glutes: 2, calves: 2, obliques: 1, abs: 1.5, shin: 1 }, pull: 0, push: 0,
    why: 'Du stehst immer mit derselben Seite vorne. Einbeinige Übungen und Rumpfkraft gleichen die Seiten aus.', help: ['bulgarian', 'surf_sl_rdl', 'pallof', 'tibialis_raise', 'side_plank'] },
  { id: 'xcski', name: 'Langlauf', also: 'skilanglauf nordic', load: { lats: 2, triceps: 2, quads: 2, glutes: 2, calves: 1.5, abs: 1.5 }, pull: 2, push: 1,
    why: 'Langlauf fordert fast den ganzen Körper, aber selten mit hoher Last. Schwere Beinübungen, Rudern und stabile Hüften ergänzen das.', help: ['goblet_squat', 'cable_row', 'side_plank', 'surf_band_er', 'calf_raise'] },
  { id: 'fight', name: 'Kampfsport', also: 'boxen kickboxen karate judo taekwondo mma bjj ringen martial arts', load: { frontdelt: 2.5, triceps: 2, chest: 1, abs: 2, obliques: 2.5, calves: 1.5, quads: 1.5, glutes: 1.5 }, pull: 0, push: 3,
    why: 'Schläge und Deckung ziehen die Schultern nach vorne. Rudern, hintere Schulter und Rumpfkraft gegen Verdrehen halten dagegen.', help: ['cable_row', 'face_pull', 'surf_band_er', 'pallof', 'rdl'] },
  { id: 'dance', name: 'Tanzen', also: 'dance dancing salsa bachata zumba ballett', load: { calves: 3, quads: 1.5, glutes: 1.5, adductors: 1, abs: 1, obliques: 1 }, pull: 0, push: 0,
    why: 'Tanzen fordert Waden, Füße und Hüfte. Kräftige Beinrückseite, seitliche Hüfte und Oberkörper kommen dabei zu kurz.', help: ['rdl', 'side_plank', 'tibialis_raise', 'pushup', 'cable_row'] },
  { id: 'skate', name: 'Skaten / Eislaufen', also: 'inline inlineskaten rollschuh schlittschuh skateboard eishockey hockey', load: { glutes: 3, quads: 3, adductors: 2, calves: 1, lowerback: 1 }, pull: 0, push: 0,
    why: 'Der seitliche Abstoß belastet Gesäß und Leiste. Kräftige Adduktoren, Beinrückseite und Rumpf schützen Hüfte und Knie.', help: ['copenhagen_plank', 'surf_cossack', 'rdl', 'side_plank', 'yoga_pigeon'] },
  { id: 'hoop', name: 'Basketball / Handball', also: 'basketball handball', load: { quads: 3, calves: 3, glutes: 2, hamstrings: 2, adductors: 1, frontdelt: 1, triceps: 1 }, pull: 0, push: 1,
    why: 'Sprünge, Stopps und Würfe fordern Knie, Sprunggelenke und Wurfschulter. Beinrückseite, Schienbein und Außenrotation geben Halt.', help: ['nordic_curl', 'tibialis_raise', 'surf_band_er', 'copenhagen_plank', 'cable_row'] },
  { id: 'hiit', name: 'HIIT / Zirkeltraining', also: 'crossfit bootcamp circuit intervalltraining zirkel', load: { quads: 3, glutes: 2, chest: 1.5, frontdelt: 1.5, triceps: 1.5, abs: 2, calves: 1.5 }, pull: 0, push: 3,
    why: 'Zirkel bestehen oft aus Kniebeugen, Sprüngen und Stützen. Ziehen und Beinrückseite kommen dabei meist zu kurz.', help: ['cable_row', 'lat_pulldown', 'rdl', 'face_pull', 'open_book'] },
  { id: 'rope', name: 'Seilspringen', also: 'jump rope springseil', load: { calves: 6, quads: 1.5, shin: 1.5, forearms: 1.5, frontdelt: 1 }, pull: 0, push: 0,
    why: 'Fast die ganze Arbeit steckt in Waden und Achillessehne. Langsames Wadenheben und ein kräftiges Schienbein machen sie belastbar.', help: ['calf_raise', 'tibialis_raise', 'achilles_slow_bent', 'rdl'] },
  { id: 'ride', name: 'Reiten', also: 'horse riding pferd', load: { adductors: 3, abs: 1.5, obliques: 1, lowerback: 2, glutes: 1 }, pull: 0, push: 0,
    why: 'Reiten hält Innenschenkel und unteren Rücken dauernd unter Spannung. Kräftiges Gesäß, Rumpf und bewegliche Hüften entlasten.', help: ['hip_thrust', 'dead_bug', 'yoga_low_lunge', 'yoga_happy_baby', 'side_plank'] },
  { id: 'golf', name: 'Golf', also: 'golfen', load: { obliques: 2, lowerback: 1.5, glutes: 1, forearms: 1.5, lats: 0.5 }, pull: 0, push: 0,
    why: 'Der Schwung dreht immer in dieselbe Richtung. Rumpfkraft gegen Verdrehen und eine bewegliche Brustwirbelsäule schonen den Rücken.', help: ['pallof', 'open_book', 'side_plank', 'rdl', 'surf_band_er'] },
  { id: 'walk', name: 'Spazieren', also: 'spaziergang gehen walking walken nordicwalking', rest: true, load: { calves: 0.5, glutes: 0.5, quads: 0.3 }, pull: 0, push: 0,
    why: 'Gehen ist gut für Kreislauf und Erholung, ersetzt aber kein Beintraining. Kniebeugen und Hüftstreckung ergänzen es.', help: ['goblet_squat', 'hip_thrust', 'calf_raise', 'step_up'] },
];
export const LEVELS = { 1: 'leicht', 2: 'mittel', 3: 'hart' };
const FACTOR = { 1: 0.5, 2: 1, 3: 1.5 };

// Eigene Sportart: Bekannt sind nur die Muskeln. Belastung, Ziehen und Drücken werden daraus geschätzt
const ownSport = sport => {
  const uses = (...muscles) => (sport.muscles.some(muscle => muscles.includes(muscle)) ? 3 : 0);
  const load = Object.fromEntries(sport.muscles.map(muscle => [muscle, 3]));
  return { ...sport, custom: true, also: '', load, pull: uses('lats', 'upperback'), push: uses('chest', 'frontdelt'), why: '', help: [] };
};
// Alphabetisch, damit man in der langen Liste schnell findet, was man sucht
export const allSports = () => [...SPORTS, ...get().sports.map(ownSport)].sort((a, b) => a.name.localeCompare(b.name, 'de'));
// Sportart zu einer ID, auch eigene
export const sportById = id => allSports().find(sport => sport.id === id);
// Name einer Sportart
export const sportName = id => sportById(id)?.name || 'Sport';
// Titel eines Tages im Plan. Ohne Training und eigenen Titel heißt er wie der Sport, „Bouldern + Laufen“, oder „Ausgleich“
export function dayTitle(day) {
  if (mainItems(day).length || day.title !== 'Ruhetag') return day.title;
  if (!day.sport.length) return day.items.length ? 'Ausgleich' : day.title;
  return [...new Set(day.sport.map(entry => sportName(entry.id)))].join(' + ');
}

// Eintrag für den Wochenplan: Minuten und Intensität 1 bis 3
export const newSport = (id, min = 60, level = 2) => ({ uid: uid(), id, min, level });
// „Bouldern, 90 Min, mittel“
export const sportText = entry => `${sportName(entry.id)}, ${entry.min} Min, ${LEVELS[entry.level]}`;

// Name aus einer Nachricht an den Coach auf eine bekannte Sportart abbilden, sonst null
export function findSport(name) {
  const wanted = String(name || '').toLowerCase().trim();
  if (!wanted) return null;
  const isMatch = sport => {
    const known = sport.name.toLowerCase();
    return [sport.id, known, ...known.split(' / '), ...sport.also.split(' ')].includes(wanted);
  };
  return allSports().find(isMatch) || null;
}

// Stunden, die für die Belastung zählen: bis drei ganz, darüber halb. Lange Touren werden lockerer
function loadHours(min) {
  const hours = min / 60;
  return Math.min(hours, 3) + Math.max(hours - 3, 0) / 2;
}

// Belastung aus Sporteinträgen, geplant oder erledigt: { sets: Muskel -> geschätzte Sätze, pull, push, min, count, sports: [Sportarten] }
export function sportLoad(entries) {
  const total = { sets: Object.fromEntries(Object.keys(MUSCLES).map(muscle => [muscle, 0])), pull: 0, push: 0, min: 0, count: 0, sports: [] };
  const known = new Map(allSports().map(sport => [sport.id, sport]));
  for (const entry of entries) {
    const sport = known.get(entry.id);
    if (!sport) continue;
    const factor = loadHours(entry.min) * FACTOR[entry.level];
    for (const [muscle, sets] of Object.entries(sport.load)) total.sets[muscle] += sets * factor;
    total.pull += sport.pull * factor;
    total.push += sport.push * factor;
    total.min += entry.min;
    total.count++;
    if (!total.sports.includes(sport)) total.sports.push(sport);
  }
  return total;
}
// Belastung durch den geplanten Sport einer Woche
export const weekLoad = days => sportLoad(DAYS.flatMap(d => days[d.key]?.sport || []));

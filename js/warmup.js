// Aufwärmen: (1) kurze Übungsliste für einen Tag im Wochenplan, passend zu den Muskeln, die dran sind,
// (2) leichtere Aufwärmsätze direkt vor einer Übung. Steht nur Sport am Tag, passt die Liste zur Sportart
// und kommt ganz ohne Geräte aus (SPORT_WARM). Beides zählt weder in der Balance noch im Verlauf.
import { get, exById } from './store.js';
import { activeSport, sportById } from './sports.js';
import { mainItems } from './today.js';
import { isGentle } from './fit.js';
import { repsUnit } from './format.js';

// amt: kurz halten, langes Dehnen vor Kraft bringt nichts. for: wie gut es welchen Muskel vorbereitet. need: braucht Gerät
// sport: nur vor Sport, nicht vor Krafttraining
export const POOL = [
  { id: 'yoga_cat_cow', amt: '8 ×', for: { lowerback: 3, upperback: 1.5, abs: 1, glutes: 0.5 } },
  { id: 'open_book', amt: '6 × pro Seite', for: { chest: 2, upperback: 2, obliques: 1.5, frontdelt: 1, lats: 1 } },
  { id: 'surf_scap_pushup', amt: '10 ×', for: { chest: 3, frontdelt: 2.5, triceps: 1.5, upperback: 1 } },
  { id: 'band_pull_apart', amt: '15 ×', need: 'band', for: { reardelt: 3, upperback: 2, chest: 1.5, sidedelt: 1.5, frontdelt: 1 } },
  { id: 'surf_band_er', amt: '12 × pro Seite', need: 'band', for: { reardelt: 2, frontdelt: 2, sidedelt: 2, lats: 1.5, chest: 1 } },
  { id: 'surf_ytw', amt: '5 × je Buchstabe', for: { reardelt: 2.5, upperback: 2, sidedelt: 1.5, lats: 1.5 } },
  { id: 'dead_hang', amt: '20 Sek.', need: 'bar', for: { lats: 3, forearms: 3, biceps: 1.5 } },
  { id: 'yoga_downdog', amt: '20 Sek., Fersen im Wechsel', for: { calves: 3, hamstrings: 2, lats: 1.5, frontdelt: 1 } },
  { id: 'yoga_low_lunge', amt: '20 Sek. pro Seite', for: { quads: 2, glutes: 2, hamstrings: 1 } },
  { id: 'surf_cossack', amt: '5 × pro Seite', for: { adductors: 3, quads: 2, glutes: 1.5 } },
  { id: 'yoga_bridge', amt: '10 ×, oben kurz halten', for: { glutes: 3, hamstrings: 2.5, lowerback: 1 } },
  { id: 'reverse_lunge', amt: '6 × pro Bein ohne Gewicht', for: { quads: 2.5, glutes: 2, calves: 0.5 } },
  { id: 'dead_bug', amt: '6 × pro Seite', for: { abs: 3, obliques: 1.5, lowerback: 1.5 } },
  { id: 'bird_dog', amt: '6 × pro Seite', for: { lowerback: 3, abs: 1.5, glutes: 1 } },
  { id: 'tibialis_raise', amt: '12 ×', need: 'wall', for: { shin: 3, calves: 2 } },
  { id: 'surf_sl_rdl', sport: true, amt: '5 × pro Bein ohne Gewicht', for: { hamstrings: 3, glutes: 2, calves: 1 } },
  { id: 'achilles_slow_straight', sport: true, amt: '10 × mit beiden Beinen', for: { calves: 3 } },
  { id: 'surf_stance', sport: true, amt: '5 × pro Seite', for: { quads: 2, glutes: 1.5, obliques: 1.5 } },
  { id: 'pushup', sport: true, amt: '6 ×, bei Bedarf auf den Knien', for: { chest: 3, triceps: 2, frontdelt: 1.5 } },
  { id: 'surf_mountain_climber', sport: true, amt: '20 Sek., ruhiges Tempo', for: { abs: 2, frontdelt: 1, quads: 1 } },
  { id: 'surf_popup', sport: true, amt: '4 ×, erst langsam', for: { chest: 1, triceps: 1, quads: 1 } },
  { id: 'surf_skater', sport: true, amt: '5 × pro Seite, klein anfangen', for: { glutes: 2, quads: 1.5, adductors: 1 } },
  { id: 'surf_squat_jump', sport: true, amt: '5 ×, klein anfangen', for: { quads: 2, glutes: 1.5, calves: 1.5 } },
];
// Aufwärmen vor Sport, ohne Geräte. go: locker in Bewegung kommen, end: leichter Einstieg in den Sport selbst,
// ids: wichtigste zuerst, die ersten vier werden vorgeschlagen, der Rest kommt beim Tauschen. Sprünge nur bei Sport mit Sprüngen oder Sprints.
export const SPORT_WARM = {
  boulder: { go: 'Geh 2 Minuten zügig, dann Arme groß kreisen, Handgelenke kreisen und die Finger 20 × öffnen und schließen.', end: 'Klettere zuerst 3 bis 5 sehr leichte Boulder an großen Griffen, bevor es schwerer wird.', ids: ['surf_scap_pushup', 'yoga_downdog', 'surf_cossack', 'surf_mountain_climber', 'yoga_cat_cow', 'yoga_low_lunge', 'surf_ytw'] },
  climb: { go: 'Geh 2 Minuten zügig, dann Arme groß kreisen, Handgelenke kreisen und die Finger 20 × öffnen und schließen.', end: 'Klettere zuerst 1 bis 2 Routen deutlich unter deinem Niveau.', ids: ['surf_scap_pushup', 'yoga_downdog', 'surf_cossack', 'achilles_slow_straight', 'yoga_cat_cow', 'yoga_low_lunge', 'surf_ytw'] },
  swim: { go: 'Kreise 1 bis 2 Minuten die Arme, vorwärts und rückwärts, erst klein, dann groß.', end: 'Schwimm die ersten 100 bis 200 Meter ganz locker.', ids: ['surf_scap_pushup', 'yoga_cat_cow', 'yoga_downdog', 'yoga_low_lunge', 'surf_ytw', 'open_book', 'dead_bug'] },
  surf: { go: 'Lauf 2 Minuten locker am Strand, dann Arme groß kreisen und den Oberkörper locker drehen.', end: 'Paddle die ersten Minuten ruhig, bevor du die erste Welle nimmst.', ids: ['yoga_cat_cow', 'surf_scap_pushup', 'surf_cossack', 'surf_popup', 'surf_stance', 'yoga_low_lunge', 'surf_ytw'] },
  run: { go: 'Geh 2 bis 3 Minuten zügig und schwing dann jedes Bein 10 × locker vor und zurück.', end: 'Lauf die ersten 5 bis 10 Minuten so langsam, dass du dich noch unterhalten kannst.', ids: ['achilles_slow_straight', 'reverse_lunge', 'surf_sl_rdl', 'yoga_low_lunge', 'surf_cossack', 'yoga_downdog'] },
  bike: { go: 'Geh 2 Minuten zügig und kreise dabei Schultern und Hüfte.', end: 'Fahr die ersten 10 Minuten in einem leichten Gang.', ids: ['yoga_cat_cow', 'yoga_low_lunge', 'reverse_lunge', 'surf_sl_rdl', 'yoga_bridge', 'achilles_slow_straight'] },
  hike: { go: 'Geh 3 Minuten locker auf flachem Weg und kreise die Fußgelenke.', end: 'Geh die ersten 10 Minuten bewusst langsam, vor allem bergauf.', ids: ['achilles_slow_straight', 'reverse_lunge', 'surf_sl_rdl', 'surf_cossack', 'yoga_low_lunge'] },
  ball: { go: 'Lauf 3 Minuten locker und schwing dann jedes Bein 10 × vor und zurück und 10 × zur Seite.', end: 'Lauf 3 bis 4 Sprints, die von Mal zu Mal schneller werden, und spiel ein paar lockere Pässe.', ids: ['surf_cossack', 'surf_sl_rdl', 'reverse_lunge', 'surf_skater', 'achilles_slow_straight', 'yoga_low_lunge', 'surf_squat_jump'] },
  racket: { go: 'Lauf 2 Minuten locker, auch seitwärts, dann Arme und Handgelenke kreisen.', end: 'Schlag dich 5 Minuten locker ein und steigere Aufschläge langsam.', ids: ['surf_scap_pushup', 'surf_stance', 'surf_cossack', 'surf_skater', 'reverse_lunge', 'achilles_slow_straight', 'surf_sl_rdl'] },
  volley: { go: 'Lauf 2 Minuten locker, dann Arme groß kreisen und Handgelenke und Finger lockern.', end: 'Pritsch und baggere ein paar Minuten locker, bevor du hart schlägst.', ids: ['surf_scap_pushup', 'achilles_slow_straight', 'reverse_lunge', 'surf_squat_jump', 'surf_cossack', 'surf_sl_rdl', 'surf_skater'] },
  yogaclass: { go: 'Atme 1 Minute ruhig und kreise Schultern, Handgelenke und Hüfte.', end: 'Geh in die ersten Haltungen nur so tief, wie es leicht fällt.', ids: ['yoga_cat_cow', 'yoga_downdog', 'yoga_low_lunge', 'yoga_bridge', 'open_book', 'bird_dog'] },
  sup: { go: 'Geh 2 Minuten zügig, dann Arme groß kreisen und den Oberkörper locker drehen.', end: 'Paddle die ersten Minuten ruhig in flachem Wasser.', ids: ['yoga_cat_cow', 'surf_scap_pushup', 'surf_stance', 'surf_sl_rdl', 'surf_cossack', 'yoga_downdog'] },
  kayak: { go: 'Geh 2 Minuten zügig, dann Arme groß kreisen und den Oberkörper locker drehen.', end: 'Paddle die ersten 5 Minuten mit wenig Kraft und langen Zügen.', ids: ['yoga_cat_cow', 'surf_scap_pushup', 'surf_stance', 'yoga_downdog', 'bird_dog', 'yoga_low_lunge', 'surf_ytw'] },
  rowing: { go: 'Geh 2 Minuten zügig und kreise dabei Arme und Schultern.', end: 'Ruder die ersten 5 Minuten leicht, mit geradem Rücken.', ids: ['yoga_cat_cow', 'surf_sl_rdl', 'reverse_lunge', 'surf_scap_pushup', 'bird_dog', 'yoga_bridge', 'yoga_downdog'] },
  ski: { go: 'Geh oder steig 2 Minuten zügig auf der Stelle und schwing dann jedes Bein 10 × zur Seite.', end: 'Nimm für die erste Abfahrt eine leichte Piste und fahr große, ruhige Schwünge.', ids: ['reverse_lunge', 'surf_cossack', 'surf_sl_rdl', 'surf_skater', 'surf_stance', 'achilles_slow_straight'] },
  snowboard: { go: 'Geh oder steig 2 Minuten zügig auf der Stelle und kreise Fußgelenke und Hüfte.', end: 'Nimm für die erste Abfahrt eine leichte Piste und fahr beide Kanten bewusst an.', ids: ['surf_stance', 'surf_cossack', 'achilles_slow_straight', 'reverse_lunge', 'surf_sl_rdl', 'surf_squat_jump'] },
  xcski: { go: 'Geh 2 Minuten zügig, dann Arme groß kreisen und die Beine locker schwingen.', end: 'Lauf die ersten 10 Minuten ruhig auf flacher Loipe.', ids: ['reverse_lunge', 'surf_sl_rdl', 'surf_cossack', 'achilles_slow_straight', 'surf_scap_pushup', 'surf_skater'] },
  fight: { go: 'Hüpf oder lauf 2 Minuten locker auf der Stelle, dann Arme, Handgelenke und Hüfte kreisen.', end: 'Beginn mit einer lockeren Runde Schattenboxen oder Technik ohne Kraft.', ids: ['surf_scap_pushup', 'surf_cossack', 'surf_stance', 'surf_mountain_climber', 'pushup', 'reverse_lunge', 'achilles_slow_straight'] },
  dance: { go: 'Beweg dich 2 Minuten locker zu ruhiger Musik und kreise Fußgelenke, Hüfte und Schultern.', end: 'Tanz die ersten Lieder klein und ohne Sprünge.', ids: ['achilles_slow_straight', 'surf_cossack', 'reverse_lunge', 'surf_sl_rdl', 'yoga_cat_cow', 'yoga_low_lunge'] },
  skate: { go: 'Geh 2 Minuten zügig und schwing dann jedes Bein 10 × locker zur Seite.', end: 'Roll oder gleite die ersten Minuten langsam und übe zweimal das Bremsen.', ids: ['surf_cossack', 'surf_sl_rdl', 'reverse_lunge', 'surf_skater', 'surf_stance', 'achilles_slow_straight'] },
  hoop: { go: 'Lauf 2 Minuten locker, auch seitwärts, dann Arme und Handgelenke kreisen.', end: 'Wirf ein paar Minuten locker und steigere dann Sprints und Sprünge.', ids: ['surf_scap_pushup', 'surf_cossack', 'achilles_slow_straight', 'surf_squat_jump', 'surf_sl_rdl', 'surf_skater', 'reverse_lunge'] },
  hiit: { go: 'Marschier 2 Minuten auf der Stelle, werde langsam schneller und kreise dabei die Arme.', end: 'Mach die erste Runde mit halbem Tempo.', ids: ['reverse_lunge', 'surf_scap_pushup', 'surf_cossack', 'surf_mountain_climber', 'pushup', 'surf_squat_jump', 'yoga_cat_cow'] },
  rope: { go: 'Geh 2 Minuten zügig und kreise Fuß- und Handgelenke.', end: 'Spring die erste Minute ganz flach und langsam.', ids: ['achilles_slow_straight', 'reverse_lunge', 'yoga_downdog', 'surf_squat_jump', 'surf_sl_rdl', 'surf_scap_pushup'] },
  ride: { go: 'Geh 2 Minuten zügig und schwing dann jedes Bein 10 × locker zur Seite.', end: 'Reite die ersten 10 Minuten im Schritt.', ids: ['surf_cossack', 'yoga_cat_cow', 'yoga_low_lunge', 'surf_stance', 'yoga_bridge', 'bird_dog'] },
  golf: { go: 'Geh 2 Minuten zügig, dann Arme und Handgelenke kreisen und den Oberkörper locker drehen.', end: 'Mach 10 lockere Schwünge, erst halb, dann ganz, bevor du voll schlägst.', ids: ['surf_stance', 'yoga_cat_cow', 'surf_cossack', 'surf_sl_rdl', 'surf_scap_pushup', 'open_book'] },
  walk: { go: 'Kreise kurz Fußgelenke, Hüfte und Schultern.', end: 'Geh die ersten 5 Minuten gemütlich.', ids: ['achilles_slow_straight', 'reverse_lunge', 'surf_sl_rdl', 'yoga_low_lunge'] },
  snorkel: { go: 'Geh 2 Minuten zügig und kreise dann Fußgelenke, Hüfte und Schultern.', end: 'Schnorchle die ersten Minuten ruhig in flachem Wasser, mit kleinen Flossenschlägen.', ids: ['yoga_bridge', 'achilles_slow_straight', 'yoga_cat_cow', 'surf_sl_rdl', 'yoga_low_lunge', 'yoga_downdog'] },
  dive: { go: 'Geh 2 Minuten zügig und kreise dann Fußgelenke, Hüfte und Schultern, bevor du die Ausrüstung anlegst.', end: 'Tauch ruhig ab, gleich den Druck früh aus und mach kleine, langsame Flossenschläge.', ids: ['yoga_cat_cow', 'yoga_bridge', 'achilles_slow_straight', 'bird_dog', 'yoga_low_lunge', 'surf_sl_rdl'] },
  aqua: { go: 'Kreise 1 bis 2 Minuten Arme, Hüfte und Fußgelenke.', end: 'Geh oder lauf die ersten 3 Minuten locker durchs Wasser.', ids: ['reverse_lunge', 'surf_scap_pushup', 'yoga_cat_cow', 'yoga_bridge', 'surf_cossack', 'achilles_slow_straight'] },
  wind: { go: 'Lauf 2 Minuten locker am Strand, dann Arme groß kreisen, Handgelenke kreisen und die Finger 20 × öffnen und schließen.', end: 'Fahr die ersten Schläge locker und lass zwischendurch die Hände ausruhen.', ids: ['surf_scap_pushup', 'yoga_cat_cow', 'surf_stance', 'surf_cossack', 'yoga_downdog', 'surf_ytw', 'reverse_lunge'] },
  wake: { go: 'Geh 2 Minuten zügig, dann Arme und Handgelenke kreisen und die Finger 20 × öffnen und schließen.', end: 'Fahr die erste Runde ohne Sprünge und mit weichen Knien.', ids: ['reverse_lunge', 'surf_stance', 'yoga_cat_cow', 'surf_scap_pushup', 'surf_cossack', 'surf_sl_rdl', 'bird_dog'] },
  nordic: { go: 'Kreise kurz Fußgelenke, Hüfte und Schultern.', end: 'Geh die ersten 5 Minuten gemütlich und setz die Stöcke dann kräftiger ein.', ids: ['achilles_slow_straight', 'surf_scap_pushup', 'reverse_lunge', 'surf_sl_rdl', 'yoga_low_lunge'] },
  snowshoe: { go: 'Geh 3 Minuten locker und kreise Fußgelenke und Hüfte.', end: 'Geh die ersten 10 Minuten bewusst langsam, am besten auf flachem Gelände.', ids: ['reverse_lunge', 'surf_cossack', 'achilles_slow_straight', 'surf_sl_rdl', 'yoga_low_lunge'] },
  skitour: { go: 'Geh 2 Minuten zügig und schwing dann jedes Bein 10 × locker vor und zurück.', end: 'Steig die ersten 10 Minuten langsam auf. Nimm vor der Abfahrt ein paar lockere Kniebeugen mit, denn die Beine sind dann schon müde.', ids: ['yoga_low_lunge', 'reverse_lunge', 'surf_sl_rdl', 'surf_cossack', 'achilles_slow_straight', 'surf_stance'] },
  mtb: { go: 'Geh 2 Minuten zügig und kreise dabei Schultern, Hüfte und Handgelenke.', end: 'Fahr die ersten 10 Minuten in einem leichten Gang, bevor es ins Gelände geht.', ids: ['yoga_cat_cow', 'reverse_lunge', 'yoga_low_lunge', 'surf_scap_pushup', 'surf_sl_rdl', 'bird_dog'] },
  stairs: { go: 'Geh 2 Minuten locker auf flachem Boden und kreise die Fußgelenke.', end: 'Steig die ersten 2 bis 3 Minuten langsam und setz den ganzen Fuß auf.', ids: ['achilles_slow_straight', 'reverse_lunge', 'surf_sl_rdl', 'yoga_low_lunge', 'yoga_bridge'] },
  ellip: { go: 'Kreise kurz Schultern, Hüfte und Fußgelenke.', end: 'Fahr die ersten 5 Minuten mit wenig Widerstand.', ids: ['reverse_lunge', 'yoga_cat_cow', 'yoga_bridge', 'achilles_slow_straight', 'surf_sl_rdl'] },
  tramp: { go: 'Geh 2 Minuten zügig auf der Stelle und kreise Fußgelenke und Hüfte.', end: 'Federe die ersten 2 Minuten nur leicht, ohne abzuheben.', ids: ['achilles_slow_straight', 'reverse_lunge', 'surf_sl_rdl', 'surf_squat_jump', 'yoga_bridge', 'dead_bug'] },
  tt: { go: 'Lauf 1 bis 2 Minuten locker auf der Stelle, dann Arme und Handgelenke kreisen.', end: 'Spiel die ersten Minuten lange, ruhige Ballwechsel.', ids: ['surf_stance', 'surf_scap_pushup', 'surf_cossack', 'open_book', 'reverse_lunge', 'achilles_slow_straight'] },
  calis: { go: 'Hüpf oder lauf 2 Minuten locker, dann Arme groß kreisen und die Handgelenke in alle Richtungen lockern.', end: 'Mach von jeder schweren Übung zuerst eine leichtere Variante.', ids: ['surf_scap_pushup', 'pushup', 'dead_bug', 'yoga_downdog', 'surf_ytw', 'yoga_cat_cow', 'surf_mountain_climber'] },
  pilates: { go: 'Atme 1 Minute ruhig und kreise Schultern und Hüfte.', end: 'Mach die ersten Übungen klein und langsam, mit ruhigem Atem.', ids: ['yoga_cat_cow', 'dead_bug', 'yoga_bridge', 'bird_dog', 'open_book', 'yoga_low_lunge'] },
  bbp: { go: 'Marschier 2 Minuten auf der Stelle und kreise dabei Arme und Hüfte.', end: 'Mach die erste Runde klein und langsam.', ids: ['yoga_bridge', 'dead_bug', 'reverse_lunge', 'surf_cossack', 'yoga_cat_cow', 'yoga_low_lunge'] },
  stepclass: { go: 'Marschier 2 Minuten auf der Stelle und kreise Fußgelenke und Schultern.', end: 'Übe die ersten Schritte ohne Arme und auf niedriger Stufe.', ids: ['achilles_slow_straight', 'reverse_lunge', 'surf_sl_rdl', 'surf_cossack', 'yoga_low_lunge'] },
  mobility: { go: 'Geh 2 bis 3 Minuten zügig, denn warm dehnt es sich leichter.', end: 'Geh in jede Dehnung langsam hinein und nur so weit, wie es angenehm zieht.', ids: ['yoga_cat_cow', 'yoga_bridge', 'open_book', 'yoga_low_lunge', 'yoga_downdog'] },
  softyoga: { go: 'Atme 1 bis 2 Minuten ruhig und kreise Schultern und Hüfte.', end: 'Nimm Kissen oder Decke dazu und geh nur so tief, wie es angenehm ist.', ids: ['yoga_cat_cow', 'open_book', 'yoga_bridge', 'yoga_low_lunge'] },
  taichi: { go: 'Steh 1 Minute ruhig, atme tief und kreise Schultern, Hüfte und Knie.', end: 'Mach die ersten Bewegungen klein und in hohem Stand.', ids: ['yoga_cat_cow', 'surf_cossack', 'achilles_slow_straight', 'yoga_low_lunge', 'reverse_lunge'] },
};
const OWN_SPORT = { go: 'Komm 2 bis 3 Minuten locker in Bewegung, zum Beispiel mit zügigem Gehen, und kreise Arme und Hüfte.', end: 'Fang danach locker an und steigere dich langsam.', ids: [] };
const POOL_BY_ID = new Map(POOL.map(entry => [entry.id, entry]));

// Tag ohne Krafttraining, nur mit Sport. Sauna allein zählt nicht
export const sportOnly = day => !mainItems(day).length && activeSport(day).length > 0;
// Verschiedene Sportarten des Tages mit ihrem Aufwärmen: [{ name, go, end, ids }]. Eigene Sportarten laufen über ihre Muskeln
export function sportWarm(day) {
  const sports = [...new Set(activeSport(day).map(entry => entry.id))].map(sportById).filter(Boolean);
  return sports.map(sport => ({ name: sport.name, ...(SPORT_WARM[sport.id] || OWN_SPORT) }));
}
// Wie lange oder wie oft, etwa „8 ×“
export const warmAmount = id => POOL_BY_ID.get(id)?.amt || '8 ×';
export const warmGear = id => !!POOL_BY_ID.get(id)?.need; // etwa Band aus einer älteren Liste
// Geschätzte Dauer bei count Übungen
export const warmMinutes = count => Math.round(2 + count * 0.75);

// ---------------------------------------------------------------- Übungsliste für den Tag
// Wie stark der Tag jeden Muskel fordert, in Sätzen
function dayMuscles(day) {
  const load = {};
  const add = (muscle, sets) => {
    load[muscle] = (load[muscle] || 0) + sets;
  };
  for (const it of day.items) {
    const ex = exById(it.exId);
    for (const muscle of ex?.primary || []) add(muscle, Number(it.sets));
    for (const muscle of ex?.secondary || []) add(muscle, Number(it.sets) / 2);
  }
  for (const entry of day.sport) {
    for (const [muscle, perHour] of Object.entries(sportById(entry.id)?.load || {})) add(muscle, (perHour * entry.min) / 60);
  }
  return load;
}
// Welche kleinen Geräte da sind, nach dem Profil: { band, bar, db, wall }
export function ownGear() {
  const own = get().profile.equipment || '';
  const inGym = /studio|gym/i.test(own);
  return { band: inGym || /band|bänder/i.test(own), bar: inGym || /klimmzug|stange/i.test(own), db: inGym || /kurzhantel/i.test(own), wall: true };
}
// Prüft, ob eine Übung aus POOL am Tag machbar ist und zu den Beschwerden aus „Über dich“ passt
function usableOn(day) {
  const hasGear = gearOn(day);
  return entry => isGentle(exById(entry.id)) && hasGear(entry);
}
// Prüft nur die Geräte
function gearOn(day) {
  // Nur Sport am Tag: draußen, am Strand oder in der Halle ist kein Gerät da, egal was im Profil steht
  if (sportOnly(day)) return entry => !entry.need;
  if (day.fit?.bare) return entry => !entry.sport && isGearless(entry); // heute auf „Ohne Geräte“ umgestellt
  // Tag ganz ohne Geräte (zu Hause, Yoga): dann auch beim Aufwärmen keins verlangen
  const needsNoGear = it => /^(Körpergewicht|Matte|Wand|Stufe|Box)/.test(exById(it.exId)?.equipment || 'Matte');
  const isBare = day.items.length && day.items.every(needsNoGear);
  const own = get().profile.equipment || '';
  const have = isBare && /studio|gym/i.test(own) ? { band: /band|bänder/i.test(own), bar: /klimmzug|stange/i.test(own), wall: true } : ownGear();
  return entry => !entry.sport && (!entry.need || have[entry.need]);
}
const isGearless = ({ need }) => !need || need === 'wall';
// Beste Übungen für den Tag. have: schon gewählte, avoid: nicht (nochmal) vorschlagen
export function suggestWarmup(day, count = 4, have = [], avoid = []) {
  const need = dayMuscles(day);
  const isSportOnly = sportOnly(day);
  const isUsable = usableOn(day);
  const taken = new Set([...day.items.map(it => it.exId), ...have, ...avoid]);
  const chosen = [];
  // Was schon vorbereitet ist, zählt weniger: So deckt die Liste den ganzen Tag ab statt viermal dasselbe
  const cover = entry => {
    for (const muscle in entry.for) if (need[muscle]) need[muscle] *= 1 - Math.min(0.75, entry.for[muscle] * 0.25);
  };
  const choose = entry => {
    chosen.push(entry.id);
    taken.add(entry.id);
    cover(entry);
  };
  const score = entry => Object.entries(entry.for).reduce((sum, [muscle, effect]) => sum + (need[muscle] || 0) * effect, 0);

  POOL.filter(entry => have.includes(entry.id)).forEach(cover);
  if (isSportOnly) { // zuerst, was zur Sportart gehört; bei mehreren Sportarten reihum
    const lists = sportWarm(day).map(sport => sport.ids.filter(id => isGentle(exById(id))));
    const longest = Math.max(0, ...lists.map(ids => ids.length));
    for (let i = 0; i < longest; i++) {
      for (const ids of lists) if (ids[i] && chosen.length < count && !taken.has(ids[i])) choose(POOL_BY_ID.get(ids[i]));
    }
  }
  while (chosen.length < count) {
    const open = POOL.filter(entry => !taken.has(entry.id) && isUsable(entry) && (!isSportOnly || score(entry) > 0));
    if (!open.length) break;
    choose(open.reduce((best, entry) => (score(entry) > score(best) ? entry : best)));
  }
  if (have.length || isSportOnly) return chosen;
  return POOL.map(entry => entry.id).filter(id => chosen.includes(id)); // vom Rumpf nach außen, wie in POOL
}
// Neue Liste, wenn sich die Übungen des Tages geändert haben. Hatte er kein Aufwärmen, bekommt er auch keins
export const renewWarmup = day => (day.warmup.length && (day.items.length || activeSport(day).length) ? suggestWarmup(day) : []);
// Liste für einen Tag ohne Geräte: Was Band oder Stange braucht, wird ersetzt
export function bareWarmup(day) {
  const kept = day.warmup.filter(id => isGearless(POOL_BY_ID.get(id) || {}));
  return [...kept, ...suggestWarmup(day, day.warmup.length - kept.length, kept)];
}

// ---------------------------------------------------------------- Aufwärmsätze
// Anteile am Arbeitsgewicht je Zahl der Aufwärmsätze: immer schwerer und immer weniger Wiederholungen.
// Ein einzelner Aufwärmsatz ist bewusst leicht.
const STEPS = { 1: [0.4], 2: [0.5, 0.75], 3: [0.4, 0.6, 0.8], 4: [0.3, 0.5, 0.7, 0.85] };
const STEP_REPS = [8, 5, 3, 2];
const BAR = 20; // leere Langhantelstange in kg

// Aufwärmsätze vor einer Übung: [{ reps, weight }]
export function warmSets(it, weight = Number(it.weight)) {
  const unit = repsUnit(it.reps);
  const reps = parseInt(it.reps) || 10;
  const side = /pro \S+/.exec(it.reps)?.[0] || ''; // „pro Seite“ gilt auch hier
  const usesBar = /Langhantel/.test(exById(it.exId)?.equipment || '');
  const step = weight >= 30 ? 2.5 : 1;
  const amount = i => (weight && unit === 'Wdh.' ? Math.min(STEP_REPS[i], reps) : Math.max(1, Math.round(reps / 2)));
  const load = share => {
    // Mit der Langhantel geht es nicht unter die leere Stange: Ist schon der Arbeitssatz so leicht, wird ohne Gewicht aufgewärmt
    if (!weight || (usesBar && weight <= BAR)) return 0;
    return Math.max(usesBar ? BAR : step, Math.round((weight * share) / step) * step);
  };
  return (STEPS[it.warm] || []).map((share, i) => ({
    reps: [amount(i), unit === 'Wdh.' ? '' : unit, side].filter(Boolean).join(' '),
    weight: load(share),
  }));
}

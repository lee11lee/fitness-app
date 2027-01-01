// Sport neben dem Krafttraining (Bouldern, Schwimmen …). Steht im Wochenplan, zählt im Balance-Check mit
// und sagt dem Coach, was schon belastet ist.
import { MUSCLES } from './exercises.js';
import { get } from './store.js';
import { DAYS } from './dates.js';
import { mainItems } from './today.js';
import { uid } from './validate.js';

// load: grob geschätzte Belastung je Stunde bei mittlerer Intensität, umgerechnet in Kraftsätze. Keine Messwerte.
// pull/push: davon Ziehen und Drücken. help: Ausgleichsübungen, wichtigste zuerst.
// rest: ruhig genug für einen Ruhetag, zählt sonst normal mit. passive: gar kein Training wie Sauna, belastet keinen Muskel
// und zählt weder als Sport noch als aktiver Tag. min: übliche Dauer, sonst 60.
// Welche Muskeln arbeiten, folgt wo möglich Messungen der Muskelaktivität (EMG): Nordic Walking PMC5886538, Crosstrainer PMC4827362,
// Windsurfen sponet.de 4001904, Beinschlag PMC7739797. Sauna ohne Muskelzuwachs: doi 10.3389/fspor.2025.1462901.
export const SPORTS = [
  { id: 'boulder', name: 'Bouldern', also: 'boulder bouldering', load: { lats: 4, forearms: 5, biceps: 3, upperback: 3, abs: 1.5, obliques: 1 }, pull: 5, push: 0,
    why: 'Bouldern zieht viel und drückt kaum. Drücken und Außenrotation halten Schultern und Ellbogen im Gleichgewicht.', help: ['pushup', 'surf_band_er', 'face_pull', 'db_ohp', 'chest_stretch'] },
  { id: 'swim', name: 'Schwimmen', also: 'swimming kraulen', load: { lats: 4, upperback: 1.5, frontdelt: 1.5, reardelt: 1, triceps: 2, abs: 1, glutes: 1 }, pull: 4, push: 0,
    why: 'Der Armzug dreht die Schultern nach innen. Außenrotation, hintere Schulter und eine bewegliche Brustwirbelsäule gleichen das aus, dazu Kraft für die Beine.', help: ['surf_band_er', 'face_pull', 'open_book', 'goblet_squat', 'rdl'] },
  { id: 'surf', name: 'Surfen', also: 'surfing wellenreiten', load: { lats: 3, upperback: 2, lowerback: 2, triceps: 1.5, reardelt: 1, sidedelt: 1, frontdelt: 0.5, quads: 1, glutes: 1 }, pull: 3, push: 1,
    why: 'Langes Paddeln belastet Schultern und unteren Rücken in Streckung. Vorderer Rumpf, Außenrotation und Hüftbeweglichkeit helfen dagegen.', help: ['surf_band_er', 'dead_bug', 'open_book', 'surf_cossack', 'yoga_child'] },
  { id: 'run', name: 'Laufen', also: 'joggen running', load: { calves: 4, quads: 2, hamstrings: 2, glutes: 2, shin: 1 }, pull: 0, push: 0,
    why: 'Laufen fordert die Beine immer in derselben Richtung. Einbeinige Kraft, Gesäß und kräftige Waden helfen Knien und Achillessehne.', help: ['surf_sl_rdl', 'bulgarian', 'calf_raise', 'side_plank', 'tibialis_raise'] },
  { id: 'bike', name: 'Radfahren', also: 'fahrrad cycling rennrad spinning indoorcycling', load: { quads: 4, glutes: 2, calves: 1.5, hamstrings: 1 }, pull: 0, push: 0,
    why: 'Auf dem Rad bleibt der Rücken rund und die Hüfte gebeugt. Rudern, Beinrückseite und Hüftstreckung gleichen das aus.', help: ['rdl', 'hip_thrust', 'cable_row', 'yoga_low_lunge', 'open_book'] },
  { id: 'hike', name: 'Wandern', also: 'hiking bergsteigen trekking', load: { quads: 2, glutes: 1.5, calves: 1.5, hamstrings: 1 }, pull: 0, push: 0,
    why: 'Bergab bremsen vor allem die Oberschenkel. Kontrolliertes Absteigen und stabile Hüften schonen die Knie.', help: ['step_up', 'reverse_lunge', 'calf_raise', 'side_plank'] },
  { id: 'ball', name: 'Fußball', also: 'soccer fussball', load: { quads: 2.5, hamstrings: 2.5, adductors: 2, calves: 2.5, glutes: 2 }, pull: 0, push: 0,
    why: 'Sprints und Richtungswechsel belasten Beinrückseite und Leiste. Genau die lassen sich gezielt kräftigen.', help: ['nordic_curl', 'copenhagen_plank', 'surf_sl_rdl', 'side_plank', 'pushup'] },
  { id: 'racket', name: 'Tennis / Padel', also: 'badminton squash padel', load: { forearms: 2, frontdelt: 1.5, obliques: 2, quads: 2, calves: 2, glutes: 1.5 }, pull: 0, push: 1,
    why: 'Schläger-Sport ist einseitig. Hintere Schulter, Außenrotation und Übungen gegen Verdrehen bringen beide Seiten ins Gleichgewicht.', help: ['surf_band_er', 'face_pull', 'pallof', 'db_row', 'reverse_lunge'] },
  { id: 'volley', name: 'Volleyball', also: 'beachvolleyball', load: { quads: 3, calves: 2.5, glutes: 2, frontdelt: 1.5, triceps: 1, abs: 1 }, pull: 0, push: 1,
    why: 'Sprünge und Schläge fordern Knie und Schlagschulter. Außenrotation, Rudern und Beinrückseite geben Halt.', help: ['surf_band_er', 'cable_row', 'rdl', 'copenhagen_plank', 'tibialis_raise'] },
  { id: 'yogaclass', name: 'Yoga-Stunde', also: 'yoga yogakurs vinyasa poweryoga ashtanga hatha', load: { abs: 1, obliques: 1, glutes: 1, quads: 1, frontdelt: 1 }, pull: 0, push: 1,
    why: 'Yoga stützt und drückt, zieht aber fast nie. Rudern und Klimmzüge ergänzen das.', help: ['cable_row', 'lat_pulldown', 'face_pull', 'rdl'] },
  { id: 'climb', name: 'Klettern', also: 'climbing seilklettern sportklettern klettersteig', load: { forearms: 5, lats: 3, upperback: 2, biceps: 2, abs: 1, calves: 1.5 }, pull: 4, push: 0,
    why: 'Lange Routen ermüden vor allem Unterarme und Zugmuskeln. Drücken und Außenrotation halten Schultern und Ellbogen im Gleichgewicht.', help: ['pushup', 'surf_band_er', 'face_pull', 'db_ohp', 'chest_stretch'] },
  { id: 'sup', name: 'Stand-up-Paddling', also: 'sup stand up paddle paddling', load: { lats: 2, upperback: 1.5, obliques: 2, abs: 1.5, frontdelt: 1, glutes: 1, quads: 1 }, pull: 2, push: 1,
    why: 'Das Paddeln dreht den Rumpf immer wieder auf dieselbe Weise. Rumpfkraft gegen Verdrehen und bewegliche Schultern gleichen das aus.', help: ['pallof', 'surf_band_er', 'open_book', 'side_plank', 'goblet_squat'] },
  { id: 'kayak', name: 'Kajak / Kanu', also: 'paddeln kayak canoe rafting', load: { lats: 3, upperback: 2.5, obliques: 2, forearms: 2, biceps: 1.5, lowerback: 1 }, pull: 4, push: 1,
    why: 'Im Sitzen ziehen die Arme viel und die Beine ruhen. Drücken, Hüftbeweglichkeit und Beinkraft ergänzen das.', help: ['pushup', 'surf_band_er', 'yoga_low_lunge', 'goblet_squat', 'hip_thrust'] },
  { id: 'rowing', name: 'Rudern', also: 'ruderergometer ergometer rower', load: { upperback: 3, lats: 2.5, quads: 3, glutes: 2, hamstrings: 1.5, lowerback: 2, biceps: 1.5 }, pull: 4, push: 0,
    why: 'Rudern zieht viel und belastet den unteren Rücken in Beugung. Drücken und ein stabiler vorderer Rumpf gehören dazu.', help: ['pushup', 'db_ohp', 'dead_bug', 'side_plank', 'yoga_low_lunge'] },
  { id: 'ski', name: 'Skifahren', also: 'ski skiing abfahrt', load: { quads: 4, glutes: 2, adductors: 2, hamstrings: 1, abs: 1, lowerback: 1 }, pull: 0, push: 0,
    why: 'Die gebeugte Haltung fordert vor allem die Oberschenkel vorne. Beinrückseite, seitliche Hüfte und Rumpf schützen die Knie.', help: ['nordic_curl', 'rdl', 'copenhagen_plank', 'surf_skater', 'side_plank'] },
  { id: 'snowboard', name: 'Snowboarden', also: 'snowboard snowboarding', load: { quads: 3, glutes: 2, calves: 2, obliques: 1, abs: 1.5, shin: 1 }, pull: 0, push: 0,
    why: 'Du stehst immer mit derselben Seite vorne. Einbeinige Übungen und Rumpfkraft gleichen die Seiten aus.', help: ['bulgarian', 'surf_sl_rdl', 'pallof', 'tibialis_raise', 'side_plank'] },
  { id: 'xcski', name: 'Langlauf', also: 'skilanglauf langlaufen', load: { lats: 2, triceps: 2, quads: 2, glutes: 2, calves: 1.5, abs: 1.5 }, pull: 2, push: 1,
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
  { id: 'walk', name: 'Spazieren', also: 'spaziergang gehen walking walken', rest: true, load: { calves: 0.5, glutes: 0.5, quads: 0.3 }, pull: 0, push: 0,
    why: 'Gehen ist gut für Kreislauf und Erholung, ersetzt aber kein Beintraining. Kniebeugen und Hüftstreckung ergänzen es.', help: ['goblet_squat', 'hip_thrust', 'calf_raise', 'step_up'] },
  { id: 'snorkel', name: 'Schnorcheln', also: 'schnorchel snorkeling snorkelling', load: { glutes: 1, hamstrings: 1, quads: 1, calves: 1.5, lowerback: 0.5 }, pull: 0, push: 0,
    why: 'Der Flossenschlag kommt aus Hüfte und Waden, die Arme ruhen, und der Kopf bleibt lange im Nacken. Rudern, Brustwirbelsäule und vorderer Rumpf ergänzen das.', help: ['cable_row', 'open_book', 'dead_bug', 'pushup', 'tibialis_raise'] },
  { id: 'dive', name: 'Tauchen', also: 'gerätetauchen scuba diving tauchgang apnoe apnoetauchen freitauchen', load: { glutes: 1.5, hamstrings: 1.5, quads: 1.5, calves: 2, lowerback: 1.5, abs: 0.5 }, pull: 0, push: 0,
    why: 'Flossen fordern Hüfte und Waden, Flasche und gestreckte Lage den unteren Rücken. Oberkörper, vorderer Rumpf und eine bewegliche Hüfte kommen zu kurz.', help: ['dead_bug', 'cable_row', 'pushup', 'yoga_low_lunge', 'tibialis_raise'] },
  { id: 'aqua', name: 'Aqua-Fitness', also: 'aquafit aquafitness aquagym aquajogging wassergymnastik aquacycling', load: { quads: 1, glutes: 1, hamstrings: 0.5, frontdelt: 1, sidedelt: 0.5, triceps: 0.5, chest: 0.5, upperback: 0.5, abs: 1 }, pull: 1, push: 1,
    why: 'Wasser bremst sanft in alle Richtungen, trägt aber dein Gewicht. Übungen an Land mit mehr Last halten Muskeln und Knochen kräftig.', help: ['goblet_squat', 'rdl', 'cable_row', 'calf_raise', 'pushup'] },
  { id: 'wind', name: 'Windsurfen / Kitesurfen', also: 'windsurf windsurfing kiten kite kitesurf kitesurfing wingfoil wingfoilen', load: { forearms: 4, upperback: 2.5, lats: 2, biceps: 2, glutes: 1.5, quads: 1.5, shin: 1.5, lowerback: 1, abs: 1 }, pull: 3, push: 0,
    why: 'Du hältst den Zug dauernd mit Unterarmen und oberem Rücken. Drücken, Außenrotation und Beinkraft gleichen das aus.', help: ['pushup', 'surf_band_er', 'db_ohp', 'goblet_squat', 'chest_stretch'] },
  { id: 'wake', name: 'Wakeboard / Wasserski', also: 'wakeboarden wakeboarding wasserskifahren waterski', load: { forearms: 4, lats: 2, upperback: 2, biceps: 1.5, quads: 3, glutes: 2, lowerback: 1.5, abs: 1 }, pull: 3, push: 0,
    why: 'Das Seil zieht an Griff und Rücken, die Beine halten tief gebeugt dagegen. Drücken, Beinrückseite und vorderer Rumpf fehlen dabei.', help: ['pushup', 'rdl', 'dead_bug', 'surf_band_er', 'side_plank'] },
  { id: 'nordic', name: 'Nordic Walking', also: 'walkingstöcke stockwandern', load: { triceps: 1, lats: 0.8, reardelt: 0.8, calves: 0.8, glutes: 0.7, quads: 0.5, hamstrings: 0.5 }, pull: 1, push: 0,
    why: 'Die Stöcke nehmen Trizeps, hintere Schulter und breiten Rücken mit, aber nur leicht. Brust und Beine brauchen zusätzlich kräftige Übungen.', help: ['goblet_squat', 'pushup', 'hip_thrust', 'calf_raise', 'cable_row'] },
  { id: 'snowshoe', name: 'Schneeschuhwandern', also: 'schneeschuh schneeschuhe schneeschuhtour snowshoeing', load: { quads: 2.5, glutes: 2.5, calves: 1.5, hamstrings: 1.5, adductors: 1, shin: 1, triceps: 0.5 }, pull: 0, push: 0,
    why: 'Breiter Stand und Schnee an den Füßen fordern Hüfte und Oberschenkel mehr als Wandern. Seitliche Hüfte, Rumpf und Oberkörper ergänzen das.', help: ['side_plank', 'reverse_lunge', 'yoga_low_lunge', 'pushup', 'cable_row'] },
  { id: 'skitour', name: 'Skitour', also: 'skitouren skitourengehen tourenski tourengehen skibergsteigen', load: { glutes: 3, quads: 3, hamstrings: 1.5, calves: 2, adductors: 1, triceps: 1, lats: 1, lowerback: 1 }, pull: 1, push: 0,
    why: 'Beim Aufstieg schiebt die Hüfte bei jedem Schritt Ski und Gewicht nach vorn, bergab bremsen die Oberschenkel. Bewegliche Hüftbeuger, Rumpf und Beinrückseite schützen Rücken und Knie.', help: ['yoga_low_lunge', 'nordic_curl', 'side_plank', 'copenhagen_plank', 'pushup'] },
  { id: 'mtb', name: 'Mountainbiken', also: 'mountainbike downhill enduro trail biken', load: { quads: 4, glutes: 2.5, calves: 1.5, hamstrings: 1, forearms: 2, triceps: 1, lowerback: 1, abs: 0.5 }, pull: 0, push: 1,
    why: 'Zu den Beinen kommen Unterarme, Trizeps und unterer Rücken vom Abfangen im Gelände. Rudern, Beinrückseite und offene Hüften gleichen das aus.', help: ['cable_row', 'rdl', 'yoga_low_lunge', 'dead_bug', 'open_book'] },
  { id: 'stairs', name: 'Treppensteigen', also: 'treppen treppenlaufen stepper stairmaster stairclimber', load: { quads: 3, glutes: 2.5, calves: 2, hamstrings: 1 }, pull: 0, push: 0,
    why: 'Treppen fordern Oberschenkel, Gesäß und Waden. Beinrückseite, Schienbein und Oberkörper bleiben übrig.', help: ['rdl', 'tibialis_raise', 'side_plank', 'pushup', 'cable_row'] },
  { id: 'ellip', name: 'Crosstrainer', also: 'ellipsentrainer elliptical', load: { quads: 2.5, glutes: 1.5, calves: 1, hamstrings: 1, upperback: 0.5, chest: 0.3, triceps: 0.3 }, pull: 0.5, push: 0.5,
    why: 'Der Crosstrainer fordert vor allem die Oberschenkel vorne, ohne Stöße und mit wenig Last. Beinrückseite, Waden und kräftiges Ziehen ergänzen ihn.', help: ['rdl', 'calf_raise', 'cable_row', 'tibialis_raise', 'pushup'] },
  { id: 'tramp', name: 'Trampolin', also: 'trampolinspringen jumping jumpingfitness bellicon', load: { calves: 3, quads: 2, glutes: 1.5, abs: 1, shin: 0.5 }, pull: 0, push: 0,
    why: 'Das Federn trifft vor allem Waden und Oberschenkel. Beinrückseite, seitliche Hüfte und Oberkörper kommen zu kurz.', help: ['rdl', 'side_plank', 'tibialis_raise', 'pushup', 'cable_row'] },
  { id: 'tt', name: 'Tischtennis', also: 'pingpong tabletennis', load: { forearms: 1.5, frontdelt: 1, obliques: 1, quads: 1, calves: 1, glutes: 0.5 }, pull: 0, push: 0.5,
    why: 'Du stehst leicht gebeugt und schlägst immer mit demselben Arm. Außenrotation, Rudern und Rumpfkraft gegen Verdrehen gleichen die Seiten aus.', help: ['surf_band_er', 'db_row', 'pallof', 'open_book', 'rdl'] },
  { id: 'calis', name: 'Turnen / Calisthenics', also: 'geräteturnen bodenturnen gymnastics streetworkout', load: { lats: 3, upperback: 2, biceps: 2, chest: 3, triceps: 3, frontdelt: 2.5, abs: 3, forearms: 2 }, pull: 4, push: 4,
    why: 'Klimmzüge, Stütze und Haltungen fordern den ganzen Oberkörper. Beine, hintere Schulter und Außenrotation brauchen eigene Übungen.', help: ['goblet_squat', 'rdl', 'face_pull', 'surf_band_er', 'calf_raise'] },
  { id: 'pilates', name: 'Pilates-Stunde', also: 'pilates pilateskurs reformer', load: { abs: 3, obliques: 2, lowerback: 1, glutes: 1.5, adductors: 1, hamstrings: 0.5 }, pull: 0, push: 0.5,
    why: 'Pilates kräftigt vor allem die Körpermitte und die Hüfte. Ziehen, Drücken und schwere Beinübungen ergänzen das.', help: ['cable_row', 'goblet_squat', 'pushup', 'rdl', 'calf_raise'] },
  { id: 'bbp', name: 'Bauch-Beine-Po', also: 'bbp bauchbeinepo problemzonengymnastik', load: { glutes: 3, abs: 2.5, obliques: 1.5, quads: 2, hamstrings: 1, adductors: 1 }, pull: 0, push: 0,
    why: 'Bauch, Beine und Po sind schon dabei. Was fehlt, ist der Oberkörper, vor allem Rudern und Drücken.', help: ['cable_row', 'pushup', 'face_pull', 'db_ohp', 'calf_raise'] },
  { id: 'stepclass', name: 'Step-Aerobic', also: 'aerobic stepaerobic step fitnesskurs', load: { quads: 2, calves: 2, glutes: 2, hamstrings: 0.5, frontdelt: 0.5, abs: 0.5 }, pull: 0, push: 0,
    why: 'Viele leichte Schritte fordern Oberschenkel, Gesäß und Waden. Beinrückseite, Rücken und Rumpf dürfen dazu kräftiger arbeiten.', help: ['rdl', 'cable_row', 'side_plank', 'pushup', 'tibialis_raise'] },
  { id: 'mobility', name: 'Dehnen / Mobility', also: 'stretching mobilitystunde beweglichkeit faszien faszientraining', rest: true, load: { lowerback: 0.3, abs: 0.3, glutes: 0.3 }, pull: 0, push: 0,
    why: 'Dehnen hält beweglich, kräftigt aber kaum. In der Balance zählt es deshalb fast nichts, Krafttraining bleibt wichtig.', help: ['goblet_squat', 'cable_row', 'pushup', 'rdl'] },
  { id: 'taichi', name: 'Tai-Chi / Qigong', also: 'taiji chigong', rest: true, load: { quads: 1, glutes: 0.7, calves: 0.5, frontdelt: 0.3, abs: 0.3 }, pull: 0, push: 0,
    why: 'Langsame, tiefe Schritte schulen Gleichgewicht und Beine. Rudern, Drücken und Hüftstreckung ergänzen das.', help: ['cable_row', 'pushup', 'hip_thrust', 'calf_raise'] },
  { id: 'softyoga', name: 'Sanftes Yoga', also: 'yin yinyoga restorative yoganidra', rest: true, load: { lowerback: 0.3, abs: 0.3, glutes: 0.3, quads: 0.2 }, pull: 0, push: 0,
    why: 'Lange, ruhige Haltungen entspannen und machen beweglich, kräftigen aber kaum. Ideal für einen Ruhetag.', help: ['goblet_squat', 'cable_row', 'pushup', 'rdl'] },
  { id: 'sauna', name: 'Sauna', also: 'saunagang dampfbad infrarotsauna infrarotkabine hamam', rest: true, passive: true, min: 30, load: {}, pull: 0, push: 0,
    why: 'Sauna ist Erholung und zählt in der Balance bei keinem Muskel. Trink danach genug.', help: [] },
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
// Kein Training, nur Erholung wie Sauna?
export const isPassive = id => !!sportById(id)?.passive;
// Sport eines Tages ohne Sauna und Ähnliches
export const activeSport = day => day.sport.filter(entry => !isPassive(entry.id));
// Name einer Sportart
export const sportName = id => sportById(id)?.name || 'Sport';
// Titel eines Tages im Plan. Ohne Training und eigenen Titel heißt er wie der Sport, „Bouldern + Laufen“, oder „Ausgleich“
export function dayTitle(day) {
  if (mainItems(day).length || day.title !== 'Ruhetag') return day.title;
  if (!day.sport.length) return day.items.length ? 'Ausgleich' : day.title;
  return [...new Set(day.sport.map(entry => sportName(entry.id)))].join(' + ');
}

// Eintrag für den Wochenplan: Minuten und Intensität 1 bis 3
export const newSport = (id, min = sportById(id)?.min || 60, level = 2) => ({ uid: uid(), id, min, level });
// „mittel“, bei reiner Erholung „Erholung“
export const levelText = entry => (isPassive(entry.id) ? 'Erholung' : LEVELS[entry.level]);
// „Bouldern, 90 Min, mittel“
export const sportText = entry => `${sportName(entry.id)}, ${entry.min} Min, ${levelText(entry)}`;

// Name aus einer Nachricht an den Coach auf eine bekannte Sportart abbilden, sonst null
export function findSport(name) {
  const compact = value => String(value || '').toLowerCase().replace(/[\s-]+/g, ''); // „Yoga Stunde“ wie „Yoga-Stunde“
  const wanted = compact(name);
  if (!wanted) return null;
  const isMatch = sport => {
    const known = [sport.id, sport.name, ...sport.name.split(' / '), ...sport.also.split(' ')];
    return known.some(word => compact(word) === wanted);
  };
  return allSports().find(isMatch) || null;
}

// Stunden, die für die Belastung zählen: bis drei ganz, darüber halb. Lange Touren werden lockerer
function loadHours(min) {
  const hours = min / 60;
  return Math.min(hours, 3) + Math.max(hours - 3, 0) / 2;
}

// Belastung aus Sporteinträgen ohne reine Erholung, geplant oder erledigt: { sets: Muskel -> geschätzte Sätze, pull, push, min, count, sports: [Sportarten] }
export function sportLoad(entries) {
  const total = { sets: Object.fromEntries(Object.keys(MUSCLES).map(muscle => [muscle, 0])), pull: 0, push: 0, min: 0, count: 0, sports: [] };
  const known = new Map(allSports().map(sport => [sport.id, sport]));
  for (const entry of entries) {
    const sport = known.get(entry.id);
    if (!sport || sport.passive) continue;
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

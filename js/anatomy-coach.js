// Muskelwissen für Übungserklärungen und Coach. Abgeglichen im Dezember 2026 mit DocCheck Flexikon und Kenhub,
// in eigenen Worten zusammengefasst. Ursprung, Ansatz und Funktion der Muskelgruppen stehen in anatomy.js.
import { ANATOMY } from './anatomy.js';

// Tiefer liegende Muskeln ohne eigene Muskelgruppe: Sie zählen nicht im Balance-Check, werden aber in Erklärungen gebraucht.
export const DEEP = {
  hipflexor: {
    name: 'Hüftbeuger', latin: 'M. iliopsoas',
    origin: 'Letzter Brustwirbel und Lendenwirbel samt Bandscheiben (Psoas), Innenseite der Darmbeinschaufel (Iliacus).',
    insertion: 'Kleiner Rollhügel innen am Oberschenkelknochen (Trochanter minor).',
    function: 'Stärkster Hüftbeuger: zieht den Oberschenkel zum Rumpf oder richtet den Rumpf aus der Rückenlage auf. Dreht das Bein leicht nach außen.',
  },
  serratus: {
    name: 'Vorderer Sägemuskel', latin: 'M. serratus anterior',
    origin: 'Außenseite der oberen acht bis neun Rippen.',
    insertion: 'Innenrand des Schulterblatts, von der oberen bis zur unteren Spitze.',
    function: 'Zieht das Schulterblatt um den Brustkorb nach vorne und hält es am Rumpf. Sein unterer Teil dreht es nach oben, damit der Arm über die Waagerechte kommt.',
  },
  cuff: {
    name: 'Außenrotatoren der Schulter', latin: 'M. infraspinatus, M. teres minor',
    origin: 'Rückseite und Außenrand des Schulterblatts.',
    insertion: 'Großer Höcker außen am Oberarmkopf (Tuberculum majus).',
    function: 'Drehen den Arm nach außen und halten mit dem Rest der Rotatorenmanschette den Oberarmkopf mittig in der Pfanne.',
  },
  supraspinatus: {
    name: 'Obergrätenmuskel', latin: 'M. supraspinatus',
    origin: 'Grube oberhalb der Schulterblattgräte.',
    insertion: 'Großer Höcker außen am Oberarmkopf (Tuberculum majus).',
    function: 'Startet das seitliche Anheben des Arms auf den ersten etwa 15 Grad und hält den Oberarmkopf in der Pfanne.',
  },
};

const DEEP_FOR = {
  serratus: 'ohp db_ohp lateral_raise front_raise pushup surf_scap_pushup turkish_getup',
  cuff: 'face_pull surf_band_er turkish_getup',
  supraspinatus: 'lateral_raise cable_lateral_raise',
  hipflexor: 'hanging_leg_raise yoga_boat yoga_low_lunge yoga_camel yoga_warrior1 yoga_pigeon surf_popup surf_mountain_climber surf_hollow',
};
// Tiefe Muskeln, die bei einer Übung mitarbeiten
export const deepFor = id => Object.keys(DEEP_FOR).filter(k => DEEP_FOR[k].split(' ').includes(id)).map(k => DEEP[k]);
export const DEEP_IDS = [...new Set(Object.values(DEEP_FOR).flatMap(s => s.split(' ')))];

// Quellen je lateinischem Namen aus anatomy.js und DEEP: [Artikel im DocCheck Flexikon, Artikel bei Kenhub]
const FLEX = 'https://flexikon.doccheck.com/de/';
const KEN = 'https://www.kenhub.com/en/library/anatomy/';
const SOURCES = {
  'M. pectoralis major': ['Musculus_pectoralis_major', 'major-pectoralis-muscle'],
  'M. latissimus dorsi': ['Musculus_latissimus_dorsi', 'latissimus-dorsi-muscle'],
  'M. trapezius': ['Musculus_trapezius', 'trapezius-muscle'],
  'Mm. rhomboidei': ['Musculus_rhomboideus_major', 'rhomboid-muscles'],
  'M. deltoideus, Pars clavicularis': ['Musculus_deltoideus', 'the-deltoid-muscle'],
  'M. deltoideus, Pars acromialis': ['Musculus_deltoideus', 'the-deltoid-muscle'],
  'M. deltoideus, Pars spinalis': ['Musculus_deltoideus', 'the-deltoid-muscle'],
  'M. biceps brachii': ['Musculus_biceps_brachii', 'arm-muscles'],
  'M. brachialis': ['Musculus_brachialis', 'arm-muscles'],
  'M. triceps brachii': ['Musculus_triceps_brachii', 'arm-muscles'],
  'Mm. flexor digitorum superficialis et profundus u. a.': ['', 'flexor-digitorum-superficialis-muscle'],
  'M. extensor carpi radialis, M. extensor digitorum u. a.': ['Musculus_extensor_carpi_radialis_longus', 'extensor-digitorum-muscle'],
  'M. brachioradialis': ['Musculus_brachioradialis', ''],
  'M. quadriceps femoris': ['Musculus_quadriceps_femoris', 'the-quadriceps-femoris-muscle'],
  'M. biceps femoris, M. semitendinosus, M. semimembranosus': ['Ischiocrurale_Muskulatur', 'posterior-thigh-muscles'],
  'M. gluteus maximus': ['Musculus_gluteus_maximus', 'hip-and-thigh-muscles'],
  'M. gluteus medius': ['Musculus_gluteus_medius', 'hip-and-thigh-muscles'],
  'M. adductor magnus, longus, brevis u. a.': ['Oberschenkeladduktoren', 'the-hip-adductors'],
  'M. gastrocnemius': ['Musculus_gastrocnemius', 'triceps-surae-muscle'],
  'M. soleus': ['Musculus_soleus', 'triceps-surae-muscle'],
  'M. tibialis anterior': ['Musculus_tibialis_anterior', 'leg-muscles'],
  'M. rectus abdominis': ['Musculus_rectus_abdominis', 'muscles-of-the-trunk'],
  'M. transversus abdominis': ['Musculus_transversus_abdominis', 'muscles-of-the-trunk'],
  'M. obliquus externus abdominis': ['Musculus_obliquus_externus_abdominis', 'external-abdominal-oblique-muscle'],
  'M. obliquus internus abdominis': ['Musculus_obliquus_internus_abdominis', 'muscles-of-the-trunk'],
  'M. erector spinae': ['Musculus_erector_spinae', 'erector-spinae-muscles'],
  'M. iliopsoas': ['Musculus_iliopsoas', 'hip-and-thigh-muscles'],
  'M. serratus anterior': ['Musculus_serratus_anterior', 'serratus-anterior-muscle'],
  'M. infraspinatus, M. teres minor': ['Musculus_infraspinatus', 'the-rotator-cuff'],
  'M. supraspinatus': ['Musculus_supraspinatus', 'the-rotator-cuff'],
};
// Quellen zu einem Muskel als [{ name, url }]
export const sourcesFor = latin => {
  const [f, k] = SOURCES[latin] || [];
  return [f && { name: 'DocCheck Flexikon', url: FLEX + f }, k && { name: 'Kenhub', url: KEN + k }].filter(Boolean);
};

// Gelenkbewegung -> Muskeln. In Klammern der Schlüssel der Muskelgruppe, ohne Schlüssel = tiefer Muskel.
const MOVES = `Schulter
- Arm nach vorne heben: vorderer Delta (frontdelt), großer Brustmuskel (chest), Bizeps schwach
- Arm nach hinten ziehen: Latissimus (lats), hinterer Delta (reardelt), langer Trizepskopf
- Arm seitlich heben: erste etwa 15 Grad Supraspinatus, dann mittlerer Delta (sidedelt)
- Arm von oben oder von der Seite an den Körper ziehen: Latissimus (lats), Brust (chest), Teres major
- Arm nach innen drehen: Brust, Latissimus, Subscapularis, vorderer Delta
- Arm nach außen drehen: Infraspinatus, Teres minor, hinterer Delta (reardelt) hilft
Schulterblatt
- Zur Wirbelsäule: mittlerer Trapez, Rautenmuskeln (upperback)
- Nach vorne um den Brustkorb: vorderer Sägemuskel
- Nach oben drehen, damit der Arm über Kopf kommt: Trapez (upperback) und vorderer Sägemuskel
- Heben: oberer Trapez, Rautenmuskeln. Senken: unterer Trapez
Ellbogen
- Beugen: Brachialis immer, Bizeps (biceps) am stärksten mit Handfläche nach oben, Brachioradialis (forearms) am stärksten mit Daumen nach oben. Handfläche nach unten: Bizeps schwach
- Strecken: Trizeps (triceps)
- Handfläche nach oben drehen: Bizeps, am stärksten bei gebeugtem Ellbogen
Finger und Handgelenk beugen, Greifen: Fingerbeuger (forearms). Handrücken heben: Handstrecker (forearms)
Rumpf
- Einrollen, Becken vorne anheben: gerader Bauchmuskel (abs), schräge Bauchmuskeln (obliques)
- Strecken und aufrichten: Rückenstrecker (lowerback)
- Drehen nach rechts: linker äußerer und rechter innerer schräger Bauchmuskel (obliques)
- Zur Seite neigen: schräge Bauchmuskeln (obliques) und Rückenstrecker derselben Seite
- Bauchdruck: querer Bauchmuskel mit den übrigen Bauchmuskeln (abs)
Hüfte
- Strecken: großer Gesäßmuskel (glutes), Beinbeuger (hamstrings), hinterer Teil des großen Adduktors (adductors)
- Beugen: Iliopsoas am stärksten, Rectus femoris (quads) schwach
- Abspreizen, Becken im Einbeinstand halten: mittlerer und kleiner Gesäßmuskel (glutes)
- Zur Mitte ziehen: Adduktoren (adductors)
- Nach außen drehen: großer Gesäßmuskel (glutes)
Knie
- Strecken: nur der Quadrizeps (quads)
- Beugen: Beinbeuger (hamstrings), Zwillingswadenmuskel (calves) wenig
Sprunggelenk
- Ferse heben: Gastrocnemius und Soleus (calves)
- Vorfuß heben: vorderer Schienbeinmuskel (shin)`;

const RULES = `1. Zerlege die Übung in Gelenkbewegungen und bestimme gegen welche Kraft sie laufen (Schwerkraft, Kabel, Band).
2. Lies in der Liste ab, welche Muskeln diese Bewegung machen. Das sind die Hauptmuskeln. Wer nur mithilft oder ein Gelenk ruhig hält, ist Hilfsmuskel.
3. Neue Übung für einen Muskel: Nimm seine Funktion und stelle den Widerstand genau dagegen. Beispiel: Der mittlere Delta hebt den Arm seitlich, also Gewicht in die Hand und seitlich heben.
4. Dehnung ist die umgekehrte Richtung seiner Funktion, bei Muskeln über zwei Gelenke an beiden Gelenken.
5. Muskeln über zwei Gelenke (Rectus femoris, Beinbeuger, Gastrocnemius, langer Trizepskopf, Bizeps) arbeiten schwach, wenn sie an beiden Enden verkürzt sind. Darum trainiert Wadenheben mit gebeugtem Knie vor allem den Soleus.
6. Hängt oder stützt die Hand oder der Fuß fest, bewegt derselbe Muskel den Körper statt des Arms oder Beins (Klimmzug, Liegestütz, Kniebeuge).
7. Halten ohne Bewegung heißt: Der Muskel verhindert die Gegenbewegung seiner Funktion (Plank: Bauch gegen Hohlkreuz).
8. Behaupte keine Muskelfunktion, die hier nicht steht oder dieser Liste widerspricht. Bist du unsicher, sag das. Muskeln ohne Schlüssel nennst du im Text, in hauptmuskeln und hilfsmuskeln kommen nur Schlüssel.`;

// Text für den System-Prompt des Coachs
export function anatomyText() {
  const line = (key, part) => `${key}: ${part.name} (${part.latin}): Ursprung: ${part.origin} Ansatz: ${part.insertion} Funktion: ${part.function}`;
  const known = Object.entries(ANATOMY).flatMap(([key, { parts }]) => parts.map(part => line(key, part)));
  const deep = Object.values(DEEP).map(part => line('ohne Schlüssel', part));
  return `Grundlage: DocCheck Flexikon (flexikon.doccheck.com) und Kenhub (kenhub.com). Leite Erklärungen und neue Übungen nur daraus ab. Fragt der Nutzer nach der Quelle, nenne diese beiden, aber erfinde keine Links oder Zitate.

### So leitest du eine Übung ab
${RULES}

### Welche Bewegung macht welcher Muskel
${MOVES}

### Muskeln im Einzelnen (Schlüssel: Muskeln)
${[...known, ...deep].join('\n')}`;
}

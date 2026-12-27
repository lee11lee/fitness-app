// Funktionelle Anatomie: Ursprung, Ansatz und Funktion der Muskeln je Muskelgruppe (Schlüssel wie MUSCLES),
// dazu die Zuordnung zu den Umrissen der Körperkarte (js/bodypaths.js).
//  front/back: Umrisse auf Vorder- bzw. Rückseite
//  needs: auf welcher Seite die Gruppe wirklich zu sehen ist. Nur wenn eine Übung Muskeln mit needs 'back'
//         trainiert, zeigt die Karte auch die Rückseite.

export const ANATOMY = {
  chest: {
    front: ['pectoralis'], back: [], needs: 'front',
    parts: [{
      name: 'Großer Brustmuskel', latin: 'M. pectoralis major',
      origin: 'Innere Hälfte des Schlüsselbeins, Brustbein, Knorpel der oberen sechs Rippen, dazu die Sehnenhülle des geraden Bauchmuskels.',
      insertion: 'Vorderseite des Oberarmknochens, knapp unter dem Schultergelenk (Crista tuberculi majoris).',
      function: 'Zieht den Oberarm vor den Körper zur Brustmitte, dreht ihn nach innen und zieht ihn an den Rumpf. Der obere Teil (vom Schlüsselbein) hilft, den Arm nach vorne oben zu heben.',
    }],
  },
  lats: {
    front: [], back: ['lats'], needs: 'back',
    parts: [{
      name: 'Breiter Rückenmuskel', latin: 'M. latissimus dorsi',
      origin: 'Dornfortsätze ab dem 7. Brustwirbel bis zu den Lendenwirbeln (über die Rückenfaszie), Kreuzbein, hinterer Darmbeinkamm, 9. bis 12. Rippe, oft auch die untere Spitze des Schulterblatts.',
      insertion: 'Vorderseite des Oberarmknochens, innen (Crista tuberculi minoris).',
      function: 'Zieht den Arm von oben oder vorne nach unten und hinten an den Körper und dreht ihn nach innen. Hängt die Hand fest, zieht er stattdessen den Körper zum Arm, wie beim Klettern und beim Klimmzug.',
    }],
  },
  upperback: {
    front: ['trapezius'], back: ['upper_back'], needs: 'back',
    parts: [{
      name: 'Trapezmuskel', latin: 'M. trapezius',
      origin: 'Hinterkopf, Nackenband, Dornfortsätze vom 7. Halswirbel bis zum 12. Brustwirbel.',
      insertion: 'Äußeres Drittel des Schlüsselbeins, Schulterhöhe (Akromion) und Schulterblattgräte.',
      function: 'Bewegt das Schulterblatt: oberer Teil hebt es an, mittlerer zieht es zur Wirbelsäule, unterer zieht es nach unten. Zusammen mit dem vorderen Sägemuskel dreht er es so, dass die Schulterpfanne nach oben zeigt. Erst dadurch kommt der Arm über Kopf. Beim Tragen hält er die Schulter oben.',
    }, {
      name: 'Rautenmuskeln', latin: 'Mm. rhomboidei',
      origin: 'Dornfortsätze etwa vom 7. Halswirbel bis zum 5. Brustwirbel (je nach Quelle einen Wirbel höher).',
      insertion: 'Innenrand des Schulterblatts.',
      function: 'Ziehen das Schulterblatt zur Wirbelsäule und leicht nach oben. Sie halten das Schulterblatt am Rumpf und arbeiten bei jeder Ruderbewegung.',
    }],
  },
  frontdelt: {
    front: ['deltoids'], back: [], needs: 'front',
    parts: [{
      name: 'Deltamuskel, vorderer Teil', latin: 'M. deltoideus, Pars clavicularis',
      origin: 'Äußeres Drittel des Schlüsselbeins.',
      insertion: 'Außenseite des Oberarmknochens, etwa in der Mitte (Tuberositas deltoidea).',
      function: 'Hebt den Arm nach vorne und dreht ihn leicht nach innen. Hilft bei jedem Drücken nach vorne oder über Kopf.',
    }],
  },
  sidedelt: {
    front: ['deltoids'], back: ['deltoids_back'], needs: 'front',
    parts: [{
      name: 'Deltamuskel, mittlerer Teil', latin: 'M. deltoideus, Pars acromialis',
      origin: 'Schulterhöhe (Akromion), also die äußerste Spitze der Schulter.',
      insertion: 'Außenseite des Oberarmknochens, etwa in der Mitte (Tuberositas deltoidea).',
      function: 'Hebt den Arm seitlich vom Körper weg (Abduktion). Die ersten etwa 15 Grad startet der Obergrätenmuskel, danach macht er die Hauptarbeit. Ab etwa 60 Grad helfen vorderer und hinterer Teil mit.',
    }],
  },
  reardelt: {
    front: [], back: ['deltoids_back'], needs: 'back',
    parts: [{
      name: 'Deltamuskel, hinterer Teil', latin: 'M. deltoideus, Pars spinalis',
      origin: 'Schulterblattgräte.',
      insertion: 'Außenseite des Oberarmknochens, etwa in der Mitte (Tuberositas deltoidea).',
      function: 'Führt den Arm nach hinten, zieht ihn auf Schulterhöhe nach außen und hilft beim Drehen nach außen. Gegenspieler zur Brust, wichtig für die Haltung.',
    }],
  },
  biceps: {
    front: ['biceps'], back: [], needs: 'front',
    parts: [{
      name: 'Zweiköpfiger Armmuskel', latin: 'M. biceps brachii',
      origin: 'Langer Kopf: Oberrand der Schulterpfanne. Kurzer Kopf: Rabenschnabelfortsatz des Schulterblatts.',
      insertion: 'Speiche, knapp unter dem Ellbogen (Tuberositas radii).',
      function: 'Beugt den Ellbogen und dreht den Unterarm so, dass die Handfläche nach oben zeigt (Supination). Weil er an der Speiche ansetzt, arbeitet er am stärksten mit Handfläche nach oben. Zeigt sie nach unten, beugt er nur schwach. An der Schulter hilft er leicht, den Arm nach vorne zu heben.',
    }, {
      name: 'Oberarmmuskel', latin: 'M. brachialis',
      origin: 'Untere Hälfte der Vorderseite des Oberarmknochens.',
      insertion: 'Elle, knapp unter dem Ellbogen (Tuberositas ulnae).',
      function: 'Stärkster Ellbogenbeuger und nur dafür da. Er arbeitet unabhängig davon, wie die Hand gedreht ist, denn er setzt an der Elle an und die dreht sich nicht mit.',
    }],
  },
  triceps: {
    front: [], back: ['triceps'], needs: 'back',
    parts: [{
      name: 'Dreiköpfiger Armmuskel', latin: 'M. triceps brachii',
      origin: 'Langer Kopf: Unterrand der Schulterpfanne am Schulterblatt. Seitlicher und innerer Kopf: Rückseite des Oberarmknochens.',
      insertion: 'Ellenhaken, die Spitze des Ellbogens (Olecranon).',
      function: 'Streckt den Ellbogen. Der lange Kopf überquert auch das Schultergelenk und zieht den Arm nach hinten und leicht an den Körper, deshalb wird er bei Übungen mit dem Arm über dem Kopf am stärksten gedehnt.',
    }],
  },
  forearms: {
    front: ['forearms'], back: ['forearms_back'], needs: 'front',
    parts: [{
      name: 'Unterarmbeuger (Fingerbeuger)', latin: 'Mm. flexor digitorum superficialis et profundus u. a.',
      origin: 'Innerer Knochenvorsprung am Ellbogen (Epicondylus medialis) sowie Elle und Speiche.',
      insertion: 'Mittel- und Endglieder der Finger bzw. Handwurzel.',
      function: 'Beugen Finger und Handgelenk. Das ist deine Griffkraft beim Tragen, Ziehen und Hängen.',
    }, {
      name: 'Unterarmstrecker (Handstrecker)', latin: 'M. extensor carpi radialis, M. extensor digitorum u. a.',
      origin: 'Äußerer Knochenvorsprung am Ellbogen (Epicondylus lateralis) und die Kante knapp darüber.',
      insertion: 'Handrücken: Mittelhandknochen und Streckseite der Finger.',
      function: 'Heben den Handrücken und strecken die Finger. Beim Greifen halten sie das Handgelenk stabil, damit die Fingerbeuger kräftig zupacken können.',
    }, {
      name: 'Oberarmspeichenmuskel', latin: 'M. brachioradialis',
      origin: 'Untere Außenkante des Oberarmknochens.',
      insertion: 'Speiche, kurz vor dem Handgelenk.',
      function: 'Beugt den Ellbogen, am stärksten mit Daumen nach oben (Neutralgriff, wie beim Hammercurl).',
    }],
  },
  quads: {
    front: ['quadriceps'], back: [], needs: 'front',
    parts: [{
      name: 'Vierköpfiger Schenkelmuskel', latin: 'M. quadriceps femoris',
      origin: 'Gerader Kopf (Rectus femoris): vorderer unterer Darmbeinstachel am Becken. Die drei Vasti: Vorder-, Außen- und Innenseite des Oberschenkelknochens.',
      insertion: 'Über die Kniescheibe und die Patellasehne am Schienbeinhöcker.',
      function: 'Streckt das Knie. Er ist der einzige Kniestrecker. Der gerade Kopf überquert auch die Hüfte und beugt sie schwach. Seine volle Kraft am Knie hat er nur bei gestreckter Hüfte, denn im Sitzen ist er schon verkürzt.',
    }],
  },
  hamstrings: {
    front: [], back: ['hamstrings'], needs: 'back',
    parts: [{
      name: 'Ischiocrurale Muskulatur (Beinbeuger)', latin: 'M. biceps femoris, M. semitendinosus, M. semimembranosus',
      origin: 'Sitzbeinhöcker am Becken (der kurze Kopf des Bizeps: Rückseite des Oberschenkelknochens).',
      insertion: 'Außen am Wadenbeinköpfchen (Bizeps) und innen am Schienbein (Semitendinosus, Semimembranosus).',
      function: 'Strecken die Hüfte und beugen das Knie. Sie überqueren beide Gelenke: Beim Hüftbeugen mit fast gestrecktem Knie (Rumänisches Kreuzheben) werden sie lang gedehnt, beim Beinbeuger arbeiten sie über das Knie. An beiden Gelenken gleichzeitig ganz verkürzen können sie sich nicht. Bei gebeugtem Knie drehen sie außerdem den Unterschenkel: Bizeps nach außen, die beiden inneren nach innen.',
    }],
  },
  glutes: {
    front: [], back: ['glutes'], needs: 'back',
    parts: [{
      name: 'Großer Gesäßmuskel', latin: 'M. gluteus maximus',
      origin: 'Hinterer Darmbeinkamm, Kreuzbein und Steißbein.',
      insertion: 'Rückseite des Oberschenkelknochens (Tuberositas glutea) und das Band an der Oberschenkelaußenseite (Tractus iliotibialis).',
      function: 'Stärkster Hüftstrecker: bringt den Oberschenkel nach hinten bzw. das Becken nach vorne in den aufrechten Stand. Dreht das Bein außerdem nach außen. Im Stand verhindert er, dass das Becken nach vorne kippt.',
    }, {
      name: 'Mittlerer Gesäßmuskel', latin: 'M. gluteus medius',
      origin: 'Außenfläche der Darmbeinschaufel.',
      insertion: 'Großer Rollhügel, der seitliche Knochenvorsprung des Oberschenkels (Trochanter major).',
      function: 'Spreizt das Bein ab und hält das Becken im Einbeinstand waagerecht. So hilft er mit, dass das Knie nicht nach innen fällt. Sein vorderer Teil dreht das Bein nach innen, sein hinterer nach außen.',
    }],
  },
  adductors: {
    front: [], back: [], needs: 'front',
    parts: [{
      name: 'Adduktoren', latin: 'M. adductor magnus, longus, brevis u. a.',
      origin: 'Schambein und Sitzbein am Becken.',
      insertion: 'Innen- und Rückseite des Oberschenkelknochens (Linea aspera), der große Adduktor bis knapp über das Knie.',
      function: 'Ziehen das Bein zur Körpermitte. Der hintere Teil des großen Adduktors hilft beim Hüftstrecken, deshalb arbeitet er bei tiefen Kniebeugen mit.',
    }],
  },
  calves: {
    front: ['calves'], back: ['calves_back'], needs: 'back',
    parts: [{
      name: 'Zwillingswadenmuskel', latin: 'M. gastrocnemius',
      origin: 'Rückseite des Oberschenkelknochens, knapp über dem Knie (zwei Köpfe).',
      insertion: 'Über die Achillessehne am Fersenbein.',
      function: 'Hebt die Ferse (Zehenstand). Hilft auch ein wenig beim Kniebeugen. Weil er über dem Knie entspringt, arbeitet er am besten mit gestrecktem Knie.',
    }, {
      name: 'Schollenmuskel', latin: 'M. soleus',
      origin: 'Rückseite von Schienbein und Wadenbein, unter dem Knie.',
      insertion: 'Über die Achillessehne am Fersenbein.',
      function: 'Hebt ebenfalls die Ferse, überquert aber das Knie nicht. Mit gebeugtem Knie ist der Zwillingswadenmuskel verkürzt und kann wenig beitragen, dann macht der Schollenmuskel den Großteil. Im Stehen verhindert er, dass du nach vorne kippst.',
    }],
  },
  shin: {
    front: ['calves'], back: [], needs: 'front',
    parts: [{
      name: 'Vorderer Schienbeinmuskel', latin: 'M. tibialis anterior',
      origin: 'Obere Hälfte der Außenseite des Schienbeins und die Membran zwischen Schien- und Wadenbein.',
      insertion: 'Innenseite des Fußes: inneres Keilbein und erster Mittelfußknochen.',
      function: 'Zieht den Vorfuß nach oben und hebt den inneren Fußrand. Beim Gehen und Laufen bremst er den Fuß, wenn die Ferse aufsetzt. Gegenspieler der Waden. Er stützt außerdem das Fußgewölbe.',
    }],
  },
  abs: {
    front: ['rectus_abdominis'], back: [], needs: 'front',
    parts: [{
      name: 'Gerader Bauchmuskel', latin: 'M. rectus abdominis',
      origin: 'Oberkante des Schambeins.',
      insertion: 'Knorpel der 5. bis 7. Rippe und Spitze des Brustbeins (Schwertfortsatz).',
      function: 'Zieht Rippen und Becken zueinander: rollt den Rumpf ein und kippt das Becken nach hinten. Statisch verhindert er das Hohlkreuz (Anti-Extension).',
    }, {
      name: 'Querer Bauchmuskel', latin: 'M. transversus abdominis',
      origin: 'Innenseite der unteren sechs Rippen, Rückenfaszie, Darmbeinkamm, Leistenband.',
      insertion: 'Mittellinie des Bauches (Linea alba).',
      function: 'Zieht den Bauch wie ein Korsett zusammen und erzeugt Bauchdruck. Das ist das Anspannen (Bracing) vor schweren Wiederholungen.',
    }],
  },
  obliques: {
    front: ['obliques'], back: [], needs: 'front',
    parts: [{
      name: 'Äußerer schräger Bauchmuskel', latin: 'M. obliquus externus abdominis',
      origin: 'Außenfläche der 5. bis 12. Rippe.',
      insertion: 'Darmbeinkamm, Leistenband und Mittellinie des Bauches.',
      function: 'Dreht den Rumpf zur Gegenseite und neigt ihn zur gleichen Seite. Statisch bremst er Drehung und seitliches Kippen.',
    }, {
      name: 'Innerer schräger Bauchmuskel', latin: 'M. obliquus internus abdominis',
      origin: 'Darmbeinkamm, Leistenband, Rückenfaszie.',
      insertion: 'Untere drei bis vier Rippen und Mittellinie des Bauches.',
      function: 'Dreht den Rumpf zur gleichen Seite, neigt ihn zur gleichen Seite und arbeitet beim Drehen mit dem äußeren schrägen Bauchmuskel der Gegenseite zusammen.',
    }],
  },
  lowerback: {
    front: [], back: ['lower_back'], needs: 'back',
    parts: [{
      name: 'Rückenstrecker', latin: 'M. erector spinae',
      origin: 'Kreuzbein, Darmbeinkamm und Dornfortsätze der Lendenwirbel.',
      insertion: 'Rippen sowie Quer- und Dornfortsätze der höheren Wirbel bis zum Hinterkopf.',
      function: 'Streckt die Wirbelsäule und richtet den Oberkörper auf. Spannt nur eine Seite an, neigt er den Rumpf zu dieser Seite. Beim Heben hält er den Rücken neutral, damit die Kraft aus der Hüfte kommt.',
    }],
  },
};

// Fachnamen aller Muskeln einer Gruppe, mit Komma getrennt
export const latinNames = muscle => ANATOMY[muscle].parts.map(part => part.latin).join(', ');

// Welche Ansichten eine Übung braucht und welche Umrisse wie stark markiert werden:
// { level: Umriss-ID -> 2 (Hauptmuskel) oder 1 (Hilfsmuskel), views: ['front'] oder ['back'] oder beide }
export function bodyMapFor(ex) {
  const primary = (ex.primary || []).filter(muscle => ANATOMY[muscle]);
  const secondary = (ex.secondary || []).filter(muscle => ANATOMY[muscle] && !primary.includes(muscle));
  const level = {};
  const mark = (muscles, value) => {
    for (const id of muscles.flatMap(pathsOf)) level[id] = Math.max(level[id] || 0, value);
  };
  mark(primary, 2);
  mark(secondary, 1);
  const isBack = muscle => ANATOMY[muscle].needs === 'back';
  const all = [...primary, ...secondary];
  // Rückseite nur, wenn ein Hauptmuskel hinten liegt oder es gar keine Vorderseiten-Muskeln gibt
  const showBack = primary.some(isBack) || (all.length > 0 && all.every(isBack));
  const showFront = all.some(muscle => ANATOMY[muscle].needs === 'front') || !showBack;
  const views = [showFront && 'front', showBack && 'back'].filter(Boolean);
  // Mit der Seite beginnen, auf der der erste Hauptmuskel liegt (Klimmzug: hinten)
  if (views.length > 1 && ANATOMY[ex.primary[0]]?.needs === 'back') views.reverse();
  return { level, views };
}
// Alle Umrisse eines Muskels, vorne und hinten
const pathsOf = muscle => [...ANATOMY[muscle].front, ...ANATOMY[muscle].back];

// Welche Muskelgruppe gehört zu einem Umriss (für Antippen auf der Karte)? Hauptmuskeln zuerst.
export function groupForPath(ex, pathId) {
  return [...(ex.primary || []), ...(ex.secondary || [])].find(muscle => ANATOMY[muscle] && pathsOf(muscle).includes(pathId));
}

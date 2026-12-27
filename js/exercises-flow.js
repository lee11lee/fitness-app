// Yoga und Surf-Vorbereitung. Felder wie in exercises.js, dazu:
//  groups: Untergruppen in der Übungsliste (siehe GROUPS in exercises.js)
//  stretch: Dehnung/Haltung, zählt nicht als Kraftsatz in der Auswertung
// Vorschaubilder sind aus dem 3D-Modell gerendert (img/3d/<id>/).

// Yoga-Haltung mit den Angaben, die alle gemeinsam haben
const yoga = (id, name, en, o) => ({ id: 'yoga_' + id, name, en, groups: ['yoga'], stretch: true, equipment: 'Matte', level: 'Einsteiger', defaults: { sets: 2, reps: '30-45 s', weight: 0, rest: 15 }, ...o });
// Surf-Übung mit den Angaben, die alle gemeinsam haben
const surf = (id, name, en, o) => ({ id: 'surf_' + id, name, en, groups: ['surf'], equipment: 'Körpergewicht', level: 'Einsteiger', defaults: { sets: 3, reps: '10', weight: 0, rest: 60 }, ...o });
const SIDE = { sets: 2, reps: '30-45 s pro Seite', weight: 0, rest: 15 };

export const FLOW_EXERCISES = [
  // ---------- Yoga ----------
  yoga('downdog', 'Herabschauender Hund', 'downward facing dog yoga pose', {
    groups: ['yoga', 'surf'], primary: ['hamstrings', 'calves', 'lats'], secondary: ['frontdelt', 'triceps', 'upperback'],
    why: 'Die gestreckten Beine und die gebeugte Hüfte ziehen die Beinbeuger (Sitzbein zum Unterschenkel) lang, die Fersen Richtung Boden dehnen die Waden. Die Arme über Kopf dehnen den Latissimus, weil er vom Becken zum Oberarm läuft.',
    setup: 'Beginne im Stütz, Hände schulterbreit unter den Schultern, Füße hüftbreit.',
    steps: ['Mit den Händen den Boden wegdrücken und die Hüfte weit nach hinten oben schieben.', 'Rücken lang machen, dafür dürfen die Knie leicht gebeugt bleiben.', 'Fersen Richtung Boden sinken lassen und 5 bis 8 ruhige Atemzüge halten.'],
    cues: ['Langer Rücken ist wichtiger als gestreckte Beine.', 'Kopf locker zwischen den Armen.', 'Gewicht über die ganze Hand verteilen.'],
    mistakes: ['Runder Rücken, weil die Knie unbedingt gestreckt sein sollen.', 'Schultern hängen an den Ohren.'],
  }),
  yoga('cobra', 'Kobra', 'cobra pose yoga', {
    groups: ['yoga', 'surf'], primary: ['abs', 'lowerback'], secondary: ['chest', 'glutes', 'upperback'],
    why: 'Die Rückenstrecker heben den Brustkorb, dabei wird der gerade Bauchmuskel (Schambein zum Brustbein) gedehnt. Es ist dieselbe Haltung wie beim Paddeln auf dem Brett.',
    setup: 'Bauchlage, Beine lang, Fußrücken am Boden. Hände neben der Brust, Ellbogen eng am Körper.',
    steps: ['Schambein und Fußrücken in den Boden drücken.', 'Brustbein nach vorn oben heben, erst mit dem Rücken, dann mit wenig Druck der Hände.', 'Halten und ruhig atmen, danach langsam ablegen.'],
    cues: ['Schultern weg von den Ohren.', 'Nacken lang, Blick leicht nach vorn.', 'Nur so hoch, wie der untere Rücken sich gut anfühlt.'],
    mistakes: ['Mit gestreckten Armen hochdrücken und in den unteren Rücken fallen.', 'Kopf in den Nacken werfen.'],
  }),
  yoga('child', 'Kindhaltung', 'childs pose stretch', {
    primary: ['lowerback', 'lats'], secondary: ['glutes'],
    why: 'Der runde Rücken und die tief gebeugte Hüfte dehnen Rückenstrecker und Gesäß. Die langen Arme ziehen zusätzlich am Latissimus. Gut als Pause zwischen anstrengenden Haltungen.',
    setup: 'Vierfüßler, Knie etwas weiter als hüftbreit, die großen Zehen berühren sich.',
    steps: ['Gesäß langsam zu den Fersen schieben.', 'Arme lang nach vorn, Stirn auf die Matte.', 'Tief in den Rücken atmen.'],
    cues: ['Hüfte schwer werden lassen.', 'Kissen unter das Gesäß, wenn die Fersen zu weit weg sind.'],
    mistakes: ['Schultern anspannen.', 'Bei Knieschmerzen weiter nach unten drücken.'],
  }),
  yoga('cat_cow', 'Katze-Kuh', 'cat cow stretch', {
    defaults: { sets: 2, reps: '8-10', weight: 0, rest: 15 }, primary: ['lowerback', 'abs'], secondary: ['upperback'],
    why: 'Bauch und Rückenstrecker wechseln sich ab: Der Bauch rundet die Wirbelsäule (Katze), die Rückenstrecker strecken sie (Kuh). So bewegt sich jeder Wirbel ohne Last.',
    setup: 'Vierfüßler, Hände unter den Schultern, Knie unter der Hüfte.',
    steps: ['Einatmen: Bauch sinken lassen, Brust und Blick nach vorn.', 'Ausatmen: Rücken rund nach oben schieben, Kinn zur Brust.', 'Langsam im Atemrhythmus wechseln.'],
    cues: ['Die Bewegung beginnt am Becken.', 'Arme bleiben gestreckt.'],
    mistakes: ['Zu schnell durchwippen.', 'Nur den Kopf bewegen.'],
  }),
  yoga('warrior1', 'Krieger I', 'warrior 1 pose yoga', {
    defaults: SIDE, primary: ['quads', 'glutes'], secondary: ['calves', 'frontdelt', 'upperback'],
    why: 'Das vordere Bein hält wie in einem Ausfallschritt: Quadrizeps und Gesäß arbeiten statisch. Hinten werden Wade und Hüftbeuger gedehnt.',
    setup: 'Weiter Schritt nach vorn. Vorderer Fuß zeigt gerade, hinterer Fuß etwa 45 Grad ausgedreht, Ferse am Boden.',
    steps: ['Vorderes Knie beugen, bis es über dem Knöchel steht.', 'Becken nach vorn ausrichten und die Arme über den Kopf strecken.', 'Halten, dann Seite wechseln.'],
    cues: ['Hintere Ferse in den Boden drücken.', 'Rippen unten lassen, kein Hohlkreuz.'],
    mistakes: ['Knie fällt nach innen.', 'Becken dreht zur Seite auf.', 'Hintere Ferse hebt ab oder der hintere Fuß ist kaum ausgedreht.'],
  }),
  yoga('warrior2', 'Krieger II', 'warrior 2 pose yoga', {
    groups: ['yoga', 'surf'], defaults: SIDE, primary: ['quads', 'adductors', 'glutes'], secondary: ['sidedelt'],
    why: 'Der Quadrizeps hält das gebeugte Knie, das Gesäß drückt es nach außen. Die Innenschenkel beider Beine werden gedehnt. Der seitliche tiefe Stand ähnelt der Haltung auf dem Surfbrett.',
    setup: 'Sehr weiter Stand. Ein Fuß zeigt zur Seite, der andere gerade oder leicht nach innen. Fersen auf einer Linie.',
    steps: ['Knie des vorderen Beins über den Knöchel beugen.', 'Arme auf Schulterhöhe zur Seite strecken.', 'Blick über die vordere Hand, halten, dann Seite wechseln.'],
    cues: ['Oberkörper bleibt senkrecht über dem Becken.', 'Knie zeigt in Richtung der Zehen.'],
    mistakes: ['Oberkörper lehnt sich über das vordere Bein.', 'Knie kippt nach innen.', 'Stand zu kurz, dadurch knickt das hintere Bein ein.'],
  }),
  yoga('triangle', 'Dreieck', 'triangle pose yoga trikonasana', {
    defaults: SIDE, primary: ['obliques', 'hamstrings', 'adductors'], secondary: ['glutes'],
    why: 'Die Seitneigung kommt vor allem aus der Hüfte. Dadurch werden Beinbeuger und Innenschenkel des vorderen Beins lang, und die seitlichen Bauchmuskeln halten den Rumpf in der Luft.',
    setup: 'Weiter Stand, beide Beine gestreckt. Vorderer Fuß zeigt zur Seite, Arme auf Schulterhöhe.',
    steps: ['Oberkörper lang über das vordere Bein hinausschieben.', 'Untere Hand ans Schienbein oder auf einen Block, oberer Arm zur Decke.', 'Halten, aufrichten, dann Seite wechseln.'],
    cues: ['Beide Flanken gleich lang lassen.', 'Brust nach vorn öffnen.'],
    mistakes: ['Hand unbedingt zum Boden bringen und den Rücken runden.', 'Vorderes Knie überstrecken.', 'Vorderes Knie dreht nach innen, statt zu den Zehen zu zeigen.'],
  }),
  yoga('tree', 'Baum', 'tree pose yoga', {
    groups: ['yoga', 'surf'], defaults: SIDE, primary: ['glutes', 'calves'], secondary: ['adductors', 'abs'],
    why: 'Auf einem Bein hält der mittlere Gesäßmuskel das Becken gerade. Er zieht vom Becken zum Oberschenkel und verhindert, dass die Hüfte absackt. Wade und Fuß gleichen ständig aus.',
    setup: 'Aufrecht stehen, Gewicht auf ein Bein verlagern.',
    steps: ['Fußsohle des anderen Beins an den Oberschenkel oder an die Wade setzen, nie ans Knie.', 'Knie nach außen öffnen, Hände vor die Brust oder nach oben.', 'Ruhig halten, dann Seite wechseln.'],
    cues: ['Blick auf einen festen Punkt.', 'Fuß und Bein drücken gegeneinander.'],
    mistakes: ['Fuß drückt seitlich gegen das Knie.', 'Hüfte knickt zur Seite aus.'],
  }),
  yoga('chair', 'Stuhl', 'chair pose yoga', {
    groups: ['yoga', 'surf'], primary: ['quads', 'glutes'], secondary: ['lowerback', 'frontdelt'],
    why: 'Eine gehaltene Kniebeuge: Quadrizeps und Gesäß arbeiten ohne Pause, der Rückenstrecker hält den Oberkörper gegen die Vorneigung.',
    setup: 'Füße hüftbreit oder geschlossen, Arme hängen.',
    steps: ['Hüfte nach hinten setzen, als stünde dort ein Stuhl.', 'Arme neben die Ohren heben, Brust offen.', 'Halten und weiteratmen.'],
    cues: ['Gewicht auf den Fersen.', 'Knie bleiben hinter oder über den Zehen.'],
    mistakes: ['Hohlkreuz.', 'Fersen heben ab.'],
  }),
  yoga('low_lunge', 'Tiefer Ausfallschritt', 'low lunge pose anjaneyasana', {
    groups: ['yoga', 'surf'], defaults: SIDE, primary: ['quads', 'glutes'], secondary: ['abs'],
    why: 'Der gerade Oberschenkelmuskel und der Hüftbeuger ziehen vorn über die Hüfte. Sie werden lang, wenn das hintere Bein weit nach hinten steht und die Hüfte nach vorn sinkt. Nach langem Paddeln oder Sitzen besonders angenehm.',
    setup: 'Halbkniestand, vorderer Fuß weit vorn, hinteres Knie weich auf der Matte.',
    steps: ['Becken leicht aufrichten und die Hüfte nach vorn unten sinken lassen.', 'Arme nach oben strecken, Brust heben.', 'Halten, dann Seite wechseln.'],
    cues: ['Gesäß des hinteren Beins anspannen.', 'Vordere Ferse bleibt am Boden.'],
    mistakes: ['Ins Hohlkreuz ausweichen.', 'Vorderes Knie schiebt weit über den Knöchel hinaus.', 'Hinteres Knie liegt hart auf der Kniescheibe.'],
  }),
  yoga('pigeon', 'Taube', 'pigeon pose yoga', {
    groups: ['yoga', 'surf'], defaults: SIDE, primary: ['glutes'], secondary: ['quads', 'lowerback'],
    why: 'Das nach außen gedrehte, gebeugte vordere Bein dehnt das Gesäß und die tiefen Hüftmuskeln darunter. Am hinteren Bein wird die Hüftvorderseite lang.',
    setup: 'Aus dem Vierfüßler ein Knie nach vorn außen legen, das Schienbein möglichst quer. Das andere Bein lang nach hinten.',
    steps: ['Becken gerade nach unten sinken lassen, bei Bedarf ein Kissen unter das Gesäß.', 'Mit langem Rücken nach vorn auf die Unterarme oder Hände gehen.', 'Halten, dann Seite wechseln.'],
    cues: ['Fuß des vorderen Beins anziehen, das schützt das Knie.', 'Dehnung gehört ins Gesäß, nicht ins Knie.'],
    mistakes: ['Trotz Knieschmerz weiter nach unten gehen.', 'Becken kippt ganz auf eine Seite.', 'Hinteres Bein dreht nach außen, statt dass der Fußrücken aufliegt.'],
  }),
  yoga('forward_fold', 'Stehende Vorbeuge', 'standing forward fold uttanasana', {
    primary: ['hamstrings', 'lowerback'], secondary: ['calves'],
    why: 'Die Beinbeuger laufen vom Sitzbein zum Unterschenkel. Kippt das Becken nach vorn, wandert das Sitzbein nach oben und zieht sie lang.',
    setup: 'Aufrecht stehen, Füße hüftbreit, Arme nach oben strecken.',
    steps: ['Mit langem Rücken aus der Hüfte nach vorn beugen.', 'Hände zum Boden, an die Schienbeine oder die Ellbogen fassen.', 'Kopf und Nacken hängen lassen und atmen.', 'Mit langem Rücken wieder aufrichten.'],
    cues: ['Knie dürfen weich sein.', 'Gewicht über der Fußmitte.'],
    mistakes: ['Nur den Rücken runden.', 'In der Dehnung wippen.'],
  }),
  yoga('seated_fold', 'Sitzende Vorbeuge', 'seated forward fold paschimottanasana', {
    primary: ['hamstrings', 'lowerback'], secondary: ['calves'],
    why: 'Gleiche Dehnung wie im Stehen, aber ohne Gleichgewicht. Beinbeuger und Rückenstrecker geben mit jeder Ausatmung etwas nach.',
    setup: 'Aufrecht sitzen, Beine gestreckt, Zehen zeigen nach oben. Sitzt du rund, setz dich auf ein Kissen.',
    steps: ['Arme nach oben strecken und die Wirbelsäule lang machen.', 'Aus der Hüfte nach vorn falten, Hände an Schienbeine oder Füße.', 'Mit der Ausatmung tiefer sinken.'],
    cues: ['Brustbein nach vorn schieben, nicht den Kopf nach unten.', 'Knie dürfen leicht gebeugt sein.'],
    mistakes: ['Mit Kraft an den Füßen ziehen.', 'Schultern hochziehen.'],
  }),
  yoga('bridge', 'Schulterbrücke', 'bridge pose yoga', {
    primary: ['glutes', 'hamstrings'], secondary: ['lowerback', 'quads'],
    why: 'Gesäß und Beinbeuger strecken die Hüfte gegen die Schwerkraft. Gleichzeitig öffnet sich die Vorderseite von Hüfte und Brust.',
    setup: 'Rückenlage, Füße hüftbreit nah am Gesäß, Arme neben dem Körper.',
    steps: ['Füße in den Boden drücken und das Becken heben.', 'Schulterblätter unter den Körper ziehen, Brust Richtung Kinn.', 'Halten, dann Wirbel für Wirbel abrollen.'],
    cues: ['Knie bleiben parallel.', 'Nacken bleibt entspannt, Kopf nicht drehen.'],
    mistakes: ['Knie fallen auseinander.', 'Aus dem unteren Rücken statt aus dem Gesäß heben.'],
  }),
  yoga('boat', 'Boot', 'boat pose yoga navasana', {
    groups: ['yoga', 'surf'], stretch: false, pattern: 'antiext', level: 'Mittel', defaults: { sets: 3, reps: '15-30 s', weight: 0, rest: 45 }, primary: ['abs'], secondary: ['quads', 'obliques'],
    why: 'Der Hüftbeuger hält die Beine oben und zieht dabei am unteren Rücken. Der gerade Bauchmuskel muss dagegenhalten, damit der Rücken lang bleibt.',
    setup: 'Aufrecht sitzen, Knie gebeugt, Füße am Boden, Hände neben den Knien.',
    steps: ['Leicht zurücklehnen und die Füße anheben.', 'Beine strecken, bis Rumpf und Beine ein V bilden.', 'Halten und weiteratmen, dann absetzen.'],
    cues: ['Brust bleibt oben.', 'Leichter: Knie gebeugt lassen.'],
    mistakes: ['Rücken rundet sich.', 'Luft anhalten.'],
  }),
  yoga('camel', 'Kamel', 'camel pose yoga ustrasana', {
    level: 'Mittel', defaults: { sets: 2, reps: '20-30 s', weight: 0, rest: 30 }, primary: ['abs', 'quads'], secondary: ['chest', 'glutes', 'lowerback'],
    why: 'Die ganze Vorderseite wird lang: Oberschenkel, Hüftbeuger, Bauch und Brust. Das Gesäß schiebt die Hüfte nach vorn und nimmt Druck vom unteren Rücken.',
    setup: 'Aufrecht knien, Knie hüftbreit, Hände stützen am unteren Rücken.',
    steps: ['Gesäß anspannen und die Hüfte über den Knien halten.', 'Brustbein nach oben heben und langsam nach hinten beugen.', 'Halten, dann zuerst mit der Brust aufrichten, der Kopf kommt zuletzt.'],
    cues: ['Erst nach oben, dann nach hinten.', 'Nur so weit, wie du ruhig atmen kannst.'],
    mistakes: ['Kopf fällt in den Nacken.', 'Nur im unteren Rücken abknicken.'],
  }),
  yoga('happy_baby', 'Glückliches Baby', 'happy baby pose', {
    primary: ['adductors', 'glutes'], secondary: ['hamstrings', 'lowerback'],
    why: 'Die weit gebeugte und nach außen geöffnete Hüfte dehnt Innenschenkel und Gesäß, während der Rücken vom Boden getragen wird.',
    setup: 'Rückenlage, Knie Richtung Achseln ziehen, Fußsohlen zeigen zur Decke.',
    steps: ['Außenkanten der Füße oder die Schienbeine greifen.', 'Knöchel über die Knie bringen, Schienbeine senkrecht, dann die Knie sanft neben die Rippen Richtung Boden ziehen.', 'Ruhig atmen, gern leicht hin und her schaukeln.'],
    cues: ['Unterer Rücken bleibt am Boden.', 'Fußsohlen zeigen gerade zur Decke, die Zehen in dieselbe Richtung wie die Knie.', 'Schultern und Kopf liegen locker ab.'],
    mistakes: ['Füße kippen nach innen oder außen, statt dass die Sohlen zur Decke zeigen.', 'Unterschenkel fallen zum Gesäß oder nach außen.', 'Schultern oder Gesäß heben ab, weil du zu stark ziehst.'],
  }),

  // ---------- Surf-Vorbereitung ----------
  surf('popup', 'Pop-up (Take-off)', 'surf pop up exercise', {
    level: 'Mittel', defaults: { sets: 4, reps: '6-8', weight: 0, rest: 60 }, primary: ['chest', 'triceps', 'quads'], secondary: ['abs', 'glutes', 'frontdelt'],
    why: 'Brust und Trizeps drücken den Körper hoch. Die Hüftbeuger ziehen die Beine unter den Rumpf, der Bauch hält dabei das Becken. Quadrizeps und Gesäß fangen die Landung ab. An Land geübt sitzt der Ablauf später auf der Welle.',
    setup: 'Bauchlage wie auf dem Brett. Hände flach neben den unteren Rippen, Brust angehoben, Blick nach vorn.',
    steps: ['Explosiv hochdrücken, bis die Arme gestreckt sind.', 'Vorderen Fuß in einer Bewegung zwischen die Hände bringen, der hintere Fuß folgt.', 'Tief in der Surfstellung landen, Knie gebeugt.', 'Kurz stabil bleiben, dann zurück in die Bauchlage.'],
    cues: ['Blick immer nach vorn, nie auf die Füße.', 'Leise und tief landen.', 'Erst sauber und langsam, dann schnell.', 'Im Bild steht der linke Fuß vorn. Goofy? Dann den rechten nach vorn.'],
    mistakes: ['Erst auf die Knie gehen.', 'Aufrecht mit gestreckten Beinen landen.', 'Hände zu weit vorn aufsetzen.'],
  }),
  surf('paddle', 'Paddeln im Liegen', 'prone surf paddling exercise dryland', {
    defaults: { sets: 3, reps: '30-45 s', weight: 0, rest: 45 }, equipment: 'Matte', primary: ['lats', 'lowerback', 'reardelt'], secondary: ['upperback', 'glutes', 'triceps'],
    why: 'Der Latissimus zieht den Arm von vorn zur Hüfte, das ist der Paddelzug. Die Rückenstrecker halten die Brust oben. Hintere und seitliche Schulter heben den Arm danach aus dem Wasser, damit er wieder nach vorn kann.',
    setup: 'Bauchlage, Beine lang, Gesäß leicht angespannt, Brust angehoben.',
    steps: ['Eine Hand weit nach vorn strecken.', 'Mit hohem Ellbogen unter dem Körper Richtung Oberschenkel durchziehen.', 'Ellbogen anheben und den Arm wieder nach vorn führen, dabei zieht der andere Arm.'],
    cues: ['Kopf und Brust bleiben ruhig.', 'Schultern weg von den Ohren.', 'Leicht erhöht auf einer Bank liegend können die Arme ganz durchziehen.'],
    mistakes: ['Oberkörper schaukelt.', 'Nacken überstreckt.'],
  }),
  surf('band_pull', 'Paddelzug mit Band', 'straight arm band pulldown', {
    pattern: 'vpull', equipment: 'Widerstandsband', defaults: { sets: 3, reps: '12-15', weight: 0, rest: 60 }, primary: ['lats'], secondary: ['triceps', 'reardelt', 'abs'],
    why: 'Mit fast gestreckten Armen arbeitet vor allem der Latissimus. Er zieht den Oberarm von vorn nach unten zum Körper, genau wie bei jedem Paddelzug. Der lange Trizepskopf hilft mit, weil er den Arm ebenfalls nach hinten zieht.',
    setup: 'Band über Kopfhöhe befestigen. Hüfte beugen, Rücken gerade, Arme lang nach vorn oben.',
    steps: ['Schultern nach unten ziehen.', 'Hände in einem Bogen bis neben die Hüfte ziehen.', 'Kurz halten und langsam zurückführen.'],
    cues: ['Ellbogen bleiben fast gestreckt.', 'Rumpf bewegt sich nicht.'],
    mistakes: ['Mit dem Oberkörper wippen.', 'Aus den Ellbogen statt aus der Schulter ziehen.'],
  }),
  surf('band_er', 'Außenrotation mit Band', 'band external rotation bilateral', {
    equipment: 'Widerstandsband', defaults: { sets: 3, reps: '12-15', weight: 0, rest: 45 }, primary: ['reardelt'], secondary: ['upperback'],
    why: 'Latissimus und Brust drehen den Arm bei jedem Paddelzug nach innen. Untergrätenmuskel und kleiner Rundmuskel laufen vom Schulterblatt außen zum Oberarm und drehen dagegen. Zusammen mit dem Rest der Rotatorenmanschette halten sie den Oberarmkopf mittig in der Pfanne.',
    setup: 'Aufrecht stehen, Ellbogen 90 Grad gebeugt am Körper, Band mit beiden Händen greifen.',
    steps: ['Hände langsam nach außen drehen, die Ellbogen bleiben am Körper.', 'Kurz halten.', 'Langsam zurück.'],
    cues: ['Leichtes Band, saubere Bewegung.', 'Ein kleines Handtuch unter dem Ellbogen hilft.'],
    mistakes: ['Ellbogen wandern vom Körper weg.', 'Ins Hohlkreuz ausweichen.'],
  }),
  surf('ytw', 'Y-T-W in Bauchlage', 'prone y t w shoulder exercise', {
    equipment: 'Matte', defaults: { sets: 3, reps: '6-8', weight: 0, rest: 45 }, primary: ['upperback', 'reardelt'], secondary: ['lowerback'],
    why: 'Die drei Armstellungen treffen den Trapezmuskel und die hintere Schulter in verschiedenen Winkeln. Das sind die Gegenspieler zu Brust und vorderer Schulter, die beim Paddeln viel arbeiten.',
    setup: 'Bauchlage, Arme schräg nach vorn, Daumen zeigen nach oben.',
    steps: ['Y: Arme schräg nach vorn anheben.', 'T: Arme zur Seite führen, Schulterblätter zusammen.', 'W: Ellbogen Richtung Rippen ziehen.', 'Ablegen und neu beginnen.'],
    cues: ['Langsam, jede Stellung 1 bis 2 Sekunden halten.', 'Stirn bleibt nah am Boden.'],
    mistakes: ['Schultern an den Ohren.', 'Schwung holen.'],
  }),
  surf('scap_pushup', 'Scapula-Liegestütz', 'scapular push up', {
    defaults: { sets: 3, reps: '10-12', weight: 0, rest: 45 }, primary: ['obliques', 'upperback'], secondary: ['chest', 'triceps'],
    why: 'Nur die Schulterblätter bewegen sich. Der vordere Sägemuskel zieht sie um den Brustkorb nach vorn, Trapez und Rautenmuskeln ziehen sie wieder zusammen. So bleibt die Schulter beim Paddeln und beim Pop-up stabil.',
    setup: 'Liegestützposition, Arme gestreckt, Körper gerade.',
    steps: ['Brustkorb zwischen die Schultern sinken lassen, Ellbogen bleiben gestreckt.', 'Boden wegdrücken, bis die Schulterblätter auseinandergleiten.'],
    cues: ['Kleine Bewegung, nur wenige Zentimeter.', 'Leichter: auf den Knien.'],
    mistakes: ['Ellbogen beugen.', 'Hüfte hängt durch.'],
  }),
  surf('stance', 'Surfstellung mit Drehung', 'surf stance training land', {
    defaults: { sets: 3, reps: '30-45 s pro Seite', weight: 0, rest: 45 }, primary: ['quads', 'glutes'], secondary: ['obliques', 'adductors', 'calves'],
    why: 'Quadrizeps und Gesäß halten die tiefe Stellung, die schrägen Bauchmuskeln drehen den Oberkörper über der ruhigen Hüfte. Genau so leitest du auf der Welle eine Kurve ein.',
    setup: 'Seitlicher Stand wie auf dem Brett, Füße etwas weiter als schulterbreit, Blick über die vordere Schulter.',
    steps: ['Knie und Hüfte beugen, Gewicht mittig halten.', 'Oberkörper und Arme nach vorn drehen, die Augen führen.', 'Zurückdrehen, die Hüfte bleibt tief.'],
    cues: ['Hinteres Knie zeigt leicht nach innen.', 'Rücken lang, nicht aus der Hüfte einknicken.', 'Auch die ungewohnte Seite üben.'],
    mistakes: ['Zwischendurch hochkommen.', 'Hintern rausstrecken statt Knie beugen.'],
  }),
  surf('squat_jump', 'Squat Jump', 'jump squat exercise', {
    pattern: 'squat', level: 'Mittel', defaults: { sets: 4, reps: '5-6', weight: 0, rest: 90 }, primary: ['quads', 'glutes'], secondary: ['calves', 'hamstrings'],
    why: 'Quadrizeps, Gesäß und Waden strecken Knie, Hüfte und Fuß gleichzeitig und so schnell wie möglich. Das trainiert Schnellkraft für Pop-up und Turns und ein weiches Abfedern.',
    setup: 'Schulterbreit stehen, Arme locker.',
    steps: ['In die Kniebeuge gehen, Arme schwingen nach hinten.', 'Explosiv abspringen und die Hüfte ganz strecken.', 'Leise über die Fußballen auf die ganze Sohle landen, Knie federn ab.', 'Kurz stabil stehen, dann neu ansetzen.'],
    cues: ['Wenige saubere Sprünge statt vieler müder.', 'Knie zeigen bei der Landung zu den Zehen.', 'Bei Achillesschmerzen auslassen.'],
    mistakes: ['Knie fallen bei der Landung nach innen.', 'Hart auf den Fersen landen.'],
  }),
  surf('skater', 'Skater-Sprünge', 'skater jumps exercise', {
    pattern: 'lunge', level: 'Mittel', defaults: { sets: 3, reps: '8 pro Seite', weight: 0, rest: 75 }, primary: ['glutes', 'quads'], secondary: ['adductors', 'calves'],
    why: 'Der mittlere und große Gesäßmuskel drücken dich seitlich ab und fangen dich auf einem Bein wieder auf. Das ist Balance unter Tempo, wie auf einem wackligen Brett.',
    setup: 'Auf einem Bein stehen, Knie leicht gebeugt, Oberkörper leicht vorgeneigt.',
    steps: ['Kraftvoll zur Seite abspringen.', 'Auf dem anderen Bein weich landen und kurz stabil halten.', 'Zurückspringen.'],
    cues: ['Erst stabil stehen, dann wieder springen.', 'Mit kleinen Sprüngen beginnen.', 'Bei Achillesschmerzen auslassen.'],
    mistakes: ['Knie knickt nach innen.', 'Ohne Kontrolle von Seite zu Seite hüpfen.'],
  }),
  surf('cossack', 'Cossack Squat', 'cossack squat', {
    groups: ['surf', 'mobility'], pattern: 'lunge', level: 'Mittel', defaults: { sets: 3, reps: '6-8 pro Seite', weight: 0, rest: 60 }, primary: ['adductors', 'quads', 'glutes'], secondary: ['hamstrings'],
    why: 'Ein Bein beugt tief, das andere bleibt lang. So arbeiten Quadrizeps und Gesäß auf der einen Seite, während die Innenschenkel auf der anderen Seite gedehnt werden.',
    setup: 'Sehr breiter Stand, Zehen leicht nach außen, Hände vor der Brust.',
    steps: ['Gewicht auf eine Seite verlagern und tief beugen.', 'Das andere Bein bleibt gestreckt.', 'Hochdrücken und Seite wechseln.'],
    cues: ['Ferse des gebeugten Beins bleibt am Boden.', 'Nur so tief, wie der Rücken lang bleibt.'],
    mistakes: ['Ferse hebt ab.', 'Knie fällt nach innen.'],
  }),
  surf('sl_rdl', 'Einbeiniges Kreuzheben', 'single leg romanian deadlift', {
    pattern: 'hinge', level: 'Mittel', equipment: 'Kurzhanteln oder Körpergewicht', defaults: { sets: 3, reps: '8 pro Seite', weight: 8, rest: 60 }, primary: ['hamstrings', 'glutes'], secondary: ['lowerback', 'calves'],
    why: 'Beinbeuger und Gesäß strecken die Hüfte, der mittlere Gesäßmuskel hält das Becken waagrecht. Das schult Kraft und Gleichgewicht zugleich.',
    setup: 'Auf einem Bein stehen, Knie leicht gebeugt, Hanteln hängen locker.',
    steps: ['Hüfte nach hinten schieben, das freie Bein geht mit dem Rumpf nach oben.', 'Bis zur Dehnung hinten im Oberschenkel absenken.', 'Gesäß anspannen und aufrichten.'],
    cues: ['Becken bleibt waagrecht.', 'Rumpf und freies Bein bilden eine Linie.'],
    mistakes: ['Hüfte dreht auf.', 'Rücken rundet sich.'],
  }),
  surf('russian_twist', 'Russian Twist', 'russian twist exercise', {
    pattern: 'antirot', defaults: { sets: 3, reps: '10 pro Seite', weight: 0, rest: 45 }, primary: ['obliques'], secondary: ['abs'],
    why: 'Die schrägen Bauchmuskeln laufen diagonal zwischen Rippen und Becken. Drehst du nach rechts, ziehen der linke äußere und der rechte innere schräge Bauchmuskel zusammen. Diese Drehung brauchst du für jeden Turn.',
    setup: 'Sitzen, leicht zurücklehnen, Knie gebeugt, Füße knapp über dem Boden. Hände vor der Brust.',
    steps: ['Brustkorb zu einer Seite drehen, die Hände gehen mit.', 'Durch die Mitte zur anderen Seite drehen.'],
    cues: ['Der Brustkorb dreht, nicht nur die Arme.', 'Leichter: Füße am Boden lassen.'],
    mistakes: ['Runder Rücken.', 'Zu schnell mit Schwung.'],
  }),
  surf('hollow', 'Hollow Hold', 'hollow body hold', {
    pattern: 'antiext', level: 'Mittel', equipment: 'Matte', defaults: { sets: 3, reps: '15-30 s', weight: 0, rest: 45 }, primary: ['abs'], secondary: ['obliques', 'quads'],
    why: 'Arme und Beine ziehen den Rücken ins Hohlkreuz. Der gerade Bauchmuskel hält das Becken aufgerichtet und den unteren Rücken am Boden.',
    setup: 'Rückenlage, Arme über Kopf, Beine lang. Unteren Rücken in den Boden drücken.',
    steps: ['Schultern und Beine knapp vom Boden heben.', 'Spannung halten und weiteratmen.', 'Langsam ablegen.'],
    cues: ['Unterer Rücken klebt am Boden.', 'Leichter: Beine höher oder Knie gebeugt.'],
    mistakes: ['Hohlkreuz.', 'Luft anhalten.'],
  }),
  surf('mountain_climber', 'Mountain Climbers', 'mountain climbers exercise', {
    pattern: 'antiext', defaults: { sets: 3, reps: '30 s', weight: 0, rest: 45 }, primary: ['abs'], secondary: ['frontdelt', 'triceps', 'quads'],
    why: 'Der Bauch hält den Rücken gerade, während die Hüftbeuger die Knie abwechselnd nach vorn ziehen. Das Heranziehen des Knies ist derselbe Weg wie beim Pop-up.',
    setup: 'Liegestützposition, Schultern über den Händen, Körper gerade.',
    steps: ['Ein Knie zügig zur Brust ziehen.', 'Beine im Wechsel tauschen.', 'Gleichmäßig weiteratmen.'],
    cues: ['Hüfte bleibt tief.', 'Erst langsam sauber, dann schneller.'],
    mistakes: ['Hüfte wandert nach oben.', 'Schultern rutschen hinter die Hände.'],
  }),
];

const VIDEO = {
  yoga_downdog: 'ayQoxw8sRTk', yoga_cobra: 'XU0wJ0OTopU', yoga_child: 'kH12QrSGedM', yoga_cat_cow: '1Y0YjXS9sKI', yoga_warrior1: 'kkGY3xBnaGc', yoga_warrior2: 'pJhevMZfOHA',
  yoga_triangle: 'S6gB0QHbWFE', yoga_tree: '_u3NOB8pZf8', yoga_chair: 'YBGtKQgExZo', yoga_low_lunge: 'oNNVpM8sJvc', yoga_pigeon: 'lqCqETr7Q0g', yoga_forward_fold: 'goN4rWbQUn4',
  yoga_seated_fold: 'xwGv90wpgKU', yoga_bridge: 'XUcAuYd7VU0', yoga_boat: '8KsyQvwi85Q', yoga_camel: '8q7GxnIFsQo', yoga_happy_baby: 'DsuQQMzFU-4',
  surf_popup: '1PJL_3WqWwk', surf_paddle: 'u5vmOYplovM', surf_band_pull: 'HlXdQjP0FJ0', surf_band_er: 'PzX0v9JQJVA', surf_ytw: 'QdGTI4Lshg4', surf_scap_pushup: 'NKekqeudgWs', surf_stance: 'vQ7Sc7kFA7E',
  surf_squat_jump: 'BRfxI2Es2lE', surf_russian_twist: 'IJDOoVyVjhc', surf_hollow: 'Gkh7ZF_lcGw', surf_mountain_climber: 'CQk4MHY2_Tc',
  surf_skater: 'f6EQ8QWMq-8', surf_cossack: 'X4P7z_Kgmu8', surf_sl_rdl: 'Zfr6wizR8rs', // MTMT und Squat University
};
for (const ex of FLOW_EXERCISES) {
  ex.img = '3d/' + ex.id;
  ex.video = 'https://www.youtube.com/watch?v=' + VIDEO[ex.id];
  ex.audio = `${ex.name}. ${ex.setup} ${ex.steps[0]} Achte darauf: ${ex.cues[0]}`;
}

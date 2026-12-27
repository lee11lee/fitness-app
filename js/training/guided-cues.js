// Genaue Anleitungen für den geführten Teil, für Leute, die die Haltung noch nicht kennen: von der Ausgangslage bis zur
// Endhaltung, mit links und rechts. Die Seiten passen zur 3D-Figur, sie beginnt immer mit der Seite aus enter.
// enter: hinein in die Haltung, other: Wechsel auf die zweite Seite (nur bei Übungen „pro Seite“).
export const CUES = {
  yoga_downdog: {
    enter: 'Komm auf Hände und Knie, die Hände schulterbreit, die Finger weit gespreizt. Stell die Zehen auf. Heb die Knie vom Boden und schieb das Gesäß nach hinten oben, bis dein Körper wie ein umgedrehtes V aussieht. Die Knie dürfen gebeugt bleiben, wichtig ist der lange Rücken. Der Kopf hängt locker zwischen den Armen.',
  },
  yoga_cobra: {
    enter: 'Leg dich auf den Bauch, die Beine lang nach hinten, die Fußrücken auf der Matte. Stell die Hände neben die Brust, die Ellbogen nah am Körper. Zieh den Bauch sanft nach innen und heb die Brust langsam an, erst mit dem Rücken, die Hände helfen nur wenig. Das Becken bleibt am Boden, die Schultern sinken weg von den Ohren.',
  },
  yoga_child: {
    enter: 'Komm auf Hände und Knie. Die großen Zehen berühren sich, die Knie sind etwas breiter als die Hüfte. Schieb das Gesäß langsam zurück auf die Fersen. Streck die Arme lang nach vorn und leg die Stirn auf die Matte. Hier darf alles locker sein, auch Bauch und Schultern.',
  },
  yoga_cat_cow: {
    enter: 'Komm auf Hände und Knie, die Hände unter die Schultern, die Knie unter die Hüfte. Beim Einatmen sinkt der Bauch, Brust und Blick gehen nach vorn. Beim Ausatmen drückst du den Boden weg, spannst den Bauch an und machst den Rücken rund wie eine Katze, das Kinn geht zur Brust. Wechsle langsam im Rhythmus deines Atems.',
  },
  yoga_warrior1: {
    enter: 'Stell dich aufrecht hin. Lass den linken Fuß vorn und mach mit dem rechten einen großen Schritt nach hinten. Die linken Zehen zeigen gerade nach vorn. Dreh den rechten Fuß schräg nach außen und stell die Ferse ab. Beuge das linke Knie, bis es über dem Knöchel steht, das rechte Bein bleibt gestreckt. Dreh Becken und Brust nach vorn, spann den Bauch an und heb beide Arme nach oben.',
    other: 'Senk die Arme und streck das linke Bein. Komm mit den Füßen zusammen. Jetzt bleibt der rechte Fuß vorn, und der linke geht mit einem großen Schritt nach hinten, die Zehen schräg nach außen. Beuge das rechte Knie über den Knöchel, Bauch fest, und heb die Arme.',
  },
  yoga_warrior2: {
    enter: 'Stell dich breitbeinig hin, die Füße deutlich weiter als die Schultern. Dreh den linken Fuß ganz nach links, der rechte zeigt weiter nach vorn. Beuge das linke Knie, bis es über dem Knöchel steht und zu den Zehen zeigt. Das rechte Bein bleibt gestreckt. Heb beide Arme seitlich auf Schulterhöhe und schau über die linke Hand. Der Oberkörper bleibt senkrecht, der Bauch leicht angespannt.',
    other: 'Streck das linke Bein und dreh den linken Fuß wieder nach vorn. Jetzt dreh den rechten Fuß ganz nach rechts. Beuge das rechte Knie über den Knöchel, das linke Bein bleibt gestreckt. Die Arme sind weit, der Blick geht über die rechte Hand.',
  },
  yoga_triangle: {
    enter: 'Stell dich breitbeinig hin, beide Beine gestreckt. Dreh den linken Fuß ganz nach links, der rechte zeigt weiter nach vorn. Heb die Arme seitlich auf Schulterhöhe. Schieb den Oberkörper weit nach links über das linke Bein, dann leg die linke Hand auf das Schienbein. Der rechte Arm streckt sich zur Decke. Rücken lang, Bauch fest, die Brust bleibt nach vorn offen.',
    other: 'Spann den Bauch an und richte dich langsam auf. Dreh den linken Fuß nach vorn und den rechten ganz nach rechts. Schieb den Oberkörper nach rechts über das rechte Bein, die rechte Hand ans Schienbein, der linke Arm zur Decke.',
  },
  yoga_tree: {
    enter: 'Stell dich aufrecht hin und verlagere dein Gewicht auf das linke Bein. Such dir mit den Augen einen festen Punkt. Heb den rechten Fuß und stell die Sohle innen an die linke Wade oder an den Oberschenkel, nie ans Knie. Das rechte Knie zeigt nach außen. Spann das linke Gesäß und den Bauch an und führ die Hände vor die Brust oder nach oben.',
    other: 'Stell den rechten Fuß langsam ab und schüttle kurz aus. Jetzt trägt dich das rechte Bein. Setz die linke Sohle innen an die rechte Wade oder den Oberschenkel, nie ans Knie. Das linke Knie zeigt nach außen, Bauch fest, Hände vor die Brust oder nach oben.',
  },
  yoga_chair: {
    enter: 'Stell dich aufrecht hin, die Füße hüftbreit. Schieb das Gesäß nach hinten unten, als stünde hinter dir ein Stuhl. Das Gewicht liegt auf den Fersen, die Knie bleiben hinter den Zehen. Heb die Arme neben die Ohren. Der Bauch ist fest, der Rücken lang.',
  },
  yoga_low_lunge: {
    enter: 'Komm auf Hände und Knie. Stell den linken Fuß weit nach vorn, das linke Knie steht über dem Knöchel. Das rechte Knie bleibt hinten auf der Matte. Richte den Oberkörper auf. Spann das rechte Gesäß und den Bauch an und lass die Hüfte langsam nach vorn unten sinken, bis es vorn an der rechten Hüfte zieht. Dann streck die Arme nach oben.',
    other: 'Senk die Arme und stell die Hände neben den linken Fuß. Zieh das linke Knie zurück und stell den rechten Fuß weit nach vorn. Das linke Knie liegt jetzt hinten. Richte dich auf, spann das linke Gesäß an und lass die Hüfte nach vorn unten sinken. Arme nach oben.',
  },
  yoga_pigeon: {
    enter: 'Komm auf Hände und Knie. Schieb das linke Knie nach vorn hinter die linke Hand und leg den Unterschenkel schräg vor dir ab, der linke Fuß liegt vor der rechten Hüfte. Streck das rechte Bein lang nach hinten. Lass das Becken gerade sinken, gern auf ein Kissen. Geh mit langem Rücken nach vorn auf die Unterarme. Es zieht im linken Gesäß. Zieht es im Knie, geh ein Stück heraus.',
    other: 'Drück dich mit den Händen hoch und komm zurück auf Hände und Knie. Jetzt schieb das rechte Knie nach vorn hinter die rechte Hand, der rechte Fuß liegt vor der linken Hüfte. Streck das linke Bein lang nach hinten, lass das Becken sinken und geh mit langem Rücken nach vorn.',
  },
  yoga_forward_fold: {
    enter: 'Stell dich aufrecht hin, die Füße hüftbreit, und streck die Arme nach oben. Spann den Bauch an und beug dich mit langem Rücken aus der Hüfte nach vorn. Die Knie bleiben weich. Leg die Hände auf Schienbeine oder Boden, je nachdem, wie weit du kommst. Lass Kopf und Nacken einfach hängen.',
  },
  yoga_seated_fold: {
    enter: 'Setz dich hin und streck beide Beine nach vorn, die Zehen zeigen nach oben. Wird dein Rücken rund, setz dich auf ein Kissen. Streck die Arme nach oben und mach dich lang. Zieh den Bauch leicht nach innen, beug dich aus der Hüfte nach vorn und leg die Hände auf Schienbeine oder Füße. Die Knie dürfen gebeugt sein.',
  },
  yoga_bridge: {
    enter: 'Leg dich auf den Rücken. Stell beide Füße hüftbreit nah am Gesäß auf, die Knie zeigen zur Decke. Die Arme liegen neben dem Körper. Spann Gesäß und Bauch an, drück die Füße in den Boden und heb das Becken, bis Knie, Hüfte und Schultern eine Linie bilden. Der Nacken bleibt locker, der Kopf gerade.',
  },
  yoga_boat: {
    enter: 'Setz dich hin, die Knie gebeugt, die Füße am Boden, die Hände neben den Knien. Spann den Bauch an und lehn dich mit langem Rücken ein Stück zurück. Heb die Füße vom Boden. Streck die Beine so weit, wie der Rücken gerade bleibt. Mit gebeugten Knien ist es leichter. Die Brust bleibt oben, und du atmest weiter.',
  },
  yoga_camel: {
    enter: 'Komm auf die Knie, der Oberkörper aufrecht, die Knie hüftbreit. Stütz die Hände hinten ans Becken. Spann Gesäß und Bauch an, die Hüfte bleibt über den Knien. Heb zuerst die Brust nach oben, dann beug dich langsam ein Stück zurück. Der Kopf fällt nicht nach hinten. Geh nur so weit, wie du ruhig atmen kannst.',
  },
  yoga_happy_baby: {
    enter: 'Leg dich auf den Rücken und zieh beide Knie Richtung Achseln. Greif die Außenkanten deiner Füße, oder halt dich an den Schienbeinen fest. Die Unterschenkel stehen senkrecht, die Fußsohlen zeigen zur Decke. Zieh die Knie sanft neben die Rippen. Der untere Rücken bleibt schwer am Boden, Schultern und Kopf liegen locker.',
  },
  reverse_lunge: {
    enter: 'Stell dich aufrecht hin, die Füße hüftbreit, den Bauch leicht angespannt. Mach mit dem rechten Fuß einen großen Schritt nach hinten. Senk dich ab, bis das rechte Knie knapp über dem Boden schwebt. Das linke Knie bleibt über dem Fuß, der Rücken gerade. Drück dich über die linke Ferse wieder hoch.',
    other: 'Jetzt die andere Seite. Der rechte Fuß bleibt vorn stehen, und das linke Bein geht mit einem großen Schritt nach hinten. Senk dich ab und drück dich über die rechte Ferse wieder hoch.',
  },
  surf_sl_rdl: {
    enter: 'Stell dich auf das linke Bein, das Knie leicht gebeugt. Spann den Bauch und das linke Gesäß an. Schieb die Hüfte nach hinten und neig den Oberkörper nach vorn, während sich das rechte Bein nach hinten hebt. Vom Kopf bis zum rechten Fuß bleibst du eine lange Linie. Dann richte dich über das linke Gesäß wieder auf.',
    other: 'Stell den rechten Fuß ab. Jetzt trägt dich das rechte Bein. Schieb die Hüfte nach hinten, das linke Bein hebt sich lang nach hinten, der Rücken bleibt gerade.',
  },
  surf_stance: {
    enter: 'Stell dich seitlich hin wie auf dem Surfbrett, der linke Fuß vorn, die Füße etwas weiter als die Schultern. Schau über die linke Schulter. Beuge Knie und Hüfte, das Gewicht bleibt in der Mitte, der Bauch fest. Dreh Oberkörper und Arme nach vorn und wieder zurück, die Hüfte bleibt dabei tief.',
    other: 'Komm hoch und wechsle den Stand. Jetzt ist der rechte Fuß vorn, der Blick geht über die rechte Schulter. Geh wieder tief, Bauch fest, und dreh den Oberkörper vor und zurück.',
  },
};
const OTHER_SIDE = 'Und jetzt ganz in Ruhe die Seite wechseln.';
// Ansage zum Seitenwechsel
export const switchText = exId => CUES[exId]?.other || OTHER_SIDE;

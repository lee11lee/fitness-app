// Körperspannung und Rückenhaltung: steht in jeder Übungsanleitung ganz oben (von Lee so gewünscht).
// Je Übung: [was du anspannst, wie du Rücken und Nacken hältst]
// Grundlage: Squat University (Atmen und Anspannen vor dem Heben), Technikvorgaben des American Council
// on Exercise (Rumpf anspannen, Schulterblätter führen, kein Hohlkreuz) und UW Health (Yoga: keine Endpositionen erzwingen).
import { motionKey } from './motions3d-coach.js';

const S = {
  // Isolationsübungen
  db_fly: ['Bauch und Gesäß leicht anspannen, Schulterblätter nach hinten unten ziehen und dort lassen.', 'Rücken liegt auf, ein kleiner Bogen im unteren Rücken ist normal. Nicht weiter ins Hohlkreuz ziehen lassen.'],
  db_pullover: ['Bauch fest anspannen und die Rippen unten halten, Gesäß leicht dazu.', 'Unterer Rücken bleibt ruhig. Hebt er sich, das Gewicht weniger weit hinter den Kopf senken.'],
  straight_arm_pulldown: ['Bauch fest, Schulterblätter nach unten ziehen, weg von den Ohren.', 'Leicht aus der Hüfte vorgeneigt, Rücken gerade. Der Oberkörper schwingt nicht mit.'],
  shrug: ['Bauch und Gesäß leicht anspannen, die Schulterblätter ziehen gerade nach oben.', 'Aufrecht stehen, Rücken gerade. Nacken lang, Kopf nicht nach vorn schieben.'],
  front_raise: ['Bauch und Gesäß fest, Schulterblätter unten halten.', 'Aufrecht stehen, nicht zurücklehnen. Brauchst du Schwung, ist das Gewicht zu schwer.'],
  cable_lateral_raise: ['Bauch und Gesäß fest, Schulterblätter unten halten.', 'Aufrecht stehen, nicht vom Kabel weglehnen. Rücken gerade.'],
  incline_curl: ['Bauch leicht anspannen, Schulterblätter nach hinten unten in die Lehne.', 'Rücken und Kopf bleiben an der Lehne, kein Hohlkreuz beim Hochbeugen.'],
  skullcrusher: ['Bauch und Gesäß leicht anspannen, Schulterblätter liegen fest auf der Bank.', 'Rücken liegt auf, die Rippen bleiben unten. Beim Senken nicht ins Hohlkreuz gehen.'],
  wrist_curl: ['Bauch leicht anspannen, die Schultern bleiben locker.', 'Oberkörper aus der Hüfte vorneigen, Rücken lang statt rund.'],
  reverse_wrist_curl: ['Bauch leicht anspannen, die Schultern bleiben locker.', 'Oberkörper aus der Hüfte vorneigen, Rücken lang statt rund.'],
  reverse_nordic: ['Gesäß und Bauch fest anspannen, damit die Hüfte gestreckt bleibt.', 'Von den Knien bis zum Kopf eine Linie. Kein Hohlkreuz, sonst weniger weit zurücklehnen.'],
  slide_leg_curl: ['Gesäß und Bauch anspannen, Beinbeuger ziehen die Fersen in den Boden.', 'Rippen unten halten. Die Hüfte ist oben gestreckt, aber der untere Rücken geht nicht ins Hohlkreuz.'],
  clamshell: ['Seitliches Gesäß und Bauch anspannen.', 'Becken bleibt senkrecht übereinander und rollt nicht nach hinten, unterer Rücken ruhig.'],
  donkey_kick: ['Bauch fest anspannen, bevor das Bein hochgeht, oben das Gesäß anspannen.', 'Rücken bleibt gerade wie ein Tisch. Geht er ins Hohlkreuz, das Bein weniger hoch heben.'],
  side_leg_raise: ['Seitliches Gesäß und Bauch anspannen.', 'Kopf, Hüfte und Füße in einer Linie. Das Becken kippt weder nach vorn noch nach hinten.'],
  adductor_raise: ['Innenschenkel des unteren Beins und Bauch anspannen.', 'Becken bleibt senkrecht, der untere Rücken ruhig. Kopf liegt entspannt auf.'],
  crunch: ['Bauch anspannen und beim Hochrollen ausatmen.', 'Der untere Rücken bleibt am Boden, nur der obere rollt sich ein. Nacken lang, nicht am Kopf ziehen.'],
  reverse_crunch: ['Bauch anspannen und die Rippen unten halten.', 'Das Becken rollt ein, der obere Rücken bleibt liegen. Beim Ablegen nicht ins Hohlkreuz fallen.'],
  side_bend: ['Bauch rundum fest, Gesäß leicht anspannen.', 'Der Rumpf neigt sich nur zur Seite. Nicht nach vorn beugen, nicht verdrehen, Rücken lang.'],
  // Einseitige Übungen
  walking_lunge: ['Bauch fest, Gesäß des vorderen Beins anspannen, bevor du hochdrückst.', 'Rücken gerade, der Oberkörper neigt sich als Ganzes leicht nach vorn. Zwischen den Schritten kurz ruhig werden.'],
  step_down: ['Bauch fest, seitliches Gesäß des Standbeins anspannen, damit das Becken gerade bleibt.', 'Rücken gerade, leichte Neigung nur aus der Hüfte. Das Becken sinkt nicht zur freien Seite.'],
  pistol_squat: ['Vor jeder Wiederholung einatmen und den Bauch rundum fest machen, das Gesäß führt das Knie nach außen.', 'Oberkörper neigt sich nach vorn, der Rücken bleibt so lang wie möglich. Rollt das Becken unten stark ein, eine höhere Box nehmen.'],
  skater_squat: ['Bauch fest, Gesäß des Standbeins anspannen.', 'Oberkörper aus der Hüfte vorneigen, Rücken gerade. Das Becken dreht sich nicht auf.'],
  sl_leg_press: ['Bauch fest anspannen und das Gesäß ins Polster drücken, Hände an den Griffen.', 'Unterer Rücken und beide Beckenseiten bleiben am Polster. Dreht sich das Becken, ist es zu tief oder zu schwer.'],
  lateral_lunge: ['Bauch fest, Gesäß des gebeugten Beins anspannen.', 'Hüfte nach hinten schieben, Rücken gerade, Brust offen. Nicht nach vorn einrollen.'],
  sl_hip_thrust: ['Gesäß fest anspannen und den Bauch anspannen, damit die Rippen unten bleiben.', 'Oben bilden Rumpf und Oberschenkel eine Linie. Kinn leicht zur Brust, das Becken bleibt auf beiden Seiten gleich hoch.'],
  sl_glute_bridge: ['Gesäß des Standbeins fest anspannen, Bauch dazu, Rippen unten.', 'Aus dem Gesäß heben, bis Rumpf und Oberschenkel eine Linie bilden. Kein Hohlkreuz, das Becken kippt nicht.'],
  sl_slide_curl: ['Gesäß und Bauch anspannen, die Beinbeuger ziehen die Ferse in den Boden.', 'Rippen unten halten. Sinkt die Hüfte ab oder geht der untere Rücken ins Hohlkreuz, Satz beenden.'],
  hip_hike: ['Seitliches Gesäß des Standbeins und Bauch anspannen.', 'Aufrecht und groß stehen, Rücken gerade. Die Bewegung kommt aus der Hüfte, nicht aus dem Rücken.'],
  sl_calf_raise: ['Bauch und Gesäß des Standbeins leicht anspannen, Knie gestreckt halten.', 'Aufrecht stehen, Rücken gerade. Die Hand sichert nur, nicht nach vorn lehnen.'],
  sl_calf_raise_bent: ['Bauch und Gesäß anspannen, der Oberschenkel hält das Knie in der gleichen Beugung.', 'Oberkörper aufrecht, Rücken gerade, nicht nach vorn über das Knie hängen.'],
  sl_tibialis_raise: ['Bauch und Gesäß leicht anspannen, Oberschenkel des Standbeins fest.', 'Rücken und Gesäß lehnen ruhig an der Wand.'],
  sl_calf_hold: ['Wade fest anspannen, dazu Bauch und Gesäß des Standbeins.', 'Aufrecht und groß stehen, Rücken gerade. Das Gewicht zieht dich nicht zur Seite.'],
  sl_calf_hold_bent: ['Wade fest anspannen, der Oberschenkel hält das Knie. Bauch und Gesäß dazu.', 'Oberkörper aufrecht, Rücken gerade. Nicht über das Knie nach vorn hängen.'],
  sl_leg_press_hold: ['Bauch fest anspannen und das Gesäß ins Polster drücken, Oberschenkel hält.', 'Unterer Rücken und Becken bleiben die ganze Zeit am Polster. Ruhig weiteratmen.'],
  sl_leg_ext_hold: ['Oberschenkel fest anspannen, Bauch leicht dazu, an den Griffen festhalten.', 'Rücken und Gesäß bleiben an der Lehne. Ruhig weiteratmen.'],
  split_squat_hold: ['Bauch fest, Gesäß und Oberschenkel des vorderen Beins anspannen.', 'Oberkörper leicht vorgeneigt, Rücken gerade, Rippen über dem Becken.'],
  sl_bridge_hold: ['Ferse in den Boden drücken, Gesäß und Bauch fest anspannen, Rippen unten.', 'Becken gerade halten. Der untere Rücken bleibt ruhig und geht nicht ins Hohlkreuz.'],
  sa_db_bench: ['Schulterblätter nach hinten unten ziehen, Bauch rundum und Gesäß fest, damit du nicht zur Seite rollst.', 'Gesäß, oberer Rücken und Kopf bleiben auf der Bank. Beide Schultern liegen gleichmäßig auf.'],
  sa_db_ohp: ['Bauch und Gesäß fest anspannen, Rippen unten halten, Schulterblatt leicht nach hinten unten.', 'Rücken gerade, nicht zurücklehnen und nicht zur freien Seite kippen.'],
  landmine_press: ['Bauch und Gesäß fest anspannen, Rippen unten halten.', 'Leicht aus dem Sprunggelenk nach vorn geneigt, Rücken gerade. Nicht ins Hohlkreuz ausweichen.'],
  sa_cable_press: ['Bauch rundum fest, Gesäß anspannen, bevor du drückst.', 'Rücken gerade, Brust und Becken zeigen nach vorn. Der Rumpf dreht sich nicht mit dem Kabel.'],
  sa_cable_row: ['Bauch rundum fest, Schulterblätter nach hinten unten ziehen.', 'Aufrecht oder leicht aus der Hüfte vorgeneigt, Rücken gerade. Der Oberkörper dreht sich nicht auf.'],
  sa_lat_pulldown: ['Schulterblatt nach unten ziehen, Bauch anspannen.', 'Aufrecht sitzen, Rücken lang. Nicht zur Seite kippen und nicht nach hinten werfen.'],
  sa_cable_er: ['Bauch leicht anspannen, Schulterblatt sanft nach hinten unten.', 'Aufrecht stehen, Rücken gerade. Der Rumpf dreht sich nicht mit.'],
  suitcase_carry: ['Bauch rundum fest, seitlicher Bauch hält gegen das Gewicht, Gesäß bei jedem Schritt an.', 'Rücken gerade beim Aufheben, dann groß aufrichten. Weder zum Gewicht noch davon weg lehnen.'],
  overhead_carry: ['Bauch und Gesäß fest, Rippen unten, das Schulterblatt trägt den Arm.', 'Rücken gerade, kein Hohlkreuz. Kommt der Arm nur mit Zurücklehnen hoch, ist es zu schwer.'],
  cable_chop: ['Bauch rundum fest, Gesäß leicht anspannen.', 'Rücken lang lassen und aus Brustkorb und Hüfte drehen. Der untere Rücken verdreht sich kaum.'],
  sl_pogo: ['Wade und Fuß fest, Bauch und Gesäß leicht anspannen.', 'Aufrecht und groß bleiben, der Rücken ist gerade.'],
  sl_box_jump: ['Bauch vor dem Absprung fest machen, Gesäß bei Absprung und Landung anspannen.', 'Rücken gerade, bei der Landung aus der Hüfte beugen, nicht einrollen.'],
  bounding: ['Bauch fest, Gesäß drückt dich bei jedem Sprung nach vorn.', 'Rumpf aufrecht und ruhig, Rücken gerade. Nicht ins Hohlkreuz ziehen, wenn das Bein nach hinten streckt.'],
  sl_drop_landing: ['Bauch vor der Landung fest machen, Gesäß fängt mit ab.', 'Beim Aufkommen aus Hüfte und Knie nachgeben, Rücken gerade.'],
  // Beine und Hüfte
  goblet_squat: ['Vor jeder Wiederholung in den Bauch einatmen und den Bauch rundum fest machen, als käme gleich ein Stoß. Gesäß drückt die Knie nach außen.', 'Rücken gerade, Brust offen. Nur so tief gehen, wie sich das Becken unten nicht einrollt.'],
  back_squat: ['Tief in den Bauch einatmen, Bauch rundum fest machen und die Spannung bis oben halten. Schulterblätter zusammen, Stange fest in den Rücken ziehen.', 'Rücken bleibt vom Nacken bis zum Becken gerade. Weder rund werden noch ins Hohlkreuz drücken, der Blick geht leicht nach unten vorn.'],
  leg_press: ['Bauch fest anspannen und das Gesäß ins Polster drücken, Hände an den Griffen.', 'Unterer Rücken und Becken bleiben die ganze Zeit am Polster. Sobald sich das Becken einrollt, ist es zu tief.'],
  rdl: ['Bauch rundum fest, Latissimus an: Stange aktiv an die Beine ziehen. Oben das Gesäß anspannen.', 'Rücken gerade wie ein Brett, die Beugung kommt nur aus der Hüfte. Kopf in Verlängerung der Wirbelsäule.'],
  deadlift: ['Vor dem Abheben in den Bauch einatmen, Bauch rundum fest machen und die Achseln zudrücken, damit der Latissimus die Stange am Körper hält.', 'Rücken schon vor dem Abheben gerade einstellen und so halten. Wird er rund, ist das Gewicht zu schwer. Oben nicht nach hinten lehnen.'],
  hip_thrust: ['Gesäß fest anspannen und den Bauch anspannen, damit die Rippen unten bleiben.', 'Oben bilden Rumpf und Oberschenkel eine Linie. Kinn leicht zur Brust, nicht ins Hohlkreuz drücken.'],
  kb_swing: ['Oben Bauch und Gesäß fest wie in der Planke. Beim Zurückschwingen Bauch und Latissimus anspannen.', 'Rücken bleibt gerade, die Bewegung kommt aus der Hüfte. Unten nicht rund werden, oben nicht nach hinten lehnen.'],
  back_ext: ['Gesäß anspannen, bevor du hochkommst, der Bauch hält leicht dagegen.', 'Rücken lang und gerade halten. Oben bei der geraden Linie aufhören, nicht ins Hohlkreuz überstrecken.'],
  bulgarian: ['Bauch fest, Gesäß des vorderen Beins anspannen.', 'Oberkörper als Ganzes leicht nach vorn neigen, Rücken gerade. Nicht ins Hohlkreuz ziehen, wenn das hintere Bein dehnt.'],
  reverse_lunge: ['Bauch fest, Gesäß des vorderen Beins anspannen.', 'Rücken gerade, Rippen über dem Becken. Beim Zurücksteigen nicht nach vorn einknicken.'],
  step_up: ['Bauch fest, Gesäß des oberen Beins anspannen, bevor du hochdrückst.', 'Rücken gerade, leichte Neigung nur aus der Hüfte. Oben ganz aufrichten, ohne ins Hohlkreuz zu gehen.'],
  leg_curl: ['Bauch und Gesäß anspannen und die Hüfte ins Polster drücken.', 'Unterer Rücken bleibt ruhig. Hebt die Hüfte ab oder entsteht ein Hohlkreuz, ist das Gewicht zu schwer.'],
  leg_ext: ['Bauch leicht anspannen, an den Griffen festhalten.', 'Rücken und Gesäß bleiben an der Lehne, nicht nach vorn oder hinten schwingen.'],
  calf_raise: ['Bauch und Gesäß leicht anspannen, Knie stabil halten.', 'Aufrecht stehen, Rücken gerade. Nicht nach vorn lehnen oder ins Hohlkreuz ausweichen.'],
  achilles_iso: ['Waden, Bauch und Gesäß leicht anspannen.', 'Aufrecht und groß stehen, Gewicht nicht an die Wand hängen.'],
  achilles_slow_straight: ['Bauch und Gesäß leicht anspannen, der Druck geht über den großen Zeh.', 'Aufrecht stehen, der Rücken bleibt gerade und ruhig.'],
  achilles_slow_bent: ['Bauch anspannen, Oberschenkel halten die Knie in der gleichen Beugung.', 'Oberkörper aufrecht, Rücken gerade, nicht nach vorn über die Knie hängen.'],
  achilles_eccentric: ['Bauch und Gesäß des Standbeins anspannen, damit das Becken gerade bleibt.', 'Aufrecht stehen und am Geländer sichern, der Rücken bleibt gerade.'],
  front_squat: ['Tief in den Bauch einatmen und den Bauch rundum fest machen. Ellbogen hoch, Schulterblätter leicht auseinander, damit der obere Rücken die Stange trägt.', 'Oberkörper so aufrecht wie möglich, Rücken gerade. Sinken die Ellbogen oder wird der obere Rücken rund, Satz beenden.'],
  nordic_curl: ['Gesäß und Bauch fest anspannen, bevor du dich absenkst.', 'Von den Knien bis zum Kopf eine Linie. Nicht in der Hüfte abknicken, kein Hohlkreuz.'],
  glute_bridge: ['Gesäß fest anspannen, Bauch dazu, Rippen unten.', 'Aus dem Gesäß heben, bis Rumpf und Oberschenkel eine Linie bilden. Kein Hohlkreuz.'],
  wall_sit: ['Bauch anspannen, Oberschenkel und Gesäß halten.', 'Der ganze Rücken bleibt flach an der Wand.'],
  copenhagen_plank: ['Bauch und Gesäß fest anspannen, dann den Innenschenkel des oberen Beins in die Bank drücken. Schulter vom Ohr wegdrücken.', 'Vom Kopf bis zum Fuß eine gerade Linie. Das Becken kippt nicht nach vorn oder hinten und hängt nicht durch.'],
  tibialis_raise: ['Bauch und Gesäß leicht anspannen, Oberschenkel fest.', 'Rücken und Gesäß lehnen ruhig an der Wand.'],
  // Drücken
  bench_press: ['Schulterblätter nach hinten unten ziehen und so halten. Bauch und Gesäß fest, Füße drücken in den Boden.', 'Ein leichter natürlicher Bogen im Rücken ist richtig. Gesäß, oberer Rücken und Kopf bleiben auf der Bank.'],
  db_bench: ['Schulterblätter nach hinten unten ziehen, Bauch und Gesäß anspannen.', 'Gesäß, oberer Rücken und Kopf bleiben auf der Bank. Hanteln mit den Knien hoch- und zurücknehmen, nicht aus dem Rücken.'],
  incline_db: ['Schulterblätter nach hinten unten ziehen, Bauch anspannen, Füße fest am Boden.', 'Gesäß und oberer Rücken bleiben an der Lehne. Hebt der untere Rücken stark ab, ist das Gewicht zu schwer.'],
  pushup: ['Bauch und Gesäß fest anspannen, Oberschenkel auch.', 'Vom Kopf bis zur Ferse eine Linie. Hängt der untere Rücken durch, Hände erhöht aufstützen.'],
  dips: ['Schultern nach unten drücken, Bauch und Gesäß anspannen.', 'Rumpf bleibt eine feste Einheit, kein Hohlkreuz. Nacken lang, Schultern weg von den Ohren.'],
  ohp: ['Vor dem Drücken Gesäß und Bauch fest anspannen und die Rippen unten halten.', 'Rücken gerade, nicht nach hinten lehnen. Entsteht ein Hohlkreuz, ist das Gewicht zu schwer.'],
  db_ohp: ['Bauch fest anspannen, Rippen unten halten, Schulterblätter leicht nach hinten unten.', 'Rücken und Gesäß bleiben an der Lehne. Der untere Rücken wölbt sich beim Drücken nicht nach vorn.'],
  lateral_raise: ['Bauch und Gesäß leicht anspannen, Schultern weg von den Ohren.', 'Rücken gerade und ruhig. Wenn du Schwung aus dem Rücken brauchst, ist das Gewicht zu schwer.'],
  cable_fly: ['Bauch und Gesäß anspannen, Schulterblätter nach hinten unten ziehen und dort lassen.', 'Leichte Vorneigung aus der Hüfte mit geradem Rücken. Beim Öffnen nicht ins Hohlkreuz ziehen lassen.'],
  // Ziehen
  pullup: ['Zuerst die Schulterblätter nach unten ziehen, dann Bauch und Gesäß anspannen.', 'Körper bleibt eine Linie mit den Rippen unten, kein Hohlkreuz und kein Schwung. Das Kinn nicht nach vorn strecken.'],
  lat_pulldown: ['Schulterblätter nach unten ziehen, Bauch anspannen.', 'Leichte Rückneigung aus der Hüfte einnehmen und halten. Nicht beim Ziehen nach hinten werfen oder ins Hohlkreuz gehen.'],
  bb_row: ['Vor dem Ziehen einatmen und den Bauch rundum fest machen. Gesäß und Beinbeuger halten die Hüfte.', 'Rücken gerade wie ein Brett, der Winkel ändert sich nicht. Wird der Rücken rund oder müde, Satz beenden.'],
  db_row: ['Bauch fest, damit der Rumpf nicht verdreht. Stützarm drückt aktiv in die Bank.', 'Rücken gerade und waagrecht wie eine Tischplatte, Nacken in Verlängerung. Nicht zur Seite aufdrehen.'],
  cable_row: ['Bauch anspannen, Schulterblätter nach hinten unten ziehen.', 'Aufrecht sitzen, unterer Rücken gerade. Nicht rund nach vorn ziehen lassen und nicht nach hinten schaukeln.'],
  inverted_row: ['Bauch und Gesäß fest anspannen, dann die Schulterblätter zusammenziehen.', 'Vom Kopf bis zur Ferse eine Linie, die Hüfte hängt nicht durch. Kinn bleibt leicht eingezogen.'],
  face_pull: ['Bauch und Gesäß anspannen, Schulterblätter nach hinten unten.', 'Aufrecht und stabil stehen, Rippen unten. Nicht nach hinten lehnen oder ins Hohlkreuz gehen.'],
  band_pull_apart: ['Bauch und Gesäß leicht anspannen, Schulterblätter zusammenziehen.', 'Rippen unten halten, Rücken gerade. Der Brustkorb schiebt sich beim Ziehen nicht nach vorn.'],
  chinup: ['Zuerst die Schulterblätter nach unten ziehen, dann Bauch und Gesäß anspannen.', 'Rippen unten, Beine leicht vor dem Körper. Kein Hohlkreuz und kein Schwung, der Nacken bleibt lang.'],
  reverse_fly: ['Bauch rundum fest, Gesäß und Beinbeuger halten die Hüfte. Schulterblätter weg von den Ohren.', 'Rücken gerade wie ein Brett, der Winkel ändert sich nicht. Nacken in Verlängerung, Blick zum Boden.'],
  // Arme
  db_curl: ['Bauch und Gesäß anspannen, Schultern hinten unten.', 'Rücken gerade und still. Wenn du dich nach hinten lehnst, ist das Gewicht zu schwer.'],
  hammer_curl: ['Bauch und Gesäß anspannen, Schultern hinten unten.', 'Rücken gerade und still, kein Schwung aus dem Kreuz.'],
  triceps_pushdown: ['Bauch fest, Schultern nach unten ziehen, Oberarme am Körper.', 'Leichte Vorneigung aus der Hüfte mit geradem Rücken. Nicht mit dem Oberkörper nachdrücken.'],
  oh_triceps: ['Bauch und Gesäß fest anspannen, Rippen nach unten ziehen.', 'Das Kabel will dich ins Hohlkreuz ziehen: Rücken gerade halten, Schrittstellung hilft.'],
  // Rumpf
  plank: ['Bauch und Gesäß fest anspannen, Unterarme in den Boden drücken, dabei weiteratmen.', 'Vom Kopf bis zur Ferse eine Linie. Sobald der untere Rücken durchhängt oder ziept, Satz beenden.'],
  side_plank: ['Seitliche Bauchmuskeln und Gesäß anspannen, Schulter vom Ohr wegdrücken.', 'Körper von Kopf bis Fuß gerade, Hüfte weder absinken noch nach hinten abknicken lassen.'],
  dead_bug: ['Bauch anspannen und die Rippen nach unten ziehen, bevor du Arm und Bein streckst.', 'Unterer Rücken bleibt am Boden. Hebt er ab, das Bein weniger weit strecken.'],
  pallof: ['Bauch rundum und Gesäß fest anspannen, bevor du nach vorn drückst.', 'Rücken gerade, Becken und Brustkorb bleiben nach vorn gerichtet und drehen nicht mit.'],
  hanging_leg_raise: ['Schultern aktiv nach unten ziehen und den Bauch anspannen, bevor die Beine steigen.', 'Becken einrollen, kein Hohlkreuz im Hang. Beine langsam ablassen, damit nichts am unteren Rücken reißt.'],
  farmers_walk: ['Bauch rundum fest, Schultern nach hinten unten, fest zugreifen.', 'Mit geradem Rücken aus den Beinen aufheben und abstellen. Beim Gehen groß bleiben, nicht zur Seite kippen.'],
  ab_wheel: ['Bauch und Gesäß fest anspannen und das Becken leicht einrollen, bevor das Rad losrollt. Spannung bis zum Schluss halten.', 'Der untere Rücken darf nie durchhängen. Sobald er nachgibt oder ziept, kürzer rollen.'],
  bird_dog: ['Bauch rundum anspannen, bevor sich Arm und Bein heben, dann das Gesäß des gestreckten Beins.', 'Rücken gerade wie eine Tischplatte. Bein nur so hoch, dass kein Hohlkreuz entsteht, das Becken kippt nicht.'],
  turkish_getup: ['Bauch rundum fest, bevor du losrollst. Schulterblatt des Gewichtsarms nach hinten unten ziehen, Gesäß beim Heben der Hüfte und im Stand anspannen.', 'Über die Seite aufrollen statt gerade hochreißen. Ab dem Kniestand bleibt der Rücken gerade, Rippen unten, kein Hohlkreuz.'],
  dead_hang: ['Schultern leicht nach unten ziehen, Bauch sanft anspannen.', 'Rippen unten, Beine leicht vor dem Körper, damit kein Hohlkreuz entsteht.'],
  // Mobilität
  open_book: ['Knie fest aufeinander drücken, Bauch leicht anspannen.', 'Die Drehung kommt aus der Brustwirbelsäule. Becken und unterer Rücken bleiben ruhig.'],

  // Yoga
  yoga_downdog: ['Hände fest in den Boden drücken, Bauch leicht anspannen, Oberschenkel anspannen.', 'Rücken lang und gerade. Wird er rund, die Knie beugen und das Becken nach oben schieben.'],
  yoga_cobra: ['Gesäß und Beine leicht anspannen, Bauch sanft nach innen ziehen.', 'Der Bogen verteilt sich auf den ganzen Rücken, die Brust zieht nach vorn. Drückt es im Kreuz, tiefer gehen. Nacken lang.'],
  yoga_child: ['Hier wird nichts gehalten: Bauch, Schultern und Gesäß bewusst locker lassen.', 'Der Rücken darf rund werden, weil er keine Last trägt. Stirn ablegen, damit der Nacken entspannt.'],
  yoga_cat_cow: ['In der Katze den Bauch anspannen, in der Kuh sanft die Rückenstrecker. Arme drücken den Boden weg.', 'Rücken bewusst langsam runden und strecken, nur im schmerzfreien Bereich. Den Kopf nicht in den Nacken werfen.'],
  yoga_warrior1: ['Gesäß des hinteren Beins und den Bauch anspannen.', 'Becken aufrichten, Rippen unten. Kommt ein Hohlkreuz, den Schritt verkürzen oder die Arme tiefer nehmen.'],
  yoga_warrior2: ['Gesäß anspannen, damit das vordere Knie nach außen zeigt, Bauch leicht anspannen.', 'Oberkörper senkrecht über dem Becken, Rücken lang, kein Hohlkreuz.'],
  yoga_triangle: ['Oberschenkel, Bauch und seitliche Bauchmuskeln anspannen, sie tragen den Rumpf.', 'Aus der Hüfte neigen, Rücken lang lassen. Wird er rund, die Hand höher am Schienbein oder auf einen Block setzen.'],
  yoga_tree: ['Gesäß des Standbeins und Bauch anspannen.', 'Aufrecht und lang stehen, Becken gerade. Nicht in die Hüfte sinken oder ins Hohlkreuz gehen.'],
  yoga_chair: ['Bauch fest, Gesäß und Oberschenkel arbeiten.', 'Rücken lang und gerade, Rippen unten. Bei Hohlkreuz die Arme tiefer nehmen und weniger tief sitzen.'],
  yoga_low_lunge: ['Gesäß des hinteren Beins und den Bauch anspannen, dann erst die Hüfte nach vorn schieben.', 'Becken aufrichten. Die Dehnung gehört vorn in die Hüfte, nicht als Druck in den unteren Rücken.'],
  yoga_pigeon: ['Bauch leicht anspannen, hinteres Bein aktiv in den Boden drücken.', 'Mit langem Rücken aus der Hüfte nach vorn gehen, Becken gerade. Bei Druck im Knie oder Kreuz ein Kissen unterlegen.'],
  yoga_forward_fold: ['Beim Runtergehen und beim Aufrichten den Bauch anspannen, Oberschenkel leicht anspannen.', 'Aus der Hüfte beugen, Rücken lang, Knie weich. Zum Aufrichten Hände in die Hüften und mit geradem Rücken hoch.'],
  yoga_seated_fold: ['Bauch leicht nach innen ziehen, Oberschenkel sanft anspannen.', 'Zuerst lang werden, dann aus dem Becken nach vorn. Nicht am Rücken in die Tiefe ziehen, lieber Knie beugen.'],
  yoga_bridge: ['Gesäß und Beinbeuger anspannen, Bauch leicht dazu.', 'Aus dem Gesäß heben, bis Rumpf und Oberschenkel eine Linie bilden. Kein Druck im Kreuz, Kopf nicht drehen.'],
  yoga_boat: ['Bauch fest anspannen, Oberschenkel anspannen und weiteratmen.', 'Rücken lang, Brust oben. Sackt der untere Rücken ein, die Knie beugen.'],
  yoga_camel: ['Gesäß und Bauch anspannen, bevor du nach hinten gehst.', 'Die Brust nach oben heben, der Bogen verteilt sich auf den ganzen Rücken. Drückt es im Kreuz, Hände am Becken lassen. Kopf nicht fallen lassen.'],
  yoga_happy_baby: ['Nichts fest halten, nur die Arme ziehen sanft. Schultern locker.', 'Unterer Rücken und Kreuzbein bleiben schwer am Boden, der Nacken ist lang.'],
  // Surf
  surf_popup: ['Bauch und Gesäß anspannen, bevor du dich hochdrückst, und in der Landung fest bleiben.', 'Beim Hochdrücken nicht im Kreuz durchhängen. Tief mit langem Rücken landen, die Beugung kommt aus Knien und Hüfte.'],
  surf_paddle: ['Gesäß und Bauch leicht anspannen, das schützt das Kreuz. Schulterblätter nach unten.', 'Brust nur wenig anheben und den Bogen auf den ganzen Rücken verteilen. Nacken lang, Blick schräg nach vorn unten.'],
  surf_band_pull: ['Bauch fest und Gesäß anspannen, Schulterblätter nach unten ziehen, dann erst die Arme.', 'Rücken gerade, die Neigung kommt aus der Hüfte. Beim Zurückführen nicht ins Hohlkreuz ziehen lassen.'],
  surf_band_er: ['Bauch leicht anspannen, Schulterblätter sanft nach hinten unten, Ellbogen am Körper.', 'Aufrecht stehen, Rippen unten, kein Hohlkreuz.'],
  surf_ytw: ['Gesäß und Bauch anspannen, dann die Schulterblätter nach hinten unten ziehen.', 'Stirn nah am Boden, Nacken lang. Der untere Rücken bleibt ruhig, nur die Arme und Schulterblätter bewegen sich.'],
  surf_scap_pushup: ['Bauch und Gesäß fest anspannen wie in der Planke.', 'Körper bleibt eine Linie, nur die Schulterblätter bewegen sich. Unterer Rücken hängt nicht durch.'],
  surf_stance: ['Bauch rundum anspannen, Gesäß und Oberschenkel halten die Tiefe.', 'Rücken lang. Die Drehung kommt aus Brustkorb und Hüfte, nicht aus dem unteren Rücken.'],
  surf_squat_jump: ['Vor dem Absprung und vor der Landung den Bauch fest machen, Gesäß anspannen.', 'Rücken in der Hocke gerade. Mit Knien und Hüfte abfedern, nicht mit rundem Rücken.'],
  surf_skater: ['Bauch fest, Gesäß des Standbeins anspannen.', 'Oberkörper mit geradem Rücken aus der Hüfte neigen. Bei der Landung nicht zur Seite einknicken oder verdrehen.'],
  surf_cossack: ['Bauch fest, Gesäß des gebeugten Beins anspannen.', 'Rücken lang, Brust offen. Rundet er sich unten, weniger tief gehen oder an etwas festhalten.'],
  surf_sl_rdl: ['Bauch fest, Gesäß des Standbeins anspannen, Schulterblätter nach hinten unten.', 'Vom Kopf bis zum freien Fuß eine gerade Linie, Beugung nur aus der Hüfte. Becken nicht aufdrehen.'],
  surf_russian_twist: ['Bauch fest anspannen, bevor du drehst, und weiteratmen.', 'Rücken lang, Drehung aus dem Brustkorb und langsam. Rundet sich der untere Rücken, Füße absetzen.'],
  surf_hollow: ['Bauch fest anspannen und die Rippen nach unten ziehen, Gesäß leicht anspannen.', 'Unterer Rücken drückt in den Boden. Hebt er ab, Beine höher nehmen oder Knie beugen.'],
  surf_mountain_climber: ['Bauch und Gesäß fest, Hände drücken den Boden weg.', 'Rücken gerade wie in der Planke. Hüfte weder durchhängen noch mitwippen lassen.'],
};

// Eigene und Coach-Übungen, die eine bekannte Bewegung haben (Schlüssel wie in motions3d-coach.js)
const BY_MOTION = {
  open_book: S.open_book,
  cat_cow: S.yoga_cat_cow,
  bird_dog: S.bird_dog,
  glute_bridge: S.glute_bridge,
  superman: ['Gesäß anspannen, bevor du abhebst, Bauch leicht dazu. Schulterblätter nach unten.', 'Lang werden statt hoch, wenige Zentimeter reichen. Nacken lang, Blick zum Boden. Bei Druck im Kreuz tiefer bleiben.'],
  hollow_hold: S.surf_hollow,
  hip_flexor_stretch: S.yoga_low_lunge,
  nordic_curl: S.nordic_curl,
  knee_to_wall: ['Bauch leicht anspannen, Ferse aktiv in den Boden drücken.', 'Oberkörper aufrecht, Rücken gerade, nicht nach vorn einknicken.'],
  wall_sit: S.wall_sit,
  wall_angel: ['Bauch anspannen und die Rippen unten halten, Schulterblätter nach unten.', 'Unterer Rücken bleibt nah an der Wand. Hebt er ab, die Arme weniger hoch führen.'],
  tibialis_raise: S.tibialis_raise,
  chest_stretch: ['Bauch anspannen, Rippen unten, Schulterblatt nach hinten unten.', 'Körper dreht sich als Ganzes, kein Hohlkreuz.'],
  single_leg_rdl: S.surf_sl_rdl,
  cossack_squat: S.surf_cossack,
  dead_hang: S.dead_hang,
  scap_pushup: S.surf_scap_pushup,
  seated_band_row: S.cable_row,
  band_face_pull: S.face_pull,
  band_pulldown: ['Bauch fest, Schulterblätter nach unten ziehen.', 'Rippen unten, Rücken gerade. Beim Zurückführen nicht ins Hohlkreuz ziehen lassen.'],
  ...Object.fromEntries(['front_squat', 'copenhagen_plank', 'cable_fly', 'chinup', 'reverse_fly', 'ab_wheel', 'turkish_getup',
    'db_fly', 'db_pullover', 'straight_arm_pulldown', 'shrug', 'front_raise', 'cable_lateral_raise', 'incline_curl', 'skullcrusher', 'wrist_curl', 'reverse_wrist_curl', 'reverse_nordic', 'slide_leg_curl', 'clamshell', 'donkey_kick', 'side_leg_raise', 'adductor_raise', 'crunch', 'reverse_crunch', 'side_bend'].map(k => [k, S[k]])),
  band_row: ['Bauch und Gesäß anspannen, Schulterblätter nach hinten unten ziehen.', 'Aufrecht stehen, Rücken gerade, nicht nach hinten lehnen.'],
};

// Rückfall für eigene Übungen ohne eigene Angaben: nach Bewegungsmuster
const BY_PATTERN = {
  squat: ['Vor jeder Wiederholung in den Bauch einatmen und den Bauch rundum fest machen, Gesäß anspannen.', 'Rücken gerade, nur so tief gehen, wie sich das Becken nicht einrollt.'],
  hinge: ['Bauch rundum fest machen, Latissimus und Gesäß anspannen.', 'Rücken gerade, die Beugung kommt aus der Hüfte. Oben nicht ins Hohlkreuz lehnen.'],
  lunge: ['Bauch fest, Gesäß des vorderen Beins anspannen.', 'Rücken gerade, Rippen über dem Becken, kein Hohlkreuz.'],
  hpush: ['Schulterblätter führen, Bauch und Gesäß anspannen.', 'Rumpf bleibt eine feste Linie, der untere Rücken hängt nicht durch.'],
  vpush: ['Bauch und Gesäß fest anspannen, Rippen unten halten.', 'Rücken gerade, nicht nach hinten lehnen.'],
  hpull: ['Bauch fest, Schulterblätter nach hinten unten ziehen.', 'Rücken gerade und ruhig, kein Schwung.'],
  vpull: ['Schulterblätter nach unten ziehen, Bauch anspannen.', 'Rippen unten, kein Hohlkreuz und kein Schwung.'],
  antiext: ['Bauch und Gesäß fest anspannen, weiteratmen.', 'Unterer Rücken bleibt stabil. Kommt ein Hohlkreuz, Übung leichter machen.'],
  antirot: ['Bauch rundum und Gesäß anspannen.', 'Rücken lang und gerade, der Rumpf verdreht nicht unkontrolliert.'],
  carry: ['Bauch rundum fest, Schultern nach hinten unten.', 'Groß und gerade bleiben, aus den Beinen aufheben und abstellen.'],
};
const GENERAL = ['Bauch rundum leicht anspannen und weiteratmen.', 'Rücken lang und in seiner natürlichen Haltung, kein Schwung. Bei Schmerz im Rücken aufhören.'];

// Angaben zur Übung { tense, back }: eigene Felder, dann eingebaute, dann nach Bewegung oder Muster
export function safetyFor(ex) {
  const [tense, back] = S[ex.id] || BY_MOTION[motionKey(ex)] || BY_PATTERN[ex.pattern] || GENERAL;
  return { tense: ex.tense || tense, back: ex.back || back };
}
// Muskelgruppen, die laut Angabe angespannt werden: im 3D-Modell blau. Gelesen aus dem Text, damit Bild und Anleitung
// immer dasselbe sagen und es auch für Coach-Übungen stimmt. Sätze wie „Schultern locker lassen“ zählen nicht.
const WORDS = [
  [/bauch|rumpf|rippen/i, ['abs', 'obliques'], 'Bauch'],
  [/gesäß(?! ins polster)|\bpo\b/i, ['glutes'], 'Gesäß'],
  [/latissimus|achseln/i, ['lats'], 'Latissimus'],
  [/schulterbl|schultern? .*(unten|hinten|ohr)/i, ['upperback'], 'Schulterblätter'],
  [/rückenstrecker/i, ['lowerback'], 'Rückenstrecker'],
  [/oberschenkel|quadrizeps/i, ['quads'], 'Oberschenkel'],
  [/beinbeuger/i, ['hamstrings'], 'Beinbeuger'],
  [/waden?\b/i, ['calves'], 'Waden'],
  [/innenschenkel/i, ['adductors'], 'Innenschenkel'],
];
// { groups: Muskelschlüssel, parts: [{ name, groups }] für die Beschriftung }
export function braceFor(ex) {
  const sentences = safetyFor(ex).tense.split(/(?<=[.!])\s+/);
  const text = sentences.filter(sentence => !/locker|nichts/i.test(sentence)).join(' ');
  const parts = WORDS.filter(([pattern]) => pattern.test(text)).map(([, groups, name]) => ({ name, groups }));
  return { groups: parts.flatMap(part => part.groups), parts };
}

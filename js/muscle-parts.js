// Muskelanteile für den Expertenmodus: Welche Übung fordert welchen Teil eines Muskels besonders?
// Abgeleitet aus Ursprung, Ansatz und Funktion in anatomy.js (Quellen: DocCheck Flexikon, Kenhub). Kein Anteil arbeitet ganz allein.
// Je Muskel: [Name, Fachname, warum diese Übungen, IDs mit Leerzeichen getrennt]
const PARTS = {
  chest: [
    ['Oberer Teil', 'Pars clavicularis', 'Kommt vom Schlüsselbein und hebt den Arm nach vorne oben. Er arbeitet mit, sobald du schräg nach oben drückst.', 'incline_db landmine_press'],
    ['Mittlerer und unterer Teil', 'Pars sternocostalis', 'Kommt von Brustbein und Rippen und zieht den Arm vor den Körper und nach unten.', 'cable_fly db_fly sa_db_bench sa_cable_press db_bench bench_press pushup dips'],
  ],
  upperback: [
    ['Oberer Trapez', 'M. trapezius, Pars descendens', 'Hebt die Schulter und hält sie beim Tragen oben.', 'shrug farmers_walk'],
    ['Mittlerer Trapez und Rauten', 'M. trapezius, Pars transversa, Mm. rhomboidei', 'Ziehen das Schulterblatt zur Wirbelsäule, wie am Ende jeder Ruderbewegung.', 'face_pull band_pull_apart cable_row bb_row db_row inverted_row band_row superman'],
    ['Unterer Trapez', 'M. trapezius, Pars ascendens', 'Zieht das Schulterblatt nach unten und dreht es, damit der Arm über Kopf kommt. Das ist der Y-Teil der Übung.', 'surf_ytw'],
  ],
  reardelt: [
    ['Hinterer Delta', 'M. deltoideus, Pars spinalis', 'Führt den Arm auf Schulterhöhe nach hinten außen.', 'reverse_fly band_pull_apart face_pull surf_ytw'],
    ['Außenrotatoren', 'M. infraspinatus, M. teres minor', 'Gehören zur Rotatorenmanschette, liegen unter dem hinteren Delta, drehen den Arm nach außen und halten den Oberarmkopf in der Pfanne.', 'surf_band_er sa_cable_er face_pull'],
  ],
  biceps: [
    ['Zweiköpfiger Armmuskel', 'M. biceps brachii', 'Beugt den Ellbogen und dreht die Handfläche nach oben. Deshalb arbeitet er mit Handfläche nach oben am besten.', 'db_curl incline_curl chinup'],
    ['Langer Kopf', 'M. biceps brachii, Caput longum', 'Läuft über das Schultergelenk und ist gedehnt, wenn der Arm hinter dem Körper hängt.', 'incline_curl'],
    ['Oberarmmuskel', 'M. brachialis', 'Liegt unter dem Bizeps und beugt den Ellbogen, egal wie die Hand gedreht ist. Mit Daumen nach oben hilft der Bizeps weniger.', 'hammer_curl'],
  ],
  triceps: [
    ['Langer Kopf', 'M. triceps brachii, Caput longum', 'Beginnt am Schulterblatt und ist gedehnt, wenn der Arm nach oben zeigt.', 'oh_triceps skullcrusher'],
    ['Seitlicher und innerer Kopf', 'M. triceps brachii, Caput laterale und mediale', 'Beginnen am Oberarm und strecken nur den Ellbogen. Der Arm darf dabei am Körper bleiben.', 'triceps_pushdown dips'],
  ],
  forearms: [
    ['Beuger', 'M. flexor carpi radialis, Mm. flexores digitorum u. a.', 'Innenseite des Unterarms. Schließen die Hand und beugen das Handgelenk.', 'wrist_curl dead_hang farmers_walk'],
    ['Strecker', 'M. extensor carpi radialis, M. extensor digitorum u. a.', 'Oberseite des Unterarms. Heben den Handrücken und halten beim Greifen das Handgelenk stabil.', 'reverse_wrist_curl'],
    ['Oberarmspeichenmuskel', 'M. brachioradialis', 'Beugt den Ellbogen, am besten mit Daumen nach oben.', 'hammer_curl'],
  ],
  quads: [
    ['Gerader Kopf', 'M. rectus femoris', 'Läuft vom Becken über das Knie. Mit gestreckter Hüfte wird er gedehnt, bei Kniebeugen hilft er weniger.', 'reverse_nordic leg_ext'],
    ['Innerer, äußerer und mittlerer Kopf', 'M. vastus medialis, lateralis, intermedius', 'Beginnen am Oberschenkelknochen und strecken nur das Knie.', 'leg_ext wall_sit leg_press goblet_squat back_squat front_squat bulgarian step_up step_down pistol_squat sl_leg_press sl_leg_press_hold sl_leg_ext_hold'],
  ],
  glutes: [
    ['Großer Gesäßmuskel', 'M. gluteus maximus', 'Streckt die Hüfte und dreht das Bein nach außen.', 'hip_thrust sl_hip_thrust sl_glute_bridge glute_bridge donkey_kick back_ext rdl deadlift kb_swing'],
    ['Mittlerer Gesäßmuskel', 'M. gluteus medius', 'Sitzt seitlich, spreizt das Bein ab und hält das Becken im Einbeinstand gerade.', 'side_leg_raise clamshell hip_hike surf_sl_rdl bulgarian step_up'],
  ],
  calves: [
    ['Zwillingswadenmuskel', 'M. gastrocnemius', 'Beginnt über dem Knie und arbeitet am besten mit gestrecktem Knie.', 'calf_raise sl_calf_raise sl_calf_hold achilles_slow_straight achilles_eccentric achilles_iso'],
    ['Schollenmuskel', 'M. soleus', 'Beginnt unter dem Knie. Mit gebeugtem Knie macht er den Großteil der Arbeit.', 'achilles_slow_bent sl_calf_raise_bent sl_calf_hold_bent'],
  ],
  abs: [
    ['Gerader Bauchmuskel', 'M. rectus abdominis', 'Rollt den Rumpf ein und verhindert das Hohlkreuz.', 'crunch reverse_crunch hanging_leg_raise ab_wheel plank surf_hollow'],
    ['Querer Bauchmuskel', 'M. transversus abdominis', 'Liegt am tiefsten und zieht den Bauch wie ein Korsett zusammen. Er arbeitet bei Übungen, in denen der Rumpf ruhig bleibt.', 'dead_bug pallof plank ab_wheel'],
  ],
};

// Anteile eines Muskels: [{ name, latin, why, ids }], leer, wenn die App keine unterscheidet
export const partsOf = muscle => (PARTS[muscle] || []).map(([name, latin, why, list]) => ({ name, latin, why, ids: list.split(' ') }));
// Muskeln, bei denen es Anteile gibt
export const SPLIT_MUSCLES = Object.keys(PARTS);

// Welche Muskeln leuchten in der 3D-Figur? Die Muskelgruppen einer Übung (exercises.js) sind für Bilder und Auswertung gedacht und oft gröber
// als die Anatomie. Hier steht, was genauer geht: Zielmuskel unter einem anderen, einzelne Anteile, Muskeln außerhalb der Gruppen.
// Übungen passend zu muscle-parts.js. hot/soft: Muster für die Namen im Modell (tools/modell/muskeln.py)
const FOCUS = [
  // Querer Bauchmuskel: der tiefste, liegt unter den schrägen
  { ids: 'dead_bug', hot: /transversus/, soft: /oblique|rectus abdominis/ },
  // Schollenmuskel: unter dem Zwillingswadenmuskel, macht bei gebeugtem Knie die Arbeit
  { ids: 'achilles_slow_bent sl_calf_raise_bent sl_calf_hold_bent', hot: /soleus|calcaneal/, soft: /gastrocnemius/ },
  { ids: 'hammer_curl', hot: /brachialis|brachioradialis/, soft: /biceps brachii|coracobrachialis/ },
  { ids: 'surf_band_er sa_cable_er', hot: /infraspinatus|teres minor/, soft: /spinal part of .* deltoid/ },
  { ids: 'face_pull', hot: /infraspinatus|teres minor/ },
  { ids: 'clamshell side_leg_raise hip_hike', hot: /gluteus (medius|minimus)/, soft: /gluteus maximus|tensor/ },
  { ids: 'shrug', hot: /descending part|levator/, soft: /(ascending|transverse) part of .* trapezius|rhomboid/ },
  { ids: 'surf_ytw', hot: /^ascending part|transverse part/, soft: /descending part of/ },
  // Liegestütz nur mit den Schulterblättern: Der vordere Sägemuskel zieht sie um die Rippen nach vorn
  { ids: 'surf_scap_pushup', hot: /serratus anterior/, soft: /oblique/ },
  // Hüftbeuger heben die Beine, der Bauch hält das Becken
  { ids: 'hanging_leg_raise', soft: /psoas|iliacus|rectus femoris|sartorius|tensor/ },
];
// Begleiter in der Tiefe: gehören zur Gruppe, sollen aber die Muskeln darüber nicht ausblenden
const DEEP = /transversus|internal oblique|vastus intermedius|multifidus|quadratus lumborum|gluteus minimus|pectoralis minor|subscapularis/;
// Helfen mit, haben in der App aber keine eigene Gruppe: Außenrotatoren bei der hinteren Schulter, der vordere Sägemuskel hält beim Drücken das Schulterblatt
const HELPS = { reardelt: /infraspinatus|teres minor/, chest: /serratus anterior/, frontdelt: /serratus anterior/ };

// Rolle jedes Muskels bei einer Übung: name und g aus dem Modell → { key: 'hot' | 'tense' | 'soft' | null, main: bestimmt mit, was darüber ausgeblendet wird }
export function rolesFor({ id, primary = [], secondary = [], brace = [] }) {
  const focus = FOCUS.find(f => id && f.ids.split(' ').includes(id));
  return ({ name, g }) => {
    if (focus?.hot?.test(name)) return { key: 'hot', main: true };
    if (focus?.soft?.test(name)) return { key: 'soft', main: false };
    if (primary.includes(g)) return { key: 'hot', main: !DEEP.test(name) };
    if (brace.includes(g)) return { key: 'tense', main: false };
    const helps = [...primary, ...secondary].some(k => HELPS[k]?.test(name));
    return { key: secondary.includes(g) || helps ? 'soft' : null, main: false };
  };
}

// Bilder ohne Gemini finden: erst exakter Namensabgleich mit der freien Fotosammlung, dann eine geprüfte Liste
// von Videos für Übungen, die es dort nicht gibt (Mobilität, Reha, Bänder). Lieber kein Treffer als ein falscher.

// Suchmuster (deutscher und englischer Name, klein geschrieben) -> YouTube-ID. Speziellere Muster zuerst.
// Alle IDs von Hand über das Vorschaubild geprüft und einbettbar (Dezember 2026).
const KNOWN = [
  [/open.?books?\b|buch.?öffnen|side.?lying.*thoracic.*rotation/, 'YMswmjk7Qj4'],
  [/(brust|pec|chest).*(dehn|stretch).*(rack|ständer)|(rack|ständer).*(brust|pec|chest).*(dehn|stretch)/, 'c709Ym6HWHc'],
  [/(brust|pec|chest).*(dehn|stretch).*(door|tür)|(door|tür).*(brust|pec|chest)?.*(dehn|stretch)/, 'CEQMx4zFwYs'],
  [/(seated|sitz).*\b(band|banded)\b.*(row\b|rudern)|\b(band|banded)\b.*(seated|sitz).*(row\b|rudern)|rudern.*sitz.*band/, 'LSkyinhmA8k'],
  [/\b(band|banded)\b.*face.?pull|face.?pull.*\bband\b/, 'CSP7YpPv3ds'],
  [/\b(band|banded)\b.*(lat.?)?pull.?down|lat(zug|.?pull.?down).*\bband\b/, 'MDAk3N1wEfI'],
  [/^(?!.*(upright|aufrecht|bent|vorgebeugt)).*(\b(band|banded)\b.*(\brows?\b|rudern)|(\brows?\b|rudern).*\bband\b|band-?rudern)/, '0wrB8VduUnM'],
  [/cat.?(and.?)?cow|katze.?(und.?)?kuh/, '1Y0YjXS9sKI'],
  [/bird.?dog/, 'xEDnlOxeJH4'],
  [/wall.?angel|wandengel/, '1UU4VvklQ44'],
  [/chin.?tuck/, '7rnlAVhAK-8'],
  [/couch.?stretch/, 'Fg-lwNBzVV8'],
  [/^(?!.*hamstring).*90.?\/?.?90/, 'F1XdXdCjERk'],
  [/knee.?to.?wall|knie.?(zur|an die).?wand/, 'kbzYML05Vac'],
  [/clam.?shell/, 'gFyIjunfbbg'],
  [/^(?!.*reverse).*nordic/, '3-4pKUhkzoQ'],
  [/copenhagen/, 'aDsaGBnvDQo'],
  [/tibialis.*(raise|heben)/, 'VzIcGAgBiaM'],
  [/scap(ular|ula)?.?push.?up/, 'NKekqeudgWs'],
  [/\by.?-?.?t.?-?.?w\b/, 'QdGTI4Lshg4'],
  [/hip.?flexor.*stretch|hüftbeuger.*dehn/, 'bnVfloe6yTo'],
  [/pigeon|\btaube\b/, '1o7awuDGzag'],
  [/jefferson.?curl/, 'YGlAdtSKQaU'],
  [/thread.*needle/, 'rmPP1bVn5XM'],
  [/foam.?roll.*thoracic|thoracic.*foam.?roll|(faszien|blackroll|foam).*(bws|brustwirbel)|(bws|brustwirbel).*(faszien|blackroll|foam)/, '81kPLsMt6wY'],
  [/\b(dead|passive).?hang\b/, 'no_ZdiJsLu4'],
  [/cossack/, 'nLNqEQ4B6XI'],
  [/hollow.?(body)?.?hold/, 'Gkh7ZF_lcGw'],
  [/(single.?leg|einbeinig).*(rdl|romanian|rumänisch)/, 'GoKjrvJi-Iw'],
  [/monster.?walk/, 'snbNxUIUQPc'],
  [/lateral.*band.*walk|band.*(lateral|side|crab).*walk/, 'Tb3tBjen5o8'],
  [/mcgill/, 'I_drRVYlHbc'],
  [/wall.?sit|wandsitz/, 'cWTZ8Am1Ee0'],
  [/spanish.?squat/, 'mik90mAS6fU'],
  [/sleeper.?stretch/, 'a_Z9WhGyKkE'],
  [/bear.?crawl|bärengang/, 'Ee1BQNI6zN4'],
];

export function knownVideo(ex) {
  const names = [ex.en, ex.name].filter(Boolean).map(s => s.toLowerCase());
  return KNOWN.find(([re]) => names.some(n => re.test(n)))?.[1] || null;
}

// Andere übliche Namen für Einträge der Sammlung, die der Wortvergleich nicht findet.
const ALIAS = { 'glute bridge': 'Butt_Lift_Bridge', 'child pose': 'Childs_Pose', 'band external rotation': 'External_Rotation_with_Band', 'resistance band pull apart': 'Band_Pull_Apart' };
const FILLER = new Set(['the', 'a', 'an', 'with', 'on', 'to', 'of', 'using', 'and', 'exercise', 'medium', 'grip']);
const JOIN = [[/\bpush[\s-]?ups?\b/g, 'pushup'], [/\bpull[\s-]?ups?\b/g, 'pullup'], [/\bchin[\s-]?ups?\b/g, 'chinup'], [/\bsit[\s-]?ups?\b/g, 'situp'], [/\bstep[\s-]?ups?\b/g, 'stepup'], [/\bpull[\s-]?downs?\b/g, 'pulldown'], [/\bpush[\s-]?downs?\b/g, 'pushdown'], [/\bdb\b/g, 'dumbbell'], [/\bkb\b/g, 'kettlebell'], [/\bbb\b/g, 'barbell']];

const words = s => {
  s = s.toLowerCase().replace(/_/g, ' ').replace(/['’]s\b/g, '').replace(/\(.*?\)/g, ' ');
  for (const [re, to] of JOIN) s = s.replace(re, to);
  return s.split(/[^a-z0-9]+/).filter(w => w && !FILLER.has(w)).map(w => w.length > 3 && !w.endsWith('ss') ? w.replace(/s$/, '') : w);
};
const keyOf = s => [...new Set(words(s))].sort().join(' ');

// Foto nur, wenn alle bedeutungstragenden Wörter übereinstimmen (Reihenfolge egal).
export function photoByName(ex, ids) {
  for (const n of [ex.en, ex.name].filter(Boolean)) {
    const plain = words(n).join(' ');
    if (ALIAS[plain]) return ALIAS[plain];
    const k = keyOf(n);
    const hit = k && ids.find(id => keyOf(id) === k);
    if (hit) return hit;
  }
  return null;
}

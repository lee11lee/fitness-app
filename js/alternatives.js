// Womit lässt sich eine Übung ersetzen, wenn das Gerät fehlt oder besetzt ist?
import { allExercises, exById, get } from './store.js';
import { equal } from './traits.js';

// Was eine Übung braucht: mehrere Möglichkeiten, jede eine Liste von Geräten (Namen wie unter „Über dich“, 'Maschine' gibt es nur im Studio).
// Schlüssel ist die Geräteangabe der Übung. Neue Geräteangabe hier ergänzen (tests/statisch.mjs prüft das).
const NEED = {
  'Kurzhantel oder Kettlebell': [['Kurzhanteln'], ['Kettlebell']],
  'Kettlebell oder Kurzhantel': [['Kurzhanteln'], ['Kettlebell']],
  'Schwere Kurzhanteln oder Kettlebells': [['Kurzhanteln'], ['Kettlebell']],
  'Langhantel, Rack': [['Langhantel', 'Rack']],
  'Langhantel oder Kurzhanteln': [['Langhantel'], ['Kurzhanteln']],
  'Langhantel': [['Langhantel']],
  'Langhantel, Flachbank': [['Langhantel', 'Hantelbank']],
  'Bank, Langhantel mit Polster': [['Langhantel', 'Hantelbank']],
  'Kettlebell': [['Kettlebell']],
  'Kurzhanteln': [['Kurzhanteln']],
  'Bank, Kurzhanteln': [['Kurzhanteln', 'Hantelbank']],
  'Kurzhantel, Bank': [['Kurzhanteln', 'Hantelbank']],
  'Kurzhanteln, Flachbank': [['Kurzhanteln', 'Hantelbank']],
  'Kurzhanteln, Schrägbank': [['Kurzhanteln', 'Hantelbank']],
  'Kurzhanteln, Bank mit Lehne': [['Kurzhanteln', 'Hantelbank']],
  'Box oder Bank, Kurzhanteln': [['Box oder Stufe'], ['Hantelbank']],
  'Bank': [['Hantelbank'], ['Box oder Stufe']],
  'Kurzhanteln oder Körpergewicht': [[]],
  'Stufe, Maschine oder Kurzhantel': [[]], // Treppenstufe reicht
  'Beinpresse': [['Maschine']],
  'Beinbeuger-Maschine': [['Maschine']],
  'Beinstrecker-Maschine': [['Maschine']],
  'Latzug-Maschine': [['Maschine']],
  'Hyperextension-Bank': [['Maschine']],
  'Barren / Dip-Station': [['Barren']],
  'Klimmzugstange': [['Klimmzugstange']],
  'Stange im Rack, Ringe oder TRX': [['Rack', 'Langhantel'], ['Ringe oder Schlingentrainer']],
  'Kabelzug': [['Kabelzug']],
  'Kabelzug (zwei Seiten)': [['Kabelzug']],
  'Kabelzug mit Seil oder Band': [['Kabelzug'], ['Widerstandsbänder']],
  'Kabelzug mit Seil oder Kurzhantel': [['Kabelzug'], ['Kurzhanteln']],
  'Kabelzug oder Band': [['Kabelzug'], ['Widerstandsbänder']],
  'Widerstandsband': [['Widerstandsbänder']],
  'Bauchroller, Matte': [['Bauchroller']],
};
// Überall machbar
const FREE = /^(Körpergewicht|Matte|Wand|Flacher Boden|Treppenstufe|Rack oder Türrahmen)/;
export const needOf = ex => NEED[ex.equipment] || (FREE.test(ex.equipment || '') ? [[]] : null); // null = unbekannt (eigene Übungen)
const STUDIO = new Set(['Maschine', 'Bauchroller', 'Kurzhanteln', 'Kettlebell', 'Langhantel', 'Hantelbank', 'Rack', 'Klimmzugstange', 'Barren', 'Widerstandsbänder', 'Kabelzug', 'Box oder Stufe']);

// Von Hand ergänzt, wo Muskel und Bewegung allein nichts Brauchbares finden. Trifft den Muskel, ist aber nicht dasselbe.
const EXTRA = {
  leg_ext: ['bulgarian', 'goblet_squat', 'step_up', 'reverse_lunge'],
  leg_curl: ['surf_sl_rdl', 'rdl', 'yoga_bridge'], nordic_curl: ['surf_sl_rdl', 'rdl', 'yoga_bridge'],
  copenhagen_plank: ['surf_cossack', 'side_plank'],
  ohp: ['pushup'], db_ohp: ['pushup'], lateral_raise: ['ohp', 'db_ohp'],
  db_curl: ['chinup', 'band_row'], hammer_curl: ['chinup', 'band_row'],
  triceps_pushdown: ['dips', 'pushup'], oh_triceps: ['dips', 'pushup'],
  pullup: ['band_row', 'surf_ytw'], chinup: ['band_row', 'surf_ytw'], lat_pulldown: ['band_row', 'surf_ytw'], surf_band_pull: ['surf_ytw'],
  bb_row: ['surf_ytw', 'superman'], db_row: ['surf_ytw', 'superman'], cable_row: ['surf_ytw', 'superman'], inverted_row: ['surf_ytw', 'superman'], band_row: ['surf_ytw', 'superman'],
  face_pull: ['reverse_fly', 'surf_ytw'], band_pull_apart: ['reverse_fly', 'surf_ytw'], back_ext: ['superman', 'yoga_bridge'],
  reverse_fly: ['face_pull', 'surf_ytw', 'band_pull_apart'],
};
const RELATED = [['squat', 'lunge'], ['antiext', 'antirot']]; // ähnlich genug, wenn auch die Muskeln passen
const share = (a = [], b = []) => { const n = a.filter(m => b.includes(m)).length; return n ? n / new Set([...a, ...b]).size : 0; };
function score(a, b) {
  const main = share(a.primary, b.primary);
  if (!main) return 0;
  const same = a.pattern && a.pattern === b.pattern;
  return main * 4 + share(a.secondary, b.secondary) + (same ? 2.5 : RELATED.some(r => r.includes(a.pattern) && r.includes(b.pattern)) ? 1 : 0) - (a.stretch !== b.stretch ? 4 : 0);
}

// Beste Alternativen: { fits: mit deiner Ausstattung möglich, others: braucht etwas, das du nicht angegeben hast }
// Was dasselbe Gerät braucht, fällt weg. skip: Übungen, die am Tag schon stehen
export function alternatives(id, skip = [], n = 5) {
  const ex = exById(id); if (!ex) return { fits: [], others: [] };
  const own = String(get().profile.equipment || '').split('; '), gym = own.some(g => /studio|gym/i.test(g));
  const has = g => own.includes(g) || (gym && STUDIO.has(g));
  const need = needOf(ex) || [];
  const missing = new Set(need.map(o => o[0])), extra = EXTRA[id] || []; // das Hauptgerät steht vorn: Ohne Langhantel ist die Bank ja noch da
  const surf = ex.groups?.includes('surf');
  const list = allExercises().filter(e => e.id !== id && e.name !== ex.name && !skip.includes(e.id)).map(e => {
    const opts = needOf(e), free = opts?.some(o => !o.length);
    // Maschinen sind verschiedene Geräte: nur dieselbe Angabe zählt als dasselbe Gerät
    const left = !opts ? null : opts.filter(o => !o.some(g => g !== 'Maschine' && missing.has(g)));
    if (left && !left.length || (e.equipment === ex.equipment && !free)) return null;
    return { ex: e, same: equal(ex, e), s: Math.max(score(ex, e) - (e.custom ? 0.2 : 0) - (e.groups?.includes('surf') && !surf ? 1.5 : 0), extra.includes(e.id) ? 3.5 - extra.indexOf(e.id) / 10 : 0), ok: !left || left.some(o => o.every(has)) };
  }).filter(x => x && x.s >= 3).sort((a, b) => b.same - a.same || b.s - a.s); // Gleichwertiges zuerst
  return { fits: list.filter(x => x.ok).slice(0, n).map(x => x.ex), others: list.filter(x => !x.ok).slice(0, 3).map(x => x.ex) };
}

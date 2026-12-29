// Übungen filtern und die Knopfleisten dazu. Gilt für den Reiter „Übungen“ und für „Übung hinzufügen“ im Plan.
import { get, allExercises, exById, isFav, isFavSport } from '../store.js';
import { GROUPS, MUSCLES, groupsOf } from '../exercises.js';
import { search, sections } from '../find.js';
import { allSports } from '../sports.js';
import { SIDE_FILTER, fitsSide } from '../sides.js';
import { isIsolation } from '../traits.js';
import { esc, muscleName } from '../format.js';
import { kindOf } from './exercise-media.js';

// Farbpunkt einer Übungsgruppe
export const kindDot = kind => `<i class="kind-dot" data-kind="${kind}"></i>`;

// Knöpfe für die Untergruppen. attribute: data-Attribut, in das der Schlüssel kommt
export function groupChips(attribute, selected, { colors = false } = {}) {
  const chip = ([key, name]) => `<button class="${selected === key ? 'on' : ''}" ${attribute}="${key}">${colors && key ? kindDot(key) : ''}${esc(name)}</button>`;
  return [['', 'Alle'], ...Object.entries(GROUPS)].map(chip).join('');
}
// Knöpfe „Einseitig“ und „Beidseitig“, sie gelten zusätzlich zu Untergruppe und Muskel. Nochmal getippt schaltet sie aus
export function sideChips(attribute, selected) {
  const chip = ([key, name]) => `<button class="side-chip ${selected === key ? 'on' : ''}" aria-pressed="${selected === key}" ${attribute}="${selected === key ? '' : key}">${name}</button>`;
  return Object.entries(SIDE_FILTER).map(chip).join('');
}
// Knöpfe für die Unterkategorien einer Untergruppe
export function subChips(attribute, group, selected, side = '') {
  const chip = ({ key, name, list }) => `<button class="${selected === key ? 'on' : ''}" ${attribute}="${key}">${esc(name)}${list ? ` · ${list.length}` : ''}</button>`;
  return [{ key: '', name: `Alles aus ${GROUPS[group]}` }, ...sections(allExercises().filter(ex => fitsSide(ex, side)), group)].map(chip).join('');
}

// Knöpfe für die Muskeln
export function muscleChips(attribute, selected) {
  const chip = ([key, name]) => `<button class="${selected === key ? 'on' : ''}" ${attribute}="${key}">${esc(name)}</button>`;
  return Object.keys(MUSCLES).map(key => chip([key, muscleName(key)])).join('');
}

// Verschiebt nach vorn, worauf test zutrifft. Die Reihenfolge bleibt sonst gleich
const toFront = (list, test) => [...list.filter(test), ...list.filter(x => !test(x))];
// Favoriten zuerst, danach Übungen, deren Hauptgruppe die gewählte ist (sonst stünde Yoga vor Surf)
const sorted = (list, group) => toFront(group ? toFront(list, ex => kindOf(ex) === group) : list, ex => isFav(ex.id));
// Alle Sportarten, Favoriten zuerst
export const sportsFavFirst = () => toFront(allSports(), sport => isFavSport(sport.id));

// Gefilterte Übungen als Abschnitte: { note, parts: [{ name, list, sport }] }.
// q: Suchtext, muscle: Muskel oder 'fav', ids: nur diese Übungen, group und sub: Untergruppe und Unterkategorie,
// side: 'uni' nur einseitige, 'bi' nur beidseitige
export function findExercises({ q, muscle, ids, group, sub, side }) {
  const all = allExercises().filter(ex => fitsSide(ex, side));
  const groupSections = group ? sections(sorted(all, group), group) : [];
  const section = groupSections.find(x => x.key === sub);
  const inGroup = section ? section.list : sorted(all, group).filter(ex => !group || groupsOf(ex).includes(group));
  const matches = ex => !muscle || (muscle === 'fav' ? isFav(ex.id) : (ex.primary || []).includes(muscle));
  const selection = inGroup.filter(ex => matches(ex) && (!ids || ids.includes(ex.id)));

  if (q.trim()) return searchIn(selection, all, q);
  if (group && !section && !muscle) return { note: '', parts: groupSections };
  const favSports = !group && !side && (!muscle || muscle === 'fav') ? allSports().filter(sport => isFavSport(sport.id)) : [];
  if (muscle === 'fav') return { note: '', parts: [{ list: selection, sport: favSports }] };
  if (muscle && !group) return { note: '', parts: muscleSections(selection, muscle) };
  const favs = !group && !muscle ? get().favs.map(exById).filter(ex => ex && fitsSide(ex, side)) : [];
  if (!favs.length && !favSports.length) return { note: '', parts: [{ list: selection }] };
  return {
    note: '',
    parts: [
      { name: `Favoriten · ${favs.length + favSports.length}`, list: favs, sport: favSports },
      { name: 'Alle anderen', list: selection.filter(ex => !isFav(ex.id)) },
    ],
  };
}
// Übungen eines Muskels: erst Isolation, dann Übungen für mehrere Muskeln, dann Dehnen. Favoriten stehen vorn,
// danach die Übungen, die ihn an erster Stelle nennen
function muscleSections(list, muscle) {
  const inOrder = toFront(toFront(list, ex => ex.primary[0] === muscle), ex => isFav(ex.id));
  const kinds = [
    ['Isolation', isIsolation],
    ['Trainiert mehrere Muskeln', ex => !isIsolation(ex) && !ex.stretch],
    ['Dehnen und Yoga', ex => ex.stretch],
  ];
  const parts = kinds.map(([name, test]) => ({ name, list: inOrder.filter(test) })).filter(part => part.list.length);
  return parts.map(part => ({ ...part, name: `${part.name} · ${part.list.length}` }));
}
// Gesucht wird erst in der Auswahl. Findet sich dort nichts Genaues, in allen Übungen
function searchIn(selection, all, q) {
  const found = search(selection, q, isFav);
  if ((found.loose || !found.list.length) && selection.length < all.length) {
    const wide = search(all, q, isFav);
    if (wide.list.length && !wide.loose) return { note: 'In dieser Auswahl nichts gefunden, das sind Treffer aus allen Übungen.', parts: [{ list: wide.list }] };
  }
  return { note: found.note, parts: [{ list: found.list }] };
}

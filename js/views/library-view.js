// Reiter „Übungen“: alle Übungen und Sportarten zum Stöbern, Suchen und Merken
import { get, allExercises, exById, isExpert, isFav, isFavSport, toggleFav, toggleFavSport } from '../store.js';
import { MUSCLES } from '../exercises.js';
import { latinNames } from '../anatomy.js';
import { partsOf } from '../muscle-parts.js';
import { sportById } from '../sports.js';
import { esc, muscleName } from '../format.js';
import { $view, byId } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router, View } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast } from '../ui/notify.js';
import { starButton } from '../ui/parts.js';
import { kindOf, sportThumb, thumb } from '../ui/exercise-media.js';
import { findExercises, groupChips, kindDot, muscleChips, sideChips, sportsFavFirst, subChips } from '../ui/exercise-list.js';
import { redrawExercise } from '../dialogs/exercise-dialog.js';

const FAV = 'fav'; // Wert von muscle, wenn der Filter „Favoriten“ an ist
const SPORT = 'sport'; // Wert von group für die Sportarten
const MIN_SPORT_SEARCH = 3; // ab so vielen Zeichen zeigt die Suche auch Sportarten

// Abschnitt mit Überschrift
const section = (title, html) => `<h3 class="lib-h">${title}</h3>${html}`;
// Raster aus Karten
const grid = cards => `<div class="lib-grid">${cards}</div>`;

// Übungen und Sportarten zum Suchen und Stöbern
class LibraryView extends View {
  title = 'Übungen';
  #filter = { q: '', muscle: '', part: '', group: '', sub: '', side: '' }; // part: Fachname eines Muskelanteils, nur im Expertenmodus

  // Kleine Zeile neben dem Titel
  meta() {
    return `${allExercises().length} Übungen`;
  }
  // Sind nur Favoriten gewählt?
  get #onlyFavs() {
    return this.#filter.muscle === FAV;
  }

  // Gewählter Muskel, leer bei „Alle Muskeln“ und bei Favoriten
  get #muscle() {
    return this.#onlyFavs ? '' : this.#filter.muscle;
  }

  // Zeichnet Suche, Filter und Liste
  render() {
    const { q, group } = this.#filter;
    const isSport = group === SPORT;
    $view.innerHTML = `
    <label class="search"><span>Suche</span><input id="lib-q" type="search" placeholder="z. B. Brust Kurzhantel, ohne Geräte" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(q)}"></label>
    <button class="find-muscle" data-action="muscle-finder" data-m="${this.#muscle}">Nach Muskel suchen</button>
    <div class="chips groups">${this.#groupChipsHtml()}</div>
    <div class="chips subs">${this.#subChipsHtml()}</div>
    <div id="lib-list"></div>
    <button style="margin-top:14px;width:100%" data-action="${isSport ? 'new-sport' : 'new-custom'}">${isSport ? '+ Andere Sportart' : '+ Eigene Übung anlegen'}</button>`;
    const input = byId('lib-q');
    input.addEventListener('input', () => {
      this.#filter.q = input.value;
      this.#renderList();
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') input.blur();
    });
    this.#renderList();
  }

  // ------------------------------------------------------------ Filterleisten
  // „Sport“ steht zwischen den Untergruppen der Übungen, vor der Mobilität
  #groupChipsHtml() {
    const { group } = this.#filter;
    const sportChip = `<button class="${group === SPORT ? 'on' : ''}" data-action="lib-g" data-g="${SPORT}">${kindDot(SPORT)}Sport</button>`;
    return groupChips('data-action="lib-g" data-g', group, { colors: true }).replace(/(?=<button[^>]*data-g="mobility")/, sportChip) + sideChips('data-action="lib-side" data-side', this.#filter.side);
  }
  // Leiste mit Favoriten, Unterkategorien und Muskeln
  #subChipsHtml() {
    const { group, sub, muscle } = this.#filter;
    const chip = (key, label) => `<button class="${muscle === key ? 'on' : ''}" data-action="lib-m" data-m="${key}">${label}</button>`;
    const favs = chip(FAV, this.#favLabel());
    if (group === SPORT) return favs;
    if (group) return favs + subChips('data-action="lib-s" data-s', group, this.#onlyFavs ? null : sub, this.#filter.side);
    return chip('', 'Alle Muskeln') + favs + muscleChips('data-action="lib-m" data-m', muscle);
  }
  // Zahl am Favoriten-Knopf: unter „Alle“ Übungen und Sport zusammen, sonst nur, was die Auswahl zeigen kann
  #favLabel() {
    const { group } = this.#filter;
    const exercises = group === SPORT ? 0 : get().favs.filter(exById).length;
    const sports = group && group !== SPORT ? 0 : get().favSports.filter(sportById).length;
    return `★ Favoriten · ${exercises + sports}`;
  }
  // Wählt Kraft, Yoga, Surf …, leer = alle
  chooseGroup(group) {
    const keepFavs = this.#onlyFavs && group; // „Alle“ hebt auch den Filter „Favoriten“ auf
    const side = group && group !== SPORT ? this.#filter.side : ''; // „Alle“ hebt auch „Einseitig“ auf
    Object.assign(this.#filter, { group, side, sub: '', part: '', muscle: keepFavs ? FAV : '' });
    this.render();
  }
  // Zeigt nur einseitige ('uni') oder beidseitige ('bi') Übungen, leer = alle. Bei Sport gibt es das nicht
  chooseSide(side) {
    const x = $view.querySelector('.chips.groups').scrollLeft;
    this.#chooseInBar({ side, ...(this.#filter.group === SPORT && { group: '' }) });
    $view.querySelector('.chips.groups').scrollLeft = x;
  }
  // Wählt eine Unterkategorie, leer = alle
  chooseSub(sub) {
    this.#chooseInBar({ sub, muscle: '', part: '' });
  }
  // Nochmal auf „Favoriten“ getippt schaltet den Filter wieder aus
  chooseMuscle(muscle) {
    this.#chooseInBar({ sub: '', part: '', muscle: muscle === FAV && this.#onlyFavs ? '' : muscle });
  }
  // Wählt einen Anteil des Muskels, nochmal getippt wieder alle
  choosePart(part) {
    this.#filter.part = part === this.#filter.part ? '' : part;
    this.#renderList();
  }
  // Zeigt alle Übungen eines Muskels, auch von anderen Reitern und Fenstern aus
  openMuscle(muscle) {
    this.#filter = { q: '', muscle, part: '', group: '', sub: '', side: '' };
    modal.close();
    router.go('library');
    $view.querySelector('.chips.subs .on').scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  // Ändert den Filter, die Leiste bleibt an ihrer Stelle
  #chooseInBar(change) {
    const x = $view.querySelector('.chips.subs').scrollLeft; // Leiste nicht zurückspringen lassen
    Object.assign(this.#filter, change);
    this.render();
    $view.querySelector('.chips.subs').scrollLeft = x;
  }

  // ------------------------------------------------------------ Liste
  // Zeichnet nur die Liste, damit das Suchfeld den Fokus behält
  #renderList() {
    byId('lib-list').innerHTML = this.#filter.group === SPORT ? this.#sportListHtml() : this.#exerciseListHtml();
  }
  // Gefundene Übungen, nach Unterkategorien geordnet
  #exerciseListHtml() {
    const { q, group, muscle } = this.#filter;
    const { note, parts } = findExercises({ ...this.#filter, ids: this.#part?.ids });
    const searchesSport = q.trim().length >= MIN_SPORT_SEARCH && !group && !this.#filter.side && (!muscle || this.#onlyFavs);
    const sports = searchesSport ? this.#sportGrid(this.#findSports()) : '';
    const partHtml = part => `${part.name ? `<h3 class="lib-h">${esc(part.name)}</h3>` : ''}${grid(part.list.map(this.#exerciseCard).join('') + (part.sport || []).map(this.#sportCard).join(''))}`;
    const isEmpty = !parts.some(part => part.list.length || part.sport?.length);
    const emptyText = this.#onlyFavs && !q.trim() ? 'Noch keine Favoriten. Tippe auf den Stern bei einer Übung oder Sportart.' : 'Keine Übung gefunden.';
    return [
      this.#muscle && !q.trim() && this.#muscleHeadHtml(),
      sports && section('Sport', sports) + section('Übungen', ''),
      note && `<p class="muted small">${note}</p>`,
      ...parts.map(partHtml),
      isEmpty ? `<p class="empty">${emptyText}</p>` : '',
    ].join('');
  }
  // Gewählter Muskelanteil. Im Normalmodus gibt es keinen
  get #part() {
    return isExpert() ? partsOf(this.#muscle).find(({ latin }) => latin === this.#filter.part) : undefined;
  }
  // Name des Muskels über seinen Übungen, im Expertenmodus mit Fachnamen und Anteilen
  #muscleHeadHtml() {
    const name = `<h2>${esc(MUSCLES[this.#muscle])}</h2>`;
    if (!isExpert()) return `<div class="mus-head">${name}</div>`;
    const part = this.#part;
    const chip = ({ name: label, latin }) => `<button class="${latin === part?.latin ? 'on' : ''}" aria-pressed="${latin === part?.latin}" data-action="lib-part" data-part="${esc(latin)}">${esc(label)}</button>`;
    const chips = partsOf(this.#muscle).map(chip).join('');
    return `<div class="mus-head">${name}<p class="muted small"><i>${esc(part?.latin || latinNames(this.#muscle))}</i></p>
      ${chips && `<div class="pick-row" role="group" aria-label="Muskelanteile">${chips}</div>`}${part ? `<p class="small">${esc(part.why)}</p>` : ''}</div>`;
  }
  // Liste der Sportarten
  #sportListHtml() {
    const isSearch = !!this.#filter.q.trim();
    const found = this.#findSports();
    const favs = found.filter(sport => isFavSport(sport.id));
    const split = favs.length && !this.#onlyFavs && !isSearch;
    const list = split
      ? section(`Favoriten · ${favs.length}`, this.#sportGrid(favs)) + section('Alle anderen', this.#sportGrid(found.slice(favs.length)))
      : this.#sportGrid(found);
    const emptyText = this.#onlyFavs && !isSearch ? 'Noch kein Sport in den Favoriten. Tippe auf den Stern bei einer Sportart.' : 'Keine Sportart gefunden.';
    return `<p class="muted small">Tippe auf einen Sport und wähle den Tag. Er zählt im Balance-Check mit, und der Coach plant den Ausgleich dazu.</p>${list || `<p class="empty">${emptyText}</p>`}`;
  }
  // Sportarten passend zu Suche und Filter
  #findSports() {
    const text = this.#filter.q.trim().toLowerCase();
    const matches = sport => `${sport.name} ${sport.also} sport`.toLowerCase().includes(text);
    return sportsFavFirst().filter(sport => (!this.#onlyFavs || isFavSport(sport.id)) && matches(sport));
  }
  // Raster der Sportarten
  #sportGrid(sports) {
    return sports.length ? grid(sports.map(this.#sportCard).join('')) : '';
  }
  #exerciseCard = ex => `
      <div class="lib-item" data-kind="${kindOf(ex)}" data-action="detail" data-id="${ex.id}">
        <img src="${thumb(ex)}" loading="lazy" alt="">
        <div class="foot">
          <div class="t">${esc(ex.name)}</div>
          <div class="s">${(ex.primary || []).map(muscleName).join(', ')}</div>
          ${starButton('fav', ex.id, isFav(ex.id), 'Favorit')}
          <button class="add-btn" data-action="add-from-detail" data-id="${ex.id}" aria-label="${esc(ex.name)} zu einem Tag hinzufügen">+</button>
        </div>
      </div>`;
  #sportCard = sport => {
    const mostLoaded = Object.entries(sport.load).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return `
      <div class="lib-item sport-item" data-kind="sport" data-action="sport-day" data-id="${sport.id}">
        <img src="${sportThumb(sport.id)}" loading="lazy" alt="">
        <div class="foot">
          <div class="t">${esc(sport.name)}</div>
          <div class="s">${sport.passive ? 'Erholung' : mostLoaded.map(([muscle]) => esc(muscleName(muscle))).join(', ')}</div>
          ${starButton('fav-sport', sport.id, isFavSport(sport.id), `${sport.name} als Favorit`)}
          <button class="add-btn" aria-label="${esc(sport.name)} zu einem Tag hinzufügen">+</button>
        </div>
      </div>`;
  };

  // ------------------------------------------------------------ Favoriten
  // Nach dem Tippen auf einen Stern: Er ändert sich an Ort und Stelle, ohne die Liste neu zu sortieren (sonst springt die
  // Seite). Er steht evtl. in mehreren Abschnitten. Nur im Filter „Favoriten“ fällt die Karte gleich weg.
  showFavorite(action, id, on) {
    if (this.#onlyFavs || router.tab !== 'library') return router.renderInPlace();
    for (const star of $view.querySelectorAll(`.fav-btn[data-action="${action}"][data-id="${CSS.escape(id)}"]`)) {
      star.classList.toggle('on', on);
      star.textContent = on ? '★' : '☆';
      star.setAttribute('aria-pressed', on);
    }
    $view.querySelector('[data-m="fav"]').textContent = this.#favLabel();
  }
}

export const libraryView = new LibraryView();

// Hinweis nach dem Tippen auf einen Stern
const favoriteToast = on => toast(on ? 'Zu Favoriten hinzugefügt' : 'Aus Favoriten entfernt');

actions.register({
  'lib-g': data => libraryView.chooseGroup(data.g),
  'lib-side': data => libraryView.chooseSide(data.side),
  'lib-m': data => libraryView.chooseMuscle(data.m),
  'lib-s': data => libraryView.chooseSub(data.s),
  'lib-part': data => libraryView.choosePart(data.part),
  'muscle-list': data => libraryView.openMuscle(data.m),
  fav: ({ id, detail }) => {
    toggleFav(id);
    if (detail && modal.isOpen) redrawExercise(id); // Stern auf der Übungsseite
    else libraryView.showFavorite('fav', id, isFav(id));
    favoriteToast(isFav(id));
  },
  'fav-sport': ({ id }) => {
    toggleFavSport(id);
    libraryView.showFavorite('fav-sport', id, isFavSport(id));
    favoriteToast(isFavSport(id));
  },
});

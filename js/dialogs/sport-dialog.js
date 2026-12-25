// Sport neben dem Krafttraining eintragen, ändern und eigene Sportarten anlegen
import { get, update, allWeeks, isFavSport } from '../store.js';
import { weekDays, dayDate, fold } from '../weeks.js';
import { dayName } from '../dates.js';
import { cleanSport, uid } from '../validate.js';
import { LEVELS, findSport, newSport, sportById, sportName } from '../sports.js';
import { MUSCLES } from '../exercises.js';
import { toggleSportDone } from '../log.js';
import { esc, muscleName } from '../format.js';
import { valueOf } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast } from '../ui/notify.js';
import { STAR } from '../ui/parts.js';
import { shortDate } from '../ui/week-texts.js';
import { sportThumb } from '../ui/exercise-media.js';
import { sportsFavFirst } from '../ui/exercise-list.js';
import { openDayPicker } from './day-picker.js';
import { removeFromDay } from './plan-item.js';

// Sportart für einen Tag wählen
function openSportPicker(dayKey) {
  const button = sport => `<button data-action="pick-sport" data-day="${dayKey}" data-id="${sport.id}"><img class="thumb" src="${sportThumb(sport.id)}" alt="" loading="lazy">${esc(sport.name)}${isFavSport(sport.id) ? ' ' + STAR : ''}<span class="chev" style="margin-left:auto">›</span></button>`;
  modal.open(`Sport am ${dayName(dayKey)}`, `<p class="muted small">Sport zählt im Balance-Check mit, und der Coach plant den Ausgleich dazu.</p>
    <div class="btn-list">${sportsFavFirst().map(button).join('')}</div>
    <button style="width:100%;margin-top:10px" data-action="new-sport" data-day="${dayKey}">+ Andere Sportart</button>`);
}

// Dauer und Anstrengung. itemUid: Eintrag, der schon im Plan steht, sonst ein neuer mit der Sportart sportId
function openSportEditor(dayKey, sportId, itemUid) {
  const entry = weekDays()[dayKey].sport.find(x => x.uid === itemUid) || newSport(sportId);
  const sport = sportById(entry.id);
  const level = ([value, label]) => `<option value="${value}" ${Number(value) === entry.level ? 'selected' : ''}>${label}</option>`;
  modal.open(sportName(entry.id), `<img class="sport-pic" src="${sportThumb(entry.id)}" alt="">
    <p class="muted small">${dayName(dayKey)}, ${shortDate(dayDate(dayKey))}</p>
    <label class="f"><span>Dauer (Minuten)</span><input id="sp-min" inputmode="numeric" autocomplete="off" value="${entry.min}"></label>
    <label class="f"><span>Wie anstrengend?</span><select id="sp-level">${Object.entries(LEVELS).map(level).join('')}</select></label>
    ${sport?.why ? `<p class="note">${esc(sport.why)}</p>` : ''}
    <button class="primary big" style="margin-top:12px" data-action="save-sport" data-day="${dayKey}" data-id="${entry.id}" data-uid="${itemUid || ''}">Speichern</button>
    ${itemUid ? `<div class="btn-row"><button class="danger" data-action="del-sport" data-day="${dayKey}" data-uid="${itemUid}">Aus dem Plan entfernen</button></div>` : ''}
    ${sport?.custom ? `<button class="ghost small danger" data-action="del-own-sport" data-id="${entry.id}">Sportart ganz löschen</button>` : ''}`);
}
// Trägt Sport ein oder ändert den Eintrag. Ohne uid ist er neu
function saveSport({ day, id, uid: itemUid }) {
  const entry = cleanSport({ uid: itemUid || uid(), id, min: valueOf('sp-min'), level: Number(valueOf('sp-level')) });
  update(() => {
    const { sport } = weekDays()[day];
    const index = sport.findIndex(x => x.uid === itemUid);
    if (index >= 0) sport[index] = entry;
    else sport.push(entry);
  });
  fold([day], false);
  modal.close();
  router.render();
  toast(`${sportName(id)} · ${dayName(day)}`);
}

// ---------------------------------------------------------------- Eigene Sportart
// Fenster für eine eigene Sportart
function openNewSport(dayKey = '') {
  const checkbox = key => `<label><input type="checkbox" value="${key}"><span>${esc(muscleName(key))}</span></label>`;
  modal.open('Andere Sportart', `<label class="f"><span>Name</span><input id="sp-name" maxlength="60" placeholder="z. B. Einrad"></label>
    <span class="label">Welche Muskeln werden müde?</span>
    <div class="muscle-pick">${Object.keys(MUSCLES).map(checkbox).join('')}</div>
    <button class="primary big" style="margin-top:14px" data-action="save-own-sport" data-day="${dayKey}">Weiter</button>`);
}
// Speichert die eigene Sportart. Gibt es sie schon, wird die vorhandene genommen
function saveOwnSport(dayKey) {
  const name = valueOf('sp-name').trim();
  if (!name) return toast('Name fehlt');
  const known = findSport(name);
  const id = known?.id || 's_' + uid();
  if (!known) {
    const muscles = [...document.querySelectorAll('.muscle-pick input:checked')].map(input => input.value);
    update(s => s.sports.push({ id, name, muscles }));
  }
  if (dayKey) openSportEditor(dayKey, id);
  else openDayPicker('sport', id);
}
// Löscht eine eigene Sportart samt ihren Einträgen im Plan
function deleteOwnSport(id) {
  if (!confirm('Sportart löschen? Sie verschwindet auch aus dem Plan.')) return;
  update(s => {
    s.sports = s.sports.filter(x => x.id !== id);
    s.favSports = s.favSports.filter(x => x !== id);
    for (const day of allWeeks().flatMap(Object.values)) day.sport = day.sport.filter(x => x.id !== id);
  });
  modal.close();
  router.render();
}

actions.register({
  'add-sport': data => openSportPicker(data.day),
  'sport-day': data => openDayPicker('sport', data.id),
  'pick-sport': data => openSportEditor(data.day, data.id),
  'edit-sport': data => openSportEditor(data.day, null, data.uid),
  'save-sport': saveSport,
  'del-sport': data => {
    modal.close();
    removeFromDay(data.day, 'sport', data.uid);
  },
  'new-sport': data => openNewSport(data.day),
  'save-own-sport': data => saveOwnSport(data.day),
  'del-own-sport': data => deleteOwnSport(data.id),
  'sport-done': data => {
    const entry = get().days[data.day].sport.find(x => x.uid === data.uid);
    if (!entry) return;
    toggleSportDone(entry);
    router.renderInPlace();
  },
});

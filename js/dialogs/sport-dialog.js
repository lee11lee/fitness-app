// Sport neben dem Krafttraining eintragen, ändern und eigene Sportarten anlegen
import { update, allWeeks, isFavSport } from '../store.js';
import { weekDays, dayDate, fold, plannedDay } from '../weeks.js';
import { dayName } from '../dates.js';
import { cleanSport, uid } from '../validate.js';
import { LEVELS, findSport, isPassive, newSport, sportById, sportName } from '../sports.js';
import { MUSCLES } from '../exercises.js';
import { loggedSport, logSport, sportDone, toggleSportDone, unlogSport } from '../log.js';
import { dateDe, esc, muscleName } from '../format.js';
import { byId, valueOf } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast } from '../ui/notify.js';
import { starButton } from '../ui/parts.js';
import { shortDate } from '../ui/week-texts.js';
import { sportThumb } from '../ui/exercise-media.js';
import { findSports, sportSections, sportsFavFirst } from '../ui/exercise-list.js';
import { openDayPicker } from './day-picker.js';
import { removeFromDay } from './plan-item.js';

// Wohin der Sport kommt, als Attribute für die Knöpfe: Tag im Plan (day) oder Datum im Verlauf (date)
const targetAttrs = ({ day, date }) => (date ? `data-date="${date}"` : `data-day="${day || ''}"`);

// Sportart für einen Tag im Plan oder zum Nachtragen wählen. target: { day } oder { date }
function openSportPicker(target) {
  const attrs = targetAttrs(target);
  const note = target.date ? 'Was hast du gemacht? Danach gibst du Dauer und Anstrengung an.' : 'Sport zählt im Balance-Check mit, und der Coach plant den Ausgleich dazu.';
  modal.open(`Sport am ${target.date ? dateDe(target.date) : dayName(target.day)}`, `<p class="muted small">${note}</p>
    <label class="search"><span>Suche</span><input id="sport-q" type="search" placeholder="z. B. Schnorcheln" autocomplete="off" autocorrect="off" spellcheck="false"></label>
    <div id="sport-list"></div>
    <button style="width:100%;margin-top:10px" data-action="new-sport" ${attrs}>+ Andere Sportart</button>`);
  const showList = () => { byId('sport-list').innerHTML = pickerListHtml(attrs, valueOf('sport-q')); };
  byId('sport-q').addEventListener('input', showList);
  showList();
}
// Favoriten, darunter alle anderen von A bis Z. Beim Suchen nur die Treffer
function pickerListHtml(attrs, q) {
  const row = sport => `<div class="ex-row sport-pick" data-action="pick-sport" ${attrs} data-id="${sport.id}"><img src="${sportThumb(sport.id)}" alt="" loading="lazy">
      <div class="grow name">${esc(sport.name)}</div>${starButton('fav-sport', sport.id, isFavSport(sport.id), `${sport.name} als Favorit`)}</div>`;
  const section = ({ name, list }) => `${name ? `<h3 class="lib-h">${name}</h3>` : ''}${list.map(row).join('')}`;
  return sportSections(findSports(sportsFavFirst(), q), !!q.trim()).map(section).join('') || '<p class="empty">Keine Sportart gefunden.</p>';
}

// Fenster für Dauer und Anstrengung. when: Tag als Text, buttons: Knöpfe darunter
function openEditor(entry, when, buttons) {
  const sport = sportById(entry.id);
  const level = ([value, label]) => `<option value="${value}" ${Number(value) === entry.level ? 'selected' : ''}>${label}</option>`;
  modal.open(sportName(entry.id), `<img class="sport-pic" src="${sportThumb(entry.id)}" alt="">
    <p class="muted small">${when}</p>
    <label class="f"><span>Dauer (Minuten)</span><input id="sp-min" inputmode="numeric" autocomplete="off" value="${entry.min}"></label>
    ${sport?.passive ? '' : `<label class="f"><span>Wie anstrengend?</span><select id="sp-level">${Object.entries(LEVELS).map(level).join('')}</select></label>`}
    ${sport?.why ? `<p class="note">${esc(sport.why)}</p>` : ''}
    ${buttons}
    ${sport?.custom ? `<button class="ghost small danger" data-action="del-own-sport" data-id="${entry.id}">Sportart ganz löschen</button>` : ''}`);
}
// Sport im Plan. itemUid: Eintrag, der schon dort steht, sonst ein neuer mit der Sportart sportId
function openSportEditor(dayKey, sportId, itemUid) {
  const entry = weekDays()[dayKey].sport.find(x => x.uid === itemUid) || newSport(sportId);
  openEditor(entry, `${dayName(dayKey)}, ${shortDate(dayDate(dayKey))}`, `<button class="primary big" style="margin-top:12px" data-action="save-sport" data-day="${dayKey}" data-id="${entry.id}" data-uid="${itemUid || ''}">Speichern</button>
    ${itemUid ? `<div class="btn-row"><button class="danger" data-action="del-sport" data-day="${dayKey}" data-uid="${itemUid}">Aus dem Plan entfernen</button></div>` : ''}`);
}
// Erledigter Sport im Verlauf. itemUid: vorhandener Eintrag. Ein neuer übernimmt, was an dem Tag geplant war, damit nichts doppelt steht
function openLogEditor(date, sportId, itemUid) {
  const logged = loggedSport(itemUid, date);
  const entry = logged || plannedDay(date)?.sport.find(x => x.id === sportId && !sportDone(x, date)) || newSport(sportId);
  const target = `data-date="${date}" data-id="${entry.id}" data-uid="${entry.uid}"`;
  openEditor(entry, dateDe(date), `<button class="primary big" style="margin-top:12px" data-action="save-log-sport" ${target}>Speichern</button>
    ${logged ? `<div class="btn-row"><button class="danger" data-action="del-log-sport" ${target}>Aus dem Verlauf entfernen</button></div>` : ''}`);
}
// Eintrag mit den Werten aus dem Fenster
const entryFromForm = (id, itemUid) => cleanSport({ uid: itemUid || uid(), id, min: valueOf('sp-min'), level: isPassive(id) ? 2 : Number(valueOf('sp-level')) });

// Trägt Sport in den Plan ein oder ändert den Eintrag. Ohne uid ist er neu. Ist er schon abgehakt, ändert sich der Verlauf mit
function saveSport({ day, id, uid: itemUid }) {
  const entry = entryFromForm(id, itemUid);
  update(() => {
    const { sport } = weekDays()[day];
    const index = sport.findIndex(x => x.uid === itemUid);
    if (index >= 0) sport[index] = entry;
    else sport.push(entry);
  });
  if (sportDone(entry, dayDate(day))) logSport(entry, dayDate(day));
  fold([day], false);
  modal.close();
  router.render();
  toast(`${sportName(id)} · ${dayName(day)}`);
}

// Speichert erledigten Sport im Verlauf, der Plan bleibt
function saveLogSport({ date, id, uid: itemUid }) {
  logSport(entryFromForm(id, itemUid), date);
  modal.close();
  router.render();
  toast(`${sportName(id)} · ${dateDe(date)}`);
}

// ---------------------------------------------------------------- Eigene Sportart
// Fenster für eine eigene Sportart. target: { day }, { date } oder leer
function openNewSport(target) {
  const checkbox = key => `<label><input type="checkbox" value="${key}"><span>${esc(muscleName(key))}</span></label>`;
  modal.open('Andere Sportart', `<label class="f"><span>Name</span><input id="sp-name" maxlength="60" placeholder="z. B. Einrad"></label>
    <span class="label">Welche Muskeln werden müde?</span>
    <div class="muscle-pick">${Object.keys(MUSCLES).map(checkbox).join('')}</div>
    <button class="primary big" style="margin-top:14px" data-action="save-own-sport" ${targetAttrs(target)}>Weiter</button>`);
}
// Speichert die eigene Sportart. Gibt es sie schon, wird die vorhandene genommen
function saveOwnSport({ day, date }) {
  const name = valueOf('sp-name').trim();
  if (!name) return toast('Name fehlt');
  const known = findSport(name);
  const id = known?.id || 's_' + uid();
  if (!known) {
    const muscles = [...document.querySelectorAll('.muscle-pick input:checked')].map(input => input.value);
    update(s => s.sports.push({ id, name, muscles }));
  }
  if (date) openLogEditor(date, id);
  else if (day) openSportEditor(day, id);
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
  'add-sport': openSportPicker,
  'sport-day': data => openDayPicker('sport', data.id),
  'log-sport': openSportPicker,
  'pick-sport': data => (data.date ? openLogEditor(data.date, data.id) : openSportEditor(data.day, data.id)),
  'edit-sport': data => openSportEditor(data.day, null, data.uid),
  'edit-log-sport': data => openLogEditor(data.date, null, data.uid),
  'save-sport': saveSport,
  'save-log-sport': saveLogSport,
  'del-log-sport': data => {
    unlogSport(data, data.date);
    modal.close();
    router.render();
  },
  'del-sport': data => {
    modal.close();
    removeFromDay(data.day, 'sport', data.uid);
  },
  'new-sport': openNewSport,
  'save-own-sport': saveOwnSport,
  'del-own-sport': data => deleteOwnSport(data.id),
  'sport-done': data => {
    const entry = plannedDay(data.date)?.sport.find(x => x.uid === data.uid);
    if (!entry) return;
    if (sportDone(entry, data.date) && !confirm(`${sportName(entry.id)}: Haken wirklich wegnehmen? Der Sport verschwindet aus dem Verlauf.`)) return;
    toggleSportDone(entry, data.date);
    router.renderInPlace();
  },
});

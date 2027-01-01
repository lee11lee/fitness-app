// Eine Übung im Plan: eintragen, bearbeiten, tauschen und wieder herausnehmen
import { update, get, exById, newItem, isFav, isExpert } from '../store.js';
import { weekDays, weekStart, fold, keepPreview, previewWeek, settleWeek, shownDays } from '../weeks.js';
import { dayName } from '../dates.js';
import { lastLog } from '../log.js';
import { mainItems, partner } from '../today.js';
import { uid } from '../validate.js';
import { alternatives } from '../alternatives.js';
import { canGoal, goalValues, goalWeight, DEFAULT_GOAL } from '../goals.js';
import { equal } from '../traits.js';
import { suggestion } from '../progress.js';
import { warmSets } from '../warmup.js';
import { sportName } from '../sports.js';
import { MUSCLES } from '../exercises.js';
import { esc, fmt, decimal, dateDe, raiseTxt, repsUnit, weightTxt } from '../format.js';
import { findExercises, groupChips, muscleChips, sideChips, sportsFor, subChips } from '../ui/exercise-list.js';
import { byId, valueOf } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast, undoToast } from '../ui/notify.js';
import { STAR } from '../ui/parts.js';
import { sportThumb, thumb } from '../ui/exercise-media.js';
import { openDayPicker } from './day-picker.js';

// Übung in der gezeigten Woche
const itemOf = (dayKey, itemUid) => weekDays()[dayKey].items.find(it => it.uid === itemUid);
// Ganze Zahl aus einem Feld, begrenzt auf min bis max
const clampInt = (text, min, max, fallback) => Math.min(max, Math.max(min, parseInt(text) || fallback));

// ---------------------------------------------------------------- Bearbeiten
const MAX_WARM_SETS = 4;

// Fenster zum Bearbeiten einer Übung
function openItemEditor(dayKey, itemUid) {
  const day = weekDays()[dayKey];
  const { items } = day;
  const index = items.findIndex(x => x.uid === itemUid);
  const it = items[index];
  const ex = exById(it.exId);
  const last = lastLog(it.exId);
  const raise = suggestion(it, day.goal);
  modal.open(ex.name, `
    <div class="row"><img class="thumb" src="${thumb(ex)}"><span class="label dim" style="margin:0">${esc(ex.equipment || '')}</span>
    <span class="grow"></span><button data-action="detail" data-id="${ex.id}">Anleitung</button></div>
    <div class="inputs" style="grid-template-columns:1fr 1fr">
      <label class="f"><span>Sätze</span><input id="f-sets" type="number" inputmode="numeric" min="1" max="30" value="${esc(it.sets)}"></label>
      <label class="f"><span>Wiederholungen</span><input id="f-reps" value="${esc(it.reps)}"></label>
      <label class="f"><span>Gewicht (kg, 0 = Körpergewicht)</span><input id="f-weight" inputmode="decimal" autocomplete="off" value="${fmt(Number(it.weight))}"></label>
      <label class="f"><span>Pause (Sek.)</span><input id="f-rest" type="number" inputmode="numeric" step="15" value="${esc(it.rest)}"></label>
    </div>
    ${raise ? `<div class="last-time"><span class="grow">Letztes Mal alles geschafft. Nächster Schritt: <b class="up">${esc(raiseTxt(raise))}</b></span><button data-action="up-form" data-w="${raise.weight || ''}" data-r="${esc(raise.reps || '')}">Eintragen</button></div>` : ''}
    ${last ? `<p class="muted small">Zuletzt: ${esc(last.reps)} ${esc(last.unit || repsUnit(it.reps))} mit ${weightTxt(last.weight)} am ${dateDe(last.date)}</p>` : ''}
    ${isExpert() ? expertFields(items, index) : ''}
    <label class="f"><span>Notiz</span><input id="f-note" value="${esc(it.note)}" placeholder="z. B. Tempo 3-1-1, Sitzhöhe 4"></label>
    <button class="primary big" style="margin-top:12px" data-action="save-item" data-day="${dayKey}" data-uid="${itemUid}">Speichern</button>
    <div class="btn-row">
      <button data-action="swap-item" data-day="${dayKey}" data-uid="${itemUid}">Tauschen</button>
      <button class="danger" data-action="del-item" data-day="${dayKey}" data-uid="${itemUid}">Entfernen</button>
    </div>`);
}
// Felder, die es nur im Expertenmodus gibt: Aufwärmsätze und Supersatz
const expertFields = (items, index) => `<label class="f"><span>Aufwärmsätze davor (zählen nicht mit)</span><select id="f-warm">${warmSetOptions(items[index])}</select></label>
    ${supersetToggle(items, index)}`;
// „keine“, „1 · 20 kg“, „2 · 20 kg, 35 kg“ …
function warmSetOptions(it) {
  const setText = ({ weight, reps }) => {
    if (weight) return `${fmt(weight)} kg`;
    return Number(it.weight) ? 'ohne Gewicht' : reps;
  };
  const label = n => (n ? `${n} · ${warmSets({ ...it, warm: n }).map(setText).join(', ')}` : 'keine');
  const option = (_, n) => `<option value="${n}" ${n === (it.warm || 0) ? 'selected' : ''}>${label(n)}</option>`;
  return Array.from({ length: MAX_WARM_SETS + 1 }, option).join('');
}
// Supersatz mit dem jetzigen Partner, sonst mit der nächsten Übung, bei der letzten mit der davor
function supersetToggle(items, index) {
  const current = partner(items, index);
  const mate = items[current] || items[index + 1] || items[index - 1];
  if (!mate) return '';
  return `<label class="toggle"><input type="checkbox" id="f-ss" data-mate="${mate.uid}" ${current >= 0 ? 'checked' : ''}> Supersatz: im Wechsel mit ${esc(exById(mate.exId)?.name || 'Übung')}</label>`;
}
// Speichert die Eingaben aus dem Fenster
function saveItem({ day, uid: itemUid }) {
  update(() => {
    const { items } = weekDays()[day];
    const it = itemOf(day, itemUid);
    const sets = clampInt(valueOf('f-sets'), 1, 30, 1);
    if (sets !== Number(it.sets)) delete it.ease; // selbst gewählt: bleibt auch nach den Einstiegswochen
    Object.assign(it, {
      sets,
      reps: valueOf('f-reps') || '10',
      weight: decimal(valueOf('f-weight')),
      rest: clampInt(valueOf('f-rest'), 0, 3600, 0),
      note: valueOf('f-note'),
      warm: byId('f-warm') ? Number(valueOf('f-warm')) : it.warm, // im Normalmodus bleibt der alte Wert
    });
    const superset = byId('f-ss');
    const wasPaired = partner(items, items.indexOf(it)) >= 0;
    if (!superset || superset.checked === wasPaired) return;
    if (superset.checked) it.ss = itemOf(day, superset.dataset.mate).ss = uid();
    else delete it.ss;
  });
  modal.close();
  router.render();
}

// ---------------------------------------------------------------- Eintragen und tauschen
// Übung im Plan tauschen. Gleichwertiger Ersatz behält Sätze, Wiederholungen und Pause des Ziels.
function swapItem(day, it, exId) {
  const fresh = newItem(exId);
  const old = exById(it.exId);
  const keepGoal = day.goal && old && equal(old, exById(exId)) && repsUnit(it.reps) === repsUnit(fresh.reps);
  const { sets, rest, warm } = it;
  const perSide = / pro \S+/; // „8 pro Seite“ gehört zur Übung, die Zahl zum Ziel
  const reps = it.reps.replace(perSide, '') + (perSide.exec(fresh.reps)?.[0] || '');
  Object.assign(it, fresh, { uid: it.uid, swap: undefined, plain: undefined }, keepGoal && { sets, reps, rest, warm });
  if (keepGoal) it.weight = goalWeight(it, day.goal, fresh);
}
// Wiederholungen und Pause für einen gleichwertigen Ersatz an einem Tag mit Ziel, sonst undefined
export function goalSetsFor(dayKey, itemUid, exId) {
  const day = get().days[dayKey];
  const it = { ...day.items.find(x => x.uid === itemUid) };
  if (!day.goal || !it.exId || !equal(exById(it.exId), exById(exId))) return undefined;
  swapItem(day, it, exId);
  return { reps: it.reps, rest: it.rest };
}
// Trägt eine Übung an einem Tag ein, ohne start in der angesehenen Woche. Liefert ihre uid.
// values: Sätze, Wiederholungen, Gewicht und Pause, wenn sie schon feststehen (Vorschlag des Coachs)
export function addToDay(dayKey, exId, values, start = weekStart()) {
  keepPreview(start);
  fold([dayKey], false, start); // sonst sähe man die neue Übung nicht
  const it = { ...newItem(exId), ...values };
  update(() => {
    const day = weekDays(start)[dayKey];
    if (!mainItems(day).length) day.goal = canGoal({ items: [it] }) ? DEFAULT_GOAL : undefined;
    day.items.push(it);
    // Bei Hypertrophie passt die Empfehlung der Übung
    if (!values && day.goal && day.goal !== DEFAULT_GOAL) {
      const usual = { ...it };
      Object.assign(it, goalValues(day.items, day.goal).at(-1));
      it.weight = goalWeight(it, day.goal, usual);
    }
    if (day.title === 'Ruhetag') day.title = 'Training';
  });
  return it.uid;
}

// Nimmt eine Übung ('items') oder einen Sport ('sport') von einem Tag, mit „Rückgängig“
export function removeFromDay(dayKey, listName, itemUid) {
  const start = weekStart();
  const day = weekDays()[dayKey];
  const { title } = day;
  const settle = previewWeek(start) ? () => {} : () => settleWeek(start); // eine Vorschau füllt das Programm weiter
  const index = day[listName].findIndex(x => x.uid === itemUid);
  if (index < 0) return router.render();
  const removed = day[listName][index];
  update(() => {
    day[listName].splice(index, 1);
    if (listName === 'items' && !day.items.length) day.title = 'Ruhetag';
  });
  settle();
  router.renderInPlace();
  const name = listName === 'sport' ? sportName(removed.id) : exById(removed.exId)?.name || 'Übung';
  undoToast(`${name} entfernt`, () => {
    const now = weekDays(start)[dayKey]; // der Plan kann inzwischen ein anderer sein
    update(() => {
      if (!now[listName].some(x => x.uid === removed.uid)) now[listName].splice(index, 0, removed);
      if (now.title === 'Ruhetag') now.title = title;
    });
    settle();
    router.renderInPlace();
  });
}

// ---------------------------------------------------------------- Auswahlliste
const pickerFilter = { group: '', sub: '', muscle: '', side: '' }; // bleibt für das nächste Mal erhalten

// swapUid: diese Übung ersetzen statt eine neue einzutragen
function openPicker(dayKey, swapUid) {
  if (swapUid) pickerFilter.muscle = pickerFilter.side = ''; // sonst fehlten die Vorschläge zum Tauschen
  const swapped = swapUid && itemOf(dayKey, swapUid)?.exId;
  const inPlan = weekDays()[dayKey].items.map(it => it.exId);
  const picker = { dayKey, swapUid, swapped: swapped && exById(swapped), fits: swapped && alternatives(swapped, inPlan) };
  modal.open(swapUid ? 'Übung tauschen' : 'Übung hinzufügen', `
    <label class="search"><span>Suche</span><input id="pick-q" type="search" placeholder="Name, Muskel oder Gerät" autocomplete="off" autocorrect="off" spellcheck="false"></label>
    <div class="chips groups" id="pick-groups"></div>
    <div class="chips subs" id="pick-subs"></div>
    <button style="width:100%" data-action="new-custom" data-day="${dayKey}">+ Eigene Übung anlegen</button>
    ${swapUid ? '' : `<button style="width:100%;margin-top:6px" data-action="add-sport" data-day="${dayKey}">+ Sport eintragen (Bouldern, Schwimmen …)</button>`}
    <div id="pick-list" style="margin-top:8px"></div>`);
  const showList = () => { byId('pick-list').innerHTML = pickerListHtml(picker); };
  const showChips = () => {
    const { group, sub, muscle, side } = pickerFilter;
    byId('pick-groups').innerHTML = groupChips('data-pick-group', group) + sideChips('data-pick-side', side);
    const allMuscles = `<button class="${muscle ? '' : 'on'}" data-pick-muscle="">Alle Muskeln</button>`;
    byId('pick-subs').innerHTML = group ? subChips('data-pick-sub', group, sub, side) : allMuscles + muscleChips('data-pick-muscle', muscle);
  };
  byId('pick-q').addEventListener('input', showList);
  byId('pick-groups').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    const { pickGroup, pickSide } = button.dataset;
    Object.assign(pickerFilter, pickGroup === undefined ? { side: pickSide } : { group: pickGroup, sub: '', muscle: '', ...(!pickGroup && { side: '' }) });
    const bar = e.currentTarget;
    const x = bar.scrollLeft;
    showChips();
    bar.scrollLeft = x;
    showList();
  });
  byId('pick-subs').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    const { pickSub = '', pickMuscle = '' } = button.dataset; // die Leiste zeigt Unterkategorien oder Muskeln
    Object.assign(pickerFilter, { sub: pickSub, muscle: pickMuscle });
    const bar = e.currentTarget;
    const x = bar.scrollLeft; // Leiste nicht zurückspringen lassen
    showChips();
    bar.scrollLeft = x;
    showList();
  });
  showChips();
  byId('pick-subs').querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  showList();
}
// Trefferliste beim Hinzufügen oder Tauschen
function pickerListHtml({ dayKey, swapUid, swapped, fits }) {
  const q = valueOf('pick-q');
  const { note, parts, isWeak } = findExercises({ q, ...pickerFilter });
  const sports = swapUid ? [] : sportsFor(q, isWeak); // tauschen lässt sich eine Übung nur gegen eine Übung
  if (fits && !q.trim() && !pickerFilter.group && !pickerFilter.muscle && !pickerFilter.side) { // beim Tauschen passende Übungen zuerst
    const matching = [
      { name: `Passt als Ersatz für ${swapped.name}`, list: fits.fits },
      { name: 'Passt auch, braucht andere Geräte', list: fits.others },
    ];
    parts.unshift(...matching.filter(part => part.list.length), { name: 'Alle Übungen', list: [] });
  }
  const isOtherMove = ex => [...fits.fits, ...fits.others].includes(ex) && !equal(swapped, ex);
  const swapInfo = ex => (fits ? `<br>${esc(ex.equipment || '')}${isOtherMove(ex) ? ' · andere Bewegung' : ''}` : '');
  const row = ex => `<div class="ex-row" data-action="pick" data-day="${dayKey}" data-id="${ex.id}" data-swap="${swapUid || ''}">
        <img src="${thumb(ex)}" loading="lazy"><div class="grow"><div class="name">${esc(ex.name)}${isFav(ex.id) ? ' ' + STAR : ''}</div>
        <div class="meta">${(ex.primary || []).map(m => MUSCLES[m]).join(', ')}${swapInfo(ex)}</div></div></div>`;
  const section = part => `${part.name ? `<h3 class="lib-h">${esc(part.name)}</h3>` : ''}${part.list.map(row).join('')}`;
  const empty = parts.some(part => part.list.length) ? '' : '<p class="empty">Keine Übung gefunden.</p>';
  const sportRow = sport => `<div class="ex-row" data-action="pick-sport" data-day="${dayKey}" data-id="${sport.id}">
        <img src="${sportThumb(sport.id)}" loading="lazy"><div class="grow"><div class="name">${esc(sport.name)}</div><div class="meta">${sport.passive ? 'Erholung' : 'Sport'}</div></div></div>`;
  const sportHtml = sports.length ? `<h3 class="lib-h">Sport</h3>${sports.map(sportRow).join('')}` : '';
  if (sportHtml && isWeak) return sportHtml;
  return sportHtml + (sportHtml && '<h3 class="lib-h">Übungen</h3>') + (note ? `<p class="muted small">${note}</p>` : '') + parts.map(section).join('') + empty;
}

// Übung in der Liste angetippt. swap: uid der Übung, die ersetzt wird
function pickExercise({ day: dayKey, id: exId, swap }) {
  const start = weekStart();
  const text = `${exById(exId).name} · ${dayName(dayKey)}`;
  const redraw = () => router.tab !== 'library' && router.renderInPlace(); // die Übungsliste bleibt, wie sie ist
  if (swap) {
    update(() => swapItem(weekDays()[dayKey], itemOf(dayKey, swap), exId));
    modal.close();
    redraw();
    return toast(text);
  }
  const { title, goal } = shownDays()[dayKey];
  const added = addToDay(dayKey, exId);
  modal.close();
  redraw();
  undoToast(text, () => {
    update(() => {
      const day = weekDays(start)[dayKey];
      day.items = day.items.filter(it => it.uid !== added);
      if (!day.items.length) Object.assign(day, { title, goal }); // ein eigener Name wie „Physio“ bleibt
    });
    redraw();
  });
}

actions.register({
  'edit-item': data => openItemEditor(data.day, data.uid),
  'save-item': saveItem,
  'up-form': data => {
    if (data.w) byId('f-weight').value = fmt(Number(data.w));
    else byId('f-reps').value = data.r;
    toast('Eingetragen. Mit „Speichern“ übernehmen.');
  },
  'del-item': data => {
    modal.close();
    removeFromDay(data.day, 'items', data.uid);
  },
  'add-ex': data => openPicker(data.day),
  'swap-item': data => openPicker(data.day, data.uid),
  pick: pickExercise,
  'add-from-detail': data => openDayPicker('ex', data.id),
});

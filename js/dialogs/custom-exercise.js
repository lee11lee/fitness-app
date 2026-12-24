// Eigene Übungen anlegen, ändern und löschen
import { update, exById, allWeeks } from '../store.js';
import { GROUPS, MUSCLES, PATTERNS } from '../exercises.js';
import { cleanUrl, uid, ytId } from '../validate.js';
import { esc } from '../format.js';
import { byId, valueOf } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast } from '../ui/notify.js';
import { options } from '../ui/parts.js';
import { addToDay } from './plan-item.js';
import { findMissingPhotos } from './exercise-dialog.js';

const EMPTY = { name: '', setup: '', steps: [], cues: [], primary: [], secondary: [], equipment: '', pattern: '', audio: '', imageUrl: '', video: '' };

// ---------------------------------------------------------------- Formular
// id: vorhandene Übung ändern. dayKey: eine neue kommt nach dem Speichern gleich an diesen Tag
function openEditor(id = '', dayKey = '') {
  const ex = id ? exById(id) : EMPTY;
  const field = (label, control) => `<label class="f"><span>${label}</span>${control}</label>`;
  const area = (label, inputId, rows, text, placeholder) => field(label, `<textarea id="${inputId}" rows="${rows}"${placeholder ? ` placeholder="${placeholder}"` : ''}>${esc(text || '')}</textarea>`);
  const link = (label, inputId, url) => field(label, `<input id="${inputId}" value="${esc(url)}" type="url" autocapitalize="off" autocorrect="off" placeholder="https://…">`);
  const muscle = ([key, name]) => `<option value="${key}" ${ex.primary.includes(key) ? 'selected' : ''}>${esc(name)}</option>`;
  const patterns = Object.entries(PATTERNS).map(([key, pattern]) => [key, pattern.name]);
  modal.open(id ? 'Übung bearbeiten' : 'Eigene Übung', `
    ${field('Name', `<input id="c-name" value="${esc(ex.name)}">`)}
    ${field('Ausrüstung', `<input id="c-eq" value="${esc(ex.equipment)}">`)}
    ${field('Hauptmuskeln', `<select id="c-prim" multiple size="6">${Object.entries(MUSCLES).map(muscle).join('')}</select>`)}
    ${field('Bewegungsmuster', `<select id="c-pat"><option value="">– keins –</option>${options(patterns, ex.pattern)}</select>`)}
    ${field('Untergruppe', `<select id="c-group"><option value="">Automatisch am Namen erkennen</option>${options(Object.entries(GROUPS), ex.groups?.[0])}</select>`)}
    ${area('Was anspannen? (leer = automatisch)', 'c-tense', 2, ex.tense, 'z. B. Bauch und Gesäß fest anspannen.')}
    ${area('Wie den Rücken halten? (leer = automatisch)', 'c-back', 2, ex.back, 'z. B. Rücken gerade, kein Hohlkreuz.')}
    ${area('Ausgangsposition', 'c-setup', 2, ex.setup)}
    ${area('Warum so? (welcher Muskel zieht wohin)', 'c-why', 2, ex.why, 'z. B. Der Bizeps setzt an der Speiche an, darum Handfläche nach oben drehen.')}
    ${area('Ausführung (ein Schritt pro Zeile)', 'c-steps', 4, ex.steps.join('\n'))}
    ${area('Darauf achten (eine Zeile pro Punkt)', 'c-cues', 3, ex.cues.join('\n'))}
    ${area('Audio-Ansage beim ersten Satz (leer = automatisch)', 'c-audio', 2, ex.audio)}
    ${link('Bild-URL (optional)', 'c-img', ex.imageUrl)}
    ${link('YouTube-Link (optional)', 'c-vid', ex.video)}
    <button class="primary big" data-action="save-custom" data-id="${id}" data-day="${dayKey}">Speichern</button>`);
}

// ---------------------------------------------------------------- Speichern
// Speichert die Eingaben. day: Tag, zu dem die neue Übung gleich hinzukommt
function saveExercise({ id, day }) {
  const text = inputId => valueOf(inputId).trim();
  const lines = inputId => valueOf(inputId).split('\n').map(line => line.trim()).filter(Boolean);
  const old = id ? exById(id) : null;
  const name = text('c-name');
  const imageUrl = cleanUrl(valueOf('c-img'));
  const video = cleanUrl(valueOf('c-vid'));
  const group = valueOf('c-group');
  if (!name) return toast('Name fehlt');
  if (text('c-img') && !imageUrl) return toast('Die Bild-URL ist keine Webadresse');
  if (text('c-vid') && !ytId(video)) return toast('Das ist kein YouTube-Link');
  const keepsGroups = group && group === old?.groups?.[0]; // der Coach kann mehrere eingetragen haben
  const ex = {
    level: '',
    secondary: [],
    mistakes: [],
    defaults: { sets: 3, reps: '10', weight: 0, rest: 90 },
    ...old,
    id: id || 'c_' + uid(),
    custom: true,
    name,
    equipment: valueOf('c-eq'),
    primary: [...byId('c-prim').selectedOptions].map(option => option.value),
    pattern: valueOf('c-pat') || null,
    groups: keepsGroups ? old.groups : [group].filter(Boolean),
    tense: text('c-tense'),
    back: text('c-back'),
    why: text('c-why'),
    setup: valueOf('c-setup'),
    steps: lines('c-steps'),
    cues: lines('c-cues'),
    audio: valueOf('c-audio'),
    imageUrl,
    video,
    photo: old?.name === name ? old.photo : null, // neuer Name: neu zuordnen
  };
  update(s => {
    const index = s.custom.findIndex(x => x.id === ex.id);
    if (index >= 0) s.custom[index] = ex;
    else s.custom.push(ex);
  });
  if (day && !id) addToDay(day, ex.id);
  modal.close();
  router.render();
  toast('Gespeichert');
  findMissingPhotos();
}

// Löscht eine Übung überall: auch aus allen Wochen, Favoriten und gemerkten Videos. Der Verlauf bleibt.
function deleteExercise(id) {
  if (!confirm('Übung löschen? Sie verschwindet auch aus Plan und Favoriten.')) return;
  update(s => {
    s.custom = s.custom.filter(ex => ex.id !== id);
    s.favs = s.favs.filter(fav => fav !== id);
    for (const map of [s.videos, s.clips, s.videoTried]) if (map) delete map[id];
    for (const day of allWeeks().flatMap(Object.values)) {
      day.items = day.items.filter(it => it.exId !== id);
      day.warmup = day.warmup.filter(warmId => warmId !== id);
    }
  });
  modal.close();
  router.render();
}

actions.register({
  'new-custom': data => openEditor('', data.day),
  'edit-custom': data => openEditor(data.id),
  'save-custom': saveExercise,
  'del-custom': data => deleteExercise(data.id),
});

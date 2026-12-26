// „Über dich“: Angaben für den Coach. Auswahl aus einer Liste oder eigene Angabe, alles freiwillig.
import { get, update } from './store.js';
import { esc } from './format.js';

const NONE = 'keine Angabe';
// Reihenfolge = Anzeige. opts: Auswahl, custom: Platzhalter fürs eigene Feld, num: Zahl mit [von, bis, Einheit]
// multi: mehrere wählbar, die eigene Angabe kommt dazu. Gespeichert als Text, getrennt mit „; “.
// Bestehende Texte nicht umbenennen: Gespeichertes stünde sonst als eigene Angabe da (Umzug: OLD_PROFILE in validate.js).
const FIELDS = [
  { head: 'Was du erreichen willst' },
  { key: 'goal', label: 'Ziele', multi: true, opts: ['Muskeln aufbauen', 'Stärker werden', 'Abnehmen und Muskeln halten', 'Fit und gesund bleiben', 'Mehr Ausdauer', 'Mehr Energie im Alltag', 'Beweglicher werden', 'Bessere Haltung', 'Stabiler Rumpf', 'Besseres Gleichgewicht', 'Explosiver und schneller werden', 'Ausgleich zu meinem Sport', 'Ausgleich zum Sitzen', 'Verletzungen vorbeugen', 'Nach einer Verletzung zurückkommen', 'Stress abbauen', 'Im Alter fit bleiben'], custom: 'Noch ein Ziel, in deinen Worten' },
  { key: 'target', label: 'Konkrete Ziele', multi: true, opts: ['Erster sauberer Klimmzug', '10 Klimmzüge am Stück', 'Erster Liegestütz', '20 Liegestütze am Stück', 'Erster Dip', 'Kniebeuge mit meinem Körpergewicht', 'Kreuzheben mit 1,5-fachem Körpergewicht', 'Bankdrücken mit meinem Körpergewicht', 'Tiefe Kniebeuge ohne Ausweichen', 'Pistol Squat', 'Handstand', 'Muscle-up', '2 Minuten Plank', 'Mit den Händen zum Boden kommen', 'Rücken ohne Beschwerden', 'Besser klettern', 'Länger surfen, ohne müde zu werden', '5 km am Stück laufen', '10 km am Stück laufen'], custom: 'z. B. 80 kg Bankdrücken bis Juni' },
  { head: 'Dein Training' },
  { key: 'level', label: 'Erfahrung mit Krafttraining', opts: ['Noch nie trainiert', 'Einsteiger (unter 6 Monate)', 'Einsteiger bis Mittel', 'Mittel (6 Monate bis 2 Jahre)', 'Fortgeschritten (über 2 Jahre)', 'Sehr erfahren (über 5 Jahre)', 'Wiedereinstieg nach langer Pause'], custom: 'Deine Erfahrung' },
  { key: 'equipment', label: 'Ausstattung', multi: true, opts: ['Fitnessstudio', 'Nur Körpergewicht', 'Matte', 'Kurzhanteln', 'Kettlebell', 'Langhantel', 'Hantelbank', 'Rack', 'Klimmzugstange', 'Barren', 'Widerstandsbänder', 'Ringe oder Schlingentrainer', 'Kabelzug', 'Box oder Stufe', 'Gymnastikball', 'Faszienrolle', 'Griffbrett', 'Balance Board', 'Rudergerät', 'Fahrrad oder Ergometer', 'Springseil'], custom: 'Was du sonst noch hast' },
  { key: 'days', label: 'Krafttraining pro Woche', opts: ['1 Tag', '2 Tage', '2 bis 3 Tage', '3 Tage', '3 bis 4 Tage', '4 Tage', '4 bis 5 Tage', '5 Tage', '6 Tage', 'Jede Woche anders'], custom: 'z. B. 3 Tage, im Urlaub 1' },
  { key: 'minutes', label: 'Zeit pro Training', opts: ['10 Minuten', '15 Minuten', '20 Minuten', '30 Minuten', '45 Minuten', '60 Minuten', '75 Minuten', '90 Minuten', '120 Minuten', 'Jedes Mal anders'], custom: 'z. B. 40 Minuten, samstags länger' },
  { head: 'Dein Körper' },
  { key: 'age', label: 'Alter', opts: ['unter 18', '18 bis 24', '25 bis 34', '35 bis 44', '45 bis 54', '55 bis 64', '65 oder älter'], custom: 'z. B. 31' },
  { key: 'sex', label: 'Geschlecht', opts: ['weiblich', 'männlich', 'divers'] },
  { key: 'height', label: 'Größe', num: [100, 230, 'cm'] },
  { key: 'weight', label: 'Körpergewicht', num: [30, 300, 'kg'] },
  { key: 'work', label: 'Alltag', multi: true, opts: ['Überwiegend sitzend', 'Viel stehen und gehen', 'Körperlich anstrengend', 'Viel Autofahren', 'Schichtarbeit', 'Viel auf Reisen', 'Kleine Kinder', 'Wenig Schlaf', 'Viel Stress'], custom: 'Was deinen Alltag sonst ausmacht' },
  { head: 'Beschwerden' },
];
export const PAINS = ['Unterer Rücken', 'Oberer Rücken', 'Nacken', 'Schulter', 'Ellbogen', 'Handgelenk', 'Finger', 'Hüfte', 'Leiste', 'Oberschenkel hinten', 'Knie', 'Schienbein', 'Wade', 'Achillessehne', 'Sprunggelenk', 'Fuß'];
const MANY = '; '; // trennt mehrere Angaben im gespeicherten Text
const PAIN_SEPARATOR = ', ';
// Einzelne Angaben aus dem gespeicherten Text
const listOf = (text, separator = MANY) => String(text || '').split(separator).filter(Boolean);
// Gespeicherter Text zum Lesen
const readable = text => text.replaceAll(MANY, ', ');

// ---------------------------------------------------------------- Anzeige
// Gewählte Angabe oder „keine Angabe“
const chosen = text => `<b${text ? '' : ' class="none"'}>${esc(text || NONE)}</b>`;
// Wie eine Auswahlliste, nur mit mehreren Häkchen: zu sieht man das Gewählte, offen alle Möglichkeiten
const multiPick = (key, label, value, html) => `<details class="pick" data-pick="${key}"><summary><span class="label dim">${label}</span>${chosen(value)}</summary>${html}</details>`;
// Ein Häkchen. attribute: Kennzeichnung für bindProfile
const checkbox = (attribute, value, isOn) => `<label><input type="checkbox" ${attribute} value="${esc(value)}" ${isOn ? 'checked' : ''}><span>${esc(value)}</span></label>`;

// Zeile im Formular, passend zur Art des Felds
function fieldHtml(field) {
  if (field.head) return `<h3>${field.head}</h3>`;
  const value = get().profile[field.key] || '';
  if (field.num) return numberHtml(field, value);
  return field.multi ? multiHtml(field, value) : selectHtml(field, value);
}
// Zahlenfeld mit Einheit
const numberHtml = ({ key, label, num }, value) => `<label class="f"><span>${label} (${num[2]})</span><input data-prof="${key}" inputmode="decimal" autocomplete="off" value="${esc(value.replace('.', ','))}" placeholder="${NONE}"></label>`;

// Mehrere Angaben: bekannte Texte sind Häkchen, der Rest ist die eigene Angabe
function multiHtml({ key, label, opts, custom }, value) {
  const all = listOf(value);
  const own = all.filter(text => !opts.includes(text)).join(MANY);
  const boxes = opts.map(option => checkbox(`data-multi="${key}"`, option, all.includes(option)));
  return multiPick(key, `${label}, mehreres möglich`, readable(value), `<div class="muscle-pick">${boxes.join('')}</div>
    <input class="own more-own" data-multi-own="${key}" maxlength="200" aria-label="${label}, eigene Angabe" placeholder="${esc(custom)}" value="${esc(own)}">`);
}
// Eine Angabe aus der Liste oder ein eigener Text
function selectHtml({ key, label, opts, custom }, value) {
  const isOwn = value && !opts.includes(value);
  const options = opts.map(option => `<option ${option === value ? 'selected' : ''}>${esc(option)}</option>`);
  const ownOption = custom || isOwn ? `<option value="*" ${isOwn ? 'selected' : ''}>Eigene Angabe …</option>` : '';
  return `<label class="f"><span>${label}</span><select data-prof="${key}"><option value="">${NONE}</option>${options.join('')}${ownOption}</select></label>
    <input class="own" data-own="${key}" maxlength="200" aria-label="${label}, eigene Angabe" placeholder="${esc(custom || '')}" value="${isOwn ? esc(value) : ''}" ${isOwn ? '' : 'hidden'}>`;
}

// Das ganze Formular. next: Aktion des Knopfs am Ende, in der Begrüßung geht es von hier zu den Startplänen
export function profileHtml(next = 'close', nextText = 'Fertig') {
  const { pains, limits } = get().profile;
  const painful = listOf(pains, PAIN_SEPARATOR);
  const boxes = PAINS.map(part => checkbox('data-pain', part, painful.includes(part)));
  return `<p class="muted small">Alles freiwillig und sofort gespeichert. Es bleibt auf diesem Gerät. Nur wenn du den Coach etwas fragst, geht es mit an den KI-Anbieter. Im kostenlosen Gemini-Kontingent darf Google solche Anfragen auswerten.</p>
    <div class="profile">${FIELDS.map(fieldHtml).join('')}
    ${multiPick('pains', 'Wo es zwickt, mehreres möglich', painful.join(PAIN_SEPARATOR), `<div class="muscle-pick">${boxes.join('')}</div>`)}
    <label class="f"><span>Genauer, oder etwas anderes</span><input data-prof="limits" maxlength="500" value="${esc(limits)}" placeholder="z. B. Knie links beim Treppensteigen"></label></div>
    <button class="primary big" style="margin-top:14px" data-action="${next}">${nextText}</button>`;
}

// ---------------------------------------------------------------- Speichern
// Speichert jede Änderung im Formular sofort. onSaved(Hinweis) nach dem Speichern
export function bindProfile(box, onSaved) {
  const save = (key, value) => {
    update(s => {
      s.profile[key] = value;
    });
    onSaved('Gespeichert');
    const summary = box.querySelector(`[data-pick="${key}"] summary b`);
    if (summary) summary.outerHTML = chosen(readable(value));
  };
  const checkedIn = selector => [...box.querySelectorAll(`${selector}:checked`)].map(input => input.value);
  const saveMulti = key => {
    const own = box.querySelector(`[data-multi-own="${key}"]`).value.trim();
    save(key, [...checkedIn(`[data-multi="${key}"]`), own].filter(Boolean).join(MANY));
  };
  const saveNumber = ({ key, label, num: [min, max, unit] }, text) => {
    const number = parseFloat(text.replace(',', '.'));
    if (text && !(number >= min && number <= max)) onSaved(`${label}: bitte ${min} bis ${max} ${unit}`);
    else save(key, text ? String(Math.round(number * 10) / 10) : '');
  };
  const saveSelect = (key, value) => {
    const isOwn = value === '*';
    const ownInput = box.querySelector(`[data-own="${key}"]`);
    ownInput.hidden = !isOwn;
    if (!isOwn) return save(key, value);
    ownInput.focus();
    const text = ownInput.value.trim();
    if (text) save(key, text); // sonst gilt die alte Angabe, bis etwas dasteht
  };
  box.addEventListener('change', ({ target }) => {
    const { pain, multi, multiOwn, own, prof } = target.dataset;
    const text = target.value.trim();
    if (pain !== undefined) return save('pains', checkedIn('[data-pain]').join(PAIN_SEPARATOR));
    if (multi || multiOwn) return saveMulti(multi || multiOwn);
    if (own) return save(own, text);
    if (!prof) return;
    const field = FIELDS.find(item => item.key === prof);
    if (field?.num) saveNumber(field, text);
    else if (field?.opts) saveSelect(prof, target.value);
    else save(prof, text);
  });
}

// ---------------------------------------------------------------- Zusammenfassungen
// Kurz für die Einstellungen
export function profileSummary() {
  const { goal, days, equipment, age } = get().profile;
  const firstTwo = text => {
    const all = listOf(text);
    return all.slice(0, 2).join(', ') + (all.length > 2 ? ` und ${all.length - 2} mehr` : '');
  };
  return [firstTwo(goal), days, firstTwo(equipment), age && `Alter ${age}`].filter(Boolean).join(' · ') || 'Noch nichts eingetragen';
}
// Vollständig für den Coach
export function profileText() {
  const { profile } = get();
  const known = FIELDS.filter(field => field.key && profile[field.key]);
  const lines = known.map(({ key, label, num }) => `${label}: ${profile[key]}${num ? ' ' + num[2] : ''}`);
  const complaints = [profile.pains, profile.limits].filter(Boolean).join('. ') || 'keine angegeben';
  return [...lines, `Beschwerden / Einschränkungen: ${complaints}`].join('\n');
}

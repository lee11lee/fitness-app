// „Über dich“: Angaben für den Coach. Auswahl aus einer Liste oder eigene Angabe, alles freiwillig.
import { get, update } from './store.js';
import { esc } from './format.js';

const NONE = 'keine Angabe';
// Reihenfolge = Anzeige. opts: Auswahl, custom: Platzhalter fürs eigene Feld, num: Zahl mit [von, bis, Einheit]
const FIELDS = [
  { head: 'Was du erreichen willst' },
  { key: 'goal', label: 'Hauptziel', opts: ['Muskelaufbau und allgemeine Fitness', 'Muskeln aufbauen', 'Stärker werden', 'Abnehmen und Muskeln halten', 'Fit und gesund bleiben', 'Ausgleich zu meinem Sport', 'Beweglicher werden', 'Nach einer Verletzung zurückkommen'], custom: 'Dein Hauptziel' },
  { key: 'target', label: 'Konkretes Ziel', opts: ['Erster sauberer Klimmzug', '10 Klimmzüge am Stück', '20 Liegestütze am Stück', 'Kniebeuge mit meinem Körpergewicht', 'Rücken ohne Beschwerden', 'Mit den Händen zum Boden kommen', 'Besser klettern', 'Länger surfen, ohne müde zu werden'], custom: 'z. B. 80 kg Bankdrücken bis Juni' },
  { head: 'Dein Training' },
  { key: 'level', label: 'Erfahrung mit Krafttraining', opts: ['Einsteiger (unter 6 Monate)', 'Einsteiger bis Mittel', 'Mittel (6 Monate bis 2 Jahre)', 'Fortgeschritten (über 2 Jahre)', 'Wiedereinstieg nach langer Pause'], custom: 'Deine Erfahrung' },
  { key: 'equipment', label: 'Ausstattung', opts: ['Fitnessstudio', 'Zu Hause: Kurzhanteln und Bank', 'Zu Hause: Kurzhanteln, Bänder und Klimmzugstange', 'Zu Hause: nur Widerstandsband', 'Nur Körpergewicht', 'Draußen: Klimmzugstange und Barren'], custom: 'Was du zur Verfügung hast' },
  { key: 'days', label: 'Krafttraining pro Woche', opts: ['1 Tag', '2 Tage', '3 Tage', '4 Tage', '5 Tage', '6 Tage'], custom: 'z. B. 3 Tage, im Urlaub 1' },
  { key: 'minutes', label: 'Zeit pro Training', opts: ['20 Minuten', '30 Minuten', '45 Minuten', '60 Minuten', '75 Minuten', '90 Minuten'], custom: 'z. B. 40 Minuten, samstags länger' },
  { head: 'Dein Körper' },
  { key: 'age', label: 'Alter', opts: ['unter 18', '18 bis 24', '25 bis 34', '35 bis 44', '45 bis 54', '55 bis 64', '65 oder älter'], custom: 'z. B. 31' },
  { key: 'sex', label: 'Geschlecht', opts: ['weiblich', 'männlich', 'divers'] },
  { key: 'height', label: 'Größe', num: [100, 230, 'cm'] },
  { key: 'weight', label: 'Körpergewicht', num: [30, 300, 'kg'] },
  { key: 'work', label: 'Alltag', opts: ['Überwiegend sitzend', 'Viel stehen und gehen', 'Körperlich anstrengend'], custom: 'Dein Alltag' },
  { head: 'Beschwerden' },
];
const PAINS = ['Unterer Rücken', 'Nacken', 'Schulter', 'Ellbogen', 'Handgelenk', 'Hüfte', 'Knie', 'Achillessehne', 'Fuß'];
const split = t => String(t || '').split(', ').filter(Boolean);

const field = f => {
  const val = get().profile[f.key] || '';
  if (f.head) return `<h3>${f.head}</h3>`;
  if (f.num) return `<label class="f"><span>${f.label} (${f.num[2]})</span><input data-prof="${f.key}" inputmode="decimal" autocomplete="off" value="${esc(val.replace('.', ','))}" placeholder="${NONE}"></label>`;
  const own = val && !f.opts.includes(val);
  return `<label class="f"><span>${f.label}</span><select data-prof="${f.key}"><option value="">${NONE}</option>${f.opts.map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}${f.custom || own ? `<option value="*" ${own ? 'selected' : ''}>Eigene Angabe …</option>` : ''}</select></label>
    <input class="own" data-own="${f.key}" maxlength="200" aria-label="${f.label}, eigene Angabe" placeholder="${esc(f.custom || '')}" value="${own ? esc(val) : ''}" ${own ? '' : 'hidden'}>`;
};
// next: Aktion des Knopfs am Ende, in der Begrüßung geht es von hier zu den Startplänen
export function profileHtml(next = 'close', nextText = 'Fertig') {
  const p = get().profile, on = split(p.pains);
  return `<p class="muted small">Alles freiwillig und sofort gespeichert. Es bleibt auf diesem Gerät. Nur wenn du den Coach etwas fragst, geht es mit an den KI-Anbieter. Im kostenlosen Gemini-Kontingent darf Google solche Anfragen auswerten.</p>
    <div class="profile">${FIELDS.map(field).join('')}
    <span class="label dim">Was macht dir Probleme? Mehreres möglich</span>
    <div class="muscle-pick">${PAINS.map(x => `<label><input type="checkbox" data-pain value="${x}" ${on.includes(x) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div>
    <label class="f"><span>Genauer, oder etwas anderes</span><input data-prof="limits" maxlength="500" value="${esc(p.limits)}" placeholder="z. B. Knie links beim Treppensteigen"></label></div>
    <button class="primary big" style="margin-top:14px" data-action="${next}">${nextText}</button>`;
}
// Speichert jede Änderung sofort. onSaved(Hinweis) nach dem Speichern
export function bindProfile(box, onSaved) {
  const set = (key, val) => { update(s => { s.profile[key] = val; }); onSaved('Gespeichert'); };
  box.addEventListener('change', e => {
    const t = e.target, { prof, own } = t.dataset;
    if ('pain' in t.dataset) return set('pains', [...box.querySelectorAll('[data-pain]:checked')].map(i => i.value).join(', '));
    if (own) return set(own, t.value.trim());
    if (!prof) return;
    const f = FIELDS.find(x => x.key === prof);
    if (f?.num) {
      const n = parseFloat(t.value.replace(',', '.')), [min, max, unit] = f.num;
      if (t.value.trim() && !(n >= min && n <= max)) return onSaved(`${f.label}: bitte ${min} bis ${max} ${unit}`);
      return set(prof, t.value.trim() ? String(Math.round(n * 10) / 10) : '');
    }
    if (!f?.opts) return set(prof, t.value.trim());
    const text = box.querySelector(`[data-own="${prof}"]`);
    text.hidden = t.value !== '*';
    if (t.value === '*') { text.focus(); if (text.value.trim()) set(prof, text.value.trim()); } // sonst gilt die alte Angabe, bis etwas dasteht
    else set(prof, t.value);
  });
}
// Kurz für die Einstellungen
export const profileSummary = () => { const p = get().profile; return [p.goal, p.days, p.equipment, p.age && `Alter ${p.age}`].filter(Boolean).join(' · ') || 'Noch nichts eingetragen'; };
// Für den Coach
export function profileText() {
  const p = get().profile;
  return [...FIELDS.filter(f => f.key && p[f.key]).map(f => `${f.label}: ${p[f.key]}${f.num ? ' ' + f.num[2] : ''}`),
    `Beschwerden / Einschränkungen: ${[p.pains, p.limits].filter(Boolean).join('. ') || 'keine angegeben'}`].join('\n');
}

// „Über dich“: Angaben für den Coach. Auswahl aus einer Liste oder eigene Angabe, alles freiwillig.
import { get, update } from './store.js';
import { esc } from './format.js';

const NONE = 'keine Angabe';
// Reihenfolge = Anzeige. opts: Auswahl, custom: Platzhalter fürs eigene Feld, num: Zahl mit [von, bis, Einheit]
// multi: mehrere wählbar, die eigene Angabe kommt dazu. Gespeichert als Text, getrennt mit „; “.
// Bestehende Texte nicht umbenennen: Gespeichertes stünde sonst als eigene Angabe da (Umzug: OLD_PROFILE in store.js).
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
const PAINS = ['Unterer Rücken', 'Oberer Rücken', 'Nacken', 'Schulter', 'Ellbogen', 'Handgelenk', 'Finger', 'Hüfte', 'Leiste', 'Oberschenkel hinten', 'Knie', 'Schienbein', 'Wade', 'Achillessehne', 'Sprunggelenk', 'Fuß'];
const split = t => String(t || '').split(', ').filter(Boolean);

// Mehrfachauswahl zerlegen: bekannte Texte sind Häkchen, der Rest ist die eigene Angabe
function parts(f, val) {
  const all = String(val || '').split('; ').filter(Boolean);
  return { on: f.opts.filter(o => all.includes(o)), own: all.filter(x => !f.opts.includes(x)).join('; ') };
}

// Wie eine Auswahlliste, nur mit mehreren Häkchen: zu sieht man das Gewählte, offen alle Möglichkeiten
const chosen = t => `<b${t ? '' : ' class="none"'}>${esc(t || NONE)}</b>`;
const pick = (key, label, val, html) => `<details class="pick" data-pick="${key}"><summary><span class="label dim">${label}</span>${chosen(val)}</summary>${html}</details>`;

const field = f => {
  const val = get().profile[f.key] || '';
  if (f.head) return `<h3>${f.head}</h3>`;
  if (f.num) return `<label class="f"><span>${f.label} (${f.num[2]})</span><input data-prof="${f.key}" inputmode="decimal" autocomplete="off" value="${esc(val.replace('.', ','))}" placeholder="${NONE}"></label>`;
  if (f.multi) {
    const m = parts(f, val);
    return pick(f.key, `${f.label}, mehreres möglich`, val.replaceAll('; ', ', '), `<div class="muscle-pick">${f.opts.map(o => `<label><input type="checkbox" data-multi="${f.key}" value="${esc(o)}" ${m.on.includes(o) ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>
    <input class="own more-own" data-multi-own="${f.key}" maxlength="200" aria-label="${f.label}, eigene Angabe" placeholder="${esc(f.custom)}" value="${esc(m.own)}">`);
  }
  const own = val && !f.opts.includes(val);
  return `<label class="f"><span>${f.label}</span><select data-prof="${f.key}"><option value="">${NONE}</option>${f.opts.map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}${f.custom || own ? `<option value="*" ${own ? 'selected' : ''}>Eigene Angabe …</option>` : ''}</select></label>
    <input class="own" data-own="${f.key}" maxlength="200" aria-label="${f.label}, eigene Angabe" placeholder="${esc(f.custom || '')}" value="${own ? esc(val) : ''}" ${own ? '' : 'hidden'}>`;
};
// next: Aktion des Knopfs am Ende, in der Begrüßung geht es von hier zu den Startplänen
export function profileHtml(next = 'close', nextText = 'Fertig') {
  const p = get().profile, on = split(p.pains);
  return `<p class="muted small">Alles freiwillig und sofort gespeichert. Es bleibt auf diesem Gerät. Nur wenn du den Coach etwas fragst, geht es mit an den KI-Anbieter. Im kostenlosen Gemini-Kontingent darf Google solche Anfragen auswerten.</p>
    <div class="profile">${FIELDS.map(field).join('')}
    ${pick('pains', 'Wo es zwickt, mehreres möglich', on.join(', '), `<div class="muscle-pick">${PAINS.map(x => `<label><input type="checkbox" data-pain value="${x}" ${on.includes(x) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div>`)}
    <label class="f"><span>Genauer, oder etwas anderes</span><input data-prof="limits" maxlength="500" value="${esc(p.limits)}" placeholder="z. B. Knie links beim Treppensteigen"></label></div>
    <button class="primary big" style="margin-top:14px" data-action="${next}">${nextText}</button>`;
}
// Speichert jede Änderung sofort. onSaved(Hinweis) nach dem Speichern
export function bindProfile(box, onSaved) {
  const set = (key, val) => {
    update(s => { s.profile[key] = val; }); onSaved('Gespeichert');
    const line = box.querySelector(`[data-pick="${key}"] summary b`); if (line) line.outerHTML = chosen(val.replaceAll('; ', ', '));
  };
  box.addEventListener('change', e => {
    const t = e.target, { prof, own } = t.dataset;
    if ('pain' in t.dataset) return set('pains', [...box.querySelectorAll('[data-pain]:checked')].map(i => i.value).join(', '));
    const multi = t.dataset.multi || t.dataset.multiOwn;
    if (multi) return set(multi, [...[...box.querySelectorAll(`[data-multi="${multi}"]:checked`)].map(i => i.value), box.querySelector(`[data-multi-own="${multi}"]`).value.trim()].filter(Boolean).join('; '));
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
const short = t => { const l = String(t || '').split('; ').filter(Boolean); return l.slice(0, 2).join(', ') + (l.length > 2 ? ` und ${l.length - 2} mehr` : ''); };
export const profileSummary = () => { const p = get().profile; return [short(p.goal), p.days, short(p.equipment), p.age && `Alter ${p.age}`].filter(Boolean).join(' · ') || 'Noch nichts eingetragen'; };
// Für den Coach
export function profileText() {
  const p = get().profile;
  return [...FIELDS.filter(f => f.key && p[f.key]).map(f => `${f.label}: ${p[f.key]}${f.num ? ' ' + f.num[2] : ''}`),
    `Beschwerden / Einschränkungen: ${[p.pains, p.limits].filter(Boolean).join('. ') || 'keine angegeben'}`].join('\n');
}

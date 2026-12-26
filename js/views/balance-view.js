// Reiter „Balance“: Wie ausgewogen ist der Plan der angesehenen Woche? Dazu der Rückblick auf das, was trainiert wurde.
import { exById, isExpert } from '../store.js';
import { shownDays } from '../weeks.js';
import { mainItems } from '../today.js';
import { today } from '../dates.js';
import { PATTERNS } from '../exercises.js';
import { BASICS, MOVES } from '../traits.js';
import { motionFor } from '../motions3d-coach.js';
import { analyze } from '../analysis.js';
import { reviewHtml, shiftMonth } from '../ui/review.js';
import { esc, fmtHalf } from '../format.js';
import { $view } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router, View } from '../ui/router.js';
import { fact } from '../ui/parts.js';
import { thumb } from '../ui/exercise-media.js';
import { weekBar } from '../ui/week-texts.js';

// Abschnitt mit Überschrift
const section = (title, html) => `<span class="section-label" style="margin-top:22px">${title}</span>${html}`;
// Karte mit einem Hinweis
const warning = html => `<div class="card warn small">${html}</div>`;

// Farbe zur Punktzahl
function scoreColor(score) {
  if (score >= 80) return 'var(--ink)';
  return score >= 55 ? 'var(--accent)' : 'var(--bad)';
}
// Vorgeschlagene Übung mit Knopf zum Eintragen
function optionRow(id) {
  const ex = exById(id);
  const open = `data-action="detail" data-id="${id}"`;
  return `<div class="ex-row"><img src="${thumb(ex)}" alt="" ${open}><div class="grow" ${open}><div class="name">${esc(ex.name)}</div><div class="meta">${esc(ex.equipment)}${motionFor(ex) ? '' : ' · noch ohne 3D-Ansicht'}</div></div><button data-action="add-from-detail" data-id="${id}" aria-label="Zum Plan">+</button></div>`;
}

// Bewertung der gezeigten Woche, dazu der Rückblick auf vergangene
class BalanceView extends View {
  title = 'Balance';
  #reviewDay = ''; // gewählter Tag im Rückblick, leer = Balance des Plans

  // Kleine Zeile neben dem Titel
  meta() {
    return `${Object.values(shownDays()).filter(day => mainItems(day).length).length} Trainingstage`;
  }

  // Zeichnet Balance oder Rückblick
  render() {
    const day = this.#reviewDay;
    const switcher = `<div class="media-switch"><button class="${day ? '' : 'on'}" data-action="rev-off">Plan</button><button class="${day ? 'on' : ''}" data-action="rev-on">Rückblick</button></div>`;
    $view.innerHTML = switcher + (day ? reviewHtml(day) : this.#planHtml(analyze(shownDays())));
  }

  // ------------------------------------------------------------ Rückblick
  // Tag wählen (null = zurück zur Balance). Die Zukunft gibt es nicht
  showReview(day) {
    this.#reviewDay = day && (day > today() ? today() : day);
  }
  // Blättert im Rückblick um Monate
  moveReview(months) {
    this.showReview(shiftMonth(this.#reviewDay, months));
  }

  // ------------------------------------------------------------ Balance des Plans
  // result: Ergebnis von analyze(). Die Tabellen gibt es nur im Expertenmodus
  #planHtml(result) {
    const { gaps, warnings, sportHelp, suggestions } = result;
    const expert = isExpert();
    return `
    ${this.#scoreHtml(result)}
    <button class="big" data-action="counter">Kurz gegensteuern</button>
    ${expert ? this.#basicsHtml(result) : ''}
    ${gaps.map(this.#gapHtml).join('')}
    ${warnings.map(text => warning(esc(text))).join('')}
    ${sportHelp.map(this.#sportHelpHtml).join('')}
    ${suggestions.length ? section('Das fehlt für einen guten Ausgleich', suggestions.map(this.#suggestionHtml).join('')) : '<div class="card warn plain">Alle wichtigen Bewegungsmuster und Muskelgruppen sind abgedeckt.</div>'}
    ${expert ? this.#patternsHtml(result) + this.#musclesHtml(result) : ''}
    <button class="big primary" data-action="ask-coach">Plan mit dem Coach besprechen</button>${weekBar()}`;
  }
  // Punktzahl und Kennzahlen
  #scoreHtml({ score, trainingDays, totalSets, push, pull }) {
    return `<div class="score-plate">
      <div class="sc"><div class="score" style="color:${scoreColor(score)}">${score}</div><div class="sl">Balance</div></div>
      <div class="facts">
        ${fact('Tage', trainingDays)}
        ${fact('Sätze / Woche', totalSets)}
        ${isExpert() ? fact('Drücken', push) + fact('Ziehen', pull) : ''}
      </div>
    </div>`;
  }
  // Sätze je Grundmuster
  #basicsHtml({ basics }) {
    const row = key => `<div class="pat"><i class="mark ${basics[key] ? 'on' : 'miss'}"></i><span class="grow">${MOVES[key]}</span><span class="${basics[key] ? 'muted' : 'miss-txt'}">${basics[key] ? `${basics[key]} Sätze` : 'fehlt'}</span></div>`;
    return `<span class="section-label">Die sechs Grundmuster</span>
    <div class="card">${BASICS.map(row).join('')}
    <p class="note">Es zählen nur mehrgelenkige Übungen. Drücken zu Ziehen etwa 1:1 ist ein Richtwert aus der Praxis, dafür gibt es keinen klaren Beleg.</p></div>`;
  }
  // Ein Tag, dem Grundmuster fehlen
  #gapHtml = ({ name, title, missing }) => {
    const options = missing.flatMap(move => move.options);
    return warning(`<b>${name}, ${esc(title)}:</b> Es fehlt ${missing.map(move => move.name).join(', ')}.${options.map(optionRow).join('')}`);
  };
  #sportHelpHtml = ({ title, why, options }) => section(`Ausgleich zu ${esc(title)}`, `<div class="card"><div class="muted small">${esc(why)}</div>
      ${options.length ? options.map(optionRow).join('') : '<p class="small">✓ Die passenden Übungen stehen schon in deinem Plan.</p>'}</div>`);
  #suggestionHtml = ({ title, why, options }) => `
      <div class="card">
        <div class="lead">${esc(title)}</div><div class="muted small">${esc(why)}</div>
        ${options.map(optionRow).join('')}
      </div>`;
  // Abgedeckte Bewegungsmuster
  #patternsHtml({ patterns }) {
    const mark = key => (patterns[key] ? 'on' : key === 'carry' ? 'opt' : 'miss');
    const row = ([key, pattern]) => `<div class="pat"><i class="mark ${mark(key)}"></i><span class="grow">${esc(pattern.name)}</span><span class="muted">${patterns[key]} Sätze</span></div>`;
    return section('Alle Bewegungsmuster im Detail', `
    <div class="card">${Object.entries(PATTERNS).map(row).join('')}
    <p class="note">Tragen ist optional, aber gut für Griff und Rumpf.</p></div>`);
  }
  // Balken je Muskel mit Richtwert
  #musclesHtml({ muscles, sport }) {
    const FULL_BAR = 1.5; // Balken voll beim Anderthalbfachen des Richtwerts
    const row = muscle => `<div class="mrow">
      <div class="row"><span class="grow">${esc(muscle.name)}</span><span class="muted">${muscle.sport ? `<span class="small">Sport ${fmtHalf(muscle.sport)} · </span>` : ''}${fmtHalf(muscle.sets)} / ~${muscle.target}</span></div>
      <div class="bar"><i class="${muscle.status}" style="width:${Math.min(100, (muscle.ratio * 100) / FULL_BAR)}%"></i></div></div>`;
    return section('Sätze pro Muskelgruppe und Woche', `
    <div class="card">${muscles.map(row).join('')}
    <p class="note">Hauptmuskel zählt einen Satz, Hilfsmuskel einen halben. Richtwerte für Einsteiger bis Mittel, Fortgeschrittene brauchen meist mehr. Blass = wenig, Rot = fehlt fast, Hell = sehr viel.${sport.count ? ' Sport ist grob geschätzt und auf Sätze umgerechnet.' : ''}</p></div>`);
  }
}

export const balanceView = new BalanceView();

actions.register({
  'rev-on': () => {
    balanceView.showReview(today());
    router.go('balance');
  },
  'rev-off': () => {
    balanceView.showReview('');
    router.render();
  },
  'rev-day': data => {
    balanceView.showReview(data.date);
    router.renderInPlace();
  },
  'rev-month': data => {
    balanceView.moveReview(Number(data.n));
    router.renderInPlace();
  },
});

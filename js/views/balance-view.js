// Reiter „Balance“: Wie ausgewogen ist der Plan der angesehenen Woche? Dazu der Rückblick auf das, was trainiert wurde.
import { exById, isExpert } from '../store.js';
import { hasPlan, shownDays, weekStart, weekWithDone } from '../weeks.js';
import { mainItems } from '../today.js';
import { today } from '../dates.js';
import { MUSCLE_WORDS, PATTERNS } from '../exercises.js';
import { BASICS, MOVES } from '../traits.js';
import { motionFor } from '../motions3d-coach.js';
import { analyze } from '../analysis.js';
import { RATINGS, barPosition, muscleList, rateWeek, ratingText } from '../rating.js';
import { analyzeWith, minutesWith, reasonFor, suggestComplement } from '../complement.js';
import { weekReview } from '../progress.js';
import { ownMinutes, pains } from '../fit.js';
import { reviewHtml, shiftMonth } from '../ui/review.js';
import { count, esc, fmtHalf, sentence } from '../format.js';
import { $view } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { modal } from '../ui/modal.js';
import { router, View } from '../ui/router.js';
import { fact, switcher } from '../ui/parts.js';
import { LEVEL_NAMES, figureHtml, levelOf, paintFigures } from '../ui/balance-figure.js';
import { thumb } from '../ui/exercise-media.js';
import { weekBar } from '../ui/week-texts.js';
import { addAllButton, dayChoice, gearSwitch, offerDate, offerRow, withGear } from '../dialogs/offers.js';

// Abschnitt mit Überschrift
const section = (title, html) => `<span class="section-label" style="margin-top:22px">${title}</span>${html}`;
// Karte mit einem Hinweis
const warning = html => `<div class="card warn small">${html}</div>`;

// Vorgeschlagene Übung mit Knopf, der nach dem Tag fragt
function optionRow(id) {
  const ex = exById(id);
  const open = `data-action="detail" data-id="${id}"`;
  return `<div class="ex-row"><img src="${thumb(ex)}" alt="" ${open}><div class="grow" ${open}><div class="name">${esc(ex.name)}</div><div class="meta">${esc(ex.equipment)}${motionFor(ex) ? '' : ' · noch ohne 3D-Ansicht'}</div></div><button data-action="add-from-detail" data-id="${id}" aria-label="Zum Plan">+</button></div>`;
}
// Zugeklappter Abschnitt mit einer Zeile, die das Wichtigste schon sagt
const fold = (title, info, html) => `<details data-fold="${title}"><summary>${title}<span class="small muted">${info}</span></summary>${html}</details>`;
// Muskeln einer Stufe
const muscleKeys = (result, level) => result.muscles.filter(muscle => levelOf(muscle) === level).map(({ key }) => key);

// Bewertung der gezeigten Woche, dazu der Rückblick auf vergangene
class BalanceView extends View {
  title = 'Balance';
  #reviewDay = ''; // gewählter Tag im Rückblick, leer = Balance des Plans
  #skipped = new Set(); // weggetauschte Vorschläge

  // Kleine Zeile neben dem Titel
  meta() {
    return count(Object.values(weekWithDone()).filter(day => mainItems(day).length).length, 'Trainingstag', 'Trainingstage');
  }

  // Zeichnet Balance oder Rückblick
  render() {
    const day = this.#reviewDay;
    const tabs = switcher([['Plan', 'data-action="rev-off"', !day], ['Rückblick', 'data-action="rev-on"', !!day]]);
    const open = new Set([...$view.querySelectorAll('.bal-more details[open]')].map(details => details.dataset.fold));
    $view.innerHTML = tabs + (day ? reviewHtml(day) : this.#planHtml(analyze(weekWithDone())));
    for (const details of $view.querySelectorAll('.bal-more details')) details.open = open.has(details.dataset.fold); // was offen war, bleibt offen
    paintFigures($view);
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
  // Erst der Überblick und was hilft, darunter zugeklappt die Einzelheiten. result: Ergebnis von analyze()
  #planHtml(result) {
    const date = offerDate(); // fehlt in früheren Wochen, dort gibt es nichts mehr einzutragen
    const offer = date ? this.#offerFor(date) : [];
    const after = offer.length ? analyzeWith(weekWithDone(), date, offer) : null;
    return `<div class="balance">
    ${this.#ratingHtml(result, after)}
    ${this.#figuresHtml(result, after, offer.length)}
    ${date ? this.#offerHtml(offer, result, after) : ''}
    ${this.#detailsHtml(result)}</div>${weekBar()}`;
  }
  // Übungen, die der Woche am meisten bringen. Sind alle Vorschläge weggetauscht, geht es von vorne los
  #offerFor(date) {
    const suggest = () => suggestComplement(weekWithDone(), date, { withGear: withGear(), avoid: [...this.#skipped] });
    const offer = suggest();
    if (offer.length || !this.#skipped.size) return offer;
    this.#skipped.clear();
    return suggest();
  }
  // Wie gut die Balance ist: Stufe, Balken und zwei Sätze. after: Bewertung mit den Vorschlägen, blass auf dem Balken
  #ratingHtml(result, after) {
    const rating = rateWeek(result);
    if (!rating) return this.#emptyHtml();
    const isPast = weekStart() < weekStart(0);
    const then = after && rateWeek(after);
    const width = entry => `style="width:${barPosition(entry).toFixed(1)}%"`;
    const label = ({ name }, i) => `<span class="${i === rating.level ? 'on' : ''}">${name}</span>`;
    return `<section class="rating r${rating.level}"><span class="section-label">Balance der Woche</span>
    <h2>${rating.name}</h2>
    <div class="rate-bar" role="img" aria-label="Stufe ${rating.level + 1} von ${RATINGS.length}">${then ? `<i class="then" ${width(then)}></i>` : ''}<i ${width(rating)}></i></div>
    <div class="rate-names" aria-hidden="true">${RATINGS.map(label).join('')}</div>
    <p>${ratingText(rating, result, isPast)}${this.#missedText(rating, isPast)}</p></section>`;
  }
  // Wäre die Woche ohne Verpasstes besser bewertet, liegt es nicht am Plan
  #missedText({ level }, isPast) {
    const plan = rateWeek(analyze(shownDays()));
    if (!plan || plan.level <= level) return '';
    const name = plan.name.toLowerCase();
    return isPast ? ` Nach Plan wäre die Woche ${name} gewesen.` : ` Dein Plan an sich ist ${name}, es fehlt, was du verpasst hast.`;
  }
  // Statt der Bewertung, solange in der Woche nichts zählt
  #emptyHtml() {
    const lead = (title, text) => `<h2>${title}</h2><p class="muted">${text}</p>`;
    if (!offerDate()) return lead('Keine Bewertung', 'In dieser Woche ist nichts eingetragen, das zählt.');
    if (analyze(shownDays()).totalSets) return lead('Diese Woche fehlt noch alles', 'Verpasstes zählt nicht mit. Mit den Übungen unten holst du etwas davon auf.');
    return hasPlan(shownDays()) ? lead('Hier fehlt noch Kraft', 'Dehnen und Haltungen zählen nicht als Kraftsätze. Mit den Übungen unten machst du einen guten Anfang.')
      : lead('Hier ist noch nichts geplant', 'Mit den Übungen unten machst du einen guten Anfang.');
  }
  // Der Körper von vorne und hinten, jetzt und mit den Vorschlägen. Antippen zeigt ihn groß
  #figuresHtml(result, after, offered) {
    const legend = Object.entries(LEVEL_NAMES).map(([level, name]) => `<span><i class="lv-dot ${level}"></i>${name}</span>`).join('');
    const now = this.#bodyHtml(result, after ? 'Jetzt' : 'Dein Körper');
    const then = after ? `<span class="bal-arrow" aria-hidden="true">→</span>${this.#bodyHtml(after, offered === 1 ? 'Mit der Übung' : 'Mit den Übungen')}` : '';
    return `<button class="bal-figs" data-action="bal-large" aria-label="Figuren groß zeigen">${now}${then}</button><div class="bal-key">${legend}</div>`;
  }
  // Beide Seiten des Körpers mit Überschrift
  #bodyHtml(result, title) {
    const label = `${title}: Genug haben ${muscleList(muscleKeys(result, 'ok'), 20) || 'noch keine Muskeln'}`;
    return `<figure><figcaption>${title}</figcaption>${['front', 'back'].map(side => figureHtml(result, side, label)).join('')}</figure>`;
  }
  // Fenster mit dem Körper in groß, wie er jetzt dasteht
  showLarge() {
    modal.open('Dein Körper', `<div class="bal-large">${this.#bodyHtml(analyze(weekWithDone()), 'Von vorne und hinten')}</div>`);
    paintFigures(document.querySelector('.bal-large'));
  }
  // Überschrift der Vorschläge: was sie bringen
  #offerHead(result, after, offered) {
    const enough = muscleKeys(result, 'ok').length;
    const then = muscleKeys(after, 'ok').length;
    const [before, better] = [result, after].map(rateWeek);
    const number = ['', 'Eine Übung', 'Zwei Übungen', 'Drei Übungen'][offered];
    const isGood = before?.level === RATINGS.length - 1;
    const title = isGood ? `Wenn du magst: ${number.toLowerCase()} dazu` : `${number} ${offered === 1 ? 'macht' : 'machen'} deine Woche runder`;
    const rise = !before ? '' : better.level > before.level ? `Damit wird deine Balance ${better.name.toLowerCase()}. ` : better.points > before.points ? 'Wie weit du damit kommst, zeigt der blasse Teil im Balken. ' : '';
    const total = result.muscles.length;
    const muscles = then > enough ? `Dann bekommen ${then} statt ${enough} von ${total} Muskeln genug.` : `${enough} von ${total} Muskeln bekommen schon genug, die anderen kommen damit näher heran.`;
    return `<h3 class="offer-head">${title}</h3><p class="muted">${rise}${muscles}</p>`;
  }
  // Vorschläge mit Wahl der Geräte und des Tages, dazu der Coach
  #offerHtml(offer, result, after) {
    const row = id => {
      const ex = exById(id);
      const needy = muscles => muscles.filter(key => result.muscles.some(muscle => muscle.key === key && levelOf(muscle) !== 'ok'));
      const main = needy(ex.primary);
      const helped = needy(ex.secondary || []).slice(0, 2).map(key => MUSCLE_WORDS[key]);
      const swap = `<button class="ghost" data-action="bal-swap" data-id="${id}" aria-label="${esc(ex.name)} tauschen">⇄</button>`;
      return offerRow({ id }, `${muscleList(main.length ? main : ex.primary)}${helped.length ? `, hilft auch: ${sentence(helped)}` : ''}<br><span class="why">${esc(reasonFor(weekWithDone(), offerDate(), id))}</span>`, swap);
    };
    return `${after ? this.#offerHead(result, after, offer.length) : ''}
    ${gearSwitch()}
    ${offer.map(row).join('')}
    ${this.#respectHtml(offer)}
    ${offer.length ? dayChoice() + (offer.length > 1 ? addAllButton(offer.map(id => ({ id })), 'primary') : '') : `<p class="muted small">${withGear() ? 'Mit' : 'Ohne'} Geräte${withGear() ? 'n' : ''} fällt der App nichts ein, das noch viel bringt.</p>`}
    <button class="big" data-action="ask-coach">Mit Coach besprechen</button>
    <button class="ghost bal-short" data-action="counter">Wenig Zeit? Kurz gegensteuern</button>`;
  }

  // Was bei den Vorschlägen berücksichtigt ist: Beschwerden und die Zeit pro Training
  #respectHtml(offer) {
    const limit = ownMinutes();
    const texts = [
      pains().length && `Rücksicht genommen auf: ${pains().join(', ')}. Bei Schmerzen lass das bitte abklären.`,
      offer.length && limit && minutesWith(shownDays(), offerDate(), offer) > limit && `Mit den Übungen dauert der Tag länger als deine ${limit} Minuten. Ein anderer Tag passt besser.`,
    ].filter(Boolean);
    return texts.map(text => `<p class="note">${esc(text)}</p>`).join('');
  }

  // ------------------------------------------------------------ Genauer ansehen
  // Zugeklappte Einzelheiten. Zahlen und Tabellen für Fortgeschrittene gibt es nur im Expertenmodus
  #detailsHtml(result) {
    const { gaps, warnings, sportHelp, suggestions, push, pull } = result;
    const expert = isExpert();
    const good = muscleKeys(result, 'ok');
    const open = muscleKeys(result, 'missing');
    const hints = [...gaps.map(this.#gapHtml), ...warnings.map(({ text }) => warning(esc(text)))];
    return `<div class="more bal-more"><span class="section-label">Genauer ansehen</span>
    ${fold('Was schon gut läuft', good.length ? muscleList(good) : 'Noch nichts', `<p>${good.length ? `${muscleList(good, 20)} ${good.length === 1 ? 'bekommt' : 'bekommen'} in dieser Woche genug.` : 'Trag ein paar Übungen ein, dann siehst du hier, was genug bekommt.'}</p>`)}
    ${fold('Alle Muskeln', open.length ? `Es fehlt: ${muscleList(open, 2)}` : 'Geschafft, geplant, noch frei', this.#musclesHtml(result))}
    ${hints.length ? fold('Worauf du achten solltest', count(hints.length, 'Hinweis', 'Hinweise'), hints.join('')) : ''}
    ${sportHelp.length ? fold('Ausgleich zu deinem Sport', sentence(sportHelp.map(({ title }) => esc(title))), sportHelp.map(this.#sportHelpHtml).join('')) : ''}
    ${suggestions.length ? fold('Mehr passende Übungen', 'Zum Aussuchen', suggestions.map(this.#suggestionHtml).join('')) : ''}
    ${expert ? fold('Zahlen und Bewegungsmuster', `Drücken ${push}, Ziehen ${pull}`, this.#scoreHtml(result) + this.#basicsHtml(result) + this.#patternsHtml(result)) : ''}</div>`;
  }
  // Punktzahl und Kennzahlen
  #scoreHtml(result) {
    const { trainingDays, totalSets, push, pull } = result;
    return `<div class="score-plate">
      <div class="sc"><div class="score">${rateWeek(result)?.points ?? 0}</div><div class="sl">von 100</div></div>
      <div class="facts">
        ${fact('Tage', trainingDays)}
        ${fact('Sätze / Woche', totalSets)}
        ${fact('Drücken', push) + fact('Ziehen', pull)}
      </div>
    </div>
    <p class="note">Die große Zahl sagt, wie weit deine Muskeln versorgt sind, große zählen mehr. Bis 39 ist die Woche einseitig, ab 40 lückenhaft, ab 65 solide, ab 85 rund. Bleibt ein großer Bereich fast leer, ist sie höchstens lückenhaft, bei zweien einseitig. Bei einem Ungleichgewicht wie viel Drücken und wenig Ziehen ist sie höchstens solide.</p>`;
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
  // Balken je Muskel: schon geschafft, noch geplant, noch frei. Was fehlt, steht oben
  #musclesHtml({ muscles, sport }) {
    const start = weekStart();
    const done = weekReview(start).muscles;
    const isPast = start < weekStart(0);
    const order = ['missing', 'low', 'ok'];
    const sorted = [...muscles].sort((a, b) => order.indexOf(levelOf(a)) - order.indexOf(levelOf(b)) || a.ratio - b.ratio);
    const row = muscle => {
      const level = levelOf(muscle);
      const sets = Math.max(muscle.sets, done[muscle.key]);
      const share = n => Math.min(100, (n * 100) / Math.max(muscle.target, sets));
      const doneText = done[muscle.key] >= 0.25 ? `${fmtHalf(done[muscle.key])} geschafft, ` : '';
      return `<button class="mus" data-action="muscle" data-m="${muscle.key}">
        <span class="row"><i class="lv-dot ${level}"></i><b class="grow">${MUSCLE_WORDS[muscle.key]}</b><span class="muted small">${LEVEL_NAMES[level]}</span></span>
        <span class="mus-bar" aria-hidden="true"><i class="plan" style="width:${share(sets)}%"></i><i class="done" style="width:${share(done[muscle.key])}%"></i></span>
        <span class="muted small">${doneText}${fmtHalf(sets)} von etwa ${muscle.target} Sätzen${isPast ? '' : ' geplant'}${muscle.sport >= 0.25 ? `, davon Sport ${fmtHalf(muscle.sport)}` : ''}</span></button>`;
    };
    return `<div class="mus-key small muted"><span><i class="done"></i>Geschafft</span><span><i class="plan"></i>Noch geplant</span><span><i></i>Noch frei</span></div>
    ${sorted.map(row).join('')}
    <p class="note">Tipp einen Muskel an, dann siehst du, was ihn trifft und welche Übungen passen. Verpasstes zählt nicht mit.${isExpert() ? ' Sätze pro Muskelgruppe: Der Hauptmuskel zählt einen Satz, ein Hilfsmuskel einen halben. Die Richtwerte gelten für Einsteiger bis Mittel, Fortgeschrittene brauchen meist mehr.' : ''}${sport.count ? ' Sport ist grob geschätzt und auf Sätze umgerechnet.' : ''}</p>`;
  }

  // ------------------------------------------------------------ Bedienung
  // Schlägt statt dieser Übung eine andere vor
  skip(id) {
    this.#skipped.add(id);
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
  'bal-large': () => balanceView.showLarge(),
  'bal-swap': data => {
    balanceView.skip(data.id);
    router.renderInPlace();
  },
});

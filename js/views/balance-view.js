// Reiter „Balance“: Wie ausgewogen waren die letzten sieben Tage, wie werden die nächsten? Kommende und frühere Wochen einzeln.
// Dazu die Erholung, die Entwicklung über mehrere Wochen und der Rückblick auf das, was trainiert wurde.
import { exById, isExpert } from '../store.js';
import { balanceDays, hasPlan, lastDays, shownDays, week, weekStart } from '../weeks.js';
import { mainItems } from '../today.js';
import { mondayOf, today, trainDay } from '../dates.js';
import { MUSCLE_WORDS, PATTERNS } from '../exercises.js';
import { BASICS, MOVES } from '../traits.js';
import { motionFor } from '../motions3d-coach.js';
import { analyze } from '../analysis.js';
import { RATINGS, barPosition, muscleList, rateWeek, ratingText } from '../rating.js';
import { analyzeWith, minutesWith, reasonFor, suggestComplement } from '../complement.js';
import { ownMinutes, pains } from '../fit.js';
import { reviewHtml, shiftMonth } from '../ui/review.js';
import { developmentPage } from '../ui/development-page.js';
import { recoveryPage } from '../ui/recovery-page.js';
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
// Seiten neben der Balance: eigener Titel und Inhalt
const PAGES = {
  rest: { title: 'Erholung', page: recoveryPage },
  dev: { title: 'Entwicklung', page: developmentPage },
};
// Muskeln einer Stufe
const muscleKeys = (result, level) => result.muscles.filter(muscle => levelOf(muscle) === level).map(({ key }) => key);

// Bewertung der letzten und nächsten sieben Tage oder einer anderen Woche, dazu der Rückblick
class BalanceView extends View {
  title = 'Balance';
  #reviewDay = ''; // gewählter Tag im Rückblick, leer = Balance des Plans
  #page = ''; // gewählte Seite aus PAGES, leer = Balance
  #skipped = new Set(); // weggetauschte Vorschläge
  #bodies = []; // gezeigte Stände für die große Ansicht: [{ title, result }]

  // Kleine Zeile neben dem Titel
  meta() {
    if (this.#page && !this.#reviewDay) return '';
    return count(Object.values(balanceDays()).filter(day => mainItems(day).length).length, 'Trainingstag', 'Trainingstage');
  }

  // Zeichnet Balance, Erholung, Entwicklung oder Rückblick
  render() {
    const day = this.#reviewDay;
    const open = new Set([...$view.querySelectorAll('.bal-more details[open]')].map(details => details.dataset.fold));
    if (day) $view.innerHTML = `<button class="ghost" data-action="rev-off">‹ Zur ${this.title}</button>${reviewHtml(day)}`;
    else $view.innerHTML = this.#switchHtml() + (PAGES[this.#page]?.page.html() ?? this.#planHtml(analyze(balanceDays())));
    for (const details of $view.querySelectorAll('.bal-more details')) details.open = open.has(details.dataset.fold); // was offen war, bleibt offen
    paintFigures($view);
  }

  // Umschalter zwischen den Seiten
  #switchHtml() {
    const button = (label, page) => [label, `data-action="bal-page" data-page="${page}"`, this.#page === page];
    return switcher([button('Balance', ''), ...Object.entries(PAGES).map(([page, { title }]) => button(title, page))]);
  }
  // Zeigt eine Seite aus PAGES, leer = die Balance
  showPage(page) {
    this.#page = page;
    this.title = PAGES[page]?.title || 'Balance';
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
    const isPast = week() < 0; // dort gibt es nichts mehr einzutragen
    const offer = isPast ? [] : this.#offerFor(offerDate());
    const after = offer.length ? analyzeWith(balanceDays(), offerDate(), offer) : null;
    const withOffer = after && { title: offer.length === 1 ? 'Mit der Übung' : 'Mit den Übungen', result: after };
    const stages = this.#stages(result, withOffer);
    this.#bodies = week() || !after ? stages : [...stages, withOffer];
    return `<div class="balance">
    <div class="bal-cols">${stages.map(this.#stageHtml).join('')}</div>${this.#legendHtml()}
    ${this.#verdictHtml(result, stages[0].result)}
    ${isPast ? '' : this.#offerHtml(offer, result, after)}
    ${this.#detailsHtml(result, stages)}
    <button class="ghost bal-review" data-action="rev-on">Rückblick auf ältere Tage</button></div>${week() ? weekBar() : weekBar('Nächste 7 Tage', trainDay())}`;
  }
  // Übungen, die am meisten bringen. Sind alle Vorschläge weggetauscht, geht es von vorne los
  #offerFor(date) {
    const suggest = () => suggestComplement(balanceDays(), date, { withGear: withGear(), avoid: [...this.#skipped] });
    const offer = suggest();
    if (offer.length || !this.#skipped.size) return offer;
    this.#skipped.clear();
    return suggest();
  }
  // Was nebeneinander steht: [{ title, result, after }]. Jetzt die letzten und die nächsten sieben Tage, in einer kommenden Woche
  // der Plan ohne und mit den Vorschlägen, in einer früheren nur, was gemacht wurde. after: Ergebnis mit den Vorschlägen
  #stages(result, withOffer) {
    if (!week()) return [{ title: 'Letzte 7 Tage', result: analyze(lastDays()) }, { title: 'Nächste 7 Tage', result, after: withOffer?.result }];
    if (week() < 0) return [{ title: 'Gemacht', result }];
    return [{ title: 'Geplant', result }, withOffer].filter(Boolean);
  }
  // Ein Stand: Stufe, Balken und der Körper von vorne und hinten. Mit den Vorschlägen wächst der Balken blass weiter
  #stageHtml = ({ title, result, after }) => {
    const rating = rateWeek(result);
    const then = after && rateWeek(after);
    const width = entry => `style="width:${barPosition(entry).toFixed(1)}%"`;
    const step = rating ? `Stufe ${rating.level + 1} von ${RATINGS.length}` : 'Ohne Bewertung';
    return `<section class="bal-col ${rating ? `r${rating.level}` : ''}"><span class="section-label">${title}</span>
    <h2>${rating?.name || 'Noch leer'}</h2>
    <div class="rate-bar" aria-hidden="true">${then ? `<i class="then" ${width(then)}></i>` : ''}${rating ? `<i ${width(rating)}></i>` : ''}</div>
    <span class="small muted">${step}</span>
    <button class="bal-figs" data-action="bal-large" aria-label="${title}: Körper groß zeigen">${this.#bodyHtml({ title, result })}</button></section>`;
  };
  // Beide Seiten des Körpers
  #bodyHtml({ title, result }) {
    const label = `${title}: Genug haben ${muscleList(muscleKeys(result, 'ok'), 20) || 'noch keine Muskeln'}`;
    return ['front', 'back'].map(side => figureHtml(result, side, label)).join('');
  }
  // Was die Farben heißen
  #legendHtml() {
    return `<div class="bal-key">${Object.entries(LEVEL_NAMES).map(([level, name]) => `<span><i class="lv-dot ${level}"></i>${name}</span>`).join('')}</div>`;
  }
  // Ein paar Sätze: Wie gut ist es, und muss man etwas ändern? last: Ergebnis der letzten sieben Tage
  #verdictHtml(result, last) {
    const rating = rateWeek(result);
    const texts = week() ? [rating ? ratingText(rating, result, week() < 0) : this.#emptyText(), this.#missedText(rating)]
      : [rating ? this.#trendText(rating, rateWeek(last)) : '', rating ? ratingText(rating, result) : this.#emptyText(), this.#unplannedText()];
    return `<p class="bal-verdict">${texts.filter(Boolean).join(' ')}</p>`;
  }
  // Werden die nächsten sieben Tage besser oder schlechter als die letzten?
  #trendText({ level }, last) {
    if (!last) return 'In den letzten 7 Tagen ist nichts abgehakt.';
    if (level > last.level) return 'Es geht aufwärts: Die nächsten 7 Tage werden ausgewogener als die letzten.';
    return level < last.level ? 'Achtung: Die nächsten 7 Tage werden weniger ausgewogen als die letzten.' : 'Die nächsten 7 Tage werden ähnlich wie die letzten.';
  }
  // Reichen die nächsten sieben Tage in eine Woche ohne Plan, erklärt das eine schwache Bewertung
  #unplannedText() {
    const isMonday = mondayOf(trainDay()) === trainDay();
    return isMonday || hasPlan(shownDays(weekStart(1))) ? '' : 'Ab Montag ist noch nichts geplant, das zählt hier mit.';
  }
  // Wäre eine frühere Woche ohne Verpasstes besser bewertet, liegt es nicht am Plan
  #missedText(rating) {
    const plan = week() < 0 && rateWeek(analyze(shownDays()));
    return plan && plan.level > (rating?.level ?? -1) ? `Nach Plan wäre die Woche ${plan.name.toLowerCase()} gewesen.` : '';
  }
  // Statt der Bewertung, solange nichts zählt
  #emptyText() {
    if (week() < 0) return 'In dieser Woche ist nichts eingetragen, das zählt.';
    return hasPlan(balanceDays()) ? 'Hier fehlt noch Kraft: Dehnen und Haltungen zählen nicht als Kraftsätze. Mit den Übungen unten machst du einen guten Anfang.'
      : 'Hier ist noch nichts geplant. Mit den Übungen unten machst du einen guten Anfang.';
  }
  // Fenster mit allen gezeigten Ständen in groß, auch wie es mit den Vorschlägen aussieht
  showLarge() {
    const body = stage => `<figure><figcaption>${stage.title}</figcaption>${this.#bodyHtml(stage)}</figure>`;
    modal.open('Dein Körper', `<div class="bal-large">${this.#legendHtml()}${this.#bodies.map(body).join('')}</div>`);
    paintFigures(document.querySelector('.bal-large'));
  }
  // Überschrift der Vorschläge: was sie bringen
  #offerHead(result, after, offered) {
    const enough = muscleKeys(result, 'ok').length;
    const then = muscleKeys(after, 'ok').length;
    const [before, better] = [result, after].map(rateWeek);
    const number = ['', 'Eine Übung', 'Zwei Übungen', 'Drei Übungen'][offered];
    const isGood = before?.level === RATINGS.length - 1;
    const title = isGood ? `Wenn du magst: ${number[0].toLowerCase() + number.slice(1)} dazu` : `${number} ${offered === 1 ? 'macht' : 'machen'} deine Woche runder`;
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
      return offerRow({ id }, `${muscleList(main.length ? main : ex.primary)}${helped.length ? `, hilft auch: ${sentence(helped)}` : ''}<br><span class="why">${esc(reasonFor(balanceDays(), offerDate(), id))}</span>`, swap);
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
      offer.length && limit && minutesWith(balanceDays(), offerDate(), offer) > limit && `Mit den Übungen dauert der Tag länger als deine ${limit} Minuten. Ein anderer Tag passt besser.`,
    ].filter(Boolean);
    return texts.map(text => `<p class="note">${esc(text)}</p>`).join('');
  }

  // ------------------------------------------------------------ Genauer ansehen
  // Zugeklappte Einzelheiten. Zahlen und Tabellen für Fortgeschrittene gibt es nur im Expertenmodus
  #detailsHtml(result, stages) {
    const { gaps, warnings, sportHelp, suggestions, push, pull } = result;
    const expert = isExpert();
    const good = muscleKeys(result, 'ok');
    const open = muscleKeys(result, 'missing');
    const hints = [...gaps.map(this.#gapHtml), ...warnings.map(({ text }) => warning(esc(text)))];
    return `<div class="more bal-more"><span class="section-label">Genauer ansehen</span>
    ${fold('Was schon gut läuft', good.length ? muscleList(good) : 'Noch nichts', `<p>${good.length ? `${muscleList(good, 20)} ${good.length === 1 ? 'bekommt' : 'bekommen'} genug.` : 'Trag ein paar Übungen ein, dann siehst du hier, was genug bekommt.'}</p>`)}
    ${fold('Alle Muskeln', open.length ? `Es fehlt: ${muscleList(open, 2)}` : 'Sätze je Muskel', this.#musclesHtml(result, stages))}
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
  // Balken je Muskel, für jeden gezeigten Stand einer. Was fehlt, steht oben
  #musclesHtml({ muscles, sport }, stages) {
    const order = ['missing', 'low', 'ok'];
    const sorted = [...muscles].sort((a, b) => order.indexOf(levelOf(a)) - order.indexOf(levelOf(b)) || a.ratio - b.ratio);
    const bar = (title, muscle) => `<span class="mus-line"><span>${title}</span><span class="mus-bar" aria-hidden="true"><i class="lv-dot ${levelOf(muscle)}" style="width:${Math.min(100, (muscle.sets * 100) / muscle.target)}%"></i></span><span>${fmtHalf(muscle.sets)}</span></span>`;
    const row = muscle => {
      const level = levelOf(muscle);
      const bars = stages.map(({ title, result }) => bar(title, result.muscles.find(({ key }) => key === muscle.key)));
      return `<button class="mus" data-action="muscle" data-m="${muscle.key}">
        <span class="row"><i class="lv-dot ${level}"></i><b class="grow">${MUSCLE_WORDS[muscle.key]}</b><span class="muted small">${LEVEL_NAMES[level]}</span></span>
        ${bars.join('')}
        <span class="muted small">Gut sind etwa ${muscle.target} Sätze.${muscle.sport >= 0.25 ? ` Dein Sport zählt wie ${fmtHalf(muscle.sport)}.` : ''}</span></button>`;
    };
    return `${sorted.map(row).join('')}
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
  'bal-page': data => {
    balanceView.showPage(data.page);
    router.render();
  },
  'bal-large': () => balanceView.showLarge(),
  'bal-swap': data => {
    balanceView.skip(data.id);
    router.renderInPlace();
  },
});

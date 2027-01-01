// Seite „Erholung“ im Reiter „Balance“: welche Muskeln bereit sind, ob die Woche genug Ruhe lässt und was an ruhige Tage passt.
import { update } from '../store.js';
import { MUSCLE_WORDS } from '../exercises.js';
import { HARD, REST_SPORTS, muscleStates, weekRest } from '../recovery.js';
import { newSport, sportName, sportText } from '../sports.js';
import { shownDay, weekDays } from '../weeks.js';
import { DAYS, addDays, keyOf, mondayOf, trainDay } from '../dates.js';
import { muscleList } from '../rating.js';
import { esc, sentence } from '../format.js';
import { dayText } from '../dialogs/offers.js';
import { actions } from './actions.js';
import { router } from './router.js';
import { undoToast } from './notify.js';
import { figureHtml } from './balance-figure.js';
import { sportThumb } from './exercise-media.js';
import { shortDate } from './week-texts.js';

const STATE_NAMES = { ok: 'Bereit', low: 'Ab morgen', missing: 'Müde' };
const REST_MIN = 30; // Dauer und Anstrengung beim Eintragen, im Plan änderbar
const REST_LEVEL = 1;
const MAX_PAIRS = 3; // mehr Hinweise liest niemand

// Abschnitt mit Überschrift
const section = (title, html) => `<h3 class="offer-head">${title}</h3>${html}`;
// Hinweis im Kasten, ohne das Wort „Achtung“, denn es sind Faustregeln
const hint = text => `<div class="card warn plain small">${esc(text)}</div>`;
// Erster Buchstabe groß
const upperFirst = text => text[0].toUpperCase() + text.slice(1);
// „Heute“, „Morgen“ oder „Sa 2.1.“
function dayLabel(date) {
  const names = { [trainDay()]: 'Heute', [addDays(trainDay(), 1)]: 'Morgen' };
  return names[date] || `${DAYS.find(day => day.key === keyOf(date)).short} ${shortDate(date)}`;
}
// „heute“, „morgen“ oder „Sonntag“
const dayWord = date => dayText(date).replace(/^am /, '');
// „ab morgen“ oder „ab Sonntag“
const fromText = date => `ab ${dayWord(date)}`;
// „gestern“, sonst wie dayText
const nearText = date => (date === addDays(trainDay(), -1) ? 'gestern' : dayText(date));

// Merkt sich den gewählten ruhigen Tag, solange die App offen ist
class RecoveryPage {
  #date = '';

  // Wählt den Tag, an den die Erholung kommt
  chooseDay(date) {
    this.#date = date;
  }

  // Die ganze Seite
  html() {
    const states = muscleStates();
    const rest = weekRest();
    return `<div class="balance recovery">
    ${this.#bodyHtml(states)}
    ${section('Deine nächsten 7 Tage', this.#weekHtml(rest))}
    ${section('Ruhige Tage nutzen', this.#quietHtml(rest.quiet))}
    <div class="more bal-more">${this.#musclesHtml(states)}${this.#rulesHtml()}</div></div>`;
  }

  // ------------------------------------------------------------ Muskeln
  // Körper in den Farben der Erholung und in Worten, was noch müde ist
  #bodyHtml(states) {
    const ready = states.filter(({ left }) => !left);
    const tired = states.filter(({ left }) => left);
    const label = tired.length ? `Noch müde: ${muscleList(tired.map(({ key }) => key), 20)}` : 'Alle Muskeln sind bereit';
    const title = !tired.length ? 'Alles bereit' : ready.length ? `${ready.length} von ${states.length} Muskeln bereit` : 'Heute ist Pause dran';
    const keys = Object.entries(STATE_NAMES).map(([status, name]) => `<span><i class="lv-dot ${status}"></i>${name}</span>`).join('');
    return `<h2>${title}</h2>
    <p>${this.#tiredText(tired)}</p>
    <div class="bal-figs rec-figs">${['front', 'back'].map(view => figureHtml({ muscles: states }, view, label)).join('')}</div>
    <div class="bal-key">${keys}</div>`;
  }
  // „Ab morgen wieder bereit: Brust und Trizeps.“ Ein Satz je Tag
  #tiredText(tired) {
    if (!tired.length) return 'In den letzten zwei Tagen war kein Muskel hart dran. Du kannst trainieren, was du magst.';
    const dates = [...new Set(tired.map(({ readyOn }) => readyOn))].sort();
    return dates.map(date => `${upperFirst(fromText(date))} wieder bereit: ${esc(muscleList(tired.filter(({ readyOn }) => readyOn === date).map(({ key }) => key), 4))}.`).join(' ');
  }
  // Alle Muskeln, müde zuerst, mit dem Grund
  #musclesHtml(states) {
    const row = ({ key, left, readyOn, causes, status }) => `<button class="mus" data-action="muscle" data-m="${key}">
      <span class="row"><i class="lv-dot ${status}"></i><b class="grow">${MUSCLE_WORDS[key]}</b><span class="muted small">${left ? fromText(readyOn) : 'bereit'}</span></span>
      ${causes.length ? `<span class="muted small">${esc(causes.slice(0, 3).join(', '))}</span>` : ''}</button>`;
    const sorted = [...states].sort((a, b) => b.left - a.left);
    return `<details data-fold="Erholung je Muskel"><summary>Alle Muskeln<span class="small muted">Wann bereit und wovon müde</span></summary>${sorted.map(row).join('')}</details>`;
  }

  // ------------------------------------------------------------ Woche
  // Hinweise zu Ruhetagen und zu Muskeln, die zweimal hintereinander dran sind
  #weekHtml({ pairs, streak, quiet, isEmpty }) {
    if (isEmpty) return '<p class="muted">Noch nichts Anstrengendes geplant. Sobald etwas im Plan steht, siehst du hier, ob genug Pause dabei ist.</p>';
    const pairText = ({ from, to, muscles }) => {
      const advice = from < trainDay() ? 'Mach das heute leichter oder nimm andere Muskeln.' : 'Ein Tag Pause dazwischen wäre besser, oder mach den zweiten Tag leichter.';
      return `${upperFirst(nearText(from))} und ${dayText(to)} ${muscles.length > 1 ? 'sind' : 'ist'} ${muscleList(muscles)} hart dran. ${advice}`;
    };
    const hints = [
      streak && `Kein Ruhetag in Sicht: Das wären ${streak.count} anstrengende Tage am Stück. Am leichtesten fällt eine Pause ${dayText(streak.lightest)}.`,
      ...pairs.slice(0, MAX_PAIRS).map(pairText),
      pairs.length > MAX_PAIRS && 'An weiteren Tagen ist es genauso. Vielleicht lassen sich im Plan zwei Tage tauschen.',
    ].filter(Boolean);
    const calm = quiet.length ? `Ruhige Tage: ${sentence(quiet.map(dayWord))}.` : '';
    const good = hints.length ? '' : 'Passt so: Jeder Muskel bekommt seine Pause. ';
    return `${good || calm ? `<p>${good}${calm}</p>` : ''}${hints.map(hint).join('')}`;
  }

  // ------------------------------------------------------------ Erholung eintragen
  // Ruhige Tage zur Auswahl und was sich dort eintragen lässt
  #quietHtml(quiet) {
    if (!quiet.length) return '<p class="muted">In den nächsten 7 Tagen ist kein ruhiger Tag dabei.</p>';
    const date = quiet.includes(this.#date) ? this.#date : quiet[0];
    const chip = day => `<button class="${day === date ? 'on' : ''}" aria-pressed="${day === date}" data-action="recover-day" data-date="${day}">${dayLabel(day)}</button>`;
    return `<p class="muted">Tut gut und zählt nicht als Training. Müde Muskeln werden davon aber nicht schneller bereit.</p>
    <div class="chips offer-days" role="group" aria-label="An welchem ruhigen Tag?">${quiet.map(chip).join('')}</div>
    ${REST_SPORTS.map(sport => this.#restRow(sport, date)).join('')}`;
  }
  // Zeile für eine Art Erholung mit Plus-Knopf, oder mit Haken, wenn sie an dem Tag schon steht
  #restRow({ id, name }, date) {
    const entry = shownDay(date)?.sport.find(planned => planned.id === id) || newSport(id, REST_MIN, REST_LEVEL);
    const isPlanned = !!shownDay(date)?.sport.includes(entry);
    const button = isPlanned
      ? `<button disabled aria-label="${esc(name)} steht schon ${dayText(date)}">✓</button>`
      : `<button data-action="recover-add" data-id="${id}" data-date="${date}" aria-label="${esc(name)} ${dayText(date)} eintragen">+</button>`;
    return `<div class="ex-row offer"><img src="${sportThumb(id)}" alt=""><div class="grow"><div class="name">${esc(name)}</div><div class="meta">${esc(sportText(entry).replace(`${name}, `, ''))}</div></div>${button}</div>`;
  }

  // ------------------------------------------------------------ Regeln
  // Wie die App rechnet und wie sicher das ist
  #rulesHtml() {
    return `<details data-fold="So rechnet die App"><summary>So rechnet die App<span class="small muted">Faustregeln, keine Messung</span></summary>
    <p>Ab etwa ${HARD} Sätzen an einem Tag gilt ein Muskel als hart trainiert und bekommt zwei Tage Pause, rund 48 Stunden. Bei weniger reicht ein Tag. Hilfsmuskeln zählen halb, Sport ist grob geschätzt. Es zählt nur, was du abgehakt hast.</p>
    <p>Wie lange du wirklich brauchst, hängt auch von Schlaf, Erfahrung und davon ab, wie nah du ans Limit gehst. Trainierst du einmal zwei Tage hintereinander, ist das nicht schlimm: In einer kleinen Studie über sieben Wochen wurden beide Gruppen gleich stark. Hör also vor allem auf dein Gefühl.</p></details>`;
  }
}
export const recoveryPage = new RecoveryPage();

// Trägt Erholung an einem Tag ein, mit „Rückgängig“
function addRest({ id, date }) {
  const entry = newSport(id, REST_MIN, REST_LEVEL);
  const planDay = () => weekDays(mondayOf(date))[keyOf(date)];
  update(() => { planDay().sport.push(entry); });
  router.renderInPlace();
  undoToast(`${sportName(id)} ${dayText(date)} eingetragen`, () => {
    update(() => { planDay().sport = planDay().sport.filter(({ uid }) => uid !== entry.uid); });
    router.renderInPlace();
  });
}

actions.register({
  'recover-day': ({ date }) => {
    recoveryPage.chooseDay(date);
    router.renderInPlace();
  },
  'recover-add': addRest,
});

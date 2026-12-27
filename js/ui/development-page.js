// Seite „Entwicklung“ im Reiter „Balance“: oben das Fazit in Worten, dann wie oft trainiert,
// das Volumen, die Kraftentwicklung und was der Körper bekommt.
// Genaue Werte gibt es nur im Expertenmodus. Dazu die Kurve im Verlauf einer Übung.
import { isExpert } from '../store.js';
import { MUSCLE_WORDS } from '../exercises.js';
import { RANGES, development, streak, weightChange } from '../development.js';
import { muscleList } from '../rating.js';
import { today } from '../dates.js';
import { count, dateDe, esc, fmt, fmtHalf, effortTxt, setTxt } from '../format.js';
import { actions } from './actions.js';
import { router } from './router.js';
import { fact, options, switcher } from './parts.js';
import { LEVEL_NAMES, figureHtml, levelOf } from './balance-figure.js';
import { thumb } from './exercise-media.js';

const TOP = 5; // so viele Übungen stehen offen da, der Rest ist zugeklappt
// Mehr oder weniger ist erst der Rede wert ab so vielen Sätzen pro Woche und ab diesem Anteil
const MUSCLE_CHANGE = 1;
const MUSCLE_SHARE = 0.2;

// Abschnitt mit Überschrift
const section = (title, html) => `<h3 class="offer-head">${title}</h3>${html}`;
// Zugeklappter Abschnitt
const fold = (title, info, html) => `<details data-fold="${title}"><summary>${title}<span class="small muted">${info}</span></summary>${html}</details>`;
// „3 Trainings“
const trainings = n => count(n, 'Training', 'Trainings');

// ---------------------------------------------------------------- Kurven
// Punkte einer Kurve als [x, y] in einem Feld der Größe width × height. x folgt dem Datum, pad ist der Rand, left der links
function place(points, width, height, pad, left = pad) {
  const times = points.map(({ date }) => Date.parse(date));
  const values = points.map(({ value }) => value);
  const scale = (list, size, from = pad) => {
    const [min, max] = [Math.min(...list), Math.max(...list)];
    return value => (max > min ? from + ((value - min) / (max - min)) * (size - pad - from) : (size - pad + from) / 2);
  };
  const [x, y] = [scale(times, width, left), scale(values, height)];
  return points.map((_, i) => [x(times[i]), height - y(values[i])].map(n => Math.round(n * 10) / 10));
}
// Kleine Kurve neben einer Übung, nur der letzte Punkt ist betont
function sparkHtml(points) {
  const spots = place(points, 72, 32, 5);
  const [x, y] = spots.at(-1);
  return `<svg class="spark" viewBox="0 0 72 32" aria-hidden="true"><polyline points="${spots.join(' ')}"/><circle cx="${x}" cy="${y}" r="4"/></svg>`;
}
// Große Kurve im Verlauf einer Übung: der beste Satz je Training. points: aus bestSets()
export function curveHtml(points) {
  if (points.length < 2) return '';
  const note = '<p class="note">Die Höhe folgt der geschätzten Maximalkraft: Gewicht × (1 + Wiederholungen ÷ 30). So zählen mehr Gewicht und mehr Wiederholungen. Es bleibt eine Schätzung.</p>';
  return `<span class="section-label">Dein bester Satz je Training</span>${plotHtml(points)}${Number(points.at(-1).entry.weight) ? note : ''}`;
}
// Kurve mit einem Punkt je Training, Antippen nennt den Satz darunter. axis: Einheit für Beschriftungen am linken Rand
function plotHtml(points, axis = '') {
  const shown = points.slice(-30); // mehr Punkte lassen sich nicht mehr einzeln antippen
  const [width, height] = [320, 130];
  const spots = place(shown, width, height, 12, axis ? 58 : 12);
  const dot = ([x, y], i) => `<circle class="${i === shown.length - 1 ? 'on' : ''}" cx="${x}" cy="${y}" r="4"/>`;
  const values = shown.map(({ value }) => value);
  const line = value => {
    const y = spots[values.indexOf(value)][1];
    return `<line x1="58" x2="${width}" y1="${y}" y2="${y}"/><text x="6" y="${y + 4}">${fmt(value)} ${esc(axis)}</text>`;
  };
  const lines = axis ? [...new Set([Math.max(...values), Math.min(...values)])].map(line).join('') : '';
  // Jeder Punkt reicht zum Antippen bis zur Mitte zwischen seinen Nachbarn
  const area = ([x], i) => {
    const from = i ? (spots[i - 1][0] + x) / 2 : 0;
    const to = i < spots.length - 1 ? (x + spots[i + 1][0]) / 2 : width;
    return `<rect data-action="curve-point" data-n="${i}" data-text="${esc(pointText(shown[i]))}" x="${from}" y="0" width="${to - from}" height="${height}"><title>${esc(pointText(shown[i]))}</title></rect>`;
  };
  return `<div class="curve">
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Kurve von ${esc(pointText(shown[0]))} bis ${esc(pointText(shown.at(-1)))}">${lines}<polyline points="${spots.join(' ')}"/>${spots.map(dot).join('')}${spots.map(area).join('')}</svg>
    <div class="row small muted"><span class="grow">${dateDe(shown[0].date)}</span><span>${dateDe(shown.at(-1).date)}</span></div>
    <p class="curve-text" aria-live="polite">${esc(pointText(shown.at(-1)))}</p></div>`;
}
// „24.12.: 8 × 22,5 kg, RPE 8“
const pointText = ({ date, entry }) => `${dateDe(date)}: ${setTxt(entry)}${effortTxt(entry) ? `, ${effortTxt(entry)}` : ''}`;
// Zeile „RPE 9 → 7“: Gleiches Gewicht, das leichter fällt, ist auch ein Fortschritt. Nur bei zwei Angaben von 1 bis 10
const effortChange = (first, last) => (first.rpe && last.rpe ? `<div class="meta">RPE ${first.rpe} → ${last.rpe}</div>` : '');
// Hebt den angetippten Punkt hervor und nennt seinen Satz
function choosePoint({ n, text }, element) {
  const box = element.closest('.curve');
  box.querySelectorAll('circle').forEach((dot, i) => dot.classList.toggle('on', i === Number(n)));
  box.querySelector('.curve-text').textContent = text;
}

// ---------------------------------------------------------------- Seite
// Merkt sich Zeitraum, gewählten Balken, Art des Volumens und Übung der Kurve, solange die App offen ist
class DevelopmentPage {
  #range = RANGES[0];
  #bar = -1; // gewählter Balken, -1 = der letzte. Gilt für beide Diagramme
  #inSets = null; // Volumen in Sätzen statt Gewicht, null = noch nicht gewählt
  #exId = ''; // Übung der großen Kurve, leer = die mit der größten Steigerung

  // Wechselt den Zeitraum
  chooseRange(n) {
    this.#range = RANGES[n];
    this.#bar = -1;
  }
  // Wählt einen Balken
  chooseBar(n) {
    this.#bar = n;
  }

  // Zeigt das Volumen in Sätzen oder in Gewicht
  chooseVolume(inSets) {
    this.#inSets = inSets;
  }
  // Wählt die Übung der großen Kurve
  chooseExercise(exId) {
    this.#exId = exId;
  }

  // Die ganze Seite
  html() {
    const result = development(this.#range);
    const chips = RANGES.map((range, n) => `<button class="${range === this.#range ? 'on' : ''}" aria-pressed="${range === this.#range}" data-action="dev-range" data-n="${n}">${range.name}</button>`);
    const isEmpty = !result.total.training && !result.total.sportOnly;
    return `<div class="balance dev">
    <div class="chips">${chips.join('')}</div>
    ${this.#verdictHtml(result)}
    ${isEmpty ? '' : `${this.#factsHtml(result)}${this.#barsHtml(result.bars)}${this.#volumeHtml(result.bars)}${this.#exercisesHtml(result.exercises)}${this.#bodyHtml(result)}`}
    ${isExpert() && !isEmpty ? this.#expertHtml(result) : ''}
    ${result.hasLog ? '<button class="ghost bal-review" data-action="rev-on">Rückblick auf einzelne Tage</button>' : ''}</div>`;
  }

  // ------------------------------------------------------------ Fazit
  // Eine Überschrift und ein paar Sätze: Geht es voran?
  #verdictHtml(result) {
    const [title, text] = this.#verdict(result);
    return `<h2>${title}</h2><p class="bal-verdict">${text}</p>`;
  }
  // [Überschrift, Text]
  #verdict({ hasLog, total, before, exercises }) {
    const period = `In den letzten ${this.#range.weeks} Wochen`;
    if (!hasLog) return ['Hier wächst deine Übersicht', 'Hake im Training deine Sätze ab. Dann siehst du hier, wie oft du trainierst und wo du stärker wirst.'];
    const days = total.training + total.sportOnly;
    if (!days) return ['Gerade ist Pause', `${period} ist nichts abgehakt. Mit dem nächsten Training geht es hier weiter.`];
    const often = this.#oftenText(days, before);
    if (!total.training) return ['Du bleibst in Bewegung', `${often} Bisher war es nur Sport. Wo du stärker wirst, zeigt sich mit Kraftübungen.`];
    if (!exercises.length) return ['Der Anfang ist gemacht', `${often} Sobald du eine Übung ein zweites Mal machst, siehst du hier, ob du stärker wirst.`];
    const up = exercises.filter(({ trend }) => trend > 0);
    const down = exercises.filter(({ trend }) => trend < 0);
    const share = up.length === exercises.length ? (up.length === 1 ? 'deiner Übung' : `allen ${up.length} Übungen`) : `${up.length} von ${exercises.length} Übungen`;
    const upText = up.length ? `Bei ${share} schaffst du mehr als am Anfang, am meisten bei ${esc(up[0].ex.name)}.` : '';
    if (up.length * 2 >= exercises.length) return ['Du wirst stärker', `${upText} ${often}`];
    if (down.length * 2 > exercises.length) return ['Zuletzt etwas leichter', `Bei ${down.length} von ${exercises.length} Übungen war es zuletzt weniger als am Anfang. Das kann an Müdigkeit, einer Pause oder einer bewusst leichten Woche liegen. ${often}`];
    return ['Du hältst dein Niveau', `${upText || 'Bei deinen Übungen schaffst du etwa so viel wie am Anfang.'} ${often}`];
  }
  // Wie oft aktiv, mit Vergleich zum Zeitraum davor
  #oftenText(days, before) {
    const text = `Du warst an ${count(days, 'Tag', 'Tagen')} aktiv`;
    if (!before) return `${text}.`;
    const more = days - before.training - before.sportOnly;
    return more ? `${text}, das ${Math.abs(more) === 1 ? 'ist einer' : `sind ${Math.abs(more)}`} ${more > 0 ? 'mehr' : 'weniger'} als in den ${this.#range.weeks} Wochen davor.` : `${text}, genauso oft wie in den ${this.#range.weeks} Wochen davor.`;
  }
  // Drei Zahlen auf einen Blick
  #factsHtml({ total, exercises }) {
    return `<div class="facts">${fact('Trainings', total.training, { fill: true })}${fact('Wochen am Stück', streak())}${fact('Bestwerte', exercises.filter(({ isBest }) => isBest).length)}</div>`;
  }

  // ------------------------------------------------------------ Wie oft
  // Ein Balken je Woche, bei einem Jahr je vier Wochen: unten Trainingstage, darüber Tage nur mit Sport
  #barsHtml(bars) {
    const days = ({ training, sportOnly }) => training + sportOnly;
    const most = Math.max(3, ...bars.map(days));
    const part = (name, n) => (n ? `<i class="${name}" style="height:${(n * 100) / most}%"></i>` : '');
    const stack = bar => part('sp', bar.sportOnly) + part('tr', bar.training);
    const hasSport = bars.some(({ sportOnly }) => sportOnly);
    return section('Wie oft du trainierst', `${this.#chartHtml(bars, days, stack, this.#barText)}
    ${hasSport ? '<div class="bal-key dev-key"><span><i class="lv-dot tr"></i>Tage mit Training</span><span><i class="lv-dot sp"></i>Nur Sport</span></div>' : ''}`);
  }
  // Balken zum Antippen mit einer Zeile darunter. number(bar): Zahl darüber, stack(bar): Teile des Balkens, text(bar, n): Zeile
  #chartHtml(bars, number, stack, text) {
    const chosen = this.#bar < 0 ? bars.length - 1 : this.#bar;
    const button = (bar, n) => `<button class="${n === chosen ? 'on' : ''}" aria-pressed="${n === chosen}" data-action="dev-bar" data-n="${n}" aria-label="${text(bar, n)}"><b>${number(bar) || ''}</b><span class="dev-stack">${stack(bar)}</span></button>`;
    return `<div class="dev-bars">${bars.map(button).join('')}</div>
    <div class="row small muted"><span class="grow">${dateDe(bars[0].from)}</span><span>${bars.at(-1).to === today() ? 'Heute' : dateDe(bars.at(-1).to)}</span></div>
    <p class="dev-bar-text" aria-live="polite">${text(bars[chosen], chosen)}</p>`;
  }
  // „21.12. bis 27.12.: 3 Trainings, 1 Tag nur Sport“
  #barText({ from, to, training, sportOnly }) {
    const done = [training && trainings(training), sportOnly && `${count(sportOnly, 'Tag', 'Tage')} nur Sport`].filter(Boolean).join(', ');
    return `${dateDe(from)} bis ${dateDe(to)}: ${done || 'nichts abgehakt'}`;
  }

  // ------------------------------------------------------------ Volumen
  // Trainingsvolumen je Balken, als bewegtes Gewicht oder als Sätze. Ohne ein einziges Gewicht zählen von selbst die Sätze
  #volumeHtml(bars) {
    const heaviest = Math.max(...bars.map(({ kg }) => kg));
    const inSets = this.#inSets ?? !heaviest;
    const amount = bar => (inSets ? bar.sets : bar.kg);
    const inTons = heaviest >= 1000;
    const most = Math.max(1, ...bars.map(amount));
    const number = bar => (inSets ? bar.sets : inTons ? fmt(Math.round(bar.kg / 100) / 10) : Math.round(bar.kg));
    const stack = bar => (amount(bar) ? `<i class="tr" style="height:${(amount(bar) * 100) / most}%"></i>` : '');
    const text = (bar, n) => `${dateDe(bar.from)} bis ${dateDe(bar.to)}: ${this.#volumeText(bar, bars[n - 1], amount)}`;
    const button = (label, on) => [label, `data-action="dev-volume" data-on="${on ? '1' : ''}"`, inSets === on];
    const unitName = inTons ? 'Tonnen' : 'Kilo';
    return section(`Trainingsvolumen pro ${this.#range.step === 1 ? 'Woche' : `${this.#range.step} Wochen`}`, `${switcher([button('Gewicht', false), button('Sätze', true)])}
    ${this.#chartHtml(bars, number, stack, text)}
    <p class="note">${inSets ? 'Alle Kraftsätze, auch ohne Gewicht. Dehnen zählt nicht.' : `In ${unitName}: Gewicht mal Wiederholungen, alle Sätze zusammen. Dein Körpergewicht zählt nicht mit.`}</p>`);
  }
  // „2,1 t in 38 Sätzen, 12 % mehr als davor“. before: Balken davor, amount(bar): was verglichen wird
  #volumeText(bar, before, amount) {
    if (!bar.sets) return 'keine Kraftsätze';
    const weight = bar.kg >= 1000 ? `${fmt(Math.round(bar.kg / 100) / 10)} t` : `${Math.round(bar.kg)} kg`;
    const text = bar.kg ? `${weight} in ${count(bar.sets, 'Satz', 'Sätzen')}` : count(bar.sets, 'Satz', 'Sätze');
    if (!before || !amount(before) || !amount(bar)) return text;
    const percent = Math.round((amount(bar) / amount(before) - 1) * 100);
    return `${text}, ${percent ? `${Math.abs(percent)} % ${percent > 0 ? 'mehr' : 'weniger'} als` : 'genauso viel wie'} davor`;
  }

  // ------------------------------------------------------------ Kraftentwicklung
  // Trainingsgewicht einer Übung als Kurve, darunter alle Übungen, die größte Steigerung zuerst. Antippen öffnet den Verlauf
  #exercisesHtml(exercises) {
    if (!exercises.length) return section('Kraftentwicklung', '<p class="muted">Sobald du eine Übung zweimal trainiert hast, siehst du hier, wie sich dein Trainingsgewicht entwickelt.</p>');
    const rest = exercises.slice(TOP);
    const change = weightChange(exercises);
    const chosen = exercises.find(({ ex }) => ex.id === this.#exId) || exercises[0];
    const { entry } = chosen.weights.at(-1);
    const isWeight = chosen.weights.some(point => Number(point.entry.weight) > 0);
    const byName = exercises.map(({ ex }) => [ex.id, ex.name]).sort((a, b) => a[1].localeCompare(b[1], 'de'));
    const changeText = change === null ? '' : change ? `Dein Trainingsgewicht ist im Schnitt um ${Math.abs(change)} % ${change > 0 ? 'gestiegen' : 'gesunken'}.` : 'Dein Trainingsgewicht ist im Schnitt gleich geblieben.';
    return section('Kraftentwicklung', `${changeText ? `<p>${changeText}</p>` : ''}
    <label class="f"><span>${isWeight ? 'Trainingsgewicht' : 'Wiederholungen oder Zeit'} bei</span><select id="dev-exercise">${options(byName, chosen.ex.id)}</select></label>
    ${plotHtml(chosen.weights, isWeight ? 'kg' : entry.unit || 'Wdh.')}
    <p class="muted">Alle Übungen: dein bester Satz im ersten und im letzten Training dieses Zeitraums.</p>
    ${exercises.slice(0, TOP).map(this.#exerciseHtml).join('')}
    ${rest.length ? `<div class="more bal-more">${fold('Weitere Übungen', count(rest.length, 'Übung', 'Übungen'), rest.map(this.#exerciseHtml).join(''))}</div>` : ''}`);
  }
  // Eine Übung: vorher, zuletzt und die Kurve dazwischen
  #exerciseHtml = ({ ex, points, first, last, trend, change, isBest }) => `<div class="ex-row dev-ex" role="button" tabindex="0" data-action="history" data-id="${esc(ex.id)}"><img src="${thumb(ex)}" alt=""><div class="grow"><div class="name">${esc(ex.name)}</div>
    <div class="meta">${esc(setTxt(first.entry))} → <span class="n">${esc(setTxt(last.entry))}</span></div>
    <div class="meta"><span class="${trend > 0 ? 'up' : ''}">${trend ? change : 'Gleich geblieben'}</span>${isBest ? ' · Bestwert' : ''}</div>${effortChange(first.entry, last.entry)}</div>${sparkHtml(points)}</div>`;

  // ------------------------------------------------------------ Körper
  // Was der Körper pro Woche bekommt, wenn möglich neben dem Zeitraum davor
  #bodyHtml({ body, bodyBefore }) {
    const column = (title, result) => {
      const enough = result.muscles.filter(muscle => levelOf(muscle) === 'ok').map(({ key }) => key);
      const label = `${title}: Genug haben ${muscleList(enough, 20) || 'noch keine Muskeln'}`;
      return `<section class="bal-col"><span class="section-label">${title}</span><div class="bal-figs">${['front', 'back'].map(side => figureHtml(result, side, label)).join('')}</div></section>`;
    };
    const key = Object.entries(LEVEL_NAMES).map(([level, name]) => `<span><i class="lv-dot ${level}"></i>${name}</span>`);
    return section('Was dein Körper bekommt', `<p class="muted">${this.#bodyText(body, bodyBefore)}</p>
    <div class="bal-cols">${bodyBefore ? column('Davor', bodyBefore) : ''}${column(`Letzte ${this.#range.weeks} Wochen`, body)}</div><div class="bal-key">${key.join('')}</div>`);
  }
  // Welche Muskeln mehr oder weniger bekommen als davor
  #bodyText({ muscles }, before) {
    if (!before) return 'So gut sind deine Muskeln im Schnitt pro Woche versorgt.';
    const changes = muscles.map(({ key, sets }, i) => ({ key, change: sets - before.muscles[i].sets, enough: Math.max(MUSCLE_CHANGE, MUSCLE_SHARE * before.muscles[i].sets) })).sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
    const names = sign => muscleList(changes.filter(({ change, enough }) => change * sign >= enough).map(({ key }) => key));
    const [more, less] = [names(1), names(-1)];
    return [more && `Mehr als davor: ${more}.`, less && `Weniger als davor: ${less}.`].filter(Boolean).join(' ') || 'Deine Muskeln bekommen pro Woche etwa so viel wie davor.';
  }

  // ------------------------------------------------------------ Nur im Expertenmodus
  // Sätze je Muskel
  #expertHtml({ body, bodyBefore }) {
    const row = ({ key, sets, target }, i) => `<button class="mus" data-action="muscle" data-m="${key}"><span class="row"><i class="lv-dot ${levelOf(body.muscles[i])}"></i><b class="grow">${MUSCLE_WORDS[key]}</b><span class="muted small">${bodyBefore ? `${fmtHalf(bodyBefore.muscles[i].sets)} → ` : ''}${fmtHalf(sets)} von etwa ${target}</span></span></button>`;
    return `<div class="more bal-more"><span class="section-label">Genaue Werte</span>
    ${fold('Sätze pro Muskel', 'Im Schnitt pro Woche', `${body.muscles.map(row).join('')}<p class="note">${bodyBefore ? 'Links der Zeitraum davor, rechts jetzt. ' : ''}Der Hauptmuskel zählt einen Satz, ein Hilfsmuskel einen halben. Sport ist geschätzt und zählt mit.</p>`)}</div>`;
  }
}

export const developmentPage = new DevelopmentPage();

actions.register({
  'dev-range': data => {
    developmentPage.chooseRange(Number(data.n));
    router.renderInPlace();
  },
  'dev-bar': data => {
    developmentPage.chooseBar(Number(data.n));
    router.renderInPlace();
  },
  'dev-volume': data => {
    developmentPage.chooseVolume(!!data.on);
    router.renderInPlace();
  },
  'curve-point': choosePoint,
});
document.addEventListener('change', ({ target }) => {
  if (target.id !== 'dev-exercise') return;
  developmentPage.chooseExercise(target.value);
  router.renderInPlace();
});

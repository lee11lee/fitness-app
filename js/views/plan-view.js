// Reiter „Plan“: die Woche mit allen Tagen. Trainieren geht nur in der laufenden Woche, spätere lassen sich planen,
// frühere und Vorschauen des Programms nur ansehen.
import { get, update, exById, isExpert } from '../store.js';
import * as weeks from '../weeks.js';
import { DAYS, DAY_MS, todayDay, today, isPast } from '../dates.js';
import { dayProgress, partner, todayItems } from '../today.js';
import { itemStates, openItems, sportDone } from '../log.js';
import { backupDue, backupLater } from '../backup.js';
import { canGoal, explosiveSwaps, weightHints } from '../goals.js';
import { suggestion } from '../progress.js';
import { LEVELS, dayTitle, sportName } from '../sports.js';
import { warmMinutes } from '../warmup.js';
import { esc, count, fmt, raiseTxt, warmTxt, weightTxt } from '../format.js';
import { APP_VERSION } from '../version.js';
import { installSort } from '../ui/sort.js';
import { installSwipe } from '../ui/swipe.js';
import { workout } from '../training/workout.js';
import { removeFromDay } from '../dialogs/plan-item.js';
import { $scroll, $view } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router, View } from '../ui/router.js';
import { toast } from '../ui/notify.js';
import { goalButtons } from '../ui/parts.js';
import { dayFigure, kindOf, sportThumb, thumb } from '../ui/exercise-media.js';
import { kindDot } from '../ui/exercise-list.js';
import { dayBanner, dayMinutes, dayState } from '../ui/day-status.js';
import { emptyWeekHtml, shortDate, weekBar, weekRange } from '../ui/week-texts.js';

const GRIP_ICON = '<svg viewBox="0 0 20 14" width="20" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 2h18M1 7h18M1 12h18"/></svg>';
const FOLD_ICON = '<svg viewBox="0 0 16 10" width="16" height="10" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 2l6 6 6-6"/></svg>';
const START_LABEL = { none: 'Starten', partial: 'Weitermachen', done: 'Nochmal trainieren' };

// Steht an diesem Tag etwas?
const isFilled = day => day.items.length > 0 || day.sport.length > 0;
// Schlüssel aller Tage, an denen etwas steht
const filledKeys = days => DAYS.map(d => d.key).filter(key => isFilled(days[key]));
// Hinweis, dass der Tag für dieses Datum umgestellt ist
const fitText = fit => (fit ? ` · umgestellt${fit.bare ? ', ohne Geräte' : ''}` : '');
// Kasten mit Titel, Text und Knöpfen über dem Plan
const introBox = (title, text, buttons) => `<div class="intro"><div class="lead">${title}</div>${text}
    <div class="btn-row">${buttons}</div></div>`;

// Wochenplan mit allen Tagen
class PlanView extends View {
  title = 'Wochenplan';

  // Kleine Zeile neben dem Titel
  meta() {
    const now = new Date();
    return `${todayDay().short} · ${now.getDate()}.${now.getMonth() + 1}. · v${APP_VERSION}`;
  }

  // Zeichnet die gewählte Woche
  render() {
    const preview = weeks.previewWeek();
    const days = preview || weeks.weekDays();
    const isOld = weeks.week() < 0;
    // Was für alle Tage gilt. live: laufende Woche, readOnly: nur ansehen
    const mode = { live: weeks.week() === 0, isOld, readOnly: isOld || !!preview };
    const filled = filledKeys(days);
    const isEmpty = !filled.length;
    $view.innerHTML = [
      this.#backupHtml(),
      this.#undoHtml(),
      this.#programHtml(isEmpty, !!preview),
      isEmpty && !weeks.programWeek() ? emptyWeekHtml() : '',
      this.#weekHeadHtml(filled),
      ...DAYS.map(d => this.#dayHtml(d, days[d.key], mode)),
      isOld ? '<p class="note">Frühere Wochen bleiben gespeichert, zum Nachschauen. Was du genau trainiert hast, steht unter Balance im Rückblick.</p>' : this.#footHtml(!!preview),
      weekBar(),
    ].join('');
  }

  // ------------------------------------------------------------ Hinweise ganz oben
  // Erinnerung an die Sicherung
  #backupHtml() {
    if (workout.session || !backupDue()) return '';
    const last = get().settings.lastBackup;
    const days = Math.floor((Date.now() - Date.parse(last)) / DAY_MS);
    return introBox(
      last ? `Letzte Sicherung vor ${days} Tagen` : 'Noch keine Sicherung',
      'Plan und Verlauf liegen nur auf diesem Gerät. Löschst du die App, sind sie weg.',
      '<button data-action="backup-later">Später</button><button class="primary" data-action="export">Jetzt sichern</button>',
    );
  }
  // Nach dem Ersetzen eines Plans: der alte lässt sich ein paar Tage zurückholen
  #undoHtml() {
    const undo = get().undoPlan;
    if (!weeks.canUndoPlan() || workout.session) return '';
    const changed = [undo.of || weeks.weekStart(0), ...(undo.others || []).map(week => week.of)];
    if (!changed.includes(weeks.weekStart())) return '';
    return introBox(
      esc(undo.label),
      changed.length > 1 ? `Dein vorheriger Plan ist noch da. „Zurückholen“ gilt für alle ${changed.length} geänderten Wochen.` : 'Dein vorheriger Plan ist noch da.',
      '<button data-action="undo-plan-ok">So lassen</button><button data-action="undo-plan">Zurückholen</button>',
    );
  }
  // Laufendes Programm: Zeile oben im Plan, nach Woche 8 die Frage, wie es weitergeht
  #programHtml(isEmpty, isPreview) {
    const { program } = get();
    const n = weeks.programWeek();
    if (!program || !n) return '';
    const name = esc(program.name);
    const isOver = n > program.weeks;
    const weekText = `Woche ${n}${isOver ? '' : ` von ${program.weeks}`}`;
    if (isPreview || (isEmpty && weeks.week() >= 0)) {
      const text = isPreview
        ? `Vorschau: Die Woche entsteht am Montag, ${shortDate(weeks.weekStart())}, von selbst. Deine Änderungen und Gewichte bis dahin kommen mit.`
        : 'Für diese Woche steht noch nichts im Plan.';
      return introBox(`${name} · ${weekText}`, text, `<button data-action="plan-coach">Mit dem Coach planen</button><button class="${isPreview ? '' : 'primary'}" data-action="copy-week">${isPreview ? 'Jetzt anpassen' : 'Jetzt anlegen'}</button>`);
    }
    if (!weeks.week() && isOver) {
      return introBox(
        `${program.weeks} Wochen geschafft`,
        `${name} läuft weiter, bis du etwas anderes wählst.${isExpert() ? ' Ein neues Ziel stellst du oben am Trainingstag ein.' : ''}`,
        '<button data-action="plans">Anderer Plan</button><button class="primary" data-action="prog-again">Nochmal 8 Wochen</button>',
      );
    }
    return `<button class="prog-row" data-action="program"><b>${name}</b><span>${weekText}${weeks.easyWeek() ? ' · Einstieg' : ''}</span><span class="chev">›</span></button>`;
  }
  // Zeile über den Tagen
  #weekHeadHtml(filled) {
    const label = filled.length ? `${count(filled.length, 'Tag', 'Tage')} geplant` : 'Tage';
    const foldAll = filled.length > 1 ? `<button class="ghost small" data-action="fold-all">${filled.every(weeks.isFolded) ? 'Alle aufklappen' : 'Alle zuklappen'}</button>` : '';
    return `<div class="week-head"><span class="section-label">${label}</span>${foldAll}</div>`;
  }
  // Knöpfe unter den Tagen
  #footHtml(isPreview) {
    const hint = isPreview
      ? 'Tippe aufs Bild für die Anleitung. Zum Ändern tippst du oben auf „Jetzt anpassen“.'
      : 'Tippe auf eine Übung, um Sätze, Wiederholungen und Gewicht zu ändern. Tippe aufs Bild für die Anleitung. Am Griff rechts ziehst du Übungen in eine andere Reihenfolge, nach links gewischt verschwinden sie vom Tag.';
    const hasItems = Object.values(weeks.weekDays()).some(day => day.items.length);
    const buttons = hasItems
      ? `${get().program ? '' : '<button data-action="prog-start">Als 8-Wochen-Programm</button>'}<button data-action="share-plan">Plan teilen</button><button class="danger" data-action="clear-plan">Woche leeren</button>`
      : '';
    return `<p class="note">${hint}</p>
    <div class="plan-foot"><button data-action="week-plan">Woche planen</button><button data-action="plans">Startpläne</button>${buttons}</div>`;
  }

  // ------------------------------------------------------------ Ein Tag
  // Ein Tag mit Aufwärmen, Übungen und Sport
  #dayHtml(weekday, day, mode) {
    const { key } = weekday;
    const date = weeks.dayDate(key);
    const progress = mode.live ? dayProgress(key) : null;
    const state = progress ? dayState(progress) : 'none';
    const isToday = date === today();
    const filled = isFilled(day);
    const folded = filled && weeks.isFolded(key);
    // Abhaken geht heute und an vergangenen Tagen, auch in früheren Wochen
    const states = date <= today() ? itemStates(isToday && mode.live ? todayItems(key) : day.items, date) : [];
    const classes = [isToday && 'today', state === 'done' && 'done', !filled && 'rest', folded && 'folded'].filter(Boolean).join(' ');
    return `<div class="day ${classes}" data-wd="${key}">
      ${this.#dayHeadHtml(weekday, day, { ...mode, date, isToday, filled, folded, state })}
      ${folded ? '' : `${progress ? dayBanner(key, progress) : ''}
      ${mode.readOnly ? '' : this.#goalHtml(key, day, date) + this.#warmupHtml(key, day)}
      ${day.sport.map(entry => this.#sportHtml(key, entry, date, mode.isOld)).join('')}
      ${day.items.map((it, i) => this.#itemHtml(key, day, it, i, mode.readOnly, date, states.find(s => s.it.uid === it.uid))).join('')}
      ${this.#catchUpHtml(day, date)}
      ${mode.readOnly ? '' : this.#dayFootHtml(key, day, mode.live && state, date)}`}
    </div>`;
  }
  // Kopf eines Tages: Datum, Titel und Knöpfe
  #dayHeadHtml({ key, short, name }, day, { date, isToday, filled, folded, state, readOnly }) {
    const fold = filled ? `data-action="fold" data-day="${key}"` : '';
    return `<div class="day-head">
        <span class="dname" ${fold}>${short}<small>${shortDate(date)}</small></span>
        <input class="grow" value="${esc(dayTitle(day))}" data-action="day-title" data-day="${key}" ${readOnly ? 'readonly' : ''} aria-label="Titel ${name}">
        ${folded ? this.#kindDots(day) : ''}
        ${folded && state === 'done' ? '<span class="cnt" aria-label="Erledigt">✓</span>' : ''}
        ${dayFigure(day)}
        ${isToday ? '<span class="pill fill">Heute</span>' : this.#countHtml(day, date, folded)}
        ${day.items.length || readOnly ? '' : `<button class="add" data-action="add-ex" data-day="${key}" aria-label="Übung hinzufügen">+ Übung</button>`}
        ${filled ? `<button class="ghost fold" ${fold} aria-expanded="${!folded}" aria-label="${name} ${folded ? 'aufklappen' : 'zuklappen'}">${FOLD_ICON}</button>` : ''}
      </div>`;
  }
  // Zugeklappter Tag: ein Farbquadrat je Übungsart, die darin vorkommt
  #kindDots(day) {
    const exercises = day.items.map(it => exById(it.exId)).filter(Boolean);
    const kinds = new Set([...day.sport.map(() => 'sport'), ...exercises.map(kindOf)]);
    return `<span class="dots">${[...kinds].map(kindDot).join('')}</span>`;
  }
  // Erledigte Sätze oder Sport an vergangenen Tagen, sonst der Umfang
  #countHtml(day, date, folded) {
    const done = isPast(date) ? get().log.filter(entry => entry.date === date).length : 0;
    if (done) return `<span class="cnt">✓ ${count(done, 'Satz', 'Sätze')}</span>`;
    if (isPast(date) && day.sport.some(entry => sportDone(entry, date))) return '<span class="cnt">✓ Sport</span>';
    if (!day.items.length) return '';
    const sets = day.items.reduce((sum, it) => sum + (Number(it.sets) || 0), 0);
    return `<span class="cnt">${day.items.length} Üb${folded ? '' : ` · ${sets} Sätze`}</span>`;
  }
  // Vergangener Tag mit offenen Sätzen: Knopf zum nachträglichen Abhaken
  #catchUpHtml(day, date) {
    if (!isPast(date) || !openItems(day.items, date).length) return '';
    return `<div class="day-foot"><button data-action="log-day" data-date="${date}">Alles abhaken, mit Werten</button></div>`;
  }
  // state: 'none', 'partial', 'done' oder false, wenn man hier nicht trainieren kann
  #dayFootHtml(key, day, state, date) {
    const warmup = day.warmup.length ? '' : `<button data-action="warmup-add" data-day="${key}">+ Aufwärmen</button>`;
    // Ein eingetragener Ausgleich lässt sich über denselben Knopf erweitern, auch an Tagen ohne Sport
    const hasExtra = day.items.some(it => it.extra);
    const counter = isPast(date) || !(day.sport.length || hasExtra) ? '' : `<button data-action="counter" data-date="${date}">+ ${hasExtra ? 'Mehr ' : ''}Ausgleich</button>`;
    if (!day.items.length) {
      if (!day.sport.length) return '';
      return `<div class="day-foot">${warmup}${counter}<button data-action="move-day" data-day="${key}" data-n="${weeks.week()}">Verschieben</button></div>`;
    }
    return `<div class="day-foot">
        <button data-action="add-ex" data-day="${key}">+ Übung</button>
        ${warmup}${counter}
        <button data-action="day-more" data-day="${key}">Mehr</button>
        <span class="grow"></span>
        ${state ? `<button class="primary" data-action="start" data-day="${key}">${START_LABEL[state]}</button>` : ''}
      </div>`;
  }

  // ------------------------------------------------------------ Inhalt eines Tages
  // Geschätzte Dauer, im Expertenmodus dazu Trainingsziel und Vorschläge nach einem Wechsel des Ziels
  #goalHtml(key, day, date) {
    if (!day.items.length || !canGoal(day)) return '';
    const minutes = `ca. ${dayMinutes(day)} Min${day.mix && day.items.length > 1 ? ' · im Wechsel' : ''}${fitText(day.fit)}`;
    const adapt = isPast(date) ? '' : `<button data-action="adapt" data-day="${key}">Zeit und Geräte</button>`;
    if (!isExpert()) return `<div class="goal-box"><div class="goal-line"><span class="grow">${minutes}</span>${adapt}</div></div>`;
    const hints = day.askW ? weightHints(day) : [];
    const swaps = day.goal === 'pow' ? explosiveSwaps(day) : [];
    const hintRow = ({ ex, from, to }) => `<div class="row small"><span class="grow">${esc(ex.name)}</span><span>${fmt(from)} → <b class="up">${fmt(to)} kg</b></span></div>`;
    const swapRow = swap => {
      const { exId } = day.items.find(it => it.uid === swap.uid);
      return `<div class="small">${esc(exById(exId).name)} → ${esc(exById(swap.to).name)}</div>`;
    };
    return `<div class="goal-box">${goalButtons('goal', day.goal, day, `data-day="${key}"`)}
    <div class="goal-line"><span class="grow">${minutes}${day.goal ? '' : ' · eigene Werte'}</span>
      ${adapt}
      <button data-action="goal-info" data-day="${key}" aria-label="Was bedeuten die Ziele?">i</button></div>
    ${hints.length ? `<div class="goal-ask"><b>Gewichte zum Ziel</b>${hints.map(hintRow).join('')}
      <p class="note">Vorsichtig geschätzt aus deinem Verlauf oder dem Plangewicht. Fühlt es sich zu schwer an, nimm weniger.</p>
      <div class="btn-row"><button data-action="w-no" data-day="${key}">So lassen</button><button class="primary" data-action="w-take" data-day="${key}">Übernehmen</button></div></div>` : ''}
    ${swaps.length ? `<div class="goal-ask"><b>Explosive Varianten</b>${swaps.map(swapRow).join('')}<div class="btn-row"><button data-action="boom" data-day="${key}">Einsetzen</button></div></div>` : ''}
  </div>`;
  }
  // Zeile „Aufwärmen“
  #warmupHtml(key, day) {
    const n = day.warmup.length;
    if (!n || !isFilled(day)) return '';
    return `<button class="warm-row" data-action="warmup" data-day="${key}"><b>Aufwärmen</b> ${count(n, 'Übung', 'Übungen')} · ca. ${warmMinutes(n)} Min<span class="chev">›</span></button>`;
  }
  // Zeile für einen Sport. Abhaken geht heute und an allen vergangenen Tagen
  #sportHtml(key, entry, date, isOld) {
    const target = `data-day="${key}" data-uid="${entry.uid}"`;
    const canTick = date <= today();
    const done = canTick && sportDone(entry, date);
    return `<div class="ex-row sport-row" data-kind="sport" ${isOld ? '' : 'data-swipe="sport"'} ${target}><div class="grow sport-tap" ${isOld ? '' : 'data-action="edit-sport"'} ${target}><img src="${sportThumb(entry.id)}" alt="" loading="lazy">
      <div><div class="name">${esc(sportName(entry.id))}</div><div class="meta"><span class="n">${entry.min} Min</span> · ${LEVELS[entry.level]}</div></div></div>
    ${canTick ? `<button class="small ${done ? 'on' : ''}" data-action="sport-done" data-date="${date}" ${target} aria-pressed="${done}">${done ? '✓ Gemacht' : 'Abhaken'}</button>` : ''}</div>`;
  }
  // Kästchen zum Abhaken einer Übung, angefangen mit der Zahl der Sätze. state: aus itemStates()
  #tickHtml({ it, done, left }, date) {
    if (!done && !left) return ''; // heute gestrichen
    const label = left ? (done ? `${done}/${done + left}` : '') : '✓';
    return `<button class="tick ${left ? '' : 'on'}" data-action="tick-item" data-date="${date}" data-uid="${it.uid}" aria-pressed="${!left}" aria-label="${esc(exById(it.exId).name)} ${left ? 'abhaken' : 'erledigt, Haken wegnehmen'}">${label}</button>`;
  }
  // Zeile für eine Übung. state: Stand im Verlauf, fehlt an kommenden Tagen
  #itemHtml(key, day, it, i, readOnly, date, state) {
    const ex = exById(it.exId);
    if (!ex) return '';
    const mate = partner(day.items, i);
    const superset = mate < 0 ? '' : mate > i ? 'ss ss-a' : 'ss ss-b';
    const raise = readOnly ? null : suggestion(it, day.goal);
    const tap = readOnly ? `data-action="detail" data-id="${ex.id}"` : `data-action="edit-item" data-day="${key}" data-uid="${it.uid}"`;
    const details = [
      `<span class="n">${esc(it.sets)} × ${esc(it.reps)}</span>`,
      weightTxt(it.weight),
      mate > i ? 'ohne Pause weiter' : `Pause ${esc(it.rest)}s`,
      it.warm && warmTxt(it.warm),
      it.note && esc(it.note),
    ].filter(Boolean).join(' · ');
    const canSort = day.items.length > 1 && !readOnly && date >= today();
    return `<div class="ex-row ${superset}" data-kind="${kindOf(ex)}" data-uid="${it.uid}" ${readOnly ? '' : 'data-swipe="items"'} data-day="${key}">
        <img src="${thumb(ex)}" alt="" loading="lazy" data-action="detail" data-id="${ex.id}">
        <div class="grow" ${tap}>
          <div class="name">${esc(ex.name)}</div>${it.swap ? `<div class="meta swap">Nur heute statt ${esc(exById(it.swap.exId)?.name || 'der geplanten Übung')}</div>` : ''}
          <div class="meta">${details}${raise ? ` <span class="up">↑ ${esc(raiseTxt(raise))}</span>` : ''}</div>
        </div>
        ${state ? this.#tickHtml(state, date) : ''}
        ${canSort ? `<button class="ghost grip" data-day="${key}" data-i="${i}" aria-label="${esc(ex.name)} verschieben, Pfeiltasten oder ziehen">${GRIP_ICON}</button>` : ''}
      </div>`;
  }
}

export const planView = new PlanView();

// ---------------------------------------------------------------- Bedienung
installSwipe($view, row => removeFromDay(row.dataset.day, row.dataset.swipe, row.dataset.uid));
installSort($view, (dayKey, from, to) => {
  update(() => {
    const { items } = weeks.weekDays()[dayKey];
    items.splice(to, 0, ...items.splice(from, 1));
  });
  router.renderInPlace();
});
$view.addEventListener('change', ({ target }) => {
  if (target.dataset.action === 'day-title') update(() => { weeks.weekDays()[target.dataset.day].title = target.value || 'Training'; });
});

// Klappt einen Tag auf oder zu
function toggleFold(dayKey) {
  weeks.fold([dayKey], !weeks.isFolded(dayKey));
  planView.render();
  $view.querySelector(`.fold[data-day="${dayKey}"]`)?.focus({ preventScroll: true });
}
// Klappt alle Tage auf oder zu
function toggleFoldAll() {
  const filled = filledKeys(weeks.shownDays());
  weeks.fold(filled, !filled.every(weeks.isFolded));
  planView.render();
}
// Leert die Übungen der angesehenen Woche. In der laufenden endet damit auch das Programm
function clearWeek() {
  const isCurrent = !weeks.week();
  const programEnds = get().program && isCurrent ? ' Das Programm endet damit.' : '';
  if (!confirm(`Alle Übungen der Woche ${weekRange(weeks.weekStart())} entfernen? Favoriten, Sport und Verlauf bleiben.${programEnds}`)) return;
  const emptyDays = Object.fromEntries(DAYS.map(d => [d.key, { warmup: [] }]));
  weeks.setPlan(emptyDays, 'Plan geleert', weeks.weekStart(), isCurrent ? null : undefined);
  router.render();
}

actions.register({
  fold: data => toggleFold(data.day),
  'fold-all': toggleFoldAll,
  week: data => {
    weeks.setWeek(data.n);
    router.render();
    $scroll.scrollTo(0, 0);
  },
  'copy-week': () => {
    weeks.copyWeek();
    router.render();
    toast('Angelegt. Jetzt kannst du die Woche anpassen.');
  },
  'undo-plan': () => {
    if (workout.session) return;
    weeks.undoPlan();
    router.render();
    toast('Vorheriger Plan ist zurück');
  },
  'undo-plan-ok': () => {
    update(s => { s.undoPlan = null; });
    router.render();
  },
  'clear-plan': clearWeek,
  'backup-later': () => {
    backupLater();
    router.render();
  },
});

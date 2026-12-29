// Reiter „Training“: Tag auswählen, Aufwärmseite, laufendes Training und Abschluss
import { get, exById, isExpert } from '../store.js';
import { hasPlan } from '../weeks.js';
import { DAYS, todayKey } from '../dates.js';
import { setsToday, lastTime } from '../log.js';
import { dayProgress, todayItems } from '../today.js';
import { dayTitle } from '../sports.js';
import { youtubeSearchUrl } from '../exercises.js';
import { warmAmount, warmSets } from '../warmup.js';
import { suggestion, effort } from '../progress.js';
import { SIDES, sidesOf, tracksSides } from '../sides.js';
import { GOALS, keepsValues } from '../goals.js';
import { traits } from '../traits.js';
import { esc, fmt, decimal, clock, count, dateDe, repsUnit, raiseTxt, setTxt, weightTxt } from '../format.js';
import { unlock } from '../audio.js';
import { workout, firstNumber } from '../training/workout.js';
import { holdFor, holdState, holdText } from '../training/hold-timer.js';
import { $view, $scroll, byId } from '../ui/dom.js';
import { DEVICE } from '../ui/platform.js';
import { actions } from '../ui/actions.js';
import { router, View } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { toast } from '../ui/notify.js';
import { bigReps, fact, unit } from '../ui/parts.js';
import { dayFigure, thumb, videoLink } from '../ui/exercise-media.js';
import { workoutFigure, photoBox } from '../ui/figure.js';
import { emptyWeekHtml } from '../ui/week-texts.js';
import { siriButton } from '../dialogs/siri-dialog.js';
import { effortSlider } from '../dialogs/history-dialog.js';
import { FULL_ICON, fullHtml, nextInfo, orderButtons, showCurrent } from './workout-full.js';
import { guided } from '../training/guided.js';
import { guidedView, guideButton, guideSwitch } from './guided-view.js';
import { soundButton, soundSwitch } from './sound-button.js';

// Knöpfe unter der Übung: Ersatz und „Wenig Zeit“
const moreButtons = day => `<div class="btn-row tight"><button class="ghost" data-action="alts">Gerät fehlt oder besetzt?</button><button class="ghost" data-action="short" data-day="${day}">Wenig Zeit?</button></div>`;

// Zeigt das laufende Training, das Ergebnis oder die Auswahl des Tages
class WorkoutView extends View {
  title = 'Training';

  // Kleine Zeile neben dem Titel
  meta() {
    return workout.session ? 'läuft' : '';
  }

  // fromTop: an den Anfang der Seite springen
  render(fromTop = false) {
    if (router.tab !== 'workout') return; // z. B. Pause läuft ab, während ein anderer Reiter offen ist
    workout.sync();
    router.refreshMeta();
    const { session, finished } = workout;
    if (session?.prep && !get().days[session.day].warmup.some(exById)) session.prep = null; // inzwischen entfernt
    if (guided.isActive) return guidedView.render(fromTop);
    if (session?.prep) $view.innerHTML = this.#prepHtml(session);
    else if (session) this.#renderExercise(session);
    else if (finished) $view.innerHTML = this.#finishedHtml(finished);
    else {
      workout.prefetchFirst();
      $view.innerHTML = this.#dayListHtml();
    }
    if (fromTop) $scroll.scrollTo(0, 0);
  }

  // Für die Steuerung des Trainings: von oben anzeigen, oder nur den Reiter wechseln, falls ein anderer offen ist
  show() {
    router.go('workout');
  }
  // Holt das Training nach vorn, falls gerade ein anderer Reiter offen ist
  bringToFront() {
    if (router.tab !== 'workout') this.show();
  }

  // Was in den Feldern steht, undefined = Feld ist nicht zu sehen
  typed() {
    const right = byId('wo-reps-r') && { reps: byId('wo-reps-r').value, weight: byId('wo-weight-r').value };
    return { reps: byId('wo-reps')?.value, weight: byId('wo-weight')?.value, right: right || undefined };
  }

  // ------------------------------------------------------------ Tag auswählen
  // Auswahl, welcher Tag trainiert wird
  #dayListHtml() {
    const { days } = get();
    const trainingDays = DAYS.filter(d => days[d.key].items.length);
    return `
      <span class="section-label">Welcher Tag?</span>
      ${trainingDays.length ? this.#dayButtons(trainingDays) : hasPlan(days) ? '<div class="intro"><div class="lead">Noch kein Trainingstag</div>Leg im Plan zuerst Übungen an einem Tag an.</div>' : emptyWeekHtml()}
      ${trainingDays.length ? guideSwitch() + soundSwitch() : ''}
      <details class="small" style="margin-top:22px"><summary>So funktioniert der Ton</summary><div class="muted" style="margin-top:8px">
        Mit Gemini-Schlüssel (Einstellungen) liest dir die App beim ersten Satz einer Übung am Tag vor, wie du dich hinstellst und worauf du achten musst. Der Bildschirm bleibt dafür während des Trainings an.<br><br>
        Der Pausen-Timer läuft als Audio und piept auch, wenn du das ${DEVICE} sperrst oder in eine andere App wechselst. Dafür kann deine Musik anhalten. Willst du Spotify nebenher hören, schalte in den Einstellungen „Musik weiterlaufen lassen“ ein.<br><br>
        Mit dem Lautsprecher oben im Training schaltest du alles stumm: keine Ansagen, keine Pieptöne. Das bleibt so, bis du den Ton wieder einschaltest.
      </div></details>`;
  }
  // Ein Knopf je Trainingstag
  #dayButtons(trainingDays) {
    const { days } = get();
    const buttons = trainingDays.map(d => `<button class="${d.key === todayKey() ? 'on' : ''}" data-action="start" data-day="${d.key}">
          <span class="d">${d.short}</span><span class="t">${esc(dayTitle(days[d.key]))}</span><span class="x">${this.#dayStatus(d.key)}</span>${dayFigure(days[d.key])}<span class="chev">›</span></button>`);
    const started = trainingDays.filter(d => {
      const { sets, total } = dayProgress(d.key);
      return sets > 0 && sets < total;
    });
    const restarts = started.map(d => `<button class="ghost small" data-action="restart" data-day="${d.key}">${d.name} von vorne beginnen</button>`);
    return `<div class="btn-list train-days">${buttons.join('')}</div>${restarts.join('')}`;
  }
  // Stand des Tages, etwa „3/12 Sätze“
  #dayStatus(dayKey) {
    const { sets, total } = dayProgress(dayKey);
    if (sets) return `${sets < total ? 'Weitermachen' : '✓ Erledigt'} · ${sets}/${total} Sätze`;
    const open = todayItems(dayKey).filter(it => Number(it.sets)).length;
    return `${open} Übungen${dayKey === todayKey() ? ' · heute' : ''}`;
  }

  // ------------------------------------------------------------ Aufwärmseite
  // Alles auf einmal zum Abhaken, ohne Pausen-Timer
  #prepHtml(session) {
    const day = get().days[session.day];
    const ids = day.warmup.filter(exById);
    const allDone = ids.every(id => session.prep.includes(id));
    const row = id => {
      const ex = exById(id);
      const on = session.prep.includes(id);
      return `<div class="ex-row prep ${on ? 'on' : ''}"><img src="${thumb(ex)}" alt="" data-action="detail" data-id="${id}"><div class="grow" data-action="prep-tick" data-id="${id}"><div class="name">${esc(ex.name)}</div><div class="meta"><span class="n">${esc(warmAmount(id))}</span></div></div>
      <button class="small ${on ? 'on' : ''}" data-action="prep-tick" data-id="${id}" aria-pressed="${on}" aria-label="${esc(ex.name)} abhaken">${on ? '✓' : 'Fertig'}</button></div>`;
    };
    return `<div class="wo-top"><span class="grow">${esc(dayTitle(day))} · Aufwärmen</span>${soundButton()}<button class="danger" data-action="wo-stop">Beenden</button></div>
    <p class="muted small">Zuerst 2 bis 3 Minuten locker in Bewegung kommen, zum Beispiel zügig gehen, Rad oder Rudergerät.</p>
    ${guideButton()}
    ${ids.map(row).join('')}
    <button class="big ${allDone ? 'primary' : ''}" style="margin-top:14px" data-action="prep-done">${allDone ? 'Training starten' : 'Weiter zum Training'}</button>
    ${siriButton()}`;
  }

  // ------------------------------------------------------------ Laufende Übung
  // Aktuelle Übung mit Satz, Pause oder Haltetimer
  #renderExercise(session) {
    const { items, item: it } = session;
    const ex = exById(it.exId);
    const { title } = get().days[session.day];
    const mate = session.mateOf(session.idx);
    const open = items.filter(x => Number(x.sets));
    const position = open.indexOf(open.find(x => x.uid === it.uid));
    const progress = { done: items.reduce((sum, x, i) => sum + session.doneSets(i), 0), total: open.reduce((sum, x) => sum + Number(x.sets), 0) };
    const figure = workoutFigure(ex);
    if (figure && session.full) delete figure.dataset.action; // im Vollbild dreht der Finger die Figur, sonst öffnet er die Übung
    else if (figure) figure.dataset.action = 'detail';
    const figureHtml = figure ? '<div id="fig"></div>' : photoBox(ex);
    if (session.full) {
      $view.innerHTML = fullHtml(session, figureHtml);
      if (figure) byId('fig').replaceWith(figure);
      showCurrent();
      return this.tick();
    }
    $view.innerHTML = `
    <div class="wo-top"><span class="grow">${esc(title)} · Übung ${position + 1}/${open.length}</span>
      ${soundButton()}<button data-action="wo-prev" ${position === 0 ? 'disabled' : ''} aria-label="Vorherige Übung">‹</button>
      <button data-action="wo-next" aria-label="Nächste Übung">›</button>
      <button class="danger" data-action="wo-stop">Beenden</button></div>
    <div class="progress"><i style="width:${(progress.done / progress.total) * 100}%"></i></div>
    <div class="wo-ex">
      <div class="wo-figbox">${figureHtml}${figure ? `<button class="wo-full-on" data-action="wo-full" aria-label="3D-Vollbild">${FULL_ICON}Vollbild</button>` : ''}</div>
      <h2>${esc(ex.name)}</h2>
      ${it.swap ? `<p class="small ss-note">Nur heute statt ${esc(exById(it.swap.exId)?.name || 'der geplanten Übung')} · <a href="#" data-action="swap-back" data-uid="${it.uid}">Zurück</a></p>` : ''}
      ${mate >= 0 ? `<p class="small ss-note">Supersatz mit ${esc(exById(items[mate].exId).name)}</p>` : ''}
      ${guideButton()}
      <div class="setdots">${this.#setDots(session)}</div>
      ${this.#stepHtml(session, ex)}
    </div>`;
    if (figure) byId('fig').replaceWith(figure);
    this.tick();
  }
  // Ein Punkt je Satz: erledigt, aktuell, offen
  #setDots(session) {
    const done = session.isResting ? session.set : session.set - 1;
    const dot = i => `<i class="${i < done ? 'done' : i === done ? 'cur' : ''}"></i>`;
    return Array.from({ length: session.item.sets }, (_, i) => dot(i)).join('');
  }
  // Was gerade dran ist
  #stepHtml(session, ex) {
    if (session.isResting) return this.#restHtml(session);
    if (session.hold) return this.#holdHtml(session);
    if (session.warm) return this.#warmSetHtml(session);
    return this.#setHtml(session, ex);
  }

  // Pause mit Uhr und Ausblick
  #restHtml(session) {
    return `
        <span class="section-label" style="text-align:center;margin-top:18px">Pause</span>
        <div class="timer" id="timer">--</div>
        <div class="progress"><i id="rest-bar" style="width:0%"></i></div>
        <p class="muted" style="text-align:center">${nextInfo(session)}</p>
        <div class="btn-row"><button data-action="rest-add">+30 s</button><button class="primary" data-action="rest-skip">Weiter</button></div>
        ${orderButtons(session)}
        ${this.#lastSetHtml(true)}
      `;
  }

  // Eingabe für den aktuellen Satz
  #setHtml(session, ex) {
    const it = session.item;
    const weight = session.weightOf(it);
    const doneButton = holdFor(it)
      ? `<button class="big primary" data-action="hold-start">Timer starten<span class="unit"> · ${esc(holdText(it))}</span></button><button style="width:100%;margin-top:8px" data-action="set-done">Satz fertig ohne Timer</button>`
      : '<button class="big primary" data-action="set-done">Satz fertig</button>';
    return `
        <div class="facts target">
          ${fact('Satz', `${session.set}${unit(`/ ${esc(it.sets)}`)}`, { fill: true })}
          ${fact('Ziel', bigReps(it.reps))}
          ${Number(weight) ? fact('Gewicht', `${fmt(Number(weight))}${unit('kg')}`) : fact('Gewicht', 'Körper&shy;gewicht', { size: '' })}
        </div>
        ${this.#goalHint(get().days[session.day].goal, ex)}
        ${it.note ? `<p class="muted small">${esc(it.note)}</p>` : ''}
        ${this.#lastTimeHtml(session, weight)}
        ${this.#inputsHtml(session, ex)}
        ${doneButton}
        ${orderButtons(session)}
        ${siriButton()}
        ${this.#lastSetHtml(!session.restTotal)}
        <div class="btn-row">
          <button data-action="speak" data-id="${ex.id}">Anleitung</button>
          <a class="btn yt" href="${esc(videoLink(ex) || youtubeSearchUrl(ex))}" target="_blank" rel="noopener">Video</a>
        </div>
        ${moreButtons(session.day)}`;
  }

  // Felder für Geschafftes und Gewicht, bei einseitigen Übungen für links und rechts getrennt
  #inputsHtml(session, ex) {
    const it = session.item;
    const field = (id, label, mode, value) => `<label class="f"><span>${label}</span><input id="${id}" inputmode="${mode}" autocomplete="off" value="${esc(value)}"></label>`;
    const fields = (suffix, [repsLabel, weightLabel], weight) => field(`wo-reps${suffix}`, `${repsLabel} (${repsUnit(it.reps)})`, 'numeric', firstNumber(it.reps)) + field(`wo-weight${suffix}`, `${weightLabel} (kg)`, 'decimal', fmt(decimal(weight)));
    const left = session.weightOf(it);
    if (!tracksSides(ex)) return `<div class="inputs">${fields('', ['Geschafft', 'Gewicht'], left)}</div>`;
    return `<div class="inputs sides">${fields('', [SIDES.L, SIDES.L], left)}${fields('-r', [SIDES.R, SIDES.R], session.rightWeightOf(it))}</div>`;
  }

  // Leichter Satz vor den Arbeitssätzen. Wird nicht gespeichert.
  #warmSetHtml(session) {
    const it = session.item;
    const weight = session.weightOf(it);
    const sets = warmSets(it, Number(weight));
    const current = sets[session.warm - 1];
    const load = current.weight
      ? fact('Gewicht', `${fmt(current.weight)}${unit('kg')}`)
      : fact('Gewicht', Number(weight) ? 'ohne' : 'Körper&shy;gewicht', { size: '' });
    return `<div class="facts target">${fact('Aufwärmsatz', `${session.warm}${unit(`/ ${sets.length}`)}`, { fill: true })}
      ${fact('Ziel', bigReps(current.reps))}
      ${load}</div>
    <p class="muted small">Locker und sauber, das zählt noch nicht mit. Danach kommen ${count(it.sets, 'Satz', 'Sätze')} mit ${weightTxt(weight)}.</p>
    <button class="big primary" data-action="set-done">Aufwärmsatz fertig</button>
    <button style="width:100%;margin-top:8px" data-action="warm-skip">Aufwärmsätze überspringen</button>
    ${orderButtons(session)}
    ${moreButtons(session.day)}
    ${siriButton()}`;
  }

  // Laufender Haltetimer
  #holdHtml(session) {
    const { hold, item } = session;
    return `<span class="section-label" style="text-align:center;margin-top:18px" id="hold-label"></span>
    <div class="timer" id="hold-n">--</div>
    <div class="progress"><i id="hold-bar" style="width:0%"></i></div>
    <p class="muted" style="text-align:center">Satz ${session.set} von ${esc(item.sets)} · ${esc(item.reps)}${hold.min ? `<br>Tiefer Ton: ${hold.min} s geschafft` : ''}</p>
    <div class="btn-row"><button data-action="hold-stop">Abbrechen</button><button class="primary" data-action="set-done" id="hold-done">Fertig</button></div>
    ${siriButton()}`;
  }

  // Eine Zeile zum Ziel des Tages, nur im Expertenmodus. Prozente nur bei Grundübungen, für Isolation gilt nur die Reserve
  #goalHint(goal, ex) {
    if (!isExpert() || !goal || keepsValues(ex)) return '';
    const { move, multi, heavy } = traits(ex);
    if (move === 'core') return '';
    const { name, load, reserve } = GOALS[goal];
    const showLoad = multi && (goal !== 'max' || heavy);
    const text = goal === 'pow' ? 'so schnell wie möglich, stopp, sobald du langsamer wirst' : `${showLoad ? `${load}, ` : ''}${reserve}`;
    return `<p class="goal-hint small"><b>${name}</b> · ${text}</p>`;
  }

  // Was beim letzten Training dieser Übung geschafft wurde. „Übernehmen“ trägt den gleichen Satz von damals ein.
  // Solange noch kein Satz gemacht ist, wird bei Bedarf eine Steigerung angeboten.
  #lastTimeHtml(session, weight) {
    const it = session.item;
    const last = lastTime(it.exId);
    if (!last) return '';
    const isFirst = session.set === 1 && !session.repeat;
    const raise = isFirst ? suggestion({ ...it, weight }, get().days[session.day].goal) : null;
    const felt = effort(last.sets);
    let hint = felt === 'hard' ? '<br>War hart, bleib heute dabei' : '';
    if (raise) hint = `<br>${felt === 'easy' ? 'War leicht' : 'Alles geschafft'}, heute <b class="up">${esc(raiseTxt(raise))}</b>?`;
    const same = last.sets[Math.min(session.set, last.sets.length) - 1];
    const sets = last.sets.map(entry => `<span class="${entry === same ? 'cur' : ''}">${esc(setTxt(entry))}</span>`).join(' ');
    const button = raise
      ? `<button data-action="up-take" data-w="${raise.weight || ''}" data-r="${esc(raise.reps || '')}">Steigern</button>`
      : `<button data-action="take-last" data-id="${same.id}">Übernehmen</button>`;
    return `<div class="last-time ${raise ? 'up-box' : ''}"><div class="grow" data-action="history" data-id="${it.exId}"><span class="pl">Letztes Mal · ${dateDe(last.date)}</span>${sets}${hint}</div>
    ${button}</div>`;
  }

  // Zuletzt abgehakter Satz, zum Korrigieren oder Zurücknehmen. ask: dazu der RPE-Regler
  #lastSetHtml(ask) {
    const last = workout.lastSet();
    if (!last) return '';
    return `${ask ? effortSlider(last) : ''}<div class="last-set"><span class="grow">Zuletzt: ${esc(exById(last.exId)?.name || '')}, Satz&nbsp;${esc(last.set)}<br><b>${esc(setTxt(last))}</b></span>
    <button data-action="edit-set" data-id="${last.id}">Ändern</button><button data-action="undo-set" data-id="${last.id}">Rückgängig</button></div>`;
  }

  // ------------------------------------------------------------ Abschluss
  // Zusammenfassung am Ende
  #finishedHtml(finished) {
    return `<div class="empty"><span class="section-label">Training geschafft</span><div class="done-n">${setsToday().length}</div><div class="label dim" style="margin:6px 0 18px">Sätze heute</div><h2 style="margin:0 0 18px">${esc(get().days[finished.day].title)}</h2>
    <button class="primary big" data-action="go" data-tab="plan">Zum Plan</button><button style="width:100%;margin-top:8px" data-action="rev-on">Wochenrückblick</button></div>${this.#lastSetHtml(true)}`;
  }

  // ------------------------------------------------------------ Laufende Anzeigen
  // Zählt Pause und Haltetimer weiter, ohne die Seite neu zu zeichnen
  tick() {
    const { session } = workout;
    if (session && byId('wo-clock')) byId('wo-clock').textContent = clock(Math.max(0, Math.floor((Date.now() - session.startedAt) / 1000)));
    if (session?.restEnd && byId('timer')) this.#tickRest(session);
    if (session?.hold && byId('hold-n')) this.#tickHold(session.hold);
  }
  // Aktualisiert Uhr und Balken der Pause
  #tickRest({ restEnd, restTotal }) {
    const left = Math.max(0, Math.ceil((restEnd - Date.now()) / 1000));
    byId('timer').textContent = clock(left);
    byId('rest-bar').style.width = `${100 - (left / (restTotal || 1)) * 100}%`;
  }
  // Aktualisiert die Anzeige des Haltetimers
  #tickHold(hold) {
    const { phase, side, left, held } = holdState(hold);
    const seconds = Math.ceil(left);
    const isCountdown = phase === 'lead' || phase === 'switch';
    const labels = { lead: 'Mach dich bereit', switch: 'Seite wechseln' };
    const share = { hold: held / hold.secs, end: 1 }[phase] || 0;
    byId('hold-n').textContent = isCountdown ? seconds : clock(seconds);
    byId('hold-label').textContent = labels[phase] || (hold.sides > 1 ? `Halten · Seite ${side} von 2 (${side > 1 ? SIDES.R : SIDES.L})` : 'Halten');
    byId('hold-bar').style.width = `${share * 100}%`;
    byId('hold-done').disabled = phase === 'lead';
  }
}

export const workoutView = new WorkoutView();
workout.attach(workoutView);

// ---------------------------------------------------------------- Aktionen
actions.register({
  start: data => workout.start(data.day),
  restart: data => {
    if (confirm('Von vorne beginnen? Bisherige Sätze bleiben gespeichert.')) workout.start(data.day, true);
  },
  'prep-tick': data => {
    if (!workout.session?.prep) return;
    workout.togglePrep(data.id);
    const y = $scroll.scrollTop;
    workoutView.render();
    $scroll.scrollTo(0, y);
  },
  'prep-done': () => {
    unlock();
    if (workout.session) workout.endPrep();
  },
  'warm-skip': () => {
    if (workout.session?.warm) workout.warmupSetDone(true);
  },
  'set-done': () => workout.setDone(),
  'hold-start': () => workout.startHold(),
  'hold-stop': () => workout.cancelHold(),
  'rest-skip': () => workout.skipRest(),
  'rest-add': () => workout.extendRest(30),
  'wo-prev': () => workout.step(-1),
  'wo-next': () => workout.step(1),
  'wo-full': () => workout.setFull(true),
  'wo-full-off': () => workout.setFull(false),
  'wo-goto': data => workout.goTo(data.uid),
  'wo-later': () => {
    const { item } = workout.session || {};
    if (item && workout.postpone()) toast(`${exById(item.exId).name} kommt am Ende wieder`);
  },
  'wo-stop': () => {
    if (!confirm('Training beenden? Bisherige Sätze bleiben gespeichert, du kannst heute dort weitermachen.')) return;
    workout.end();
    workoutView.render();
  },
  // Gleichen Satz vom letzten Mal in die Felder eintragen
  'take-last': data => {
    const entry = get().log.find(x => x.id === data.id);
    if (!entry) return;
    const { L, R } = sidesOf(entry);
    const fill = (suffix, { reps, weight }) => {
      if (!byId(`wo-reps${suffix}`)) return;
      byId(`wo-reps${suffix}`).value = reps;
      byId(`wo-weight${suffix}`).value = fmt(Number(weight));
    };
    fill('', byId('wo-reps-r') ? L : entry);
    fill('-r', R);
  },
  // Steigerung im Training und im Plan übernehmen
  'up-take': data => {
    const raised = workout.raise(data.w ? { weight: Number(data.w) } : { reps: data.r });
    const y = $scroll.scrollTop;
    workoutView.render();
    $scroll.scrollTo(0, y);
    if (raised) toast('Gesteigert, auch im Plan');
  },
});

// Das Gewicht rechts zieht mit dem linken mit, solange dort noch nichts Eigenes steht
let leftBefore = '';
$view.addEventListener('focusin', ({ target }) => {
  if (target.id === 'wo-weight') leftBefore = target.value;
});
$view.addEventListener('input', ({ target }) => {
  const right = byId('wo-weight-r');
  if (target.id !== 'wo-weight' || !right) return;
  if (right.value === leftBefore) right.value = target.value;
  leftBefore = target.value;
});

// Am Rechner schließt Escape das Vollbild, außer ein Fenster liegt darüber
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && byId('wo-full') && !modal.isOpen) workout.setFull(false);
});

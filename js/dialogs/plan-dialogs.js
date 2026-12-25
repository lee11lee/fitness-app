// Ganze Pläne: Startpläne, Vorschau, Teilen per Link und das 8-Wochen-Programm
import { get, update, exById, isExpert } from '../store.js';
import * as weeks from '../weeks.js';
import { DAYS } from '../dates.js';
import { PLANS, planDays, planFor } from '../plans.js';
import { planCode, planUrl, readPlan } from '../planlink.js';
import { DEFAULT_GOAL, GOALS, goalOk } from '../goals.js';
import { esc, dateDe, fmt, warmTxt } from '../format.js';
import { workout } from '../training/workout.js';
import { $scroll, isChecked, valueOf } from '../ui/dom.js';
import { INSTALLED, IOS } from '../ui/platform.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { copyText, toast } from '../ui/notify.js';
import { goalButtons } from '../ui/parts.js';
import { dayMinutes } from '../ui/day-status.js';
import { weekRange } from '../ui/week-texts.js';

// Plan in der Vorschau, wartet auf „Übernehmen“: { name, about, days } und
// vom Startplan plan, goal oder aus einem Link link (Code), custom (eigene Übungen darin), missing (Zahl unbekannter Übungen)
let offered = null;
// Verwirft den gezeigten Plan, etwa wenn eine neue Woche beginnt
export const forgetOfferedPlan = () => { offered = null; };

// Erster Tag mit Übungen
const firstTrainingDay = days => Object.values(days).find(day => day.items.length);

// ---------------------------------------------------------------- Auswahl
// Liste der Startpläne
export function openPlans() {
  const fit = planFor(get().profile);
  const button = plan => {
    const fits = plan.id === fit;
    return `<button class="${fits ? 'on' : ''}" data-action="plan-show" data-id="${plan.id}"><span class="grow">${fits ? '<em>Passt zu deinen Angaben</em>' : ''}<b>${esc(plan.name)}</b><small>${esc(plan.info)}</small></span><span class="chev">›</span></button>`;
  };
  const sorted = [...PLANS].sort((a, b) => (b.id === fit) - (a.id === fit));
  modal.open('Startpläne', `<p class="muted small">Zum Loslegen und Anpassen. Die Gewichte sind bewusst leicht angesetzt.</p>
    <div class="btn-list plans">${sorted.map(button).join('')}</div>
    <h3>Plan von jemand anderem</h3>
    <div class="row" style="gap:0"><input id="plan-link" class="grow" style="border-right:0" autocapitalize="off" autocorrect="off" autocomplete="off" placeholder="Link einfügen"><button style="align-self:stretch" data-action="plan-open">Öffnen</button></div>`);
}

// ---------------------------------------------------------------- Vorschau
// Vorschau eines Plans, übernommen wird er erst per Knopf
function openPreview(offer) {
  offered = offer;
  const { name, about, plan, days, custom = [], link, missing } = offer;
  const goal = plan && !plan.noGoal ? offer.goal : null;
  const hasItems = Object.values(weeks.weekDays()).some(day => day.items.length);
  const trainingDays = DAYS.filter(d => days[d.key].items.length);
  modal.open(name, `<p>${esc(about)}</p>
    ${goal && isExpert() ? `${goalButtons('plan-goal', goal, firstTrainingDay(days))}<p class="muted small">${GOALS[goal].text}</p>` : ''}
    ${link ? '' : `<p class="small">Läuft als Programm über mindestens 8 Wochen.${goal && !plan.body ? ' In den ersten zwei Wochen haben die ersten zwei Übungen einen Satz weniger als hier.' : ''}</p>`}
    ${custom.length ? `<p class="small">Dabei ${custom.length === 1 ? 'ist eine eigene Übung' : `sind ${custom.length} eigene Übungen`}: ${custom.map(ex => esc(ex.name)).join(', ')}. Die Anleitung hat der Absender geschrieben.</p>` : ''}
    ${missing ? `<p class="small">${missing} Übungen kennt diese App-Version nicht, sie fehlen hier.</p>` : ''}
    ${link && IOS && !INSTALLED ? '<div class="card warn small">Hast du die App schon auf dem Home-Bildschirm? Dann übernimm den Plan dort, denn Safari speichert getrennt: Link kopieren, App öffnen, „Startpläne“ antippen und einfügen.<div class="btn-row"><button data-action="plan-copy">Link kopieren</button></div></div>' : ''}
    ${trainingDays.map(d => previewDayHtml(d, days[d.key], custom)).join('')}
    <p class="note">${hasItems ? `Ersetzt die Übungen dieser Woche (${weekRange(weeks.weekStart())}). Du kannst deinen bisherigen Plan danach drei Tage lang zurückholen. ` : ''}Sport, Favoriten und Verlauf bleiben.</p>
    <button class="primary big" data-action="plan-take">Übernehmen</button>
    ${link ? '' : '<button style="width:100%;margin-top:8px" data-action="plans">Zurück zur Auswahl</button>'}`);
}
// Ein Tag in der Vorschau
function previewDayHtml(weekday, day, custom) {
  const row = it => {
    const ex = exById(it.exId) || custom.find(x => x.id === it.exId);
    const details = [`${it.sets} × ${esc(it.reps)}`, it.weight && `${fmt(it.weight)} kg`, it.warm && warmTxt(it.warm)];
    return `<div class="row small"><span class="grow">${esc(ex.name)}</span><span class="muted">${details.filter(Boolean).join(' · ')}</span></div>`;
  };
  return `<div class="card"><div class="row"><div class="lead grow">${weekday.short} · ${esc(day.title)}</div><span class="muted small">ca. ${dayMinutes(day)} Min</span></div>${day.items.map(row).join('')}</div>`;
}
// Zeigt einen Startplan mit dem üblichen Ziel
function showStartPlan(id) {
  const plan = PLANS.find(p => p.id === id);
  openPreview({ name: plan.name, about: plan.about, plan, goal: DEFAULT_GOAL, days: planDays(plan) });
}
// Rechnet die Vorschau auf ein anderes Trainingsziel um
function changePreviewGoal(goal) {
  const days = planDays(offered.plan, goal);
  if (!goalOk(firstTrainingDay(days), goal)) return toast('Maximalkraft braucht Gewichte');
  modal.redraw(() => openPreview({ ...offered, goal, days }));
}
// Übernimmt den gezeigten Plan
function takePlan() {
  if (workout.session) {
    if (!confirm('Das laufende Training wird beendet. Deine Sätze bleiben gespeichert. Plan übernehmen?')) return;
    workout.end();
  }
  const { name, plan, goal, days, custom = [] } = offered;
  forgetOfferedPlan();
  if (custom.length) update(s => { s.custom.push(...custom.filter(ex => !s.custom.some(x => x.id === ex.id))); });
  const ease = !!plan && !plan.body && !plan.noGoal; // die ersten zwei Wochen etwas leichter
  weeks.setPlan(plan ? planDays(plan, goal, true) : days, `Neuer Plan: ${name}`, weeks.weekStart(), { name: plan ? name : 'Mein Plan', ease });
  modal.close();
  router.go('plan');
  toast('Plan übernommen, Woche 1 von 8');
}

// ---------------------------------------------------------------- Plan per Link
// Öffnet einen Plan aus einem Link
async function openSharedPlan(code) {
  try {
    const plan = await readPlan(code);
    openPreview({ name: 'Geteilter Plan', about: 'Jemand hat dir diesen Wochenplan geschickt. Schau ihn dir an, bevor du ihn übernimmst.', link: code, ...plan });
  } catch (e) {
    console.warn(e);
    toast('Dieser Plan-Link ist unvollständig oder kaputt');
  }
}
// Steckt ein Plan in der Adresse? Dann öffnen und aus der Adresse nehmen, sonst käme er beim Neuladen wieder.
export function takePlanLink() {
  const code = planCode(location.hash);
  if (!code) return false;
  history.replaceState(null, '', '#' + router.tab);
  openSharedPlan(code);
  return true;
}
// Fenster zum Teilen des eigenen Plans
function openShareDialog() {
  modal.open('Plan teilen', `<p>Der Link enthält deine Übungen mit Sätzen und Pausen. Wer ihn öffnet, sieht den Plan und kann ihn übernehmen.</p>
    <label class="toggle"><input type="checkbox" id="pl-own"> Meine Gewichte und Notizen mitschicken</label>
    <p class="note">Sport, Verlauf, Profil und Schlüssel sind nie dabei. Der Plan steckt im Link selbst und liegt auf keinem Server.</p>
    <button class="primary big" data-action="share-plan-go">Link teilen</button>`);
}
// Über das Teilen-Menü des Geräts, sonst in die Zwischenablage. personal: mit eigenen Gewichten und Notizen
async function sharePlan(personal) {
  const url = await planUrl(personal);
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Mein Trainingsplan', text: 'Mein Trainingsplan zum Übernehmen:', url });
      return modal.close();
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }
  if (await copyText(url, 'Link kopiert', 'Link kopieren:')) modal.close();
}

// ---------------------------------------------------------------- 8-Wochen-Programm
// Fenster zum laufenden Programm
function openProgram() {
  const { program } = get();
  if (!program) return;
  const n = weeks.programWeek(weeks.weekStart(0));
  const start = dateDe(program.start).replace(/\.$/, '');
  modal.open(program.name, `<div class="progress"><i style="width:${Math.min(100, (n / program.weeks) * 100)}%"></i></div>
    <p>${n ? `Woche ${n} von ${program.weeks}, begonnen` : 'Beginnt'} am ${start}.</p>
    <p>Jeden Montag entsteht die neue Woche aus deiner letzten, mit deinen Änderungen und den zuletzt benutzten Gewichten. Im Wochenplan blätterst du bis zu 8 Wochen voraus. Wochen, die du selbst geplant hast, bleiben.</p>
    ${program.ease ? '<p>In den ersten zwei Wochen haben die ersten zwei Übungen einen Satz weniger. Ab Woche 3 kommt der volle Umfang.</p>' : ''}
    <p>Schaffst du überall die obere Wiederholungszahl, schlägt dir die App mehr Gewicht vor.</p>
    <p class="note">Schrittweise steigern ist gut begründet. Der sanfte Einstieg und die Dauer von 8 Wochen sind Trainingskonvention.</p>
    <button class="danger" style="width:100%" data-action="prog-end">Programm beenden</button>
    <p class="note">Beim Beenden bleiben alle geplanten Wochen stehen, es kommen nur keine neuen dazu.</p>`);
}

actions.register({
  plans: openPlans,
  'plan-show': data => showStartPlan(data.id),
  'plan-goal': data => changePreviewGoal(data.goal),
  'plan-take': takePlan,
  'plan-open': () => {
    const code = planCode(valueOf('plan-link'));
    if (code) openSharedPlan(code);
    else toast('Das ist kein Plan-Link');
  },
  'plan-copy': () => copyText(`${location.origin}${location.pathname}#plan=${offered.link}`, 'Link kopiert', 'Link kopieren:'),
  'share-plan': openShareDialog,
  'share-plan-go': () => sharePlan(isChecked('pl-own')),
  program: openProgram,
  'prog-start': () => {
    weeks.startProgram('Mein Plan');
    router.render();
    $scroll.scrollTo(0, 0);
    toast('Läuft jetzt 8 Wochen');
  },
  'prog-again': () => {
    weeks.startProgram(get().program.name, false, weeks.weekStart(0));
    router.render();
    toast('Wieder Woche 1 von 8');
  },
  'prog-end': () => {
    weeks.endProgram();
    modal.close();
    router.render();
    toast('Programm beendet');
  },
});

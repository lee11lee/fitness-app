// Einstellungen: Ton, 3D-Modell, Coach, Sicherung, Version und alles unter „Erweitert“
import { get, update, reset, allExercises, isExpert } from '../store.js';
import { today } from '../dates.js';
import { makeBackup, markBackup, parseBackup, restoreBackup } from '../backup.js';
import { GEMINI_VOICES, SPEECH_RATES, applyAudioSession, isMuted, lastTtsError, speak, unlock } from '../audio.js';
import { checkQuota, FLASH, listModels, quotaPaused, quotaPausedUntil } from '../coach/gemini-api.js';
import * as videos from '../videos.js';
import { offline } from '../system/offline.js';
import { ownExercises } from '../share.js';
import { motionFor } from '../motions3d-coach.js';
import { safetyFor } from '../safety.js';
import { profileSummary } from '../profile.js';
import { APP_VERSION } from '../version.js';
import { isTest } from '../test-mode.js';
import { esc, fmt } from '../format.js';
import { workout } from '../training/workout.js';
import { updater } from '../system/updater.js';
import { byId, isChecked, valueOf } from '../ui/dom.js';
import { DEVICE, IOS } from '../ui/platform.js';
import { design, setDesign } from '../ui/design.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { copyText, errorText, toast } from '../ui/notify.js';
import { options, switcher } from '../ui/parts.js';
import { findMissingPhotos } from './exercise-dialog.js';
import { testPlanHtml } from './test-plan.js';

// ---------------------------------------------------------------- Bausteine
// Kleiner grauer Hinweistext
const hint = html => `<p class="muted small">${html}</p>`;
// Knopf über die ganze Breite
const wideButton = (action, label, style = '') => `<button style="width:100%${style}" data-action="${action}">${label}</button>`;
// Häkchen mit Beschriftung
const toggle = (id, checked, label) => `<label class="toggle"><input type="checkbox" id="${id}" ${checked ? 'checked' : ''}> ${label}</label>`;
// Auswahlliste mit Beschriftung
const select = (id, label, entries, selected) => `<label class="f"><span>${label}</span><select id="${id}">${options(entries, selected)}</select></label>`;
// Feld für einen API-Schlüssel, unlesbar dargestellt
const keyField = (id, label, value, placeholder) => `<label class="f"><span>${label}</span><input id="${id}" class="secret" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" value="${esc(value)}" placeholder="${placeholder}"></label>`;

// ---------------------------------------------------------------- Fenster
const PROVIDERS = [['gemini', 'Google Gemini (kostenloses Kontingent)'], ['claude', 'Anthropic Claude']];
// Felder, die beim Ändern sofort gespeichert werden
const FIELDS = ['s-sound', 's-intro', 's-mix', 's-wake', 's-levers', 's-levernums', 's-gvoice', 's-rate', 's-gkey', 's-key', 's-gmodel', 's-prov'];

// sectionId: gleich zu diesem Abschnitt scrollen
export function openSettings(sectionId) {
  const { settings } = get();
  modal.open('Einstellungen', `
    ${hint('Änderungen gelten sofort.')}
    ${modeHtml()}
    ${designHtml()}
    ${soundHtml(settings)}
    ${isTest ? '' : siriHtml(settings)}
    ${modelHtml(settings)}
    ${coachHtml(settings)}
    <h3>Über dich</h3>
    ${hint(esc(profileSummary()))}
    ${wideButton('profile', 'Ziele, Training und Körper angeben')}
    ${testPlanHtml()}
    ${isTest ? '' : backupHtml(settings)}
    <h3>App</h3>
    <div class="row"><span class="grow">Version <b>${APP_VERSION}</b> <span id="ver-remote" class="muted small"></span></span>
    <button data-action="force-reload">Neu laden</button></div>
    <div id="offline-box">${offlineHtml()}</div>
    ${advancedHtml(settings)}`);
  showMode();
  if (sectionId) byId(sectionId)?.scrollIntoView();
  showRemoteVersion();
  for (const id of FIELDS) byId(id).addEventListener('change', () => {
    saveSettings();
    router.render();
    toast('Gespeichert');
  });
  for (const id of ['s-gvoice', 's-rate']) byId(id).addEventListener('change', testVoice);
  byId('import')?.addEventListener('change', e => importBackup(e.target));
}
// Zeigt, ob es auf GitHub eine neuere Version gibt
async function showRemoteVersion() {
  const version = await updater.remoteVersion();
  const label = byId('ver-remote');
  if (label && version) label.textContent = version === APP_VERSION ? '(aktuell)' : `(neu verfügbar: ${version})`;
}
// Speichert alle Felder des Fensters
function saveSettings() {
  update(({ settings }) => Object.assign(settings, {
    audioIntro: isChecked('s-intro'),
    bgTimer: !isChecked('s-mix'),
    wakeLock: isChecked('s-wake'),
    levers: isChecked('s-levers'),
    leverNums: isChecked('s-levernums'),
    geminiVoice: valueOf('s-gvoice'),
    speechRate: Number(valueOf('s-rate')),
    apiKey: valueOf('s-key').trim(),
    provider: valueOf('s-prov'),
    geminiKey: valueOf('s-gkey').trim(),
    geminiModel: valueOf('s-gmodel').trim() || FLASH,
  }));
  applyAudioSession();
  if (isChecked('s-sound') === isMuted()) workout.setSound(isMuted());
}

// ---------------------------------------------------------------- Abschnitte
// Umschalter „Normal | Experte“
function modeHtml() {
  const button = (mode, label) => `<button data-action="mode" data-mode="${mode}">${label}</button>`;
  return `<h3>Ansicht</h3>
    <div class="media-switch" id="mode-switch" role="group" aria-label="Ansicht">${button('normal', 'Normal')}${button('expert', 'Experte')}</div>
    <p class="muted small" id="mode-hint"></p>`;
}
const MODE_HINT = {
  normal: 'Zeigt, was du zum Trainieren brauchst. Alles, was du eingestellt hast, gilt weiter.',
  expert: 'Zeigt dazu Trainingsziele, Aufwärmsätze, Supersätze, Hebel, Muskeln im Detail und alle Tabellen in Balance.',
};
// Zeigt am Umschalter, welcher Modus gilt
function showMode() {
  const mode = isExpert() ? 'expert' : 'normal';
  for (const button of byId('mode-switch').children) {
    button.classList.toggle('on', button.dataset.mode === mode);
    button.setAttribute('aria-pressed', button.dataset.mode === mode);
  }
  byId('mode-hint').textContent = MODE_HINT[mode];
}
// Wechselt den Modus, die Seite dahinter zeigt es sofort
function chooseMode(mode) {
  update(({ settings }) => { settings.expert = mode === 'expert'; });
  showMode();
  router.renderInPlace();
}
// Umschalter „Design 1 | Design 2“
function designHtml() {
  const button = number => [`Design ${number}`, `data-action="design" data-n="${number}"`, design() === number];
  return `<h3>Aussehen</h3>${switcher([1, 2].map(button))}
    ${hint(DESIGN_HINT[design()])}`;
}
const DESIGN_HINT = {
  1: 'Dunkelgrau und Messing, wie bisher.',
  2: 'Neu: ruhige Farbflächen, runde Knöpfe und die Figur auf dunkler Bühne.',
};
// Wechselt das Design. Fenster und Seite dahinter zeichnen sich neu, weil auch Bilder wechseln
function chooseDesign(number) {
  setDesign(number);
  modal.redraw(openSettings);
  router.renderInPlace();
}
// Abschnitt „Ansagen und Ton“
function soundHtml(settings) {
  const rates = SPEECH_RATES.map(rate => [rate, rate === 1 ? 'Normal' : `${fmt(rate)}× so schnell`]);
  return `<h3>Training und Ton</h3>
    ${toggle('s-sound', !isMuted(), 'Ton im Training: Ansagen und Pieptöne')}
    ${toggle('s-mix', !settings.bgTimer, 'Musik (z. B. Spotify) weiterlaufen lassen')}
    ${hint(`An: Deine Musik läuft weiter, Ansagen kommen darüber. Der Pausen-Timer piept dann nur bei offenem Bildschirm.<br>Aus: Der Pausen-Timer piept auch bei gesperrtem ${DEVICE}, kann aber deine Musik anhalten.`)}
    ${toggle('s-wake', settings.wakeLock, 'Bildschirm während des Trainings anlassen')}
    ${toggle('s-intro', settings.audioIntro, 'Anleitung beim ersten Satz einer Übung am Tag vorlesen')}
    ${select('s-gvoice', 'Stimme', GEMINI_VOICES, settings.geminiVoice || 'Kore')}
    ${select('s-rate', 'Sprechtempo', rates, settings.speechRate || 1)}
    ${hint('Die Ansagen macht Gemini mit deinem Schlüssel (unten bei Coach). Jede wird einmal erzeugt und dann gespeichert, beim ersten Mal brauchst du Internet. Ohne Schlüssel oder bei leerem Kontingent bleiben sie stumm, der Piepton kommt trotzdem. <span id="tts-err"></span>')}
    ${wideButton('test-voice', 'Stimme testen')}`;
}
// Abschnitt zu Siri, nur auf iPhone und iPad
const siriHtml = settings => (IOS ? `<h3>Siri im Training</h3>
    ${hint('„Hey Siri, Satz fertig“ hakt den Satz ab, „Hey Siri, Anleitung“ liest die Anleitung noch einmal vor. Das iPhone fasst du dafür nicht an.')}
    ${wideButton('siri', settings.siriOn ? 'Eingerichtet · Anleitung und Test' : 'Einrichten')}` : '');
// Abschnitt zum 3D-Modell
const modelHtml = settings => `<h3>3D-Modell</h3>
    ${toggle('s-levers', settings.levers, 'Hebel und Widerstandskurve anzeigen')}
    ${hint('Nur im Expertenmodus zu sehen. Bei Übungen mit klarem Hebel zeigt das 3D-Modell Lastarm, Kraftarm und die Widerstandskurve: wo die Übung schwer ist und wo leicht. Unter dem Modell kannst du das jederzeit aus- und einblenden. Bei Dehnungen, Sprüngen und Übungen mit Schwung gibt es keine Hebel.')}
    ${toggle('s-levernums', settings.leverNums, 'Dazu Längen und Nm anzeigen')}
    ${hint('Nur Richtwerte: Sie hängen von Körperbau und Gewicht ab und sind bei jedem anders.')}`;
// Abschnitt zum Coach und seinem Schlüssel
const coachHtml = settings => `<h3 id="set-key">Coach</h3>
    ${keyField('s-gkey', 'Gemini-Schlüssel (kostenlos)', settings.geminiKey, 'AIza…')}
    ${hint('Gibt es unter <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com</a> → „Get API key" → „Create API key". Er bleibt auf diesem Gerät. Im kostenlosen Kontingent darf Google die Chats zur Verbesserung seiner Modelle verwenden.')}
    ${wideButton('test-gemini', 'Verbindung testen')} <p id="gtest" class="small"></p>`;
// Abschnitt zur Sicherung
function backupHtml({ lastBackup }) {
  const last = lastBackup ? `Letzte Sicherung: <b>${new Date(lastBackup).toLocaleDateString('de-DE')}</b>.` : '<b>Noch keine Sicherung.</b>';
  const how = IOS
    ? '„Sichern“ öffnet das Teilen-Menü: dort „In Dateien sichern“ (Save to Files) wählen, z. B. in iCloud Drive.'
    : '„Sichern“ öffnet das Teilen-Menü oder lädt eine Datei herunter. Leg sie am besten in deine Cloud.';
  return `<h3 id="set-backup">Sicherung</h3>
    ${hint(`Plan, Favoriten, eigene Übungen, Videos, Verlauf und Chat liegen nur auf diesem Gerät. ${last}`)}
    ${toggle('b-keys', false, 'API-Schlüssel mitsichern (Datei dann nicht weitergeben)')}
    <div class="btn-row">
      <button data-action="export">Sichern</button>
      <label class="btn">Wiederherstellen<input type="file" id="import" accept=".json,application/json,text/plain" hidden></label>
    </div>
    ${hint(`${how} Zum Wiederherstellen die Datei dort auswählen.`)}`;
}
// Aufklappbarer Abschnitt „Erweitert“
const advancedHtml = settings => `<details><summary>Erweitert</summary>
    <h3>KI-Anbieter</h3>
    ${select('s-prov', 'Anbieter für den Coach', PROVIDERS, settings.provider)}
    <label class="f"><span>Gemini-Modell</span><input id="s-gmodel" list="gmodels" value="${esc(settings.geminiModel)}"><datalist id="gmodels"></datalist></label>
    ${wideButton('check-quota', 'Gemini-Kontingent prüfen')}
    <div id="gquota" class="small" aria-live="polite">${quotaPauseHtml()}</div>
    ${keyField('s-key', 'Anthropic API-Schlüssel (für Claude)', settings.apiKey, 'sk-ant-…')}

    <h3>Videoausschnitte</h3>
    <div id="clips-box">${clipsHtml()}</div>

    <h3>Eigene Übungen an Claude schicken</h3>
    ${shareHtml()}

    <h3>3D-Modelle</h3>
    ${missingModelsHtml()}

    <h3>Zurücksetzen</h3>
    ${wideButton('welcome', 'Begrüßung nochmal zeigen')}
    ${isTest ? '' : '<button class="danger" style="width:100%;margin-top:8px" data-action="reset">Alles löschen</button>'}
    </details>`;

// ---------------------------------------------------------------- Stimme und Gemini testen
// Spricht einen Probesatz mit der gewählten Stimme
async function testVoice() {
  unlock();
  update(({ settings }) => Object.assign(settings, { geminiVoice: valueOf('s-gvoice'), geminiKey: valueOf('s-gkey').trim() }));
  await speak('Hallo! So klingt deine Trainingsstimme. Füße hüftbreit, Bauch fest.');
  const label = byId('tts-err');
  if (label) label.textContent = lastTtsError ? `Achtung: Gemini-Stimme ging nicht (${lastTtsError}).` : '';
}
// Prüft Schlüssel und Modellnamen
async function testGemini() {
  const out = byId('gtest');
  out.textContent = ' teste…';
  try {
    const models = await listModels(valueOf('s-gkey').trim());
    const wanted = valueOf('s-gmodel').trim();
    byId('gmodels').innerHTML = models.map(model => `<option value="${esc(model)}">`).join('');
    const similar = models.filter(model => model.includes('flash')).slice(0, 4).join(', ');
    out.textContent = models.includes(wanted) ? `Schlüssel ok, Modell „${wanted}" verfügbar.` : `Achtung: Schlüssel ok, aber „${wanted}" nicht gefunden. Verfügbar z. B.: ${similar}`;
  } catch (e) {
    out.textContent = 'Fehler: ' + errorText(e);
  }
}

// „in 40 Sekunden“, „in 12 Minuten“, „morgen um 02:00 Uhr (in etwa 6 Stunden)“, in der Zeitzone des Geräts
function whenText(time) {
  const seconds = Math.max(1, Math.ceil((time - Date.now()) / 1000));
  if (seconds < 90) return `in ${seconds} Sekunden`;
  if (seconds < 3600) return `in ${Math.ceil(seconds / 60)} Minuten`;
  const date = new Date(time);
  const hours = Math.round(seconds / 3600);
  const day = date.toDateString() === new Date().toDateString() ? 'heute' : 'morgen';
  return `${day} um ${date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr (in etwa ${hours} ${hours === 1 ? 'Stunde' : 'Stunden'})`;
}
// Hinweis, solange das Kontingent voll ist
const quotaPauseHtml = () => (quotaPaused() ? `<p class="muted">Das Kontingent war zuletzt voll. Die Bilder- und Videosuche versucht es ${whenText(quotaPausedUntil())} wieder.</p>` : '');

const QUOTA_STATES = { ok: 'frei', day: 'Tageslimit erreicht', minute: 'zu viele Anfragen pro Minute', none: 'im kostenlosen Kontingent nicht enthalten' };
// results: Ergebnis von checkQuota(), eines je Modell
function quotaHtml(results) {
  const waits = results.map(result => result.until).filter(Boolean);
  let summary = 'Das Kontingent lässt sich gerade nicht prüfen.';
  if (results.some(result => result.state === 'ok')) summary = 'Gemini hat noch Kontingent. Fehlende Bilder werden jetzt gesucht.';
  else if (waits.length) summary = `Kontingent aufgebraucht. Weiter geht es ${whenText(Math.min(...waits))}.`;
  const line = ({ model, state, text }) => `${/lite/.test(model) ? 'Flash Lite' : 'Flash'}: ${esc(QUOTA_STATES[state] || text)}`;
  return `<p><b>${summary}</b></p><p class="muted">${results.map(line).join('<br>')}</p>`;
}
// Fragt das Kontingent ab und zeigt das Ergebnis
async function showQuota(button) {
  const out = byId('gquota');
  const key = valueOf('s-gkey').trim();
  if (!key) {
    out.innerHTML = '<p>Trage zuerst deinen Gemini-Schlüssel ein.</p>';
    return;
  }
  button.disabled = true;
  out.innerHTML = '<p>prüfe…</p>';
  try {
    const results = await checkQuota(key);
    out.innerHTML = quotaHtml(results);
    if (results.some(result => result.state === 'ok')) findMissingPhotos({ now: true });
  } finally {
    button.disabled = false;
  }
}

// ---------------------------------------------------------------- Sicherung
// Datei am iPhone über das Teilen-Menü (In Dateien sichern), sonst als Download. false = abgebrochen
async function saveFile(name, json) {
  const file = new File([json], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return true;
    } catch (e) {
      if (e?.name === 'AbortError') return false;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  return true;
}
// Geht auch vom Plan aus, dann gibt es das Häkchen für die Schlüssel nicht
async function exportBackup() {
  const withKeys = !!byId('b-keys')?.checked;
  const json = JSON.stringify(makeBackup(APP_VERSION, withKeys), null, 2);
  if (!(await saveFile(`fitness-sicherung-${today()}.json`, json))) return;
  markBackup();
  toast('Gesichert');
  if (router.tab === 'plan') router.render();
}
// Liest die gewählte Datei und fragt vor dem Überschreiben nach
async function importBackup(input) {
  const [file] = input.files;
  if (!file) return;
  const text = await file.text();
  input.value = '';
  let backup;
  try {
    backup = parseBackup(text);
  } catch {
    return toast('Datei ist keine gültige Sicherung');
  }
  if (!confirm(restoreQuestion(backup))) return;
  if (workout.session) workout.end(); // passt nicht mehr zum eingespielten Plan, die Sätze stehen im Verlauf
  restoreBackup(backup.data);
  modal.close();
  router.render();
  toast('Wiederhergestellt');
}
// Rückfrage mit dem Inhalt der Sicherung
function restoreQuestion({ summary, createdAt }) {
  const when = createdAt ? ` vom ${new Date(createdAt).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}` : '';
  const { items, favs, custom, log, keys } = summary;
  return `Sicherung${when} einspielen?\n\n${items} Übungen im Plan, ${favs} Favoriten, ${custom} eigene Übungen, ${log} Sätze im Verlauf.\n\nDeine aktuellen Daten auf diesem Gerät werden dabei ersetzt${workout.session ? ' und das laufende Training beendet' : ''}.${keys ? '' : ' Deine API-Schlüssel bleiben erhalten.'}`;
}

// ---------------------------------------------------------------- Offline
// Stand des Offline-Ladens
function offlineHtml() {
  const state = offline.state(APP_VERSION);
  const progress = offline.progress;
  const text = {
    none: 'Dieser Browser kann nichts vorab laden.',
    done: 'Alle Bilder und das 3D-Modell sind auf dem Gerät. Nur Videos und der Coach brauchen Internet.',
    run: `Lädt Bilder und 3D-Modell${progress?.total ? ` … ${progress.done} von ${progress.total}` : ' …'}`,
    failed: 'Es fehlen noch Bilder. Die App versucht es beim nächsten Start wieder.',
    open: 'Bilder und 3D-Modell (rund 9 MB) lädt die App nach dem Start von selbst.',
  }[state];
  return hint(text) + (['failed', 'open'].includes(state) ? wideButton('offline-load', 'Jetzt laden') : '');
}
offline.onProgress(() => {
  const box = byId('offline-box');
  if (box) box.innerHTML = offlineHtml();
});

// ---------------------------------------------------------------- Videoausschnitte auf Vorrat
// Stand der Videoausschnitte
function clipsHtml() {
  const batch = videos.batchState();
  const missing = videos.clipsMissing().length;
  const ready = `${videos.clipsReady()} von ${allExercises().length} Übungen haben schon einen Ausschnitt.`;
  if (batch) {
    const label = batch.stop ? 'Stoppt nach dem laufenden Video …' : 'Stoppen';
    return `${hint(`${ready} Gemini schaut gerade Video ${Math.min(batch.done + 1, batch.total)} von ${batch.total} an. Lass die App offen.`)}
    <button style="width:100%" data-action="clips-stop"${batch.stop ? ' disabled' : ''}>${label}</button>`;
  }
  const copy = videos.clipsText(APP_VERSION) ? wideButton('clips-copy', 'Ausschnitte für Claude kopieren', ';margin-top:8px') : '';
  if (!missing) return hint(ready) + copy;
  if (!get().settings.geminiKey) return hint(`${ready} Für die übrigen braucht die App einen Gemini-Schlüssel.`) + copy;
  return `${hint(`${ready} Such die übrigen einmal auf Vorrat, dann musst du beim Öffnen nicht mehr warten. Die App muss dabei offen bleiben. Ist das Gemini-Kontingent leer, machst du später dort weiter.`)}
    ${wideButton('clips-all', `${missing === 1 ? 'Einen Ausschnitt' : `${missing} Ausschnitte`} suchen`)}${copy}`;
}
// Sucht alle fehlenden Ausschnitte nacheinander
async function findAllClips() {
  if (navigator.onLine === false) return toast('Dafür brauchst du Internet');
  const result = await videos.findAllClips(() => {
    const box = byId('clips-box');
    if (box) box.innerHTML = clipsHtml();
  });
  if (!result) return;
  const { error, left } = result;
  if (error?.quota) toast(`Gemini-Kontingent leer, noch ${left} offen`);
  else toast(left ? `Noch ${left} Ausschnitte offen` : 'Alle Ausschnitte gefunden');
}

// ---------------------------------------------------------------- Eigene Übungen an Claude schicken
const PASTE_HINT = 'Kopiert. Jetzt im Chat mit Claude einfügen.';

// Abschnitt zum Weitergeben der eigenen Übungen
function shareHtml() {
  const n = get().custom.length;
  if (!n) return hint('Du hast noch keine eigenen Übungen.');
  return `${hint('Claude vergleicht sie mit den eingebauten und führt doppelte zusammen. Kopiere sie und füge sie im Chat ein. Dabei sind nur die Übungen selbst, nicht Plan, Verlauf, Chat oder Schlüssel.')}
    ${wideButton('share-copy', `${n === 1 ? 'Eine eigene Übung' : `${n} eigene Übungen`} kopieren`)}
    ${wideButton('share-file', 'Als Datei sichern', ';margin-top:8px')}`;
}
// Kopiert die eigenen Übungen als Text
async function copyOwnExercises() {
  try {
    await navigator.clipboard.writeText(ownExercises(APP_VERSION)); // zu lang für ein Fenster zum Kopieren von Hand
    toast(PASTE_HINT);
  } catch {
    toast('Kopieren ging nicht. Nimm „Als Datei“.');
  }
}
// Gibt die eigenen Übungen als Datei weiter
async function saveOwnExercises() {
  if (await saveFile(`eigene-uebungen-${today()}.json`, ownExercises(APP_VERSION))) toast('Datei gesichert');
}

// ---------------------------------------------------------------- Übungen ohne 3D-Modell
// Übungen, für die es noch keine 3D-Bewegung gibt
const withoutModel = () => allExercises().filter(ex => !motionFor(ex));

// Liste dieser Übungen
function missingModelsHtml() {
  const n = withoutModel().length;
  if (!n) return hint('Alle deine Übungen haben ein 3D-Modell.');
  return `${hint(`${n === 1 ? 'Eine eigene Übung hat' : `${n} eigene Übungen haben`} noch kein 3D-Modell. Kopiere die Liste und schick sie an Claude.`)}
    ${wideButton('copy-no3d', `Übungen ohne 3D-Modell kopieren (${n})`)}`;
}
// Als Text mit allem, was man zum Nachbauen braucht
function missingModelsText() {
  const describe = (ex, i) => {
    const { tense, back } = safetyFor(ex);
    return [
      `${i + 1}. ${ex.name}${ex.en ? ` (${ex.en})` : ''}`,
      ex.equipment && `Ausrüstung: ${ex.equipment}`,
      `Anspannen: ${tense}`,
      `Rücken: ${back}`,
      ex.setup && `Ausgangsposition: ${ex.setup}`,
      ex.steps?.length && `Ablauf: ${ex.steps.join(' ')}`,
      ex.video && `Video: ${ex.video}`,
    ].filter(Boolean).join('\n');
  };
  return `Übungen ohne 3D-Modell (App-Version ${APP_VERSION}):\n\n${withoutModel().map(describe).join('\n\n')}`;
}

// ---------------------------------------------------------------- Knöpfe
// Löscht nach Rückfrage alle Daten der App
function resetApp() {
  if (!confirm('Wirklich alles löschen (Plan, Favoriten, Verlauf, Chat)?')) return;
  if (workout.session) workout.end();
  reset();
  modal.close();
  router.render();
}

actions.register({
  settings: data => openSettings(data.sec),
  mode: data => chooseMode(data.mode),
  design: data => chooseDesign(Number(data.n)),
  'test-voice': testVoice,
  'test-gemini': testGemini,
  'check-quota': (data, button) => showQuota(button),
  export: exportBackup,
  'offline-load': () => offline.preload(APP_VERSION),
  'clips-all': findAllClips,
  'clips-stop': (data, button) => {
    videos.stopBatch();
    button.disabled = true;
    button.textContent = 'Stoppt nach dem laufenden Video …';
  },
  'clips-copy': () => copyText(videos.clipsText(APP_VERSION), PASTE_HINT, 'Ausschnitte kopieren:'),
  'share-copy': copyOwnExercises,
  'share-file': saveOwnExercises,
  'copy-no3d': () => copyText(missingModelsText(), 'Liste kopiert', 'Liste kopieren:'),
  reset: resetApp,
});

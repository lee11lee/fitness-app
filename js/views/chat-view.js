// Reiter „Coach“: Chat mit Gemini oder Claude, Spracheingabe und Planvorschläge
import * as weeks from '../weeks.js';
import { dayWithDate, isPast, keyOf } from '../dates.js';
import { analyze, planAsText } from '../analysis.js';
import { MUSCLE_WORDS } from '../exercises.js';
import { workout } from '../training/workout.js';
import { conversation, isCoachBusy, usesGemini } from '../coach/conversation.js';
import { addProposal, discardProposals, forgetProposals, openProposals, takeProposals, undoableProposals } from '../coach/proposals.js';
import { coachReport } from '../coach/report.js';
import * as voice from '../voice.js';
import { esc, clock, fmt, weightTxt } from '../format.js';
import { $scroll, $view, byId } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router, View } from '../ui/router.js';
import { copyText, toast } from '../ui/notify.js';
import { weekNameInText, weekRange } from '../ui/week-texts.js';
import { addAllButton, dayChoice, gearSwitch, offerDate, offerRow, withGear } from '../dialogs/offers.js';
import { findMissingPhotos } from '../dialogs/exercise-dialog.js';

const MIC_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="3" width="6" height="11"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3"/></svg>';
const VOICE_HINT = { start: 'Mikrofon startet …', rec: 'Ich höre zu …', busy: 'Schreibe mit …' };
// Vorschläge für die erste Nachricht: [Knopf, Nachricht]
const QUESTIONS = [
  ['Nächste Woche planen', 'Lass uns gemeinsam die nächste Woche planen.'],
  ['Alle 8 Wochen anpassen', 'Ich möchte mein Training für alle 8 Wochen anpassen. Frag mich kurz, was sich ändern soll.'],
  ['Macht mein Plan Sinn?', 'Macht mein Plan Sinn? Was würdest du verbessern?'],
  ['Was fehlt mir?', 'Welche Übungen fehlen mir für einen guten Ganzkörperausgleich? Schlag mir einen verbesserten Plan vor.'],
  ['Wie steigern?', 'Wie sollte ich Gewicht und Wiederholungen in den nächsten Wochen steigern?'],
  ['Nur 45 Minuten', 'Ich habe nur 45 Minuten pro Training. Passt das so?'],
];
const KEY_HELP = {
  gemini: 'Für den Chat brauchst du einen kostenlosen Gemini-Schlüssel: <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com</a> → „Get API key" → „Create API key".',
  claude: 'Für den Chat mit Claude brauchst du einen Anthropic-API-Schlüssel (console.anthropic.com → API Keys).',
};

// Einfache Formatierung der Antworten: fett, Überschriften, Aufzählungen
const richText = text => esc(text)
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/^#{1,4} (.+)$/gm, '<b>$1</b>')
  .replace(/^[-*] (.+)$/gm, '• $1');
// Ganze Sekunden seit einem Zeitpunkt
const secondsSince = time => Math.round((Date.now() - time) / 1000);

// Chat mit dem Coach, samt Spracheingabe und Planvorschlägen
class ChatView extends View {
  title = 'Coach';
  #draft = ''; // angefangene Nachricht, übersteht Tabwechsel und Neuzeichnen
  #error = '';
  #reply = null; // Antwort, die gerade entsteht: { text, startedAt, abort }
  #voice = { state: '', startedAt: 0 }; // state: '' | 'start' | 'rec' | 'busy'

  // Kleine Zeile neben dem Titel
  meta() {
    return conversation().name;
  }
  // Beim Öffnen des Reiters ans Ende springen
  onShow() {
    this.scrollToEnd();
  }
  // Frei für eine neue Nachricht?
  get isReady() {
    return !!conversation().key && !isCoachBusy() && !this.#voice.state;
  }

  // ------------------------------------------------------------ Aufbau
  // Zeichnet den ganzen Chat
  render() {
    const messages = conversation().displayMessages();
    const hasKey = !!conversation().key;
    const bubbles = messages.map(this.#bubbleHtml);
    if (isCoachBusy()) bubbles.push(`<div class="msg a" id="stream">${this.#streamHtml()}</div>`);
    $view.innerHTML = `
    ${hasKey ? '' : `<div class="card warn small">${KEY_HELP[usesGemini() ? 'gemini' : 'claude']} Er wird nur auf diesem Gerät gespeichert.<br><button class="primary" style="margin-top:10px" data-action="settings" data-sec="set-key">Schlüssel eintragen</button></div>`}
    ${messages.length ? this.#clearButtonHtml() : this.#introHtml(hasKey)}
    <div class="chat">${bubbles.join('')}</div>
    ${this.#timingHtml()}
    ${messages.length ? this.#reportHtml() : ''}
    ${this.#errorHtml()}
    ${this.#proposalHtml()}
    <div class="chat-input">${this.#inputHtml(hasKey)}</div>`;
    this.#connectInput(byId('chat-in'));
  }
  #bubbleHtml = ({ role, text, plan, offers, info, exName }) => {
    if (offers) return this.#offersHtml(offers);
    if (plan !== undefined) return `<div class="msg a small muted">Planvorschlag${plan ? ': ' + esc(plan) : ''}</div>`;
    if (info !== undefined) {
      const link = exName ? `data-action="detail-name" data-name="${esc(exName)}" style="cursor:pointer"` : '';
      return `<div class="msg a small muted" ${link}>${esc(info)}${exName ? ' ›' : ''}</div>`;
    }
    return `<div class="msg ${role}">${role === 'u' ? esc(text) : richText(text)}</div>`;
  };
  // Übungen, die der Coach vorschlägt, mit Wahl der Geräte und des Tages. In früheren Wochen lässt sich nichts eintragen
  #offersHtml({ gear, bare }) {
    if (weeks.week() < 0) weeks.setWeek(0);
    const offers = withGear() ? gear : bare;
    const day = weeks.shownDays()[keyOf(offerDate())];
    const open = offers.filter(({ id }) => !day.items.some(it => it.exId === id));
    const row = offer => offerRow(offer, `${esc(offer.why)}<br><span class="n">${offer.values.sets} × ${esc(offer.values.reps)}</span> · ${weightTxt(offer.values.weight)}`);
    return `<div class="card offers"><span class="section-label">Vorschläge vom Coach</span>${gearSwitch()}
      ${offers.map(row).join('') || '<p class="muted small">Hierfür hat der Coach nichts vorgeschlagen.</p>'}
      ${offers.length ? dayChoice() : ''}${open.length > 1 ? addAllButton(open.map(({ id, values }) => ({ id, values })), 'primary') : ''}</div>`;
  }
  // Knopf „Verlauf löschen“
  #clearButtonHtml() {
    return isCoachBusy() ? '' : '<button class="ghost small muted chat-clear" data-action="chat-clear">Verlauf löschen</button>';
  }
  // Vorschläge für den Anfang oder Hinweis auf den fehlenden Schlüssel
  #introHtml(hasKey) {
    if (!hasKey) return '<p class="muted small">Mit Schlüssel beantwortet der Coach Fragen zu deinem Plan, schlägt einen neuen vor, legt Übungen mit Anleitung an und trägt Sport ein. Alles andere in der App geht auch ohne.</p>';
    const button = ([label, question]) => `<button data-action="quick" data-q="${question}">${label}</button>`;
    return `<button style="width:100%;margin-bottom:12px" data-action="profile">Über dich: Ziele und Angaben für den Coach</button><span class="section-label">Frag zum Beispiel</span><div class="quick">
      ${QUESTIONS.map(button).join('')}
    </div>`;
  }
  // Wie lange die letzte Antwort gedauert hat, aufgeklappt je Schritt mit Modell und Umfang
  #timingHtml() {
    const { steps } = conversation();
    if (isCoachBusy() || !steps.length) return '';
    const seconds = ms => `${fmt(Math.round(ms / 100) / 10)} s`;
    const line = ({ model, first, total, thinking = 0, output = 0 }, i) =>
      `Schritt ${i + 1}: ${esc(model)}, Reaktion nach ${seconds(first)}, fertig nach ${seconds(total)}, ${thinking} Tokens gedacht, ${output} geschrieben`;
    return `<details class="timing small"><summary>Antwort in ${seconds(steps.reduce((sum, step) => sum + step.total, 0))}</summary><p class="muted small">${steps.map(line).join('<br>')}</p></details>`;
  }
  // Knopf, der alles kopiert, was man zum Nachstellen einer falschen Antwort braucht
  #reportHtml() {
    return isCoachBusy() ? '' : '<button class="ghost small muted chat-report" data-action="chat-report">Antwort falsch? Fehlerbericht kopieren</button>';
  }
  // Fehlerkarte mit Knopf zum Wiederholen
  #errorHtml() {
    const open = !isCoachBusy() && conversation().unanswered();
    if (!this.#error && !open) return '';
    return `<div class="card warn small" id="chat-err" style="margin-top:10px"><b>${this.#error ? 'Fehler' : 'Keine Antwort erhalten'}</b><br>${esc(this.#error || 'Die letzte Anfrage wurde unterbrochen.')}
      ${open === 'tools' ? '<br><span class="muted">Was oben als erledigt steht, ist gespeichert.</span>' : ''}
      ${open ? '<div class="btn-row" style="margin-top:10px"><button data-action="chat-discard">Verwerfen</button><button class="primary" data-action="chat-retry">Nochmal versuchen</button></div>' : ''}</div>`;
  }
  // Planvorschlag des Coachs, darüber der zuletzt übernommene. Er zeigt den Tag so, wie er nach dem Übernehmen aussieht
  #proposalHtml() {
    const taken = undoableProposals();
    const open = openProposals().map(proposal => {
      const week = weeks.fillWeek(proposal.start, proposal.days);
      const days = Object.fromEntries(Object.keys(proposal.days).map(key => [key, week[key]]));
      return { ...proposal, days };
    });
    const takenHtml = taken.length ? `<div class="card proposal taken" style="margin-top:12px"><span class="section-label">✓ Übernommen · ${this.#whenText(taken)}</span>
      <details><summary>Was eingetragen wurde</summary>${taken.map(this.#planHtml).join('')}</details>
      <div class="btn-row"><button data-action="undo-proposal">Rückgängig</button><button data-action="show-proposal">Im Plan ansehen</button></div></div>` : '';
    if (!open.length) return takenHtml;
    const isSingle = open.length === 1;
    const summaries = [...new Set(open.map(proposal => proposal.summary))].filter(Boolean);
    const weekHtml = proposal => `<details><summary>${weekRange(proposal.start)}</summary>${this.#planHtml(proposal)}</details>`;
    return `${takenHtml}<div class="card proposal open" style="margin-top:12px"><span class="section-label">Planvorschlag · ${this.#whenText(open)}</span>
      ${summaries.map(summary => `<p class="small">${esc(summary)}</p>`).join('')}
      ${isSingle ? this.#planHtml(open[0]) : open.map(weekHtml).join('')}
      <p class="note">Alles andere bleibt, wie es ist, auch was du schon abgehakt hast.</p>
      <div class="btn-row"><button data-action="discard-proposal">Verwerfen</button><button class="primary" data-action="apply-proposal">${isSingle ? 'Übernehmen' : 'Alle übernehmen'}</button></div></div>`;
  }
  // Die Tage eines Vorschlags mit Datum
  #planHtml = ({ days, start }) => `<pre class="small muted" style="white-space:pre-wrap">${esc(planAsText(days, start))}</pre>`;
  // Für wann: ein einzelner Tag mit Datum, sonst die Woche oder die Zahl der Wochen
  #whenText(proposals) {
    if (proposals.length > 1) return `${proposals.length} Wochen`;
    const [{ start, days }] = proposals;
    const keys = Object.keys(days);
    return keys.length === 1 ? dayWithDate(weeks.dayDate(keys[0], start)) : weekRange(start);
  }

  // ------------------------------------------------------------ Eingabefeld
  // Eingabefeld mit Mikrofon und Senden
  #inputHtml(hasKey) {
    const { state } = this.#voice;
    const busy = isCoachBusy();
    const field = `<textarea id="chat-in" rows="1" placeholder="${VOICE_HINT[state] || 'Frag deinen Coach…'}" ${busy || state ? 'disabled' : ''}></textarea>`;
    if (busy) return field + '<button data-action="chat-stop">Stopp</button>';
    if (state === 'rec') return field + `<button class="mic rec" data-action="voice" aria-label="Aufnahme beenden">Fertig <span id="rec-t">${this.#recordingTime()}</span></button>`;
    const mic = voice.canRecord() ? `<button class="mic" data-action="voice" aria-label="Spracheingabe" ${state ? 'disabled' : ''}>${MIC_ICON}</button>` : '';
    return field + mic + `<button class="primary" data-action="chat-send" ${hasKey && !state ? '' : 'disabled'}>Senden</button>`;
  }
  // Verbindet das Eingabefeld: Entwurf merken, Höhe anpassen, Enter sendet
  #connectInput(input) {
    const grow = () => {
      input.style.height = 'auto';
      input.style.height = input.scrollHeight + 2 + 'px';
    };
    input.value = this.#draft;
    grow();
    input.addEventListener('input', () => {
      this.#draft = input.value;
      grow();
    });
    input.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      this.sendDraft();
    });
  }

  // ------------------------------------------------------------ Scrollen
  // Ans Ende springen, nochmal nach dem Layout, falls Schrift oder Höhen erst dann feststehen
  scrollToEnd() {
    const toEnd = () => {
      if (router.tab === 'chat' && !document.body.classList.contains('modal-open')) $scroll.scrollTo(0, $scroll.scrollHeight);
    };
    toEnd();
    requestAnimationFrame(toEnd);
  }
  // Ändert die Anzeige und bleibt am Ende, wenn der Chat schon dort war
  #keepAtEnd(change) {
    const wasAtEnd = $scroll.clientHeight + $scroll.scrollTop > $scroll.scrollHeight - 120;
    change();
    if (wasAtEnd) this.scrollToEnd();
  }
  // Zeichnet neu und springt ans Ende, wenn der Chat offen ist
  #refreshAtEnd() {
    if (router.tab !== 'chat') return;
    this.render();
    this.scrollToEnd();
  }

  // ------------------------------------------------------------ Senden
  // Schickt den Text aus dem Eingabefeld
  sendDraft() {
    const text = byId('chat-in').value.trim();
    if (!text || !this.#canSend()) return;
    this.#draft = '';
    this.send(text);
  }
  // Nicht, solange der Coach antwortet oder aufgenommen wird
  #canSend() {
    return !isCoachBusy() && !this.#voice.state;
  }
  // text null: die letzte unbeantwortete Anfrage erneut schicken
  async send(text) {
    if (!this.#canSend()) return;
    this.#error = '';
    const reply = (this.#reply = { text: '', startedAt: Date.now(), abort: new AbortController() });
    const setText = value => {
      reply.text = value;
      this.#showStream();
    };
    const ticker = setInterval(() => reply.text.trim() || this.#showStream(), 1000); // „Denkt nach … 5 s“
    try {
      const done = conversation().send(text, {
        signal: reply.abort.signal,
        onText: part => this.#keepAtEnd(() => setText(reply.text + part)),
        onRestart: () => setText(''),
        // Werkzeug ausgeführt: Ergebnis sofort im Verlauf zeigen, dann kommt die nächste Runde
        onStep: () => {
          reply.text = '';
          this.#refreshAtEnd();
        },
        onProposal: addProposal,
      });
      this.#refreshAtEnd();
      await done;
    } catch (e) {
      this.#error = `${e?.name && e.name !== 'Error' ? e.name + ': ' : ''}${e?.message || e}`;
      console.error(e);
    }
    clearInterval(ticker);
    this.#reply = null;
    this.#refreshAtEnd();
    findMissingPhotos(); // der Coach kann neue Übungen angelegt haben
  }
  // Bricht die laufende Antwort ab
  stop() {
    this.#reply?.abort.abort();
  }
  // Antwort, die gerade ankommt
  #streamHtml() {
    const { text, startedAt } = this.#reply;
    return text.trim() ? richText(text) : `<span class="muted">Denkt nach … ${secondsSince(startedAt)} s</span>`;
  }
  // Zeigt neuen Text, ohne alles neu zu zeichnen
  #showStream() {
    const box = byId('stream');
    if (box) box.innerHTML = this.#streamHtml();
  }
  // Verwirft die unbeantwortete Nachricht
  discardUnanswered() {
    conversation().discardUnanswered();
    this.#error = '';
    this.render();
  }
  // Löscht den Verlauf
  clear() {
    if (!confirm('Chatverlauf löschen?')) return;
    conversation().clear();
    forgetProposals();
    this.#error = '';
    this.render();
  }

  // ------------------------------------------------------------ Planvorschlag
  // Übernimmt alle offenen Vorschläge und zeigt den ersten geänderten Tag im Plan
  applyProposal() {
    if (!openProposals().length) return toast('Diese Woche ist schon vorbei');
    const taken = takeProposals();
    toast(`Übernommen: ${this.#whenText(taken)}`);
    this.#syncWorkout(taken);
    this.showInPlan(taken[0]);
  }
  // Nimmt den zuletzt übernommenen Vorschlag wieder aus dem Plan
  undoProposal() {
    const taken = undoableProposals();
    if (!taken.length) return this.render();
    weeks.undoPlan();
    this.#syncWorkout(taken);
    toast('Rückgängig gemacht, dein Plan ist wie vorher');
    this.render();
  }
  // Ein laufendes Training zieht mit, wenn sich sein Tag geändert hat
  #syncWorkout(proposals) {
    const current = proposals.find(({ start }) => start === weeks.weekStart(0));
    if (current) Object.keys(current.days).forEach(key => workout.planChanged(key));
  }
  // Öffnet den Plan in der Woche des Vorschlags. Geänderte Tage klappen auf, sonst sähe man die neuen Übungen nicht
  showInPlan({ start, days }) {
    const offset = Array.from({ length: weeks.WEEKS_AHEAD + 1 }, (_, n) => weeks.weekStart(n)).indexOf(start);
    const changed = Object.keys(days).filter(key => days[key].items.length && !isPast(weeks.dayDate(key, start)));
    router.go('plan'); // springt zur laufenden Woche
    weeks.setWeek(offset);
    weeks.fold(changed, false);
    router.render();
    $view.querySelector(`[data-day="${changed[0]}"]`)?.closest('.day').scrollIntoView();
  }
  // Verwirft die offenen Vorschläge
  discardProposal() {
    discardProposals();
    this.render();
  }

  // ------------------------------------------------------------ Aus anderen Reitern
  // Öffnet den Chat und schickt die Nachricht. Ohne Schlüssel oder mitten in einer Antwort steht sie zum Abschicken bereit
  #ask(text) {
    const { isReady } = this;
    if (!isReady) this.#draft = text;
    router.go('chat');
    if (isReady) this.send(text);
  }
  // Die angesehene Woche gemeinsam planen
  planWeek() {
    this.#ask(`Lass uns gemeinsam die Woche ${weekRange(weeks.weekStart())} planen (${weekNameInText(weeks.week())}).`);
  }
  // Aus der Balance: sagt dem Coach, was in der angesehenen Woche fehlt, und bittet gleich um passende Übungen
  askForExercises() {
    const { muscles } = analyze(weeks.shownDays());
    const words = status => muscles.filter(muscle => muscle.status === status).map(({ key }) => MUSCLE_WORDS[key]).join(', ');
    const lines = [
      ['Es fehlt', words('missing')],
      ['Etwas mehr könnte sein', words('low')],
    ].filter(([, text]) => text).map(([label, text]) => `${label}: ${text}.`);
    this.#ask([
      `Welche Übungen machen meinen Plan für die Woche ${weekRange(weeks.weekStart())} (${weekNameInText(weeks.week())}) runder?`,
      ...lines,
      'Schlag mir gleich welche vor, einmal mit und einmal ohne Geräte.',
    ].join('\n'));
  }

  // ------------------------------------------------------------ Spracheingabe
  // Erster Tipp startet, zweiter beendet. Der Text landet zum Prüfen im Eingabefeld.
  toggleVoice() {
    if (this.#voice.state === 'rec') this.stopVoice();
    else if (this.#canSend()) this.#recordVoice();
  }
  // Beendet die Aufnahme, der Text folgt
  stopVoice() {
    if (this.#voice.state !== 'rec') return;
    this.#setVoice('busy');
    voice.stop();
  }
  // Nimmt auf und trägt den erkannten Text ins Feld ein
  async #recordVoice() {
    this.#error = '';
    this.#setVoice('start');
    const ticker = setInterval(() => {
      const time = byId('rec-t');
      if (time) time.textContent = this.#recordingTime();
    }, 500);
    try {
      const text = await voice.record(() => this.#setVoice('rec'));
      if (text) this.#draft = [this.#draft.trim(), text].filter(Boolean).join(' ');
    } catch (e) {
      this.#error = e?.message || String(e);
      console.error(e);
    }
    clearInterval(ticker);
    this.#setVoice('');
  }
  // state: '' | 'rec' | 'work'
  #setVoice(state) {
    this.#voice = { state, startedAt: Date.now() };
    if (router.tab === 'chat') this.#keepAtEnd(() => this.render());
  }
  // Laufende Aufnahmezeit
  #recordingTime() {
    return clock(secondsSince(this.#voice.startedAt));
  }
}

export const chatView = new ChatView();

actions.register({
  'chat-send': () => chatView.sendDraft(),
  quick: data => chatView.send(data.q),
  'chat-stop': () => chatView.stop(),
  'chat-retry': () => chatView.send(null),
  'chat-discard': () => chatView.discardUnanswered(),
  'chat-report': () => copyText(coachReport(), 'Kopiert, jetzt bei Claude einfügen', 'Fehlerbericht zum Kopieren'),
  'chat-clear': () => chatView.clear(),
  'apply-proposal': () => chatView.applyProposal(),
  'undo-proposal': () => chatView.undoProposal(),
  'show-proposal': () => chatView.showInPlan(undoableProposals()[0]),
  'discard-proposal': () => chatView.discardProposal(),
  voice: () => chatView.toggleVoice(),
  'plan-coach': () => chatView.planWeek(),
  'ask-coach': () => chatView.askForExercises(),
});

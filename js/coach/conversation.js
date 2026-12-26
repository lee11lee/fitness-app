// Gespräche mit dem Coach. Conversation ist der gemeinsame Ablauf: Nachricht speichern, Antwort holen, Werkzeuge ausführen,
// Ergebnis zurückschicken, bis eine Antwort ohne Werkzeug kommt. Die Unterklassen kennen das Format ihres Anbieters.
// Beide Verläufe liegen getrennt im Zustand (chat und gchat).
import { get, update, recentChat } from '../store.js';
import { claudeTools, geminiTools, runTool, toolLabel } from './tools.js';
import { nowText, systemPrompt } from './prompt.js';
import { textOf, FLASH, FLASH_LITE, QUICK_THINKING } from './gemini-api.js';
import { fastestRequest } from './gemini-race.js';

const MAX_ROUNDS = 12; // Werkzeug-Runden pro Nachricht (mehrere neue Übungen brauchen mehrere)
const CONTEXT = 40; // so viele Nachrichten gehen als Verlauf mit, ältere kosten nur Kontingent

// Gemeinsamer Ablauf für beide Anbieter: Verlauf, Werkzeug-Runden, unbeantwortete Nachrichten
class Conversation {
  busy = false; // wartet auf eine Antwort

  sentNow = ''; // was zuletzt über heute mitging, für den Fehlerbericht (report.js)

  steps = []; // Zeiten der letzten Antwort je Schritt: { model, first, total, thinking, output }, Zeiten in ms

  // name: Anzeigename, historyKey: Feld im Zustand, keyName: Einstellung mit dem Schlüssel
  constructor(name, historyKey, keyName) {
    this.name = name;
    this.historyKey = historyKey;
    this.keyName = keyName;
  }

  // Schlüssel aus den Einstellungen
  get key() {
    return get().settings[this.keyName];
  }

  // Gespeicherter Verlauf im Format des Anbieters
  get history() {
    return get()[this.historyKey];
  }

  // Hängt eine Nachricht an den Verlauf
  add(message) {
    update(() => this.history.push(message));
  }

  // Löscht den Verlauf
  clear() {
    update(s => { s[this.historyKey] = []; });
  }

  // Sendet eine Nachricht. text null: die letzte unbeantwortete Anfrage erneut schicken. Bei einem Fehler bleibt die
  // Nachricht im Verlauf stehen. callbacks: onText (gestreamter Text), onRestart (Text verwerfen), onStep (Werkzeuge
  // ausgeführt), onProposal (Planvorschlag), signal (Abbruch)
  async send(text, callbacks) {
    this.busy = true;
    this.steps = [];
    try {
      if (!this.key) throw new Error(this.missingKey);
      if (text) this.add(this.userMessage(text));
      await this.connect();
      for (let round = 0; round < MAX_ROUNDS; round++) {
        const { message, calls } = await this.ask(callbacks);
        this.add(message);
        if (!calls.length) return;
        const results = calls.map(call => ({ ...call, result: runTool(call.name, call.args, callbacks.onProposal) }));
        this.add(this.resultMessage(results));
        callbacks.onStep();
      }
      throw new Error('Der Coach hat sehr viele Schritte gebraucht und wurde angehalten.');
    } finally {
      this.busy = false;
    }
  }

  // Hängt den Stand von heute an die letzte Frage, nur für die Anfrage. Der gespeicherte Verlauf bleibt, wie er ist
  withNow(messages) {
    const i = messages.findLastIndex(message => message.role === 'user' && !this.hasToolResult(message));
    if (i < 0) return messages;
    this.sentNow = nowText();
    const extra = this.userMessage(this.sentNow);
    const field = 'parts' in extra ? 'parts' : 'content';
    return messages.with(i, { ...messages[i], [field]: [...messages[i][field], ...extra[field]] });
  }

  // Steht am Ende des Verlaufs etwas, worauf noch keine Antwort kam?
  // 'message' = Nachricht des Nutzers, 'tools' = Werkzeuge sind ausgeführt, nur die Antwort fehlt.
  unanswered() {
    const last = this.history.at(-1);
    if (last?.role !== 'user') return null;
    return this.hasToolResult(last) ? 'tools' : 'message';
  }

  // Verwirft, worauf noch keine Antwort kam
  discardUnanswered() {
    const kind = this.unanswered();
    if (kind === 'message') update(() => this.history.pop());
    else if (kind === 'tools') this.add(this.interruptedMessage());
  }

  // Einheitliche Anzeige: [{ role: 'u' | 'a', text } oder { role: 'a', plan | offers | info }]
  displayMessages() {
    return this.history.flatMap(message => {
      const text = this.textIn(message).trim();
      const bubble = text ? [{ role: message.role === 'user' ? 'u' : 'a', text }] : [];
      return [...bubble, ...this.callsIn(message).map(call => ({ role: 'a', ...toolLabel(call.name, call.args) }))];
    });
  }
}

// ---------------------------------------------------------------- Google Gemini
// Bei Überlastung weichen wir auf andere Modelle aus.
const FALLBACK_MODELS = [FLASH, FLASH_LITE, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

// Gespräch mit Google Gemini
class GeminiConversation extends Conversation {
  missingKey = 'Kein Gemini-Schlüssel hinterlegt. Trage ihn unter Einstellungen ein.';
  #models = [];

  constructor() {
    super('Gemini', 'gchat', 'geminiKey');
  }

  // Gemini braucht keine Vorbereitung
  connect() {
    const preferred = (get().settings.geminiModel || FLASH).trim();
    this.#models = [...new Set([preferred, ...FALLBACK_MODELS])];
  }

  // Eine Runde: schickt den Verlauf und liefert { message, calls: gewünschte Werkzeuge }
  async ask({ onText, onRestart, signal }) {
    const body = {
      systemInstruction: { parts: [{ text: systemPrompt() }] },
      contents: this.withNow(this.#contents()),
      tools: geminiTools,
      generationConfig: QUICK_THINKING,
    };
    const startedAt = Date.now();
    let first = 0; // Zeit bis zum ersten Lebenszeichen
    const onData = () => { first ||= Date.now() - startedAt; };
    const onModel = (model, stats) => {
      this.steps.push({ model: stats.version || model, first, total: Date.now() - startedAt, ...stats });
      // Der nächste Schritt beginnt mit demselben Modell, die anderen bleiben als Ausweg
      this.#models = [...new Set([model, ...this.#models])];
    };
    const parts = await fastestRequest(this.#models, body, { onText, onData, onModel, onRestart, signal });
    // Gedanken gehören nicht in den Verlauf, die Signaturen daran schon
    const message = { role: 'model', parts: parts.filter(part => !part.thought || part.thoughtSignature) };
    return { message, calls: this.callsIn(message) };
  }

  // Verlauf für die API. Blieb eine Nachricht unbeantwortet (App geschlossen, Fehler), stehen mehrere
  // Nutzer-Nachrichten hintereinander. Die Rollen müssen sich aber abwechseln.
  #contents() {
    const out = [];
    for (const message of recentChat(this.history, CONTEXT)) {
      const last = out.at(-1);
      if (message.role !== 'user' || last?.role !== 'user') out.push(message);
      else if (this.hasToolResult(last)) out.push(this.interruptedMessage(), message);
      else out[out.length - 1] = { role: 'user', parts: [...last.parts, ...message.parts] };
    }
    return out;
  }

  userMessage = text => ({ role: 'user', parts: [{ text }] });
  interruptedMessage = () => ({ role: 'model', parts: [{ text: '(unterbrochen)' }] });
  resultMessage = results => ({
    role: 'user',
    parts: results.map(({ id, name, result }) => ({ functionResponse: { ...(id && { id }), name, response: { ergebnis: result.text } } })),
  });

  hasToolResult = message => message.parts.some(part => part.functionResponse);
  textIn = message => textOf(message.parts);
  callsIn = message => message.parts.filter(part => part.functionCall).map(part => part.functionCall);
}

// ---------------------------------------------------------------- Anthropic Claude
const CLAUDE_MODEL = 'claude-opus-5-5';

// Gespräch mit Claude über die Bibliothek von Anthropic
class ClaudeConversation extends Conversation {
  missingKey = 'Kein API-Schlüssel hinterlegt. Trage ihn unter Einstellungen ein.';
  #client = null;
  #clientKey = '';

  constructor() {
    super('Claude', 'chat', 'apiKey');
  }

  // Lädt die Bibliothek erst, wenn Claude wirklich gefragt wird
  async connect() {
    const { key } = this;
    if (this.#client && this.#clientKey === key) return;
    // Liegt fest in der App statt auf einem fremden Server: Code von dort könnte sonst die Schlüssel lesen.
    const { default: Anthropic } = await import('../vendor/anthropic-1.24.0.min.js');
    this.#client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
    this.#clientKey = key;
  }

  // Eine Runde: schickt den Verlauf und liefert { message, calls: gewünschte Werkzeuge }
  async ask({ onText, signal }) {
    const stream = this.#client.beta.messages.stream({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: systemPrompt(),
      tools: claudeTools,
      messages: this.withNow(recentChat(this.history, CONTEXT)),
    }, { signal });
    stream.on('text', text => onText(text));
    const { content, stop_reason: reason } = await stream.finalMessage();
    if (reason === 'refusal') onText('\n\n(Claude hat diese Anfrage abgelehnt.)');
    const message = { role: 'assistant', content };
    return { message, calls: reason === 'tool_use' ? this.callsIn(message) : [] };
  }

  userMessage = text => ({ role: 'user', content: [{ type: 'text', text }] });
  interruptedMessage = () => ({ role: 'assistant', content: [{ type: 'text', text: '(unterbrochen)' }] });
  resultMessage = results => ({
    role: 'user',
    content: results.map(({ id, result }) => ({ type: 'tool_result', tool_use_id: id, content: result.text, is_error: !result.ok })),
  });

  hasToolResult = message => message.content.some(block => block.type === 'tool_result');
  textIn = message => message.content.filter(block => block.type === 'text').map(block => block.text).join('\n');
  callsIn = message => message.content.filter(block => block.type === 'tool_use').map(({ id, name, input }) => ({ id, name, args: input }));
}

// ---------------------------------------------------------------- Der gewählte Anbieter
const gemini = new GeminiConversation();
const claude = new ClaudeConversation();
// Welcher Anbieter ist eingestellt?
export const usesGemini = () => get().settings.provider === 'gemini';
// Das Gespräch mit dem eingestellten Anbieter
export const conversation = () => (usesGemini() ? gemini : claude);
// Wartet eines der Gespräche auf eine Antwort?
export const isCoachBusy = () => gemini.busy || claude.busy;

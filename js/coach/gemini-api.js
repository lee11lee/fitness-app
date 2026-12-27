// Aufrufe an Google Gemini direkt aus dem Browser. Der Schlüssel kommt aus Google AI Studio (kostenloses Kontingent) und
// bleibt auf diesem Gerät. Genutzt vom Chat, der Spracheingabe und der Suche nach Videos, Ausschnitten und Fotos.
import { get } from '../store.js';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
export const FLASH = 'gemini-flash-latest';
export const FLASH_LITE = 'gemini-flash-lite-latest';

const IDLE_MS = 75000; // so lange darf Gemini schweigen, dann brechen wir ab
const MAX_TIMEOUTS = 2; // danach Fehler zeigen statt alle Modelle durchzuwarten
const RETRY_STATUS = [404, 429, 500, 502, 503, 504]; // alles andere, etwa ein falscher Schlüssel, sofort melden
// Abbruchgründe von Gemini, bei denen ein neuer Versuch meist hilft (kaputter Werkzeugaufruf)
const RETRY_FINISH = ['MALFORMED_FUNCTION_CALL', 'MALFORMED_RESPONSE', 'UNEXPECTED_TOOL_CALL', 'TOO_MANY_TOOL_CALLS', 'MISSING_THOUGHT_SIGNATURE'];
const BLOCK_FINISH = ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'LANGUAGE'];

// Schlüssel aus den Einstellungen
const geminiKey = () => get().settings.geminiKey;
// Wartet ms Millisekunden
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
// Schickt JSON an Gemini. signal: Abbruch
const post = (url, key, body, signal) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body), signal });

// Fehler mit Angaben für den nächsten Versuch. fatal: nicht wiederholen, timeout: keine Antwort, status: HTTP-Status,
// noStream: ohne Streaming nochmal probieren, noThinking: Modell kennt die Denkstufe nicht, quota: Kontingent leer
class GeminiError extends Error {
  constructor(message, details = {}) {
    super(message);
    Object.assign(this, details);
  }
}
// Fehler, bei dem ein neuer Versuch nichts bringt
const fatal = message => new GeminiError(message, { fatal: true });

// Kurzes Nachdenken: Ohne Angabe überlegen die Flash-Modelle vor jeder Antwort deutlich länger. „low“ kennen alle ab
// Gemini 3, „minimal“ lehnt 3.8 Flash ab. Die Gedanken kommen mit, damit man früh merkt, ob ein Modell überhaupt arbeitet
export const QUICK_THINKING = { thinkingConfig: { thinkingLevel: 'low', includeThoughts: true } };
// Dieselbe Anfrage ohne Denkstufe, für ältere Modelle aus den Einstellungen
const withoutThinking = ({ generationConfig: { thinkingConfig, ...generationConfig }, ...body }) => ({ ...body, generationConfig });

// ---------------------------------------------------------------- Anfragen
// Schickt die Anfrage und liefert die Antwortteile. Bei Überlastung (429/500/503), Verbindungsabbruch, Funkstille oder
// unbrauchbarer Antwort wird wiederholt und dann das nächste Modell probiert. Liefert nie eine leere Antwort, sondern
// wirft einen Fehler. onText: gestreamter Text, onData: Stück der Antwort angekommen, onModel: welches Modell
// geantwortet hat und seine Angaben dazu, onRestart: schon gezeigten Text verwerfen, signal: Abbruch durch den Nutzer
export async function geminiRequest(models, body, { onText = () => {}, onData = () => {}, onModel = () => {}, onRestart = () => {}, signal } = {}) {
  let lastError = null;
  let timeouts = 0;
  let stream = true;
  const attempts = models.length === 1 ? 3 : 2;
  for (const model of models) {
    for (let attempt = 0; attempt < attempts; attempt++) {
      if (attempt) await sleep(2000);
      if (signal?.aborted) throw fatal('Abgebrochen.');
      if (lastError) onRestart();
      try {
        const answer = await requestOnce(model, body, { onText, onData }, stream, signal);
        const parts = answer.usableParts();
        onModel(model, answer.stats);
        return parts;
      } catch (e) {
        if (signal?.aborted) throw fatal('Abgebrochen.');
        if (e.noThinking && body.generationConfig?.thinkingConfig) {
          body = withoutThinking(body);
          attempt = -1; // sofort nochmal beim selben Modell
          continue;
        }
        if (e.fatal) throw e;
        lastError = e;
        if (e.timeout && ++timeouts >= MAX_TIMEOUTS) throw e;
        if (e.noStream) stream = false; // z. B. Safari "Load failed" oder kaputter Werkzeugaufruf im Stream
        if (e.quota) noteQuota();
        if (e.quota || e.status === 404 || (e.timeout && models.length > 1)) break; // gleich das nächste Modell
      }
    }
  }
  if (lastError?.quota) throw lastError;
  throw new Error(`${lastError?.message || 'Gemini nicht erreichbar'} (mehrfach probiert, bitte in einer Minute nochmal versuchen)`);
}

// Wie geminiRequest, liefert aber nur den Text der Antwort
export async function geminiText(models, body) {
  const parts = await geminiRequest(models, body);
  return textOf(parts);
}
// Sichtbarer Text einer Antwort, ohne die Gedanken des Modells
export const textOf = parts => parts.filter(part => part.text && !part.thought).map(part => part.text).join('').trim();

// Ein einzelner Versuch, liefert die gesammelte Antwort
async function requestOnce(model, body, handlers, stream, signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel);
  let lastData = Date.now();
  let timedOut = false;
  // Uhrzeit statt setTimeout: War das iPhone gesperrt, wird die tote Verbindung nach dem Entsperren sofort erkannt.
  const watch = setInterval(() => {
    if (Date.now() - lastData <= IDLE_MS) return;
    timedOut = true;
    cancel();
  }, 1000);
  const answer = new GeminiAnswer(handlers);
  try {
    const method = stream ? 'streamGenerateContent?alt=sse' : 'generateContent';
    const response = await post(`${API}/${encodeURIComponent(model)}:${method}`, geminiKey(), body, controller.signal);
    lastData = Date.now();
    if (!response.ok) throw await httpError(response);
    if (stream) await readStream(response, chunk => answer.add(chunk), () => { lastData = Date.now(); });
    else answer.add(await response.json());
  } catch (e) {
    if (timedOut) throw new GeminiError('Gemini antwortet nicht (Zeitüberschreitung).', { timeout: true });
    if (e.fatal || e.status) throw e;
    throw new GeminiError(`Keine Verbindung zu Google Gemini (${e?.message || e}). Prüfe Internet, VPN oder Inhaltsblocker.`, { noStream: true });
  } finally {
    clearInterval(watch);
    signal?.removeEventListener('abort', cancel);
  }
  return answer;
}

// Sammelt die Stücke einer Antwort
class GeminiAnswer {
  #parts = [];
  #finish = ''; // Abschlussgrund
  #blocked = ''; // Grund einer Sperre

  stats = {}; // genauer Modellname und verbrauchte Tokens: { version, thinking, output }

  constructor({ onText, onData }) {
    this.onText = onText;
    this.onData = onData;
  }

  // Nimmt ein Stück der Antwort auf und gibt neuen Text gleich weiter
  add(chunk) {
    if (chunk.error) throw new GeminiError('Gemini: ' + chunk.error.message, { status: chunk.error.code });
    const candidate = chunk.candidates?.[0];
    if (candidate?.finishReason) this.#finish = candidate.finishReason;
    if (chunk.promptFeedback?.blockReason) this.#blocked = chunk.promptFeedback.blockReason;
    if (chunk.modelVersion) this.stats.version = chunk.modelVersion;
    if (chunk.usageMetadata) {
      const { thoughtsTokenCount: thinking = 0, candidatesTokenCount: output = 0 } = chunk.usageMetadata;
      Object.assign(this.stats, { thinking, output });
    }
    const parts = candidate?.content?.parts || [];
    if (parts.length) this.onData();
    for (const part of parts) {
      this.#parts.push(part);
      if (part.text && !part.thought) this.onText(part.text);
    }
  }

  // Die Antwortteile, oder ein Fehler, wenn damit nichts anzufangen ist
  usableParts() {
    const finish = this.#finish;
    if (this.#blocked || BLOCK_FINISH.includes(finish)) {
      throw fatal(`Gemini hat die Anfrage blockiert (${this.#blocked || finish}). Formuliere sie etwas anders.`);
    }
    const usable = this.#parts.some(part => part.functionCall || (part.text?.trim() && !part.thought));
    if (!usable || RETRY_FINISH.includes(finish)) {
      throw new GeminiError(`Gemini hat keine brauchbare Antwort geliefert (${finish || 'leer'}).`, { noStream: true });
    }
    return this.#parts;
  }
}

// Fehlerobjekt aus einer Antwort von Google, {} wenn keins lesbar ist
async function readError(response) {
  try {
    const json = await response.json();
    return (Array.isArray(json) ? json[0] : json).error || {};
  } catch {
    return {};
  }
}
// Fehlertext aus der Antwort, leer wenn keiner dabei ist
async function errorText(response) {
  const error = await readError(response);
  return error.message ? `${response.status} ${error.status || ''}: ${error.message}` : `${response.status}`;
}
// Macht aus einer abgelehnten Anfrage einen verständlichen Fehler
async function httpError(response) {
  const { status } = response;
  const detail = await errorText(response);
  if (status === 429) {
    const message = 'Das kostenlose Gemini-Kontingent ist gerade aufgebraucht. Die App versucht es später automatisch nochmal.';
    return new GeminiError(message, { status, quota: true, detail });
  }
  const noThinking = status === 400 && /thinking/i.test(detail);
  return new GeminiError('Gemini ' + detail, { status, noThinking, fatal: !RETRY_STATUS.includes(status) });
}

// Liest eine gestreamte Antwort (Server-Sent Events) Zeile für Zeile
async function readStream(response, onChunk, onData) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const readLine = line => {
    if (!line.trim().startsWith('data:')) return;
    let chunk;
    try {
      chunk = JSON.parse(line.trim().slice(5));
    } catch {
      return;
    }
    onChunk(chunk);
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    onData();
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop(); // die letzte Zeile ist vielleicht noch nicht vollständig
    lines.forEach(readLine);
  }
  if (buffer) readLine(buffer);
}

// ---------------------------------------------------------------- Kontingent
// Ist das kostenlose Kontingent aufgebraucht (HTTP 429), pausieren die Hintergrund-Aufgaben (Video-, Ausschnitt-,
// Fotosuche) 15 Minuten, damit nicht jeder Klick das Kontingent weiter belastet.
const QUOTA_KEY = 'fitnessapp.geminiQuota'; // Zeitpunkt des letzten 429
const QUOTA_PAUSE_MS = 15 * 60e3;

// Merkt sich, dass das Kontingent gerade voll ist
function noteQuota() {
  try {
    localStorage.setItem(QUOTA_KEY, String(Date.now()));
  } catch {}
}
// Zeitpunkt, bis zu dem die Hintergrund-Aufgaben pausieren (0 = keine Pause gemerkt)
export function quotaPausedUntil() {
  try {
    const hitAt = Number(localStorage.getItem(QUOTA_KEY)) || 0;
    return hitAt && hitAt + QUOTA_PAUSE_MS;
  } catch {
    return 0;
  }
}
// Pausieren die Hintergrund-Aufgaben gerade?
export const quotaPaused = () => Date.now() < quotaPausedUntil();
// Darf die App von sich aus etwas bei Gemini suchen?
export const backgroundAllowed = () => !!geminiKey() && !quotaPaused() && navigator.onLine !== false;

// Fragt die Modelle der App mit je einer winzigen Anfrage und meldet, ob noch Kontingent da ist.
// Google verrät den Reststand nicht, nur ob eine Anfrage durchgeht und welches Limit sie sonst stoppt.
// Ergebnis je Modell: { model, state: 'ok' | 'day' | 'minute' | 'none' | 'error', until, text }
export async function checkQuota(key) {
  const results = await Promise.all([FLASH, FLASH_LITE].map(model => probe(key, model)));
  if (results.some(r => r.state === 'ok')) {
    // Geht eines der Modelle, dürfen Bilder- und Videosuche sofort weiterlaufen.
    try {
      localStorage.removeItem(QUOTA_KEY);
    } catch {}
  } else if (results.some(r => ['day', 'minute'].includes(r.state))) noteQuota();
  return results;
}
// Winzige Testanfrage an ein Modell
async function probe(key, model) {
  const failed = text => ({ model, state: 'error', text });
  const body = { contents: [{ role: 'user', parts: [{ text: 'ok' }] }], generationConfig: { maxOutputTokens: 16 } };
  let response;
  try {
    response = await post(`${API}/${model}:generateContent`, key, body, AbortSignal.timeout(20000));
  } catch (e) {
    return failed(e?.name === 'TimeoutError' ? 'antwortet nicht' : 'keine Verbindung');
  }
  if (response.ok) return { model, state: 'ok' };
  const error = await readError(response);
  if (response.status === 429) return { model, ...readLimit(error) };
  if ([401, 403].includes(response.status) || /API key/i.test(error.message || '')) return failed('Schlüssel ungültig oder ohne Zugriff');
  return failed(response.status >= 500 ? 'Google ist gerade überlastet' : `Fehler ${response.status}`);
}
// Liest aus der 429-Antwort, ob das Tages- oder das Minutenlimit voll ist und wann es weitergeht
export function readLimit(error) {
  const details = error.details || [];
  const violations = details.flatMap(d => d.violations || []);
  if (violations.some(v => String(v.quotaValue) === '0')) return { state: 'none' };
  // Beim Tageslimit nennt Google oft nur wenige Sekunden. Neu gefüllt wird aber erst um Mitternacht in Kalifornien.
  if (violations.some(v => /PerDay/i.test(v.quotaId || '')) || /per day|daily/i.test(error.message || '')) return { state: 'day', until: nextPacificMidnight() };
  const waitSeconds = parseFloat(details.find(d => d.retryDelay)?.retryDelay) || 60;
  const isGuess = !violations.some(v => /PerMinute/i.test(v.quotaId || '')); // Google hat das Limit nicht genannt
  return { state: 'minute', until: Date.now() + waitSeconds * 1000, isGuess };
}
// Mitternacht in Kalifornien, in Viertelstunden gesucht (Zeitzonen und Zeitumstellung rechnet der Browser)
function nextPacificMidnight() {
  const calendarDay = time => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(time);
  const quarterHour = 15 * 60e3;
  const now = Date.now();
  let time = Math.ceil(now / quarterHour) * quarterHour;
  while (calendarDay(time) === calendarDay(now)) time += quarterHour;
  return time;
}

// Prüft einen Schlüssel und listet die passenden Modelle
export async function listModels(key) {
  const response = await fetch(`${API}?pageSize=200`, { headers: { 'x-goog-api-key': key } });
  if (!response.ok) throw new Error(await errorText(response));
  const { models = [] } = await response.json();
  return models.filter(m => m.supportedGenerationMethods?.includes('generateContent')).map(m => m.name.replace('models/', ''));
}

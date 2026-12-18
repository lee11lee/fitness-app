// Chat mit Claude über den Trainingsplan. Der API-Schlüssel bleibt nur auf diesem Gerät (localStorage)
// und wird direkt an api.anthropic.com geschickt.
import { get, update, DAYS, allExercises, exById, uid } from './store.js';
import { analyze, planAsText, fmt } from './analysis.js';

const MODEL = 'claude-opus-5-5';
let clientPromise = null;

async function client() {
  const key = get().settings.apiKey;
  if (!key) throw new Error('Kein API-Schlüssel hinterlegt. Trage ihn unter Einstellungen ein.');
  if (!clientPromise || clientPromise.key !== key) {
    const p = import('https://esm.sh/@anthropic-ai/sdk@latest').then(m => new m.default({ apiKey: key, dangerouslyAllowBrowser: true }));
    p.key = key;
    clientPromise = p;
  }
  return clientPromise;
}

const PLAN_TOOL = {
  name: 'plan_vorschlagen',
  description: 'Schlägt einen geänderten Wochenplan vor. Der Nutzer sieht den Vorschlag und entscheidet selbst, ob er ihn übernimmt. Nur verwenden, wenn der Nutzer Änderungen möchte oder zustimmt. Immer den vollständigen Plan für alle 7 Tage schicken (Ruhetage mit leerer Liste).',
  input_schema: {
    type: 'object',
    properties: {
      zusammenfassung: { type: 'string', description: 'Kurz, was sich ändert und warum.' },
      tage: {
        type: 'object',
        description: 'Schlüssel: mo, di, mi, do, fr, sa, so',
        properties: Object.fromEntries(DAYS.map(d => [d.key, {
          type: 'object',
          properties: {
            titel: { type: 'string' },
            uebungen: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string', description: 'Übungs-ID aus der Liste im Systemprompt' },
                  saetze: { type: 'integer' },
                  wdh: { type: 'string', description: 'z. B. "8-10" oder "30 Sek"' },
                  gewicht: { type: 'number', description: 'kg, 0 = Körpergewicht' },
                  pause: { type: 'integer', description: 'Sekunden' },
                  notiz: { type: 'string' },
                },
                required: ['id', 'saetze', 'wdh', 'gewicht', 'pause'],
              },
            },
          },
          required: ['titel', 'uebungen'],
        }])),
        required: DAYS.map(d => d.key),
      },
    },
    required: ['zusammenfassung', 'tage'],
  },
};

function systemPrompt() {
  const s = get();
  const a = analyze(s.days);
  const exList = allExercises().map(e => `${e.id}: ${e.name} (${e.equipment || ''}; Muster: ${e.pattern || '-'}; primär: ${(e.primary || []).join(', ')})`).join('\n');
  const muscleLines = a.muscles.map(m => `${m.name}: ${fmt(m.sets)} Sätze/Woche (Richtwert ~${m.target}) -> ${m.status}`).join('\n');
  const recent = s.log.slice(-40).map(l => `${l.date} ${exById(l.exId)?.name || l.exId}: ${l.reps} Wdh x ${l.weight} kg`).join('\n') || 'noch keine';
  return `Du bist ein erfahrener, ehrlicher Personal Trainer und sprichst Deutsch (du-Form). Du hilfst, einen Trainingsplan für einen ausgewogenen Ganzkörperausgleich zu bewerten und zu verbessern.

Antworte kurz und konkret, im Chat-Stil. Begründe Empfehlungen in einem Satz. Bei Schmerzen oder Verletzungen: zur Abklärung bei Ärztin, Arzt oder Physio raten, keine Diagnosen.

Wenn der Nutzer Änderungen am Plan möchte, nutze das Werkzeug plan_vorschlagen mit dem vollständigen neuen Plan. Verwende nur Übungs-IDs aus der Liste unten. Gewichte: übernimm die bisherigen, wenn die Übung bleibt; bei neuen Übungen schätze vorsichtig für das Niveau.

## Profil
Ziel: ${s.profile.goal}
Niveau: ${s.profile.level}
Ausstattung: ${s.profile.equipment}
Einschränkungen: ${s.profile.limits || 'keine angegeben'}

## Aktueller Wochenplan
${planAsText(s.days)}

## Automatischer Balance-Check
Trainingstage: ${a.trainingDays}, Sätze gesamt: ${a.totalSets}, Drücken ${a.push} / Ziehen ${a.pull}
Fehlende Bewegungsmuster: ${a.missingPatterns.join(', ') || 'keine'}
${muscleLines}
Hinweise: ${a.warnings.join(' ') || 'keine'}

## Favoriten (Übungen, die der Nutzer mag)
${s.favs.map(id => exById(id)?.name).filter(Boolean).join(', ') || 'keine'}

## Letzte Trainingseinträge
${recent}

## Verfügbare Übungen (id: Name)
${exList}`;
}

// Konvertiert den Tool-Input in das interne Planformat.
export function toPlan(input) {
  const days = {};
  for (const d of DAYS) {
    const t = input.tage?.[d.key] || { titel: 'Ruhetag', uebungen: [] };
    const items = (t.uebungen || []).filter(u => exById(u.id)).map(u => ({
      uid: uid(), exId: u.id, sets: u.saetze || 3, reps: String(u.wdh ?? '10'), weight: Number(u.gewicht) || 0, rest: u.pause || 90, note: u.notiz || '',
    }));
    days[d.key] = { title: items.length ? (t.titel || 'Training') : 'Ruhetag', items };
  }
  return days;
}

// Sendet eine Nachricht. onText bekommt gestreamte Textstücke, onProposal einen Planvorschlag.
async function sendClaude(text, { onText, onProposal }) {
  const c = await client();
  update(s => s.chat.push({ role: 'user', content: [{ type: 'text', text }] }));

  for (let round = 0; round < 4; round++) {
    const stream = c.beta.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: systemPrompt(),
      tools: [PLAN_TOOL],
      messages: get().chat,
    });
    stream.on('text', t => onText(t));
    const msg = await stream.finalMessage();
    update(s => s.chat.push({ role: 'assistant', content: msg.content }));

    if (msg.stop_reason === 'refusal') { onText('\n\n(Claude hat diese Anfrage abgelehnt.)'); return; }
    if (msg.stop_reason !== 'tool_use') return;

    const results = [];
    for (const block of msg.content.filter(b => b.type === 'tool_use')) {
      if (block.name === PLAN_TOOL.name) {
        const ok = block.input && block.input.tage;
        if (ok) onProposal({ summary: block.input.zusammenfassung, days: toPlan(block.input) });
        results.push({ type: 'tool_result', tool_use_id: block.id, content: ok ? 'Vorschlag wurde dem Nutzer mit einem Übernehmen-Button angezeigt. Er entscheidet selbst.' : 'Ungültiger Plan, Feld tage fehlt.', is_error: !ok });
      } else {
        results.push({ type: 'tool_result', tool_use_id: block.id, content: 'Unbekanntes Werkzeug', is_error: true });
      }
    }
    update(s => s.chat.push({ role: 'user', content: results }));
    onText('\n\n');
  }
}

// ---------------------------------------------------------------- Gemini (Google)
// REST-Aufruf direkt aus dem Browser, Schlüssel aus Google AI Studio (kostenloses Kontingent).
async function sendGemini(text, { onText, onProposal }) {
  const st = get().settings;
  if (!st.geminiKey) throw new Error('Kein Gemini-Schlüssel hinterlegt. Trage ihn unter Einstellungen ein.');
  // Bei Überlastung weichen wir auf andere Modelle aus. Innerhalb einer Antwort bleibt es beim selben Modell.
  let chain = [...new Set([(st.geminiModel || 'gemini-flash-latest').trim(), ...GEMINI_FALLBACKS])];
  update(s => s.gchat.push({ role: 'user', parts: [{ text }] }));

  for (let round = 0; round < 4; round++) {
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt() }] },
      contents: get().gchat,
      tools: [{ functionDeclarations: [{ name: PLAN_TOOL.name, description: PLAN_TOOL.description, parameters: PLAN_TOOL.input_schema }] }],
    });
    const parts = await geminiRequest(st.geminiKey, chain, body, onText, m => { chain = [m]; });
    if (!parts.length) { onText('(Keine Antwort von Gemini erhalten.)'); return; }
    update(s => s.gchat.push({ role: 'model', parts }));

    const calls = parts.filter(p => p.functionCall);
    if (!calls.length) return;
    const responses = calls.map(({ functionCall: fc }) => {
      const ok = fc.name === PLAN_TOOL.name && fc.args?.tage;
      if (ok) onProposal({ summary: fc.args.zusammenfassung, days: toPlan(fc.args) });
      return { functionResponse: { name: fc.name, response: { ergebnis: ok ? 'Vorschlag wurde dem Nutzer mit einem Übernehmen-Button angezeigt. Er entscheidet selbst.' : 'Fehler: ungültiger Plan.' } } };
    });
    update(s => s.gchat.push({ role: 'user', parts: responses }));
    onText('\n\n');
  }
}

const GEMINI_FALLBACKS = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Schickt die Anfrage, wiederholt bei Überlastung (429/500/503) und probiert dann das nächste Modell.
async function geminiRequest(key, models, body, onText, onModel) {
  const opts = { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body };
  let lastErr = null;
  for (const model of models) {
    const base = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await sleep(2000);
      let res = null;
      try { res = await fetch(`${base}:streamGenerateContent?alt=sse`, opts); } catch { res = null; }
      if (!res) { // Netzwerkfehler beim Streamen (z. B. Safari "Load failed"): ohne Streaming versuchen
        try { res = await fetch(`${base}:generateContent`, opts); }
        catch (e) { lastErr = new Error(`Keine Verbindung zu Google Gemini (${e?.message || e}). Prüfe Internet, VPN oder Inhaltsblocker.`); continue; }
        if (res.ok) {
          const data = await res.json();
          const parts = data.candidates?.[0]?.content?.parts || [];
          if (!parts.length && data.promptFeedback?.blockReason) throw new Error('Gemini hat die Anfrage blockiert: ' + data.promptFeedback.blockReason);
          for (const p of parts) if (p.text && !p.thought) onText(p.text);
          onModel(model);
          return parts;
        }
      } else if (res.ok) {
        const parts = await readSse(res, onText);
        onModel(model);
        return parts;
      }
      lastErr = new Error('Gemini ' + await errText(res));
      if (res.status === 404) break;                          // Modell gibt es nicht: nächstes
      if (![429, 500, 503].includes(res.status)) throw lastErr; // z. B. falscher Schlüssel: sofort melden
    }
  }
  throw new Error((lastErr?.message || 'Gemini nicht erreichbar') + ' (alle Ausweichmodelle probiert, bitte in einer Minute nochmal versuchen)');
}

async function errText(res) {
  let msg = `${res.status}`;
  try { const j = await res.json(); const e = Array.isArray(j) ? j[0].error : j.error; msg += ` ${e.status || ''}: ${e.message}`; } catch { }
  return msg;
}

async function readSse(res, onText) {
  const parts = [];
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  const handle = line => {
    line = line.trim();
    if (!line.startsWith('data:')) return;
    let chunk;
    try { chunk = JSON.parse(line.slice(5)); } catch { return; }
    if (chunk.error) throw new Error('Gemini: ' + chunk.error.message);
    for (const part of chunk.candidates?.[0]?.content?.parts || []) {
      parts.push(part);
      if (part.text && !part.thought) onText(part.text);
    }
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) { handle(buf.slice(0, i)); buf = buf.slice(i + 1); }
  }
  if (buf) handle(buf);
  return parts;
}

// Prüft den Gemini-Schlüssel und listet passende Modelle.
export async function testGemini(key) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
  if (!res.ok) throw new Error(await errText(res));
  const j = await res.json();
  return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', ''));
}

// ---------------------------------------------------------------- gemeinsam
export const provider = () => (get().settings.provider === 'gemini' ? 'gemini' : 'claude');
export const providerName = () => (provider() === 'gemini' ? 'Gemini' : 'Claude');
export const hasKey = () => !!(provider() === 'gemini' ? get().settings.geminiKey : get().settings.apiKey);
export async function send(text, cb) {
  const key = provider() === 'gemini' ? 'gchat' : 'chat';
  const before = get()[key].length;
  try {
    return await (provider() === 'gemini' ? sendGemini(text, cb) : sendClaude(text, cb));
  } catch (e) {
    // unvollständige Runde entfernen, sonst scheitert auch die nächste Anfrage (Rollen müssen sich abwechseln)
    update(s => { s[key] = s[key].slice(0, before); });
    throw e;
  }
}

// Einheitliche Anzeige: [{ role: 'u' | 'a', text, plan }]
export function displayMessages() {
  const out = [];
  if (provider() === 'gemini') {
    for (const m of get().gchat) {
      const text = m.parts.filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
      const call = m.parts.find(p => p.functionCall);
      if (text) out.push({ role: m.role === 'user' ? 'u' : 'a', text });
      if (call) out.push({ role: 'a', plan: call.functionCall.args?.zusammenfassung || '' });
    }
  } else {
    for (const m of get().chat) {
      const text = m.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
      const tool = m.content.find(b => b.type === 'tool_use');
      if (text) out.push({ role: m.role === 'user' ? 'u' : 'a', text });
      if (tool) out.push({ role: 'a', plan: tool.input?.zusammenfassung || '' });
    }
  }
  return out;
}

export function clearChat() { update(s => { if (provider() === 'gemini') s.gchat = []; else s.chat = []; }); }

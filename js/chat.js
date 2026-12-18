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
export async function send(text, { onText, onProposal }) {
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

export function clearChat() { update(s => { s.chat = []; }); }

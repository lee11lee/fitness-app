// Eigene Übungen an Claude schicken, damit sie mit den eingebauten verglichen und zusammengeführt werden.
// Weg: verschlüsselt über einen Kanal bei ntfy.sh. Lesen kann das nur, wer den privaten Schlüssel hat; der liegt
// nicht hier im Code. ntfy hebt Nachrichten 12 Stunden auf.
import { get } from './store.js';

const CHANNEL = 'https://ntfy.sh/uebungen-0dc9386098628fbfe0a469a4';
const PUBLIC_KEY = 'BJtVgCKsjNUzgHougDz6CK/+mJ4HKjBAmtoD5rpfYleigO7VGPlSAlI8pM88UvyVk7vYrmA2LGP6ybjwR1WXZMQ=';
const PART = 3500; // ntfy nimmt höchstens 4096 Zeichen je Nachricht

const FIELDS = ['id', 'name', 'en', 'equipment', 'level', 'pattern', 'primary', 'secondary', 'groups', 'tense', 'back', 'why', 'setup', 'steps', 'cues', 'mistakes', 'audio', 'imageUrl', 'video', 'photo', 'byCoach', 'defaults'];

// Nur die Übungen selbst. Plan, Verlauf, Chat und Schlüssel bleiben auf dem Gerät.
export function payload(appVersion) {
  const s = get();
  return {
    appVersion,
    exercises: s.custom.map(ex => ({ ...Object.fromEntries(FIELDS.filter(f => f in ex).map(f => [f, ex[f]])), ownVideo: s.videos[ex.id] || '' })),
  };
}

const b64 = bytes => { let t = ''; for (const b of bytes) t += String.fromCharCode(b); return btoa(t); };
const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));

async function encrypt(text) {
  const { subtle } = crypto;
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const to = await subtle.importKey('raw', unb64(PUBLIC_KEY), curve, false, []);
  const own = await subtle.generateKey(curve, false, ['deriveKey']);
  const key = await subtle.deriveKey({ name: 'ECDH', public: to }, own.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const zipped = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const secret = await subtle.encrypt({ name: 'AES-GCM', iv }, key, zipped);
  const from = await subtle.exportKey('raw', own.publicKey);
  return new Uint8Array(await new Blob([from, iv, secret]).arrayBuffer());
}

// Lädt hoch und gibt den Code zurück, an dem Claude die Sendung erkennt (Prüfsumme, also nicht nachzumachen).
export async function send(appVersion) {
  const bytes = await encrypt(JSON.stringify(payload(appVersion)));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const code = [...hash.slice(0, 4)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  const text = b64(bytes);
  const n = Math.ceil(text.length / PART);
  for (let i = 0; i < n; i++) {
    const r = await fetch(CHANNEL, { method: 'POST', body: `${code}.${i + 1}.${n}.${text.slice(i * PART, (i + 1) * PART)}` });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
  }
  return code;
}

// Sicherung: alle Daten als Datei ausgeben und wieder einspielen
import { get, update, replace } from './store.js';
import { isObject } from './validate.js';
import { hasPlan } from './weeks.js';
import { DAY_MS } from './dates.js';
import { isTest } from './test-mode.js';

const FILE_TYPE = 'fitnessapp-backup';
const API_KEYS = ['apiKey', 'geminiKey'];

// Alle Daten als Sicherungsobjekt. Schlüssel nur auf Wunsch.
export function makeBackup(appVersion, withKeys) {
  const data = JSON.parse(JSON.stringify(get()));
  if (!withKeys) for (const key of API_KEYS) data.settings[key] = '';
  return { type: FILE_TYPE, appVersion, createdAt: new Date().toISOString(), data };
}

// Liest eine Sicherung (neues Format oder alter direkter Export). Wirft bei ungültiger Datei.
export function parseBackup(text) {
  const raw = JSON.parse(text);
  const data = raw?.type === FILE_TYPE ? raw.data : raw;
  if (!isObject(data) || !isObject(data.days)) throw new Error('Keine Sicherung dieser App');
  const size = list => (list || []).length;
  return {
    data,
    createdAt: raw?.createdAt || null,
    appVersion: raw?.appVersion || null,
    summary: {
      items: Object.values(data.days).reduce((n, day) => n + size(day?.items), 0),
      favs: size(data.favs) + size(data.favSports),
      custom: size(data.custom),
      log: size(data.log),
      keys: API_KEYS.some(key => data.settings?.[key]),
    },
  };
}

// Sicherung einspielen. Schlüssel, die in der Datei fehlen, bleiben vom Gerät erhalten.
export function restoreBackup(data) {
  const device = get().settings;
  const keep = { lastBackup: device.lastBackup };
  for (const key of API_KEYS) keep[key] = data.settings?.[key] || device[key] || '';
  // Der Siri-Kanal steckt fest im Kurzbefehl auf diesem iPhone, also den vorhandenen behalten.
  if (device.siriTopic) Object.assign(keep, { siriTopic: device.siriTopic, siriOn: !!device.siriOn });
  replace({ ...data, settings: { ...data.settings, ...keep } });
}

// ---------------------------------------------------------------- Erinnerung
// Merkt sich, dass gerade gesichert wurde
export const markBackup = () => update(s => { s.settings.lastBackup = new Date().toISOString(); });
// Erinnerung drei Tage ausblenden
export const backupLater = () => update(s => { s.settings.backupLater = Date.now() + 3 * DAY_MS; });

// Fällig, wenn es etwas zu verlieren gibt und die letzte Sicherung über 14 Tage her ist (oder fehlt)
export function backupDue() {
  if (isTest) return false; // Testdaten braucht niemand zu sichern
  const { settings, log, custom, favs, favSports, days } = get();
  if (Date.now() < (settings.backupLater || 0)) return false;
  const worthSaving = log.length || custom.length || favs.length || favSports.length || hasPlan(days);
  const isRecent = Date.now() - Date.parse(settings.lastBackup) < 14 * DAY_MS;
  return !!worthSaving && !isRecent;
}

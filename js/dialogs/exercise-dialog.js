// Übungsseite: oben, was man zum Trainieren braucht (3D-Modell, Körperspannung, Ausführung, Video). Alles zum
// Nachschlagen klappt darunter auf.
import { get, update, exById, allExercises, isFav, isExpert } from '../store.js';
import { MUSCLES, PATTERNS, imgUrls, youtubeSearchUrl } from '../exercises.js';
import { MOVES, GRADE, traits } from '../traits.js';
import { motionFor } from '../motions3d-coach.js';
import { braceFor, safetyFor } from '../safety.js';
import { needOf } from '../alternatives.js';
import { history } from '../log.js';
import { cleanUrl, ytId } from '../validate.js';
import { esc, muscleName } from '../format.js';
import * as videos from '../videos.js';
import { mountClips, mountPlayers } from '../player.js';
import { fillPhotos } from '../photos.js';
import { isMuted, lastTtsError, speak, unlock } from '../audio.js';
import { backgroundAllowed, quotaPaused } from '../coach/gemini-api.js';
import { isCoachBusy } from '../coach/conversation.js';
import { introText } from '../training/announcements.js';
import { $modal, isTyping, valueOf } from '../ui/dom.js';
import { actions } from '../ui/actions.js';
import { router } from '../ui/router.js';
import { modal } from '../ui/modal.js';
import { errorText, toast } from '../ui/notify.js';
import { facts, unit } from '../ui/parts.js';
import { photoTags, photoUrls, videoLink } from '../ui/exercise-media.js';
import { leverFor, mountModel } from '../ui/figure.js';
import { anatomyHtml, startTurning } from '../ui/body-map.js';
import { alternativesHtml } from './alternatives-list.js';

const SPEAKER_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>';
const CHART_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 4v16h16M8 15l4-5 3 3 5-7"/></svg>';

// YouTube-ID des Videos einer Übung
const videoIdOf = ex => ytId(videoLink(ex));
// Überschrift mit Absatz, leer wenn es keinen Text gibt
const paragraph = (title, text) => (text ? `<h3>${title}</h3><p>${esc(text)}</p>` : '');
// Überschrift mit Liste, leer wenn es keine Einträge gibt
const list = (title, tag, className, entries) => (entries?.length ? `<h3>${title}</h3><${tag} class="${className}">${entries.map(entry => `<li>${esc(entry)}</li>`).join('')}</${tag}>` : '');

// Die Seite einer Übung mit 3D-Modell, Video, Anleitung und Muskeln
class ExercisePage {
  #id = null; // zuletzt geöffnete Übung
  #media = null; // vom Nutzer gewählte Ansicht, solange die Seite offen ist: 'img' oder '3d'
  #openSections = new Set(); // bleiben offen, wenn die Seite neu aufgebaut wird (z. B. Video gefunden)
  #videoTried = new Set(); // pro Sitzung nur einmal automatisch nach einem Video suchen

  // Öffnet die Übung und sucht im Hintergrund, was noch fehlt
  open(id) {
    const ex = exById(id);
    if (this.#id !== id) {
      this.#openSections = new Set();
      this.#media = null;
    }
    this.#id = id;
    const media = this.#mediaOf(ex);
    const running = this.isOpen(id) && media.show3d ? modal.find('.m3d[data-mounted]') : null;
    modal.open(ex.name, this.#html(ex, media));
    this.#mount(ex, media, running);
    this.#searchMissing(ex, media);
  }
  // Beim nächsten Öffnen steht wieder das 3D-Modell oben
  onClose() {
    this.#media = null;
  }
  // Ist die Seite dieser Übung gerade offen?
  isOpen(id) {
    return !!modal.find(`[data-detail="${CSS.escape(id)}"]`);
  }
  // Baut die Seite neu auf, falls die Übung noch offen ist
  redraw(id) {
    if (this.isOpen(id)) modal.redraw(() => this.open(id));
  }

  // Was es zu sehen gibt. Regel (von Lee): immer zuerst das 3D-Modell, Video oder Fotos per Knopf. Ohne Modell gleich
  // Video oder Fotos.
  #mediaOf(ex) {
    const videoId = videoIdOf(ex);
    const clip = videoId && navigator.onLine !== false ? videos.clipFor(ex.id, videoId) : null;
    const photos = photoUrls(ex);
    const hasModel = !!motionFor(ex);
    const hasOwnPhoto = imgUrls(ex).length > 0;
    const hasPictures = !!clip || photos.length > 1 || hasOwnPhoto;
    return { videoId, clip, photos, hasModel, hasOwnPhoto, hasPictures, show3d: hasModel && (!hasPictures || this.#media !== 'img') };
  }

  // ------------------------------------------------------------ Nach dem Aufbau
  // running: 3D-Modell derselben Übung aus dem vorigen Aufbau. Es läuft einfach weiter
  #mount(ex, { show3d }, running) {
    for (const details of $modal.querySelectorAll('.more > details')) {
      details.addEventListener('toggle', () => {
        if (details.open) this.#openSections.add(details.dataset.sec);
        else this.#openSections.delete(details.dataset.sec);
      });
    }
    startTurning($modal);
    const box = modal.find('.m3d');
    if (running) {
      running.classList.remove('off');
      box.replaceWith(running);
    } else if (box && show3d) mountModel(box, ex);
    mountPlayers($modal);
    if (!show3d) mountClips($modal); // sonst erst beim Umschalten auf Video
  }
  // Sucht im Hintergrund, was noch fehlt: den Ausschnitt zum Video oder das Video selbst
  #searchMissing(ex, { videoId, clip }) {
    if (videoId && !clip && videos.canFindClip(ex.id, videoId)) return this.#searchClip(ex, videoId);
    if (videoLink(ex) || !backgroundAllowed() || this.#videoTried.has(ex.id)) return;
    this.#videoTried.add(ex.id);
    this.searchVideo(ex);
  }
  // Sucht den passenden Ausschnitt im Video
  #searchClip(ex, videoId) {
    videos.findClip(ex, videoId)
      .catch(e => toast(e?.quota ? e.message : 'Videoausschnitt: ' + errorText(e, 140)))
      .finally(() => this.redraw(ex.id));
    this.redraw(ex.id); // zeigt, dass gesucht wird
  }
  // Der Ausschnitt passt nicht: einen anderen suchen
  replaceClip(id) {
    const ex = exById(id);
    const videoId = ex && videoIdOf(ex);
    if (!videoId || !get().settings.geminiKey) return;
    const current = videos.clipFor(id, videoId);
    update(s => { delete s.clips?.[id]; });
    videos.findClip(ex, videoId, current)
      .then(clip => clip || toast('Keinen anderen Ausschnitt gefunden'))
      .catch(e => toast('Ausschnitt: ' + errorText(e, 120)))
      .finally(() => this.redraw(id));
    this.redraw(id);
  }
  // replace: Das bisherige Video passt nicht, ein anderes suchen
  searchVideo(ex, replace = false) {
    videos.findVideo(ex, { replace })
      .then(url => url || !replace || toast('Kein anderes Video gefunden'))
      .catch(e => {
        if (e?.quota) this.#videoTried.delete(ex.id); // nach der Pause automatisch erneut versuchen
        toast(e?.quota ? e.message : 'Videosuche: ' + errorText(e, 120));
      })
      .finally(() => this.redraw(ex.id));
    this.redraw(ex.id);
  }

  // Umschalter „Video | 3D“. button: der angetippte Knopf
  switchMedia(view, button) {
    this.#media = view;
    const is3d = view === '3d';
    $modal.querySelectorAll('[data-action=media-view]').forEach(b => b.classList.toggle('on', b === button));
    const box = modal.find('.m3d');
    box.classList.toggle('off', !is3d);
    if (is3d) mountModel(box, exById(this.#id));
    const pictures = modal.find('.media-alt');
    pictures.hidden = is3d;
    if (!is3d) mountClips(pictures);
    const note = modal.find('.clip-note');
    if (note) note.hidden = !is3d;
  }

  // ------------------------------------------------------------ Aufbau der Seite
  // Aufbau der ganzen Seite
  #html(ex, media) {
    const { defaults } = ex;
    const { move, multi, cns, skill } = traits(ex);
    const kindText = `${MOVES[move]} · ${multi ? 'mehrgelenkig' : 'eingelenkig'} · Nervensystem ${GRADE[cns]} · Technik ${GRADE[skill]}`;
    const safety = safetyFor(ex);
    return `<div data-detail="${esc(ex.id)}"></div>
    ${this.#mediaHtml(ex, media)}
    ${this.#buttonsHtml(ex)}
    ${facts([
      defaults && ['Empfehlung', `${esc(defaults.sets)} × ${esc(defaults.reps)}`],
      defaults && ['Pause', esc(defaults.rest) + unit('s')],
      ex.equipment && ['Gerät', esc(ex.equipment)],
    ])}
    ${ex.stretch || !isExpert() ? '' : `<p class="muted small">${kindText}</p>${this.#loadTypeHtml(ex)}`}
    ${this.#alternativesHtml(ex)}
    ${ex.byCoach ? '<p class="muted small">Vom Coach erstellt. Bitte die Anleitung mit dem Video gegenprüfen.</p>' : ''}

    <h3>Körperspannung und Rücken</h3><dl class="safety"><dt>Anspannen</dt><dd>${esc(safety.tense)}</dd><dt>Rücken</dt><dd>${esc(safety.back)}</dd></dl>
    ${paragraph('Ausgangsposition', ex.setup)}
    ${list('Ausführung', 'ol', 'steps', ex.steps)}
    ${list('Darauf achten', 'ul', 'ticks', ex.cues)}
    ${list('Häufige Fehler', 'ul', 'ticks bad', ex.mistakes)}

    ${this.#videoHtml(ex, media)}
    <div class="more">
    ${this.#musclesHtml(ex)}
    ${isExpert() ? this.#videoSettingsHtml(ex, media) : ''}
    ${this.#sourcesHtml(ex, media)}
    </div>
    ${ex.custom ? `<div class="btn-row" style="margin-top:14px"><button data-action="edit-custom" data-id="${ex.id}">Bearbeiten</button><button class="danger" data-action="del-custom" data-id="${ex.id}">Löschen</button></div>` : ''}`;
  }
  // Art der Belastung, bisher nur bei den Übungen aus exercises-single.js angegeben
  #loadTypeHtml({ category, contraction, tendon }) {
    const parts = [category, contraction && (contraction === 'exzentrisch' ? 'exzentrisch betont' : contraction), tendon && `Sehne: ${tendon}`].filter(Boolean);
    return parts.length ? `<p class="muted small load-type">${parts.map(esc).join(' · ')}</p>` : '';
  }
  // Abschnitt zum Aufklappen. hint: kurze Vorschau neben dem Titel
  #section(key, title, hint, html) {
    return `<details data-sec="${key}"${this.#openSections.has(key) ? ' open' : ''}><summary>${title}${hint ? ` <span class="muted small">${esc(hint)}</span>` : ''}</summary>${html}</details>`;
  }

  // Alles zur Figur liegt im Bild: Umschalter oben, Pause, Tempo und Info unten. Erklärungen nur auf Antippen.
  #mediaHtml(ex, media) {
    const { clip, hasModel, hasPictures, show3d } = media;
    const canSwitch = hasModel && hasPictures;
    const clipNote = this.#missingClipText(ex, media);
    const switcher = `<div class="media-switch"><button class="${show3d ? '' : 'on'}" data-action="media-view" data-v="img">${clip ? 'Video' : 'Fotos'}</button><button class="${show3d ? 'on' : ''}" data-action="media-view" data-v="3d">3D</button></div>`;
    return `<div class="media">
    ${canSwitch ? switcher : ''}
    ${hasModel ? this.#modelHtml(ex, show3d) : ''}
    <div class="media-alt"${show3d ? ' hidden' : ''}>
    ${this.#picturesHtml(ex, media, clipNote)}
    </div>
    ${canSwitch && clipNote ? `<p class="note clip-note"${show3d ? '' : ' hidden'}>${clipNote}</p>` : ''}
    </div>`;
  }
  // Rahmen für das 3D-Modell mit seinen Knöpfen
  #modelHtml(ex, show3d) {
    // Last- und Kraftarm: Legende mit Knopf, darunter Kurve und Werte (gefüllt von hebel.js)
    const leverHtml = '<div class="lever-bar" hidden><div class="lv-key"></div><button data-m3d-lever></button></div><div class="lever" hidden></div>';
    return `<div class="m3d${show3d ? '' : ' off'}">
      <div class="m3d-view">
      <div class="m3d-stage"></div>
      <div class="m3d-info" hidden><div class="m3d-phase"></div>${this.#colorKeyHtml(ex)}<p class="lv-say" hidden></p></div>
      <div class="m3d-layers" hidden><button data-m3d-solo aria-pressed="false">Nur Zielmuskel</button><button data-m3d-over aria-pressed="false">Schicht darüber</button></div>
      <div class="m3d-ctrl">
        <button data-m3d-play aria-label="Pause"></button>
        <button data-m3d-speed aria-label="Tempo ändern">½×</button>
        <span class="grow"></span>
        ${isExpert() ? '<button data-m3d-layers aria-label="Muskelschichten wählen" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5zM4 12.5l8 4.5 8-4.5M4 16.5L12 21l8-4.5"/></svg></button>' : ''}
        <button data-m3d-full aria-label="Vollbild"></button>
        <button data-m3d-info aria-label="Farben und Bewegung erklären" aria-expanded="false">i</button>
      </div>
      </div>
      ${leverFor(ex) ? leverHtml : ''}
    </div>`;
  }
  // Farben im 3D-Modell. Muskeln, die zugleich trainiert werden, bleiben orange und werden so benannt.
  #colorKeyHtml(ex) {
    const trained = new Set(ex.primary || []);
    const braced = braceFor(ex).parts.map(part => part.name + (part.groups.every(group => trained.has(group)) ? ' (orange)' : ''));
    return `<div class="m3d-key"><span><i class="k-hot"></i>Trainiert</span>${ex.secondary?.length ? '<span><i class="k-soft"></i>Hilft mit</span>' : ''}${braced.length ? `<span><i class="k-brace"></i>Anspannen: ${esc(braced.join(', '))}</span>` : ''}</div>`;
  }
  // Videoausschnitt oder Fotos
  #picturesHtml(ex, { clip, photos, hasOwnPhoto }, clipNote) {
    if (clip) {
      return `<div class="ex-imgs anim loop ex-clip" data-clip="${clip.v}" data-s="${clip.s}" data-e="${clip.e}"><span class="badge">Video</span>${photoTags(ex)}<div class="clip-slot"></div></div>
    <p class="note" style="margin:6px 0 0">Ausschnitt aus dem Video unten (${clip.s}–${clip.e} s), stumm in Schleife. Antippen zum Anhalten. <a href="#" data-action="redo-clip" data-id="${ex.id}">Passt nicht? Anderen Ausschnitt suchen</a></p>`;
    }
    if (photos.length > 1) {
      return `<div class="ex-imgs anim loop" data-action="loop-toggle"><span class="badge">Bewegung</span>${photoTags(ex)}</div>
    <p class="note" style="margin:6px 0 0">Start- und Endposition im Wechsel. ${clipNote || 'Antippen zum Anhalten.'}</p>`;
    }
    return hasOwnPhoto ? `<div class="ex-imgs anim"><img src="${esc(photos[0])}" alt=""></div>` : '';
  }
  // Warum (noch) kein Ausschnitt läuft
  #missingClipText(ex, { videoId, clip }) {
    if (!videoId || clip) return '';
    if (videos.isFindingClip(ex.id)) return 'Gemini sucht den passenden Videoausschnitt, das kann bis zu einer Minute dauern …';
    const failure = videos.clipFailure(ex.id, videoId);
    if (failure) return `Kein Videoausschnitt: ${esc(failure)} <a href="#" data-action="redo-clip" data-id="${ex.id}">Nochmal versuchen</a>`;
    return get().settings.geminiKey && quotaPaused() ? 'Das Gemini-Kontingent ist gerade aufgebraucht, der Videoausschnitt kommt später.' : '';
  }

  // Knöpfe unter dem Bild: hinzufügen, Favorit, vorlesen, Verlauf
  #buttonsHtml(ex) {
    const fav = isFav(ex.id);
    const trained = history(ex.id).length;
    return `<div class="actions">
      <button class="primary" data-action="add-from-detail" data-id="${ex.id}">+ Zum Plan</button>
      <button class="ic${fav ? ' on' : ''}" data-action="fav" data-id="${ex.id}" data-detail="1" aria-label="Favorit" aria-pressed="${fav}">${fav ? '★' : '☆'}</button>
      <button class="ic" data-action="speak" data-id="${ex.id}" aria-label="Anleitung anhören">${SPEAKER_ICON}</button>
      ${trained ? `<button class="ic" data-action="history" data-id="${ex.id}" aria-label="Verlauf, ${trained === 1 ? '1 Training' : `${trained} Trainings`}">${CHART_ICON}</button>` : ''}
    </div>`;
  }
  // Ersatz, falls das Gerät fehlt
  #alternativesHtml(ex) {
    const html = alternativesHtml(ex.id, [], 'data-action="detail"');
    if (!html) return '';
    const needsNothing = needOf(ex)?.some(option => !option.length);
    return `<div class="more alts">${this.#section('ersatz', needsNothing ? 'Ähnliche Übungen' : 'Kein Gerät? Alternativen', '', html)}</div>`;
  }
  // Link zum ganzen Video
  #videoHtml(ex, { videoId }) {
    const link = videoLink(ex);
    return `<h3>Video</h3>
    ${!videoId && videos.isSearching(ex.id) ? '<p class="note" data-video-wait>Suche passendes Video …</p>' : ''}
    ${videoId ? `<div class="video"><div data-yt="${videoId}"></div></div>` : ''}
    ${!videoId && !videos.canSearch() ? '<p class="muted small">Mit Gemini-Schlüssel in den Einstellungen sucht die App automatisch ein passendes Video.</p>' : ''}
    <div class="btn-row"><a class="btn yt" href="${esc(link || youtubeSearchUrl(ex))}" target="_blank" rel="noopener">${link ? 'In YouTube öffnen' : 'Auf YouTube suchen'}</a></div>`;
  }
  // Trainierte Muskeln und Körperkarte
  #musclesHtml(ex) {
    const names = (ex.primary || []).filter(muscle => MUSCLES[muscle]).map(muscleName).join(', ');
    return this.#section('muskeln', 'Muskeln', names, `${anatomyHtml(ex)}
      ${facts([ex.level && ['Niveau', esc(ex.level)], ex.pattern && ['Muster', esc(PATTERNS[ex.pattern]?.name)]])}`);
  }
  // Eigenen Video-Link eintragen
  #videoSettingsHtml(ex, { videoId }) {
    const isSearching = videos.isSearching(ex.id);
    return this.#section('video', 'Video ändern', '', `
      <div class="row" style="gap:0"><input id="vid-url" class="grow" style="border-right:0" placeholder="YouTube-Link einfügen" value="${esc(get().videos[ex.id] || '')}">
      <button style="align-self:stretch" data-action="save-video" data-id="${ex.id}">Speichern</button></div>
      <p class="muted small">Ein gespeicherter Link wird hier direkt eingebettet. Leer speichern stellt das Standardvideo wieder her. Videos starten mit doppelter Geschwindigkeit (im Player änderbar).</p>
      ${videoId && videos.canSearch() ? `<button class="small" data-action="other-video" data-id="${ex.id}" ${isSearching ? 'disabled' : ''}>${isSearching ? 'Suche läuft …' : 'Anderes Video suchen'}</button>` : ''}`);
  }
  // Bild- und Textquellen
  #sourcesHtml(ex, { hasModel }) {
    const hasMatchedPhoto = ex.custom && ex.photo && !ex.imageUrl;
    return this.#section('quellen', 'Bildquellen', '', `
      ${hasMatchedPhoto ? `<p class="muted small">Foto automatisch zugeordnet, aus free-exercise-db (Public Domain). <a href="#" data-action="drop-photo" data-id="${ex.id}">Foto passt nicht</a></p>` : ''}
      ${ex.custom || ex.img.startsWith('3d/') ? '' : '<p class="muted small">Bilder: free-exercise-db (Public Domain).</p>'}
      <p class="muted small">Körperkarte: js-rich-body-highlighter (MIT-Lizenz).${hasModel ? ' 3D-Muskelmodell: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan (vereinfacht und animiert).' : ''}</p>`);
  }
}

const page = new ExercisePage();
modal.onClose(() => page.onClose());
// Baut die Seite neu auf, falls diese Übung offen ist
export const openExercise = id => page.open(id);
export const redrawExercise = id => page.redraw(id);

// Eigene Übungen ohne Bild bekommen im Hintergrund ein Foto, sonst ein Video (dessen Vorschaubild dann als Bild dient).
// options: { now: true } wartet nach einem Fehler nicht
export function findMissingPhotos(options) {
  if (isCoachBusy()) return;
  fillPhotos(id => {
    redrawExercise(id);
    if (['plan', 'library'].includes(router.tab) && !isTyping()) router.render();
  }, options);
}

// ---------------------------------------------------------------- Knöpfe
// Speichert den eigenen Video-Link, leer = wieder der eingebaute
function saveVideo(id) {
  const text = valueOf('vid-url').trim();
  const url = cleanUrl(text);
  if (text && !ytId(url)) return toast('Das ist kein YouTube-Link');
  update(s => {
    if (url) s.videos[id] = url;
    else delete s.videos[id];
  });
  page.open(id);
  toast(url ? 'Video gespeichert' : 'Standardvideo wiederhergestellt');
}
// Entfernt ein unpassendes Foto und sucht nach Ersatz
function dropPhoto(id) {
  update(s => {
    const ex = s.custom.find(x => x.id === id);
    if (ex) ex.photo = null;
  });
  page.open(id);
  toast('Foto entfernt');
  findMissingPhotos();
}
// Liest die Anleitung vor
async function readAloud(id) {
  if (isMuted()) return toast('Der Ton ist aus. Einschalten kannst du ihn im Training oder in den Einstellungen.');
  if (!get().settings.geminiKey) return toast('Zum Vorlesen brauchst du einen kostenlosen Gemini-Schlüssel. Er kommt in die Einstellungen.');
  unlock();
  await speak(introText(exById(id)));
  if (lastTtsError) toast('Vorlesen ging nicht: ' + lastTtsError.slice(0, 120));
}
// Hält den Wechsel der Fotos an oder lässt ihn weiterlaufen
function togglePhotoLoop(box) {
  const paused = box.classList.toggle('paused');
  const badge = box.querySelector('.badge'); // fehlt beim kleinen Vorschaubild
  if (badge) badge.textContent = paused ? 'Angehalten' : 'Bewegung';
}

actions.register({
  detail: data => page.open(data.id),
  // Aus dem Chat: Der Coach nennt nur den Namen
  'detail-name': data => {
    const ex = allExercises().find(x => x.name === data.name);
    if (ex) page.open(ex.id);
    else toast('Übung nicht mehr vorhanden');
  },
  'media-view': (data, button) => page.switchMedia(data.v, button),
  'loop-toggle': (data, box) => togglePhotoLoop(box),
  'redo-clip': (data, link, event) => {
    event.preventDefault();
    page.replaceClip(data.id);
  },
  'other-video': data => page.searchVideo(exById(data.id), true),
  'save-video': data => saveVideo(data.id),
  'drop-photo': (data, link, event) => {
    event.preventDefault();
    dropPhoto(data.id);
  },
  speak: data => readAloud(data.id),
});

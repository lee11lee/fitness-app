// YouTube-Player über die IFrame-API: das ganze Video mit doppelter Geschwindigkeit und der stumme Ausschnitt in Schleife.
// Klappt die API nicht (offline, Blocker), gibt es den normalen Player ohne Tempo-Vorgabe oder die Fotos.
const HOST = 'https://www.youtube-nocookie.com';
const DEFAULT_RATE = 2;

let apiPromise = null;
// Lädt den YouTube-Player einmal, erst wenn er gebraucht wird
function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ||= new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT);
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      apiPromise = null; // beim nächsten Mal neu versuchen
      reject(new Error('YouTube-API nicht erreichbar'));
    };
    document.head.appendChild(script);
    setTimeout(() => reject(new Error('YouTube-API Zeitüberschreitung')), 10000);
  });
  return apiPromise;
}

// ---------------------------------------------------------------- Ganzes Video
// Ersetzt alle <div data-yt="ID"> im Container durch einen Player
export function mountPlayers(root) {
  for (const slot of root.querySelectorAll('[data-yt]')) {
    const videoId = slot.dataset.yt;
    slot.removeAttribute('data-yt');
    loadApi()
      .then(YT => slot.isConnected && createPlayer(YT, slot, videoId))
      .catch(() => slot.isConnected && showPlainFrame(slot, videoId));
  }
}
// Player für das ganze Video
function createPlayer(YT, slot, videoId) {
  let rateSet = false;
  const setRate = player => {
    try {
      player.setPlaybackRate(DEFAULT_RATE);
    } catch {}
  };
  new YT.Player(slot, {
    videoId,
    host: HOST,
    playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
    events: {
      onReady: e => setRate(e.target),
      // Beim ersten Abspielen nochmal setzen (manche Player setzen es beim Start zurück). Danach entscheidet der Nutzer.
      onStateChange: e => {
        if (e.data !== YT.PlayerState.PLAYING || rateSet) return;
        rateSet = true;
        setRate(e.target);
      },
    },
  });
}
// Rückfall ohne Player-API: einfaches eingebettetes Video
function showPlainFrame(slot, videoId) {
  slot.outerHTML = `<iframe src="${HOST}/embed/${videoId}?playsinline=1&rel=0" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
}

// ---------------------------------------------------------------- Ausschnitt in Schleife
// Ersetzt <div data-clip="ID" data-s data-e> durch einen stummen Player ohne Bedienelemente, der den Ausschnitt endlos
// wiederholt. Bis er läuft (oder offline) bleiben die Fotos darunter sichtbar.
export function mountClips(root) {
  for (const box of root.querySelectorAll('[data-clip]')) {
    const videoId = box.dataset.clip;
    box.removeAttribute('data-clip');
    loadApi()
      .then(YT => new ClipLoop(YT, box, videoId, Number(box.dataset.s), Number(box.dataset.e)))
      .catch(() => {});
  }
}

// Stummer Videoausschnitt in Endlosschleife
class ClipLoop {
  #timer = null;
  #player = null;

  constructor(YT, box, videoId, start, end) {
    const slot = box.querySelector('.clip-slot');
    if (!slot?.isConnected) return;
    Object.assign(this, { box, start, end });
    this.#player = new YT.Player(slot, {
      videoId,
      host: HOST,
      playerVars: { playsinline: 1, mute: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, modestbranding: 1, iv_load_policy: 3, start, end, autoplay: 1 },
      events: {
        onReady: e => this.#onReady(e.target),
        onStateChange: e => {
          if (e.data === YT.PlayerState.PLAYING) this.#onPlaying();
          if (e.data === YT.PlayerState.ENDED) this.#restart(this.#player);
        },
      },
    });
    box.addEventListener('click', () => this.#togglePause());
  }

  // Springt zum Anfang des Ausschnitts
  #restart(player) {
    player.seekTo(this.start, true);
    player.playVideo();
  }

  // Player ist da: stumm schalten und starten
  #onReady(player) {
    player.mute();
    this.#restart(player);
    setTimeout(() => this.#offerStart(), 2500);
  }

  // iOS startet eingebettete Videos manchmal nicht von selbst: dann den YouTube-Startknopf antippbar machen
  #offerStart() {
    const { box } = this;
    if (!box.isConnected || box.classList.contains('playing')) return;
    box.classList.add('tap-to-start');
    const note = box.nextElementSibling;
    if (note?.classList.contains('note')) note.insertAdjacentHTML('afterbegin', '<b>Zum Starten aufs Video tippen.</b> ');
  }

  // Eigene Schleife: am Ende zurück zum Start, ohne dass YouTube Vorschläge einblendet
  #onPlaying() {
    this.box.classList.add('playing');
    this.box.classList.remove('tap-to-start');
    clearInterval(this.#timer);
    this.#timer = setInterval(() => {
      if (!this.box.isConnected) return clearInterval(this.#timer);
      try {
        if (this.#player.getCurrentTime() >= this.end - 0.15) this.#player.seekTo(this.start, true);
      } catch {}
    }, 100);
  }

  // Antippen hält an oder spielt weiter
  #togglePause() {
    const { box } = this;
    if (!box.classList.contains('playing')) return;
    const paused = box.classList.toggle('paused');
    try {
      if (paused) this.#player.pauseVideo();
      else this.#player.playVideo();
    } catch {}
    const badge = box.querySelector('.badge');
    if (badge) badge.textContent = paused ? 'Angehalten' : 'Video';
  }
}

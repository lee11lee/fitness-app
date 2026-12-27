// Jede eingebaute Übung öffnen: Fehler, Überbreite, kaputte Bilder, fehlende Texte
const L = require('./lib');
(async () => {
  globalThis.localStorage = { getItem() { }, setItem() { } };
  const ids = (await import('../js/store.js')).allExercises().map(e => e.id);
  const N = 4, server = await L.serve(); let bad = 0;
  await Promise.all([...Array(N).keys()].map(async w => {
    const a = await L.open({ state: L.st({ favs: [] }), server }), p = a.page;
    await p.click('[data-tab=library]'); await p.waitForSelector('.lib-item'); // die Liste wird erst nachgeladen
    if (!w) { // Karten tragen die Farbe ihrer Hauptgruppe, je Gruppe genau eine
      const k = await p.evaluate(() => Object.entries([...document.querySelectorAll('.lib-item')].reduce((o, d) => ((o[d.dataset.kind] ||= new Set()).add(getComputedStyle(d).backgroundColor), o), {})).map(([g, c]) => [g, [...c]]));
      const cols = k.flatMap(([, c]) => c);
      if (k.map(([g]) => g).sort().join() !== 'mobility,strength,surf,yoga' || cols.length !== 4 || new Set(cols).size !== 4) { bad++; console.log('FAIL Kartenfarben', JSON.stringify(k)); }
    }
    for (const id of ids.filter((_, i) => i % N === w)) {
      a.errs.length = 0;
      await p.evaluate(i => document.querySelector(`.lib-item[data-id="${i}"]`).click(), id);
      await p.evaluate(() => document.querySelector('[data-action=media-view][data-v=img]')?.click());
      await p.waitForTimeout(120);
      const r = await p.evaluate(() => ({ w: document.getElementById('scroll').scrollWidth - document.getElementById('scroll').clientWidth, img: [...document.querySelectorAll('.modal img')].filter(i => i.complete && !i.naturalWidth).length, u: /undefined|null|NaN|\[object/.test(document.querySelector('.modal').innerText) }));
      const e = a.errs.filter(e => /^PE/.test(e) && !/Access is denied/.test(e));
      if (r.w > 0 || r.img || r.u || e.length) { bad++; console.log('FAIL', id, JSON.stringify(r), e.join()); }
      await p.evaluate(() => document.querySelector('[data-action=close]').click());
    }
    await a.b.close();
  }));
  server.close(); console.log(bad ? `${bad} FEHLER` : `ALLES OK (${ids.length} Übungen)`); process.exit(bad ? 1 : 0);
})();

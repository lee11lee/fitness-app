// Regeln der App ohne Browser: Balance, Wochenplaner, Vorschläge und was der Coach erfährt. Es ist immer Mittwoch, der 23.12.2026, 12 Uhr
const RealDate = Date, SHIFT = new RealDate('2026-12-23T12:00').getTime() - RealDate.now(); let shift = SHIFT;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [RealDate.now() + shift])); } static now() { return RealDate.now() + shift; } };
const saved = new Map(); globalThis.localStorage = { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) };
const { reset, get, update, newItem, exById } = await import('../js/store.js'), W = await import('../js/weeks.js'), { analyze } = await import('../js/analysis.js'), F = await import('../js/fit.js');
const { planWeek, suggestDays } = await import('../js/planner.js'), { suggestComplement, tiredAround } = await import('../js/complement.js'), { suggestWarmup, bareWarmup } = await import('../js/warmup.js'), { adaptDay } = await import('../js/adapt.js');
const { withOwnGear, fitsOwnGear } = await import('../js/alternatives.js'), { pickFor } = await import('../js/pick.js'), { newSport, SPORTS } = await import('../js/sports.js'), { nowText, systemPrompt } = await import('../js/coach/prompt.js'), { openProposals, proposalsText } = await import('../js/coach/proposals.js'), { emptyWeek } = await import('../js/validate.js');
let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'ok' : 'FEHLER'} ${n}${c ? '' : ' ' + x}`); if (!c) bad++; };
const NOW = '2026-12-21', NEXT = '2026-12-28', LATER = '2027-01-04', TODAY = '2026-12-23', item = (exId, sets = 3, more) => ({ ...newItem(exId), sets, ...more }), ids = day => day.items.map(it => it.exId).join();
// Leerer Stand mit Angaben aus „Über dich“
const fresh = (profile = {}) => { reset(); const s = get(); s.weekOf = NOW; Object.assign(s.profile, profile); return s; };
const logSets = (date, it, n) => Array.from({ length: n }, (_, i) => ({ id: `${it.uid}${date}${i}`, uid: it.uid, exId: it.exId, date, set: i + 1, reps: '10', weight: 0, day: 'mo' }));

// ---------- „Über dich“ verstehen
{ const read = limits => { fresh({ limits }); return F.pains().join(); };
  const want = { 'Rückenschmerzen': 'Unterer Rücken', 'Bandscheibe L5': 'Unterer Rücken', 'oberer Rücken zwickt': 'Oberer Rücken', 'HWS': 'Nacken', 'Knöchel umgeknickt': 'Sprunggelenk', 'Ellenbogen': 'Ellbogen', 'Fußball gespielt': '', 'Kniebeugen mag ich nicht': '', 'Knie links beim Treppensteigen': 'Knie' };
  const wrong = Object.keys(want).filter(text => read(text) !== want[text]); ok('Beschwerden in eigenen Worten', !wrong.length, wrong.map(text => `${text}: ${read(text)}`).join(' / '));
  const time = minutes => { fresh({ minutes }); return F.ownMinutes(); }, times = ['1 Stunde', '1,5 Stunden', '1h', '40 Minuten, samstags länger', 'Jedes Mal anders'].map(time).join(); ok('Zeit in Stunden', times === '60,90,60,40,0', times); }

// ---------- Beschwerden gelten überall, wo die App etwas vorschlägt
{ const wrong = new Set();
  for (const part of Object.keys(F.AVOID)) {
    const s = fresh({ pains: part }); s.days.mi.items = [item('lat_pulldown', 4), item('leg_press')]; for (const { id } of SPORTS) s.days.do.sport.push(newSport(id, 60, 2));
    const r = analyze(s.days), all = [...[...r.suggestions, ...r.sportHelp].flatMap(x => x.options), ...r.gaps.flatMap(gap => gap.missing.flatMap(x => x.options)), ...suggestWarmup(s.days.mi, 10), ...suggestWarmup({ ...s.days.do, sport: s.days.do.sport.slice(0, 6) }, 10)];
    for (const id of all) if (!F.isGentle(exById(id))) wrong.add(`${part}: ${id}`);
  }
  ok('Balance und Aufwärmen beachten Beschwerden', !wrong.size, [...wrong].join()); }

// ---------- Anstrengung: neue Werte von 1 bis 10, alte Antworten bleiben gültig, Unsinn fällt beim Laden weg
{ const { effort } = await import('../js/progress.js'), { cleanState } = await import('../js/validate.js'), { effortTxt } = await import('../js/format.js'), felt = (...values) => effort(values.map(rpe => ({ rpe })));
  ok('Leicht bis 6, hart ab 9', felt(6, 5) === 'easy' && felt(7, 5) === '' && felt(9, 8) === 'hard' && felt() === '' && effort([{ feel: 1 }, { feel: 1 }]) === 'easy' && effort([{ feel: 3 }]) === 'hard');
  const log = [{ rpe: 8 }, { feel: 3 }, { rpe: 11 }, { rpe: '7' }, {}].map((more, i) => ({ id: 'e' + i, exId: 'pushup', date: NOW, reps: '10', weight: 0, ...more })), kept = cleanState({ log }).log.map(effortTxt).join();
  ok('Alte und neue Angaben überstehen Laden und Sicherung', kept === 'RPE 8,hart,,,', kept); }

// ---------- Sauna ist Erholung, Namen von Sportarten und Kursen werden erkannt
{ const S = await import('../js/sports.js'), { activity } = await import('../js/development.js'), { sportOnly, suggestWarmup: warm } = await import('../js/warmup.js'), s = fresh(), sauna = newSport('sauna'); s.days.mi.sport = [sauna]; s.sportLog = [{ ...sauna, date: NOW }];
  const { sport } = analyze(s.days); ok('Sauna belastet nichts und ist kein Trainingstag', !sport.count && !Object.values(sport.sets).some(Boolean) && !activity(NOW, NOW).sportOnly && !sportOnly(s.days.mi) && S.sportText(sauna) === 'Sauna, 30 Min, Erholung', JSON.stringify(sport));
  s.days.mi.sport.push(newSport('snorkel')); ok('Sauna neben Sport: Aufwärmen nur zum Sport', sportOnly(s.days.mi) && warm(s.days.mi).length === 4 && analyze(s.days).sport.sets.calves === 1.5);
  const want = { 'Yoga Stunde': 'yogaclass', Yoga: 'yogaclass', 'Yin Yoga': 'softyoga', Pilates: 'pilates', 'Pilates Stunde': 'pilates', 'nordic walking': 'nordic', Kitesurfen: 'wind', 'Skifahren': 'ski', Spaziergang: 'walk', Mountainbike: 'mtb' }, wrong = Object.keys(want).filter(n => S.findSport(n)?.id !== want[n]); ok('Sportarten am Namen erkannt', !wrong.length, wrong.join());
  const words = SPORTS.flatMap(x => [x.id, x.name, ...x.name.split(' / '), ...x.also.split(' ')].map(w => w.toLowerCase().replace(/[\s-]+/g, '')).filter((w, i, l) => l.indexOf(w) === i)), twice = words.filter((w, i) => words.indexOf(w) !== i); ok('Kein Name steht bei zwei Sportarten', !twice.length, twice.join()); }

// ---------- Geräte
{ fresh({ equipment: 'Klimmzugstange', level: 'Noch nie trainiert' }); const only = withOwnGear([exById('leg_press'), exById('pushup')]).map(ex => ex.id).join(); ok('Nur eigene Geräte, auch wenn die Liste keins davon braucht', only === 'pushup', only);
  fresh({ equipment: 'Kurzhanteln' }); const week = planWeek(NEXT, { mo: 'gear', mi: 'gear', fr: 'gear' }, 60), items = Object.values(week).flatMap(day => day.items); ok('Kurzhanteln reichen zum Rudern', items.some(it => it.exId === 'db_row') && items.every(it => fitsOwnGear(exById(it.exId))), items.map(it => it.exId).join());
  ok('Muskel ohne Einzelübung bekommt eine andere', pickFor({ muscle: 'adductors' }, ['copenhagen_plank', 'adductor_raise'], { bare: true })?.id === 'surf_cossack');
  fresh(); const day = { items: [item('pushup'), item('yoga_child'), item('bird_dog', 2, { extra: 1 }), item('pushup', 2, { extra: 1 })], warmup: [], sport: [] }, geared = adaptDay(day, { bare: false, min: 0 }); ok('Mit Geräten: Dehnen und Ausgleich bleiben', /yoga_child,bird_dog,pushup$/.test(ids(geared)) && geared.items.filter(it => it.extra).length === 2 && !geared.dropped.length, JSON.stringify(geared));
  fresh({ equipment: 'Widerstandsbänder; Klimmzugstange' }); const warm = bareWarmup({ items: [item('pushup')], sport: [], fit: { bare: true, min: 0 }, warmup: ['yoga_cat_cow', 'band_pull_apart', 'dead_hang'] }); ok('Umgestellt auf ohne Geräte: Aufwärmen auch', warm.length === 3 && warm[0] === 'yoga_cat_cow' && !warm.some(id => /band|hang/.test(id)), warm.join()); }

// ---------- Balance zählt, was wirklich passiert ist
{ const s = fresh(), it = item('goblet_squat', 2); s.days.mo.items = [it]; s.log = [...logSets(NOW, it, 3), ...logSets('2026-12-22', { uid: 'frei', exId: 'pushup' }, 4)]; s.sportLog = [{ ...newSport('boulder', 60, 2), date: '2026-12-22' }];
  const r = analyze(W.weekWithDone(NOW)), sets = Object.fromEntries(r.muscles.map(m => [m.key, m.sets - m.sport])); ok('Ungeplantes zählt mit, nichts doppelt', sets.quads === 3 && sets.chest === 4 && r.sport.count === 1 && r.trainingDays === 1 && s.days.mo.items.length === 1 && !s.days.di.items.length, JSON.stringify(sets));
  ok('Spontaner Sport ermüdet auch', tiredAround(W.weekWithDone(NOW), TODAY).before.size > 0);
  { const t = fresh(), half = item('goblet_squat', 4), missed = item('leg_press', 3), next = item('pushup', 3); t.days.mo.items = [half, missed]; t.days.di.sport = [newSport('boulder', 60, 2)]; t.days.mi.items = [next]; t.days.do.sport = [newSport('swim', 60, 2)]; t.log = logSets(NOW, half, 2);
    const week = W.weekWithDone(NOW), x = analyze(week), quads = x.muscles.find(m => m.key === 'quads'); ok('Verpasstes zählt nicht, Geschafftes und Kommendes schon', x.totalSets === 5 && quads.sets - quads.sport === 2 && x.sport.count === 1 && x.trainingDays === 2 && t.days.mo.items.length === 2, `${x.totalSets} ${quads.sets} ${x.sport.count}`);
    ok('Verpasster Sport ermüdet nicht', !tiredAround(week, TODAY).before.size); t.days.mo.items[0].swap = { date: '2026-01-01', exId: 'pushup', sets: 3, reps: '10', weight: 0, rest: 60 }; ok('Getauschtes zählt als das, was gemacht wurde', ids(W.weekWithDone(NOW).mo) === 'goblet_squat'); }
  { const t = fresh(), legs = item('goblet_squat', 4), push = item('pushup', 3), later = item('db_row', 3), old = item('rdl', 3); t.days.mo.items = [legs]; t.days.mi.items = [push]; t.weeks = { '2026-12-14': { ...emptyWeek(), do: { ...emptyWeek().do, items: [old] } }, [NEXT]: { ...emptyWeek(), di: { ...emptyWeek().di, items: [later] }, mi: { ...emptyWeek().mi, items: [item('plank')] } } };
    t.log = [...logSets('2026-12-17', old, 2), ...logSets(NOW, legs, 4), ...logSets(TODAY, push, 1)]; const total = days => analyze(days).totalSets, next = W.nextDays();
    ok('Letzte sieben Tage: nur Gemachtes, über die Wochengrenze, heute nur Abgehaktes', total(W.lastDays()) === 7, String(total(W.lastDays()))); ok('Nächste sieben Tage: Plan ab heute bis Dienstag', total(next) === 6 && next.di.date === '2026-12-29' && next.mi.date === TODAY, String(total(next)));
    ok('Tag davor kommt aus der Zeit vor dem Zeitraum', !tiredAround(next, TODAY).before.size && tiredAround(next, '2026-12-28').after.size > 0 && !Object.keys(t.weeks).includes('2026-12-07')); }
  const quiet = fresh(); quiet.days.mi.sport = [newSport('walk', 30, 1)]; ok('Spaziergang gibt keinen Warnhinweis', !analyze(quiet.days).warnings.length, analyze(quiet.days).warnings.map(w => w.text).join()); }

// ---------- Erholung: Heute ist Mittwoch, der 23.12. Hart ab 3 Sätzen = zwei Tage Pause, ab 1,5 Sätzen ein Tag
{ const { muscleStates, weekRest, isActive } = await import('../js/recovery.js'), left = key => muscleStates().find(m => m.key === key).left, YESTERDAY = '2026-12-22';
  const s = fresh(), squat = item('goblet_squat', 4), push = item('pushup', 3), curl = item('db_curl', 2); s.days.mo.items = [squat]; s.days.di.items = [push]; s.days.mi.items = [curl];
  ok('Nichts gemacht: alles bereit, Geplantes ermüdet noch nicht', muscleStates().length === 17 && muscleStates().every(m => !m.left));
  s.log = [...logSets(NOW, squat, 4), ...logSets(YESTERDAY, push, 3), ...logSets(TODAY, curl, 2)];
  ok('Zwei Tage Pause nach hart, einer nach wenig', left('quads') === 0 && left('chest') === 1 && left('triceps') === 0 && left('biceps') === 1, JSON.stringify(muscleStates().filter(m => m.left)));
  const chest = muscleStates().find(m => m.key === 'chest'); ok('Bereit ab und warum', chest.readyOn === '2026-12-24' && chest.causes.join() === 'Liegestütze' && chest.status === 'low', JSON.stringify(chest));
  s.sportLog = [{ ...newSport('boulder', 60, 2), date: TODAY }]; ok('Sport zählt mit', left('lats') === 2 && muscleStates().find(m => m.key === 'lats').causes.join() === 'Bouldern');
  const before = JSON.stringify(muscleStates().map(m => m.left)); s.sportLog.push({ ...newSport('walk', 30, 1), date: TODAY }); ok('Erholung macht nichts müder und nichts schneller bereit', JSON.stringify(muscleStates().map(m => m.left)) === before);

  const t = fresh(); t.days.do.items = [item('pushup', 4)]; t.days.fr.items = [item('db_bench', 4)]; t.days.sa.sport = [newSport('walk', 300, 2)]; t.days.so.items = [item('pushup', 2, { extra: 1 }), item('yoga_child', 3)];
  const r = weekRest(); ok('Derselbe Muskel zwei Tage hintereinander', r.pairs.length === 1 && r.pairs[0].from === '2026-12-24' && r.pairs[0].to === '2026-12-25' && r.pairs[0].muscles.includes('chest'), JSON.stringify(r.pairs));
  ok('Ruhige Tage: auch mit Spaziergang, Dehnen und kurzem Ausgleich', r.quiet.join() === '2026-12-23,2026-12-26,2026-12-27,2026-12-28,2026-12-29' && !r.streak && !r.isEmpty, r.quiet.join());
  t.days.mi.items = [item('pushup', 4)]; t.log = logSets(TODAY, t.days.mi.items[0], 4); t.days.di.items = [item('pushup', 4)]; t.log.unshift(...logSets(YESTERDAY, t.days.di.items[0], 4)); ok('Heute schon Geschafftes wird nicht mehr angemahnt', weekRest().pairs.map(p => p.to).join() === '2026-12-24,2026-12-25', JSON.stringify(weekRest().pairs));
  const u = fresh(), each = ['pushup', 'goblet_squat', 'db_row']; u.weeks[NEXT] = emptyWeek(); Object.values(u.days).slice(2).concat(Object.values(u.weeks[NEXT]).slice(0, 2)).forEach((day, i) => { day.items = [item(each[i % 3], i === 3 ? 3 : 5)]; });
  const full = weekRest(); ok('Kein Ruhetag: Hinweis und leichtester Tag', full.streak?.count === 7 && full.streak.lightest === '2026-12-26' && !full.quiet.length && !full.pairs.length, JSON.stringify(full));
  u.days.so.items = []; ok('Mit Ruhetag kein Hinweis', !weekRest().streak && weekRest().quiet.join() === '2026-12-27'); ok('Coach erfährt die Erholung', /## Erholung\nFaustregel[^]*Ruhige Tage: 2026-12-27/.test(systemPrompt())); }

// ---------- Wochenplaner
{ const s = fresh({ days: '3 Tage' }), it = item('pushup'); s.days.mo = { ...s.days.mo, title: 'A', items: [it] }; ok('Verpasstes Training: Rest der Woche wird vorgeschlagen', suggestDays(NOW).length === 3, suggestDays(NOW).join());
  s.log = logSets(NOW, it, 3); ok('Schon Trainiertes zählt zu den Tagen', suggestDays(NOW).join() === 'mi,fr', suggestDays(NOW).join());
  const old = W.weekDays(NEXT); Object.assign(old.mo, { title: 'Alt', items: [item('lat_pulldown')], warmup: ['dead_hang', 'band_pull_apart'] }); const week = planWeek(NEXT, { mo: 'bare' }, 45); ok('Neuer Plan, neues Aufwärmen', week.mo.warmup.length === 4 && !week.mo.warmup.includes('dead_hang'), week.mo.warmup.join());
  s.log.push(...logSets(TODAY, { uid: 'frei', exId: 'bench_press' }, 2)); const today = planWeek(NOW, { mi: 'bare' }, 45); ok('Nachgetragenes landet nicht im Plan', !ids(today.mi).includes('bench_press')); }

// ---------- Programm: bewusst leere Wochen bleiben leer
{ const s = fresh(); Object.assign(s.days.mo, { title: 'A', items: [item('pushup')] }); W.startProgram('P', false, NOW); ok('Programm füllt die nächste Woche', ids(W.shownDays(NEXT).mo) === 'pushup');
  W.setPlan(emptyWeek(), 'Woche geleert', NEXT); ok('Geleerte Woche bleibt leer, die danach nicht', !W.hasPlan(W.shownDays(NEXT)) && ids(W.shownDays(LATER).mo) === 'pushup'); ok('Coach weiß davon', /bleibt auf Wunsch des Nutzers ohne Training/.test(systemPrompt()));
  W.undoPlan(); ok('Rückgängig: Programm füllt wieder', ids(W.shownDays(NEXT).mo) === 'pushup');
  W.swapDays({ start: NEXT, key: 'mo' }, { start: LATER, key: 'di' }); ok('Einziges Training verschoben: Woche bleibt leer', !W.hasPlan(W.shownDays(NEXT)) && ids(W.shownDays(LATER).di) === 'pushup'); W.startProgram('Neu', false, NOW); ok('Neues Programm fängt frisch an', !get().freeWeeks.length); }

// ---------- Coach
{ const s = fresh(); Object.assign(s.days.mo, { title: 'Alter Montag', items: [item('pushup')] }); W.startProgram('P', false, NOW); W.weekDays(NEXT).di.sport = [newSport('boulder', 60, 2)]; const text = systemPrompt().split(`(${NEXT} bis`)[1].split('###')[0]; ok('Programmwoche mit Sport: Coach sieht beides', /noch nicht angelegt/.test(text) && /Bouldern/.test(text) && /Liegestütz/.test(text), text);
  s.program = null; Object.assign(W.weekDays(NEXT).mo, { title: 'Neuer Montag', items: [item('plank')] }); shift = SHIFT + 4.6 * 864e5; ok('Nachts am Montag gilt der neue Montag', /HEUTE geplant: Neuer Montag/.test(nowText()), nowText()); shift = SHIFT;
  const proposal = days => ({ start: NOW, status: 'open', date: NOW, summary: 'x', days }); update(st => { st.proposals = [proposal({ mo: { title: 'A', items: [item('plank')] } })]; }); ok('Vorschlag nur für Vergangenes verfällt', !openProposals().length && /VERFALLEN/.test(proposalsText()));
  update(st => { st.proposals = [proposal({ do: { title: 'A', items: [item('plank')] } })]; }); ok('Vorschlag für morgen bleibt offen', openProposals().length === 1); }

// ---------- Sehr viele Wochen planen: Jede hält Zeit, Geräte und Beschwerden ein, und vorgeschlagen wird immer etwas Neues
{ const wrong = new Set(), kinds = [{ mo: 'gear', mi: 'gear', fr: 'gear' }, { mo: 'gear', di: 'bare', do: 'gear', fr: 'gear', sa: 'gear' }, { mo: 'bare', do: 'bare' }], { minutes } = await import('../js/short.js'), { needsNoGear } = await import('../js/alternatives.js');
  for (const level of ['Noch nie trainiert', 'Fortgeschritten (über 2 Jahre)']) for (const equipment of ['Fitnessstudio', 'Kurzhanteln', 'Klimmzugstange', '']) for (const pains of ['', 'Knie', 'Schulter, Handgelenk', 'Unterer Rücken']) for (const kind of kinds) for (const min of [20, 45, 75]) {
    fresh({ level, equipment, pains }); const week = planWeek(NEXT, kind, min), days = { ...emptyWeek(), ...Object.fromEntries(Object.entries(week).map(([key, day]) => [key, { ...emptyWeek()[key], ...day }])) }, name = `${level}/${equipment}/${pains}/${min}`;
    for (const [key, day] of Object.entries(week)) { const list = day.items.map(it => it.exId); if (list.length < 2 || new Set(list).size < list.length || minutes(day.items, {}) > min || day.items.some(it => !F.isGentle(exById(it.exId)) || (kind[key] === 'bare' && (it.weight || !needsNoGear(exById(it.exId)))) || (equipment && !fitsOwnGear(exById(it.exId))))) wrong.add(`${name} ${key} ${list}`); }
    for (const withGear of [false, true]) if (suggestComplement(days, '2026-12-29', { withGear }).some(id => !F.isGentle(exById(id)) || Object.values(days).some(day => ids(day).split(',').includes(id)))) wrong.add(`${name} Balance`);
  }
  ok('288 geplante Wochen ohne Regelbruch', !wrong.size, [...wrong].slice(0, 5).join('\n')); }
process.exit(bad ? 1 : 0);

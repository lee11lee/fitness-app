// Haltetimer, RPE-Regler, 3D-Figur im Training, „Wenig Zeit“
const L=require('./lib');let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,c?'':x)};
const S=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('fitnessapp.v1')));const pe=a=>a.errs.filter(e=>(/^PE/.test(e)&&!/Access is denied/.test(e))||/Content Security/.test(e));
const shot=(p,n)=>process.env.SHOTS&&p.screenshot({path:`${process.env.SHOTS}/${n}.png`});
const start=async(items,o={})=>{const st=L.st(o);st.days[L.tk].items=items;const a=await L.open({state:st,ctx:o.ctx}),p=a.page;await p.click('[data-tab=workout]');return[a,p]};
// Uhr vorstellen, ohne zu warten
const skip=(p,s)=>p.evaluate(s=>{const now=Date.now.bind(Date);Date.now=()=>now()+s*1000},s);
// Stehende Uhr: Der Haltetimer hängt dann nicht davon ab, wie schnell der Rechner ist
const freeze=async(p)=>{await p.addInitScript(()=>{if(localStorage.clk)Date.now=()=>+localStorage.clk});await p.evaluate(()=>{localStorage.clk=Date.now();Date.now=()=>+localStorage.clk})};
const go=async(p,s)=>{await p.evaluate(s=>{localStorage.clk=+localStorage.clk+s*1000;return new Promise(r=>setTimeout(r,650))},s)};
const T={
async halten(){const[a,p]=await start([L.it('plank','b',2,'20-30 Sek'),L.it('goblet_squat','a',1,'8',20)]);await freeze(p);await p.click('[data-action=start]');
ok('Timer angeboten',/30 s/i.test(await p.innerText('[data-action=hold-start]')));await shot(p,'halten1');await p.click('[data-action=hold-start]');await p.waitForTimeout(300);
ok('Vorlauf',/bereit/i.test(await p.innerText('#hold-label'))&&await p.isDisabled('#hold-done'));await go(p,15);
ok('zählt herunter',/^0:20$/.test(await p.innerText('#hold-n')),await p.innerText('#hold-n'));await shot(p,'halten2');
await p.reload();await go(p,15);ok('übersteht Neustart',await L.bis(()=>p.isVisible('#hold-n')));
await p.click('#hold-done');let s=await S(p);ok('früher fertig zählt die gehaltene Zeit',s.log.length===1&&s.log[0].reps==='25'&&s.log[0].unit==='Sek.',JSON.stringify(s.log));
await p.click('[data-action=rest-skip]');await p.click('[data-action=hold-start]');await go(p,37);s=await S(p);ok('zählt von selbst, Pause läuft',s.log.length===2&&s.log[1].reps==='30'&&await p.isVisible('#timer'),JSON.stringify(s.log));
await p.click('[data-action=rest-skip]');ok('ohne Sekunden kein Timer',!(await p.locator('[data-action=hold-start]').count()));ok('keine Fehler (Halten)',!pe(a).length,pe(a).join());await a.done()},
async seiten(){const[a,p]=await start([L.it('side_plank','b',1,'20 s pro Seite'),L.it('goblet_squat','a',1,'8',20)]);await freeze(p);await p.click('[data-action=start]');await p.click('[data-action=hold-start]');await go(p,26.5);
ok('Seitenwechsel',/wechseln/i.test(await p.innerText('#hold-label')),await p.innerText('#hold-label'));await go(p,5);ok('Seite 2',/2 von 2/i.test(await p.innerText('#hold-label')));
await p.click('[data-action=hold-stop]');ok('Abbrechen zählt nichts',!(await S(p)).log.length&&await p.isVisible('[data-action=hold-start]'));
await p.click('[data-action=hold-start]');await p.click('[data-action=wo-next]');await go(p,60);ok('Weiterblättern beendet den Timer',!(await S(p)).log.length);ok('keine Fehler (Seiten)',!pe(a).length,pe(a).join());await a.done()},
async gefuehl(){const mk=(uid,exId,feel,reps='10')=>[1,2].map(set=>({id:uid+set,date:'2026-12-15',set,reps,weight:exId==='db_row'?20:40,day:L.tk,uid,exId,feel}));
const rec=new Date(Date.now()-5*864e5).toISOString().slice(0,10);const log=[...mk('a','lat_pulldown',1),...mk('b','cable_row',3),...mk('c','leg_press',1,'8'),...mk('d','leg_curl',undefined,'8'),...mk('e','bench_press',2)].map(l=>({...l,date:rec}));
const[a,p]=await start([L.it('lat_pulldown','a',2,'8-10',40),L.it('cable_row','b',2,'8-10',40),L.it('leg_press','c',2,'8-10',40),L.it('leg_curl','d',2,'8-10',40),L.it('bench_press','e',2,'8-10',40)],{log});
const r=await p.evaluate(async()=>{const s=await import('./js/store.js'),g=await import('./js/progress.js');return Object.fromEntries(Object.values(s.get().days).flatMap(d=>d.items).map(i=>[i.uid,g.suggestion(i)?.weight||0]))});
ok('Vorschläge nach Gefühl',r.a===45&&r.b===0&&r.c===42.5&&r.d===0&&(r.e===42.5),JSON.stringify(r));
await p.click('[data-action=start]');ok('Hinweis leicht',/War leicht/.test(await p.innerText('.last-time')));await p.click('[data-action=set-done]');ok('Frage in der Pause',await p.isVisible('.feel')&&!(await p.isVisible('[data-action=effort-clear]')));const tap=n=>p.click(`.feel-bar i >> nth=${n-1}`,{force:true});await tap(9);
let s=await S(p);ok('gespeichert, Pause läuft weiter',s.log.at(-1).rpe===9&&await p.isVisible('#timer')&&/now/.test(await p.getAttribute('.feel-bar i >> nth=8','class'))&&/RPE 9: hart, 1 wäre noch gegangen/.test(await p.innerText('.feel-text')));await shot(p,'gefuehl');
{const b=await p.locator('.feel-bar').boundingBox(),y=b.y+b.height/2,x=n=>b.x+b.width*(n-.5)/10;await p.mouse.move(x(3),y);await p.mouse.down();await p.mouse.move(x(5),y);await p.mouse.move(x(7),y);const shown=await p.innerText('.feel-text'),still=(await S(p)).log.at(-1).rpe;await p.mouse.up();ok('Ziehen: erst zeigen, beim Loslassen speichern',/^RPE 7/.test(shown)&&still===9&&(await S(p)).log.at(-1).rpe===7,shown+still)}
await p.reload();ok('bleibt nach Neustart',(await S(p)).log.at(-1).rpe===7);await p.click('[data-action=effort-clear]');ok('zurückgenommen',(await S(p)).log.at(-1).rpe===undefined);await skip(p,95);ok('ohne Antwort geht es weiter',await L.bis(async()=>/^2/.test((await p.innerText('.target .pv')).trim())&&!(await p.locator('.feel').count())));ok('keine Fehler (Gefühl)',!pe(a).length,pe(a).join());await a.done()},
async figur(){const[a,p]=await start([L.it('goblet_squat','a',2,'8',20),L.it('plank','b',1,'30 Sek')]);await p.click('[data-action=start]');ok('Vorschaubild sofort',await p.isVisible('.wo-fig .m3d-poster'));await p.waitForSelector('.wo-fig canvas');
await p.evaluate(()=>{document.querySelector('.wo-fig canvas').dataset.t='1'});await p.click('[data-action=set-done]');ok('gleiche Figur nach dem Satz',await p.locator('.wo-fig canvas[data-t]').count()===1);await p.waitForTimeout(600);await shot(p,'figur');
await p.click('[data-action=rest-skip]');await p.click('.wo-fig');ok('Antippen öffnet die Übung',await p.isVisible('.modal .steps'));await p.click('[data-action=close]');await p.click('[data-action=wo-next]');ok('neue Übung, neue Figur',await L.bis(async()=>await p.locator('.wo-fig canvas').count()===1&&!(await p.locator('canvas[data-t]').count())));
await p.click('[data-tab=plan]');await p.click('[data-tab=workout]');await p.waitForSelector('.wo-fig canvas');ok('nach Tabwechsel wieder da',true);ok('keine Fehler (Figur)',!pe(a).length,pe(a).join());await a.done()},
async ohne3d(){const st=L.st();const a=await L.open({state:st}),p=a.page;await a.c.route('**/models/*',r=>r.abort());await p.click('[data-tab=workout]');await p.click('[data-action=start]');await p.waitForSelector('.wo-ex .ex-imgs img',{timeout:10000});await p.click('[data-action=set-done]');ok('ohne Modell: Fotos',await p.locator('.wo-ex .ex-imgs').count()===1&&!(await p.locator('.wo-fig').count()));await a.done()},
// Der Plan ist da, bevor extras.js geladen ist: Tippen darf dann nicht ins Leere gehen
async frueh(){const a=await L.open({state:L.st()}),p=a.page;let frei;const offen=new Promise(r=>{frei=r});await a.c.route('**/js/extras.js',async r=>{await offen;await r.continue()});
const neu=async()=>{await p.goto('about:blank');await p.goto(a.url,{waitUntil:'commit'});await p.waitForSelector('.day')};
await neu();await p.click('[data-tab=balance]');ok('Reiter wartet auf den Rest',(await p.textContent('#title'))==='Wochenplan');frei();ok('Reiter öffnet sich dann von selbst',await L.bis(async()=>await p.getAttribute('[data-tab=balance]','aria-current')==='page'));
await neu();await p.click('[data-action=start]');ok('Training startet nach frühem Tippen',await L.bis(()=>p.isVisible('[data-action=set-done]')));ok('keine Fehler (früh)',!pe(a).length,pe(a).join());await a.done()},
async zeit(){const[a,p]=await start([L.it('leg_ext','x',3,'12',30),L.it('back_squat','a',4,'8',60),L.it('bench_press','b',4,'8',50),L.it('db_curl','y',3,'12',10),L.it('bb_row','c',4,'8',50),L.it('plank','d',3,'30 Sek')]);
await p.click('[data-action=start]');await p.click('[data-action=short]');ok('Zeiten zur Wahl',await p.locator('.short-list button').count()>=3,await p.innerText('.modal'));await shot(p,'zeit1');
const t=await p.innerText('.short-list button >> nth=1');ok('Grundübungen zuerst',/kniebeuge/i.test(t)&&!/Beinstrecker/i.test(t),t);await p.click('.short-list button >> nth=1');
let s=await S(p);ok('Plan bleibt, nur heute gekürzt',s.days[L.tk].items[1].sets===4&&s.days[L.tk].short.sets.x===0);ok('springt zur ersten wichtigen Übung',/kniebeuge/i.test(await p.innerText('.wo-ex h2')),await p.innerText('.wo-ex h2'));await shot(p,'zeit2');
await p.click('[data-tab=plan]');ok('Hinweis im Plan',/Heute kurz/.test(await p.innerText('#view')));await shot(p,'zeit3');await p.click('[data-tab=workout]');
for(let i=0;i<40&&!(await p.isVisible('.done-n'));i++){await p.click('[data-action=set-done]');if(await p.isVisible('[data-action=rest-skip]'))await p.click('[data-action=rest-skip]')}
s=await S(p);const n=Object.values(s.days[L.tk].short.sets).reduce((x,y)=>x+y,0);ok('kurzes Training läuft durch',s.log.length===n&&!s.log.some(l=>l.uid==='x'),s.log.length+' '+n);
await p.click('[data-action=go]');ok('Tag erledigt',/Erledigt/.test(await p.innerText('#view')));await p.click('[data-action=short-off]');ok('alles trainieren',(await S(p)).days[L.tk].short===undefined&&/Angefangen/.test(await p.innerText('#view')));
await p.evaluate(()=>{const k='fitnessapp.v1',s=JSON.parse(localStorage.getItem(k));s.log=[];localStorage.setItem(k,JSON.stringify(s))});await p.reload();await p.waitForTimeout(400);await p.click(`[data-action=day-more][data-day=${L.tk}]`);ok('auch im Menü „Mehr“',await p.isVisible('.modal [data-action=adapt]'));await p.evaluate(()=>{const k='fitnessapp.v1',s=JSON.parse(localStorage.getItem(k));for(const d of Object.values(s.days))if(d.items.length)d.short={date:'2026-01-01',sets:{x:0}};localStorage.setItem(k,JSON.stringify(s))});await p.reload();await p.waitForTimeout(400);ok('morgen wieder alles',!/Heute kurz/.test(await p.innerText('#view')));
ok('keine Fehler (Zeit)',!pe(a).length,pe(a).join());await a.done()}};
(async()=>{const only=process.argv[2];await L.alle(T,Object.keys(T).filter(k=>!only||k===only),(k,e)=>{bad++;console.log('FAIL',k,e.message.slice(0,500))});console.log(bad?bad+' FEHLER':'ALLES OK');process.exit(bad?1:0)})()

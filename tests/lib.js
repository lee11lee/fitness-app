// Die Tests laufen immer an einem Mittwoch ab 12 Uhr: Vergangene Tage sind zugeklappt, und kurz nach Mitternacht zählt in der App noch der Vortag
const SHIFT=(()=>{const n=new Date(),w=new Date(n);w.setDate(n.getDate()+(3-n.getDay()+7)%7);w.setHours(12,0,0,0);return w-n})(),shift=ms=>{const D=Date;globalThis.Date=class extends D{constructor(...a){super(...(a.length?a:[D.now()+ms]))}static now(){return D.now()+ms}}};shift(SHIFT);
const {chromium,devices}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
exports.serve=(port=0)=>new Promise(r=>{const s=http.createServer((q,a)=>{let p=decodeURIComponent(q.url.split('?')[0]).replace(/^\/fitness-app/,'');if(p.endsWith('/'))p+='index.html';if(s.delay)return setTimeout(go,s.delay);go();function go(){fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){a.writeHead(404);return a.end()}a.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream'});a.end(b)})}});s.listen(port,()=>r(s))});
exports.open=async(o={})=>{const s=o.server||await exports.serve();const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 14'],...(o.scale?{}:{deviceScaleFactor:1}),serviceWorkers:o.sw?'allow':'block',locale:'de-DE',...(o.ctx||{})});
await c.addInitScript(shift,SHIFT);c.setDefaultTimeout(60000);const errs=[];const page=await c.newPage();page.on('pageerror',e=>errs.push('PE '+e.message.slice(0,200)));page.on('console',m=>{if(m.type()==='error')errs.push('C '+m.text().slice(0,200))});page.on('dialog',d=>{(page.dialogs||=[]).push(d.message());d.accept()});
// Kurze Hinweise verschwinden nach 2 s, ihr Text bleibt hier stehen
await page.addInitScript(()=>new MutationObserver(l=>{for(const m of l)for(const n of m.addedNodes)if(n.className==='toast')window.lastToast=n.textContent}).observe(document,{childList:true,subtree:true}));
if(!o.net)await c.route(u=>!u.hostname.includes('localhost'),r=>r.abort());
if(o.state)await page.addInitScript(st=>{if(!localStorage.getItem('fitnessapp.v1'))localStorage.setItem('fitnessapp.v1',JSON.stringify(st))},o.state);
const url=`http://localhost:${s.address().port}/fitness-app/`;await page.goto(url+(o.hash||''));
// Erst weiter, wenn auch extras.js geladen ist: Ein früherer Tipp wirkt erst danach (das prüft kurz.js, Fall „frueh“), und ein langsamer Rechner läse vorher den alten Stand
await page.evaluate(()=>import('./js/ui/actions.js').then(m=>m.actions.whenReady));await page.waitForTimeout(500);return{b,c,page,errs,s,url,done:async()=>{await b.close();s.close()}}};
// Geführter Teil mit Vorschaubild statt 3D-Figur, für Fälle, die nur Ton und Ablauf prüfen: Ohne Grafikkarte rechnet der Prozessor die Figur, und bei GitHub blieb für den Ton oft zu wenig Zeit
exports.ohne3d=a=>a.c.route('**/js/flow3d.js',r=>r.abort());
// Dasselbe für die Figur im Training und auf der Übungsseite: vor dem Start des Trainings aufrufen, dann bleibt das Vorschaubild
exports.ohneFigur=a=>a.c.route('**/js/muscle3d.js',r=>r.abort());
// Klappt in der Balance alles unter „Genauer ansehen“ auf, denn innerText liest nur Sichtbares
exports.aufklappen=async p=>{await p.waitForSelector('.bal-more');await p.evaluate(()=>document.querySelectorAll('.bal-more details').forEach(d=>{d.open=true}))};
// Startet die Testfälle einer Datei, höchstens drei gleichzeitig: Jeder öffnet einen eigenen Browser, alle auf einmal überlasten den Rechner. Mit TEIL=2/4 nur jeder vierte Fall, siehe alle.js
exports.alle=async(T,namen,fehler)=>{const[teil,von]=(process.env.TEIL||'1/1').split('/').map(Number),q=[...namen].filter((_,i)=>i%von===teil-1);await Promise.all([1,2,3].map(async()=>{for(let k;(k=q.shift());)await T[k]().catch(e=>fehler(k,e))}))};
// Wartet, bis eine Bedingung stimmt, höchstens 15 s (oder max). Statt fester Wartezeiten, denn die Rechner bei GitHub sind mal schnell, mal sehr langsam
exports.bis=async(f,max=15000)=>{for(const t=Date.now();;){try{if(await f())return true}catch{}if(Date.now()-t>max)return false;await new Promise(r=>setTimeout(r,50))}};
const it=(exId,uid,sets=3,reps='10',weight=0)=>({uid,exId,sets,reps,weight,rest:90,note:''});
exports.heute=(d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`)(new Date());exports.it=it;const wd=['mo','di','mi','do','fr','sa','so'];exports.tk=wd[(new Date().getDay()+6)%7];
exports.st=(o={})=>{const days={};for(const k of wd)days[k]={title:'Ruhetag',items:[]};days[exports.tk]={title:'Ganzkörper',items:[it('goblet_squat','a',2,'8-10',22.5),it('plank','b',2,'30 Sek'),it('db_row','c',2,'10 pro Seite',18)]};return{days,custom:[],favs:['pullup','plank'],videos:{},log:[],...o}};

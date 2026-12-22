// Service Worker: Offline, langsames Netz, Neuladen ohne Netz, fremde Caches
const L=require('./lib');(async()=>{let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,c?'':x)};
const a=await L.open({state:L.st(),sw:true}),p=a.page;await p.evaluate(async()=>{await caches.open('portafilter-v1');await navigator.serviceWorker.ready});await p.waitForTimeout(1500);await p.reload();await p.waitForTimeout(800);
ok('fremder Cache bleibt',(await p.evaluate(()=>caches.keys())).includes('portafilter-v1'));
a.s.delay=9000;let t=Date.now();await p.reload();await p.waitForSelector('.day',{timeout:20000});const dt=Date.now()-t;ok('schlechtes Netz: Start in '+dt+' ms',dt<6500);a.s.delay=0;
await a.c.setOffline(true);await p.waitForTimeout(300);await p.click('.gear.refresh');await p.waitForTimeout(700);ok('Neuladen ohne Netz: Hinweis',/Kein Internet/i.test(await p.innerText('.toast')));await p.reload();await p.waitForTimeout(800);ok('Offline weiter nutzbar',await p.isVisible('.day'));
await a.c.setOffline(false);await p.waitForTimeout(300);await p.click('.gear.refresh');await p.waitForURL(/\?v=/,{timeout:15000});await p.waitForSelector('.day');const k=await p.evaluate(()=>caches.keys());ok('Neuladen mit Netz',k.includes('portafilter-v1'),k.join());ok('keine Fehler',!a.errs.filter(e=>/^PE/.test(e)).length);await a.done();process.exit(bad?1:0)})()

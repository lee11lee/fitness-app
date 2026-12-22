// Sprechtempo der Gemini-Stimme: Einstellung, Abspieltempo, kein neuer Abruf, Pieptöne normal schnell
const L=require('./lib');let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,c?'':x)};
const S=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('fitnessapp.v1')));
(async()=>{const a=await L.open({state:L.st({settings:{geminiKey:'test',bgTimer:false,welcomed:true}}),net:true}),p=a.page;let calls=0;
const pcm=Buffer.alloc(24000*2*2);for(let i=0;i<48000;i++)pcm.writeInt16LE(Math.round(8000*Math.sin(i/20)),i*2); // 2 s Ton
await a.c.route(u=>!u.hostname.includes('localhost'),r=>{if(!/tts/.test(r.request().url()+r.request().postData()))return r.abort();calls++;return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({audio:{mimeType:'audio/l16;rate=24000',data:pcm.toString('base64')}})})});
await p.evaluate(()=>{window.plays=[];const o=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){const x={t:performance.now()};plays.push(x);this.addEventListener('playing',()=>{x.t=performance.now();x.rate=this.playbackRate;x.pitch=this.preservesPitch},{once:true});this.addEventListener('ended',()=>{x.ms=performance.now()-x.t},{once:true});return o.call(this)}});
const last=()=>p.evaluate(()=>new Promise(r=>{const t=Date.now(),i=setInterval(()=>{const x=plays.at(-1);if(x?.ms||Date.now()-t>6000){clearInterval(i);r(x||{})}},50)}));
await p.click('[data-action=settings]');ok('Standard: Normal',await p.inputValue('#s-rate')==='1');
await p.click('[data-action=test-voice]');await p.waitForTimeout(800);let x=await last();ok('normal schnell',x.rate===1&&x.ms>1700,JSON.stringify(x));
await p.selectOption('#s-rate','2');await p.waitForTimeout(800);x=await last();ok('2× spielt sofort vor, Tonhöhe bleibt',x.rate===2&&x.pitch&&x.ms<1500,JSON.stringify(x));
ok('kein neuer Abruf',calls===1,calls);ok('gespeichert',(await S(p)).settings.speechRate===2);
if(process.env.SHOTS){await p.locator('#s-rate').scrollIntoViewIfNeeded();await p.screenshot({path:process.env.SHOTS+'/tempo.png'})}
await p.evaluate(()=>import('./js/audio.js').then(m=>m.beep()));await p.waitForTimeout(100);x=await last();ok('Piepton bleibt normal',x.rate===1,JSON.stringify(x));
await p.evaluate(()=>import('./js/audio.js').then(m=>m.speak('Satz 2, 8 Wiederholungen.')));x=await last();ok('Ansage danach wieder 2×',x.rate===2,JSON.stringify(x));
await p.reload();await p.waitForTimeout(500);await p.click('[data-action=settings]');ok('nach Neustart noch da',await p.inputValue('#s-rate')==='2');
await p.evaluate(()=>{const k='fitnessapp.v1',s=JSON.parse(localStorage.getItem(k));s.settings.speechRate='quatsch';localStorage.setItem(k,JSON.stringify(s))});await p.reload();await p.waitForTimeout(500);await p.click('[data-action=settings]');ok('kaputter Wert: Normal',await p.inputValue('#s-rate')==='1');
const e=a.errs.filter(e=>/^PE|Content Security/.test(e)&&!/Access is denied/.test(e));ok('keine Fehler',!e.length,e.join());
await a.done();console.log(bad?bad+' FEHLER':'ALLES OK');process.exit(bad?1:0)})();

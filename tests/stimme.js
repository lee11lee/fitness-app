// Gemini-Stimme: Sprechtempo (Einstellung, kein neuer Abruf, Pieptöne normal schnell) und Ansagen im Voraus
const L=require('./lib');let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,c?'':x)};
const S=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('fitnessapp.v1')));
const tempo=async()=>{const a=await L.open({state:L.st({settings:{geminiKey:'test',bgTimer:false,welcomed:true}}),net:true}),p=a.page;let calls=0;
const pcm=Buffer.alloc(24000*2*2);for(let i=0;i<48000;i++)pcm.writeInt16LE(Math.round(8000*Math.sin(i/20)),i*2); // 2 s Ton
await a.c.route(u=>!u.hostname.includes('localhost'),r=>{if(!/tts/.test(r.request().url()+r.request().postData()))return r.abort();calls++;return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({audio:{mimeType:'audio/l16;rate=24000',data:pcm.toString('base64')}})})});
await p.evaluate(()=>{window.plays=[];const o=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){const x={t:performance.now()};plays.push(x);this.addEventListener('playing',()=>{x.t=performance.now();x.rate=this.playbackRate;x.pitch=this.preservesPitch},{once:true});this.addEventListener('ended',()=>{x.ms=performance.now()-x.t},{once:true});return o.call(this)}});
// Wartet auf das Ende des nächsten Tons, den last() noch nicht gemeldet hat
let seen=0;const last=async()=>{const[x,n]=await p.evaluate(n=>new Promise(r=>{const t=Date.now(),i=setInterval(()=>{const x=plays.length>n&&plays.at(-1);if(x?.ms||Date.now()-t>15000){clearInterval(i);r([x||{},plays.length])}},50)}),seen);seen=n;return x};
await p.click('[data-action=settings]');ok('Standard: Normal',await p.inputValue('#s-rate')==='1');
await p.click('[data-action=test-voice]');let x=await last();ok('normal schnell',x.rate===1&&x.ms>1700,JSON.stringify(x));
await p.selectOption('#s-rate','2');x=await last();ok('2× spielt sofort vor, Tonhöhe bleibt',x.rate===2&&x.pitch&&x.ms<1900,JSON.stringify(x));
ok('kein neuer Abruf',calls===1,calls);ok('gespeichert',(await S(p)).settings.speechRate===2);
if(process.env.SHOTS){await p.locator('#s-rate').scrollIntoViewIfNeeded();await p.screenshot({path:process.env.SHOTS+'/tempo.png'})}
await p.evaluate(()=>import('./js/audio.js').then(m=>m.beep()));x=await last();ok('Piepton bleibt normal',x.rate===1,JSON.stringify(x));
await p.evaluate(()=>import('./js/audio.js').then(m=>m.speak('Satz 2, 8 Wiederholungen.')));x=await last();ok('Ansage danach wieder 2×',x.rate===2,JSON.stringify(x));
await p.reload();await p.waitForTimeout(500);await p.click('[data-action=settings]');ok('nach Neustart noch da',await p.inputValue('#s-rate')==='2');
await p.evaluate(()=>{const k='fitnessapp.v1',s=JSON.parse(localStorage.getItem(k));s.settings.speechRate='quatsch';localStorage.setItem(k,JSON.stringify(s))});await p.reload();await p.waitForTimeout(500);await p.click('[data-action=settings]');ok('kaputter Wert: Normal',await p.inputValue('#s-rate')==='1');
const e=a.errs.filter(e=>/^PE|Content Security/.test(e)&&!/Access is denied/.test(e));ok('keine Fehler',!e.length,e.join());
await a.done()};
// Ansagen sind fertig, bevor sie gebraucht werden, und keine wird doppelt angefragt
const until=async f=>{for(let i=0;i<150&&!f();i++)await new Promise(r=>setTimeout(r,100))};
const voraus=async()=>{const st=L.st({settings:{geminiKey:'test',bgTimer:false,audioIntro:true,welcomed:true}});st.days[L.tk].items=[L.it('goblet_squat','a',1,'8',20),L.it('db_row','c',2,'10',18)];
const a=await L.open({state:st,net:true}),p=a.page,asked=[],data=Buffer.alloc(4800,1).toString('base64');
await a.c.route(u=>!u.hostname.includes('localhost'),async r=>{const b=r.request().postData()||'';if(!/tts/.test(r.request().url()+b))return r.abort();asked.push(JSON.parse(b).input?.[0].content[0].text.split('### TRANSCRIPT\n').pop());await new Promise(f=>setTimeout(f,300));return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({audio:{mimeType:'audio/l16;rate=24000',data}})}).catch(()=>{})});
await p.click('[data-tab=workout]');await until(()=>asked.length);ok('erste Ansage schon vor dem Start',asked.length===1&&/^Jetzt: .*20 Kilo/.test(asked[0]),JSON.stringify(asked));
await p.click(`[data-action=start][data-day=${L.tk}]`);await until(()=>asked.includes('Training geschafft. Stark!'));await p.waitForTimeout(600);const jetzt=asked.filter(t=>/^Jetzt/.test(t));ok('je Übung eine Fassung, nichts doppelt',jetzt.length===2&&new Set(asked).size===asked.length,JSON.stringify(asked));
await p.click('[data-action=set-done]');await p.waitForTimeout(600);await p.click('[data-action=rest-skip]');await p.waitForTimeout(600);
await p.fill('#wo-weight','22');await p.click('[data-action=set-done]');await p.waitForTimeout(600);let k=asked.length;await p.click('[data-action=rest-skip]');await p.waitForTimeout(500);ok('nach der Pause kein Warten auf Gemini',asked.length===k,JSON.stringify(asked.slice(k)));
ok('nie doppelt',new Set(asked).size===asked.length,JSON.stringify(asked));const e=a.errs.filter(e=>/^PE|Content Security/.test(e)&&!/Access is denied/.test(e));ok('keine Fehler (voraus)',!e.length,e.join());await a.done()};
(async()=>{for(const f of [tempo,voraus])await f().catch(e=>{bad++;console.log('FAIL',e.message.slice(0,500))});console.log(bad?bad+' FEHLER':'ALLES OK');process.exit(bad?1:0)})();

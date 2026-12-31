#!/usr/bin/env node
/* يمشي في الواجهة الفعلية كما يمشي الطفل: مسار ← خطوة «أقرأ الحروف» ← نشاط «أتعرّف وأختار» ←
   ينقر «استمع» على البطاقة، ثم «التالي»، ويسجّل لكل بطاقة: النص المعروض والملف الذي شغّله المشغّل.
   mode=off بلا راية، mode=on مع ?audioAlts=1. لا يعدّل أي ملف. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const mode = process.argv[2] || 'off';
const onlyTrack = process.argv[3] || '';
const maxItems = +(process.argv[4] || 28);
const port = 8899, cdp = 9338;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:process.cwd(),stdio:'ignore'});
const url = `http://127.0.0.1:${port}/beit-al-kalimat/index.html` + (mode==='on' ? '?audioAlts=1' : '');
const ch = spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--mute-audio','--autoplay-policy=no-user-gesture-required',`--remote-debugging-port=${cdp}`,url],{stdio:'ignore'});
const kill = () => { try{ch.kill('SIGKILL')}catch(e){} try{srv.kill('SIGKILL')}catch(e){} };
process.on('exit', kill);
let t=null; for(let i=0;i<60&&!t;i++){ await sleep(250); try{ const l=await(await fetch(`http://127.0.0.1:${cdp}/json/list`)).json(); t=l.find(x=>x.type==='page'&&x.url.includes('beit-al-kalimat')); }catch(e){} }
if(!t){ console.error('no target'); process.exit(1); }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
let id=0; const pend=new Map(); ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
const send=(m,q={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:q}))});
const ev=async expr=>{const r=await send('Runtime.evaluate',{returnByValue:true,expression:expr,awaitPromise:true});return r.result&&r.result.result&&r.result.result.value;};
await send('Runtime.enable'); await sleep(2500);

/* أدوات داخل الصفحة: اعتراض الصوت + نقر زر بالاسم */
await ev(`(()=>{ if(window.__hooked) return 'ok'; window.__hooked=1;
  window.__blob={}; window.__last=null;
  const of=window.fetch;
  window.fetch=function(u,o){const url=String(u); return of.call(window,u,o).then(r=>{const ob=r.blob.bind(r);
    try{r.blob=function(){return ob().then(b=>{try{b.__url=url}catch(e){};return b})}}catch(e){};return r})};
  const coc=window.URL.createObjectURL.bind(window.URL);
  window.URL.createObjectURL=function(b){const u=coc(b); if(b&&b.__url) window.__blob[u]=b.__url; return u};
  const OA=window.Audio;
  window.Audio=function(src){const a=new OA(src); a.__src=String(src); a.__st='created'; window.__last=a;
    a.addEventListener('playing',()=>{a.__st='playing'});
    a.addEventListener('error',()=>{a.__st='error'});
    const p=a.play.bind(a); a.play=function(){const pr=p(); if(pr&&pr.catch) pr.catch(e=>{a.__st='rejected:'+(e&&e.name)}); return pr};
    return a};
  return 'ok'})()`);

const clickText = async (re, sel='button,.rung,.card,.tile') => ev(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
  const b=[...document.querySelectorAll('${sel}')].filter(vis).find(x=>new RegExp(${JSON.stringify(re)}).test(x.textContent||''));
  if(!b) return 'no'; b.click(); return 'ok'})()`);

const results = [];
const tracks = [{rung:'مسار الفتحة', name:'fatha'}, {rung:'مسار الكسرة', name:'kasra'}, {rung:'مسار الضمة', name:'damma'}];
for (const tr of tracks.filter(x => !onlyTrack || x.name === onlyTrack)){
  await ev(`location.reload()`); await sleep(2200);
  await ev(`(()=>{ if(window.__hooked) return; })()`);
  await ev(`(()=>{ if(window.__hooked) return 'x'; window.__hooked=1; })()`);
  /* إعادة الحقن بعد إعادة التحميل */
  await ev(`(()=>{ window.__blob={}; window.__last=null;
    const of=window.fetch;
    window.fetch=function(u,o){const url=String(u); return of.call(window,u,o).then(r=>{const ob=r.blob.bind(r);
      try{r.blob=function(){return ob().then(b=>{try{b.__url=url}catch(e){};return b})}}catch(e){};return r})};
    const coc=window.URL.createObjectURL.bind(window.URL);
    window.URL.createObjectURL=function(b){const u=coc(b); if(b&&b.__url) window.__blob[u]=b.__url; return u};
    const OA=window.Audio;
    window.Audio=function(src){const a=new OA(src); a.__src=String(src); a.__st='created'; window.__last=a;
      a.addEventListener('playing',()=>{a.__st='playing'});
      a.addEventListener('error',()=>{a.__st='error'});
      const p=a.play.bind(a); a.play=function(){const pr=p(); if(pr&&pr.catch) pr.catch(e=>{a.__st='rejected:'+(e&&e.name)}); return pr};
      return a};
    return 'ok'})()`);
  const r1 = await clickText(tr.rung, '.rung'); await sleep(900);
  const r2 = await clickText('أقرأ الحروف', 'button,.card,.tile'); await sleep(900);
  const r3 = await clickText('أتعرّف وأختار', 'button,.card,.tile'); await sleep(1200);
  let count = 0;
  const seen = new Set();
  for (let i=0;i<maxItems;i++){
    const card = await ev(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
      const c=[...document.querySelectorAll('.card')].filter(vis)[0];
      const t=c?(c.textContent||'').trim().slice(0,6):'';
      const b=[...document.querySelectorAll('button')].filter(vis).find(x=>/^\\s*استمع\\s*$/.test(x.textContent||''));
      if(!b) return JSON.stringify({card:t,listen:false});
      window.__last=null; b.click();
      return JSON.stringify({card:t,listen:true})})()`);
    const c = JSON.parse(card);
    if (!c.listen) break;
    await sleep(260);
    const played = await ev(`(()=>{const a=window.__last; if(!a) return JSON.stringify({file:null});
      return JSON.stringify({file: window.__blob[a.__src]||a.__src, state:a.__st, dur: isFinite(a.duration)?Math.round(a.duration*1000)/1000:null, ready:a.readyState})})()`);
    const pl = JSON.parse(played);
    results.push({ track: tr.name, i, shown: c.card, file: pl.file, state: pl.state, dur: pl.dur, ready: pl.ready });
    count++;
    const nxt = await clickText('التالي', 'button'); if (nxt === 'no') break;
    await sleep(380);
  }
  console.error(`track ${tr.name}: rung=${r1} step=${r2} act=${r3} items=${count}`);
}
kill();
fs.writeFileSync(`/tmp/ui-walk-${mode}${onlyTrack?'-'+onlyTrack:''}.json`, JSON.stringify({ mode, total: results.length, results }, null, 1));
const byTrack = results.reduce((m,r)=>{ m[r.track]=(m[r.track]||0)+1; return m; },{});
const bad = results.filter(r=>!r.file);
console.log(JSON.stringify({ mode, total: results.length, byTrack, missingFile: bad.length }, null, 1));

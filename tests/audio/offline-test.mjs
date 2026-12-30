#!/usr/bin/env node
/* اختبار التشغيل دون إنترنت: يفتح التطبيق متصلًا حتى يكتمل الجلب المسبق ويسجّل عامل الخدمة،
   ثم يقطع الشبكة ويعيد التحميل وينقر أزرار «استمع» ويتحقق أن الصوت يُشغَّل من الكاش. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const port = 8899, cdpPort = 9335;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python3', ['-m','http.server',String(port),'--bind','127.0.0.1'], { cwd: process.cwd(), stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new','--no-sandbox','--disable-gpu','--mute-audio',
  '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${cdpPort}`,
  `http://127.0.0.1:${port}/index.html`], { stdio: 'ignore' });
const killAll = () => { try{chrome.kill('SIGKILL');}catch(e){} try{srv.kill('SIGKILL');}catch(e){} };
process.on('exit', killAll);
let t=null;
for (let i=0;i<60&&!t;i++){ await sleep(250); try{ const l=await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json(); t=l.find(x=>x.type==='page'&&x.url.includes('127.0.0.1')); }catch(e){} }
if(!t){ console.error('no target'); process.exit(1); }
const ws=new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
let id=0; const pend=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
const send=(method,params={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const evalIn = async (expr, awaitPromise=false) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise });
  return r.result && r.result.result && r.result.result.value;
};
await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable');
await sleep(1000);
/* ٠) الصفحة الجذرية تسجّل عامل الخدمة (script.js) — انتظر التحكم */
for (let i=0;i<20;i++){ const c = await evalIn("!!(navigator.serviceWorker && navigator.serviceWorker.controller)"); if (c) break; await sleep(500); }
await send('Page.navigate', { url: `http://127.0.0.1:${port}/beit-al-kalimat/index.html` });
await sleep(1500);
/* ١) متصل: انتظر العامل والجلب المسبق */
const online = await evalIn(`(async()=>{
  await new Promise(r=>setTimeout(r,5000));
  const reg = navigator.serviceWorker && navigator.serviceWorker.controller ? 'controlled' : 'no-controller';
  const cacheNames = await caches.keys();
  let audioCached = 0;
  for (const n of cacheNames){ const c = await caches.open(n); const ks = await c.keys();
    audioCached += ks.filter(k => /\\.mp3$/.test(k.url) && k.url.includes('/beit-al-kalimat/')).length; }
  return JSON.stringify({ reg, cacheNames, audioCached });
})()`, true);
/* ٢) اقطع الشبكة وأعد التحميل */
await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
await send('Page.reload', { ignoreCache: false });
await sleep(4000);
const offline = await evalIn(`(async()=>{
  const out = { ready: document.readyState, hasApp: typeof playApproved === 'function', clicks: [] };
  if (!out.hasApp) return JSON.stringify(out);
  const ids = ['1-1','7-2','13-22'];
  for (const id of ids){
    const btn = (typeof mkListen === 'function') ? mkListen(id,'off-'+id) : null;
    if (!btn) { out.clicks.push({ id, btn:false }); continue; }
    document.body.appendChild(btn);
    const rec = { id, state: 'none' };
    const OA = window.Audio; let last = null;
    window.Audio = function(src){ const a = new OA(src); last = a; a.__s='created';
      a.addEventListener('playing',()=>{a.__s='playing';}); a.addEventListener('error',()=>{a.__s='error';});
      const p = a.play.bind(a); a.play = function(){ const pr = p(); if(pr&&pr.catch) pr.catch(e=>{a.__s='rejected:'+(e&&e.name);}); return pr; };
      return a; };
    btn.click();
    const t0 = Date.now();
    while (last === null && Date.now()-t0 < 800) await new Promise(r=>setTimeout(r,20));
    if (last){ const t1 = Date.now();
      while (!['playing','error'].includes(last.__s) && !String(last.__s).startsWith('rejected') && Date.now()-t1 < 1500) await new Promise(r=>setTimeout(r,20));
      rec.state = last.__s; rec.ready = last.readyState; rec.dur = isFinite(last.duration)?Math.round(last.duration*1000)/1000:null; }
    window.Audio = OA; btn.remove();
    out.clicks.push(rec);
  }
  return JSON.stringify(out);
})()`, true);
killAll();
const res = { online: JSON.parse(online || '{}'), offline: JSON.parse(offline || '{}') };
fs.writeFileSync('/tmp/offline-result.json', JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));

#!/usr/bin/env node
/* يفتح التطبيق في Chrome حقيقي ويقرأ من داخله: خطواته، عناصره، ومفاتيح خريطة الأصوات.
   يكشف العناصر التي لا مفتاح لها (زر استمع غائب) والمفاتيح التي لا عنصر لها. */
import { spawn } from 'node:child_process';
const port = 8899, cdpPort = 9334;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python3', ['-m','http.server',String(port),'--bind','127.0.0.1'], { cwd: process.cwd(), stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new','--no-sandbox','--disable-gpu','--mute-audio',
  `--remote-debugging-port=${cdpPort}`, `http://127.0.0.1:${port}/beit-al-kalimat/index.html`], { stdio: 'ignore' });
const killAll = () => { try{chrome.kill('SIGKILL');}catch(e){} try{srv.kill('SIGKILL');}catch(e){} };
process.on('exit', killAll);
let t = null;
for (let i=0;i<60 && !t;i++){ await sleep(250); try{ const l = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json(); t = l.find(x=>x.type==='page'&&x.url.includes('beit-al-kalimat')); }catch(e){} }
if (!t){ console.error('no target'); process.exit(1); }
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res,rej)=>{ ws.onopen=res; ws.onerror=rej; });
let id=0; const pend=new Map();
ws.onmessage = ev => { const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);} };
const send=(method,params={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
await send('Runtime.enable');
await sleep(2500);
const expr = `(()=>{
  const S = (typeof STEPS!=='undefined'?STEPS:[]);
  const A = window.BK_AUDIO||{};
  const keys = Object.keys(A);
  const steps = S.map(s=>({n:s.n, track:s.track, items:(s.ids||[]).length,
     missing:(s.ids||[]).filter(k=>!A[k])}));
  const used = new Set(); S.forEach(s=>(s.ids||[]).forEach(k=>used.add(k)));
  const unusedKeys = keys.filter(k=>!used.has(k));
  const texts = S.map(s=>({n:s.n, track:s.track, sample:(s.items||[]).slice(0,3)}));
  return JSON.stringify({steps:steps.length, totalItems:steps.reduce((a,b)=>a+b.items,0),
    missingTotal:steps.reduce((a,b)=>a+b.missing.length,0), steps, unusedKeys:unusedKeys.slice(0,20), unusedCount:unusedKeys.length, texts});
})()`;
const r = await send('Runtime.evaluate',{expression:expr,returnByValue:true});
killAll();
const v = r.result && r.result.result && r.result.result.value;
import("node:fs").then(fs=>{fs.writeFileSync("/tmp/probe-map.json", v || JSON.stringify(r)); console.log("written");});

#!/usr/bin/env node
/* يشغّل click-harness.html في Chrome حقيقي عبر CDP بزمن حقيقي (لا ساعة افتراضية)،
   وينتظر النتيجة، ويطبع ملخصًا ويكتب JSON. لا يعدّل أي ملف في التطبيق. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const mode = process.argv[2] || 'off';
const port = 8899, cdpPort = 9333;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: process.cwd(), stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu',
  '--autoplay-policy=no-user-gesture-required', '--mute-audio', `--remote-debugging-port=${cdpPort}`,
  `http://127.0.0.1:${port}/tests/audio/click-harness.html?mode=${mode}`], { stdio: 'ignore' });
const killAll = () => { try { chrome.kill('SIGKILL'); } catch(e){} try { srv.kill('SIGKILL'); } catch(e){} };
process.on('exit', killAll);

let target = null;
for (let i = 0; i < 60 && !target; i++) {
  await sleep(250);
  try { const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
        target = list.find(t => t.type === 'page' && t.url.includes('click-harness')); } catch(e){}
}
if (!target) { console.error('no CDP target'); killAll(); process.exit(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params={}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable');

let out = null;
const deadline = Date.now() + 240000;
while (Date.now() < deadline) {
  await sleep(1000);
  const r = await send('Runtime.evaluate', { expression: "document.getElementById('out').textContent", returnByValue: true });
  const txt = r.result && r.result.result && r.result.result.value;
  if (txt && txt.trim().startsWith('{') && !txt.includes('RUNNING')) { try { out = JSON.parse(txt); } catch(e){} if (out) break; }
}
killAll();
if (!out) { console.error('no result'); process.exit(1); }
fs.writeFileSync(`/tmp/click-${mode}.json`, JSON.stringify(out));
const s = out.sampleRows || [];
console.log(JSON.stringify({ mode: out.mode, total: out.total, altKeys: out.altKeys, bad: out.bad,
  readyA: out.readyA, sample: out.sample, played: out.played, active: out.active }));
for (const r of s) console.log(`  ${r.id}\t${r.state}\tt=${r.t}\tdur=${r.dur}\t${r.file}`);
if (out.badRows && out.badRows.length) console.log('BAD', JSON.stringify(out.badRows));
process.exit(out.bad ? 1 : 0);

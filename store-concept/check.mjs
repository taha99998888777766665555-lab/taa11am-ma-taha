/* فحص سلوكي في متصفح حقيقي للمتجر + لقطات.
   الاستخدام: node store-concept/check.mjs */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 8153, CDP = 9353, PAGE = "/store-concept/index.html";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".mjs": "application/javascript; charset=utf-8", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml" };
const VIEWS = [{ n: "board", w: 1366, h: 900 }, { n: "tablet", w: 1024, h: 900 }, { n: "phone", w: 844, h: 390 }];

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const file = path.join(ROOT, url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("nf"); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(file).pipe(res);
});

async function main() {
  await new Promise(r => server.listen(PORT, "127.0.0.1", r));
  const profile = "/tmp/store-check-" + Date.now();
  const chrome = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + CDP, "--user-data-dir=" + profile, "--no-first-run", "about:blank"], { stdio: "ignore" });
  let target = null;
  for (let i = 0; i < 60 && !target; i++) {
    await new Promise(r => setTimeout(r, 250));
    try { const l = await (await fetch("http://127.0.0.1:" + CDP + "/json/list")).json(); target = l.find(t => t.type === "page"); } catch (e) {}
  }
  if (!target) { console.log("NO_TARGET"); process.exit(1); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const errors = [];
  const send = (m, p = {}) => new Promise((res) => { const mid = ++id; pending.set(mid, { res }); ws.send(JSON.stringify({ id: mid, method: m, params: p })); });
  ws.addEventListener("message", ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id).res(m.result); pending.delete(m.id); }
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(JSON.stringify(m.params.args.map(a => a.value)));
  });
  await new Promise(r => ws.addEventListener("open", r));
  await send("Runtime.enable"); await send("Page.enable");
  const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); return r && r.result ? r.result.value : undefined; };
  const go = async (url) => { await send("Page.navigate", { url }); await new Promise(r => setTimeout(r, 800)); };

  await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await go("http://127.0.0.1:" + PORT + PAGE);
  await ev(`localStorage.removeItem('taa_store_concept_demo')`);
  await go("http://127.0.0.1:" + PORT + PAGE);

  const out = {};
  out.wallets = await ev(`Array.from(document.querySelectorAll('#wallets .wallet')).map(w => w.textContent.replace(/\\s+/g,' ').trim())`);
  out.tabs = await ev(`Array.from(document.querySelectorAll('#tabs button')).map(b => b.textContent)`);
  out.clothesCards = await ev(`document.querySelectorAll('#grid .card').length`);

  /* الشراء بالجهد */
  const effortBefore = await ev(`JSON.parse(localStorage.getItem('taa_store_concept_demo')||'{}').wallets?.effort ?? 120`);
  await ev(`document.querySelector('#grid button[data-act="buy"]').click()`);
  await new Promise(r => setTimeout(r, 200));
  out.effortAfterBuy = await ev(`JSON.parse(localStorage.getItem('taa_store_concept_demo')).wallets.effort`);
  out.effortBefore = effortBefore;
  out.ownedAfterBuy = await ev(`JSON.parse(localStorage.getItem('taa_store_concept_demo')).owned.length`);

  /* التعيين يغيّر المعاينة */
  const beforeSvg = await ev(`document.getElementById('charStage').innerHTML`);
  await ev(`document.querySelector('#grid button[data-act="equip"]').click()`);
  await new Promise(r => setTimeout(r, 200));
  out.equippedKeys = await ev(`Object.keys(JSON.parse(localStorage.getItem('taa_store_concept_demo')).equipped)`);
  const afterSvg = await ev(`document.getElementById('charStage').innerHTML`);
  out.previewChanged = afterSvg !== beforeSvg;
  out.torsoColorBefore = (beforeSvg.match(/rx="18" fill="(#[0-9a-fA-F]{6})"/) || [])[1] || null;
  out.torsoColorAfter = (afterSvg.match(/rx="18" fill="(#[0-9a-fA-F]{6})"/) || [])[1] || null;

  /* الشارات: لا زر شراء */
  await ev(`Array.from(document.querySelectorAll('#tabs button')).find(b => b.textContent.includes('شارات')).click()`);
  await new Promise(r => setTimeout(r, 200));
  out.badgeCards = await ev(`document.querySelectorAll('#grid .card').length`);
  out.badgeButtonsDisabled = await ev(`Array.from(document.querySelectorAll('#grid .card button')).every(b => b.disabled)`);
  out.badgeBuyButtons = await ev(`document.querySelectorAll('#grid button[data-act="buy"]').length`);

  /* تعيين خلفية للغرفة ثم معاينة */
  await ev(`Array.from(document.querySelectorAll('#tabs button')).find(b => b.textContent.includes('تزيين')).click()`);
  await new Promise(r => setTimeout(r, 200));
  out.roomCards = await ev(`document.querySelectorAll('#grid .card').length`);

  const shot = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(ROOT, "store-concept", "shot-board.png"), Buffer.from(shot.data, "base64"));

  for (const v of VIEWS.slice(1)) {
    await send("Emulation.setDeviceMetricsOverride", { width: v.w, height: v.h, deviceScaleFactor: 1, mobile: false });
    await go("http://127.0.0.1:" + PORT + PAGE);
    out[v.n + "HScroll"] = await ev(`document.documentElement.scrollWidth > window.innerWidth + 1`);
    out[v.n + "MinTap"] = await ev(`Math.min.apply(null, Array.from(document.querySelectorAll('button')).filter(b => b.offsetParent !== null).map(b => b.getBoundingClientRect().height))`);
    const s2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(ROOT, "store-concept", "shot-" + v.n + ".png"), Buffer.from(s2.data, "base64"));
  }
  out.consoleErrors = errors;
  console.log(JSON.stringify(out, null, 1));
  ws.close(); chrome.kill("SIGKILL"); server.close();
  fs.rmSync(profile, { recursive: true, force: true });
}
main().catch(e => { console.log("ERR " + e.message); process.exit(1); });

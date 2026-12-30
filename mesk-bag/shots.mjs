/* لقطات وفحص تخطيط لنموذج حقيبة مسك على ثلاثة مقاسات.
   الاستخدام: node mesk-bag/shots.mjs
   لا يلمس بيانات المتصفح: ملف تعريف مؤقت. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 8141, CDP = 9341, PAGE = "/mesk-bag/index.html";
const VIEWS = [
  { name: "phone-landscape", width: 844, height: 390 },
  { name: "tablet", width: 1024, height: 768 },
  { name: "board", width: 1366, height: 768 }
];
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const file = path.join(ROOT, url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("nf"); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(file).pipe(res);
});

async function main() {
  await new Promise(r => server.listen(PORT, "127.0.0.1", r));
  const profile = "/tmp/mesk-shots-" + Date.now();
  const chrome = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + CDP, "--user-data-dir=" + profile, "--no-first-run", "about:blank"], { stdio: "ignore" });

  let target = null;
  for (let i = 0; i < 60 && !target; i++) {
    await new Promise(r => setTimeout(r, 250));
    try { const list = await (await fetch("http://127.0.0.1:" + CDP + "/json/list")).json(); target = list.find(t => t.type === "page"); } catch (e) {}
  }
  if (!target) { console.log("NO_TARGET"); process.exit(1); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  const send = (method, params = {}) => new Promise((resolve, reject) => { const mid = ++id; pending.set(mid, { resolve, reject }); ws.send(JSON.stringify({ id: mid, method, params })); });
  const errors = [];
  ws.addEventListener("message", ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id).resolve(m.result); pending.delete(m.id); }
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(JSON.stringify(m.params.args.map(a => a.value)));
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text + " " + (m.params.exceptionDetails.exception || {}).description);
  });
  await new Promise(r => ws.addEventListener("open", r));
  await send("Runtime.enable"); await send("Page.enable");

  const evaluate = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    return r && r.result ? r.result.value : undefined;
  };

  const out = [];
  for (const v of VIEWS) {
    await send("Emulation.setDeviceMetricsOverride", { width: v.width, height: v.height, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: "http://127.0.0.1:" + PORT + PAGE });
    await new Promise(r => setTimeout(r, 900));
    const info = await evaluate(`(() => {
      const g = document.getElementById('grid');
      return {
        cards: document.querySelectorAll('#grid .card').length,
        tabs: document.querySelectorAll('#tabs button').length,
        coins: document.querySelectorAll('#coins .coin').length,
        hScroll: document.documentElement.scrollWidth > window.innerWidth + 1,
        docW: document.documentElement.scrollWidth, winW: window.innerWidth,
        font: getComputedStyle(document.querySelector('h1')).fontFamily,
        minTap: Math.min.apply(null, Array.from(document.querySelectorAll('nav.tabs button, button.act')).map(b => b.getBoundingClientRect().height)),
        title: document.title
      };
    })()`);
    const shot = await send("Page.captureScreenshot", { format: "png" });
    const file = path.join(ROOT, "mesk-bag", "shot-" + v.name + ".png");
    fs.writeFileSync(file, Buffer.from(shot.data, "base64"));
    out.push({ view: v.name, size: v.width + "x" + v.height, ...info, file });
  }

  /* تنقّل بين كل التبويبات في مقاس اللوح للتأكد من عدم كسر التخطيط */
  await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: "http://127.0.0.1:" + PORT + PAGE });
  await new Promise(r => setTimeout(r, 700));
  const tabsReport = [];
  const tabCount = await evaluate("document.querySelectorAll('#tabs button').length");
  for (let i = 0; i < tabCount; i++) {
    await evaluate(`document.querySelectorAll('#tabs button')[${i}].click()`);
    await new Promise(r => setTimeout(r, 120));
    tabsReport.push(await evaluate(`(() => {
      const b = document.querySelectorAll('#tabs button')[${i}];
      return { tab: b.textContent, cards: document.querySelectorAll('#grid .card').length, timeline: document.querySelectorAll('#grid .timeline li').length, hScroll: document.documentElement.scrollWidth > window.innerWidth + 1 };
    })()`));
  }
  const backup = await evaluate(`(() => { const b = document.getElementById('btnBackup'); return !!b && b.getBoundingClientRect().height >= 44; })()`);

  console.log(JSON.stringify({ views: out, tabs: tabsReport, backupButtonTapOk: backup, consoleErrors: errors }, null, 1));
  ws.close(); chrome.kill("SIGKILL"); server.close();
  fs.rmSync(profile, { recursive: true, force: true });
}
main().catch(e => { console.log("ERR " + e.message); process.exit(1); });

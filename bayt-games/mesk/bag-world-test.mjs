/* فحص وصل هندسة الحقيبة بعالم مسك: يتأكد أن العالم ما زال يعمل، وأن window.__bagGeom
   محمّل وفاحصه الذاتي ناجح، على ٣٩٠ و١٢٨٠، مع لقطة لكل مقاس.
   الاستخدام: node bayt-games/mesk/bag-world-test.mjs
   قراءة فقط: لا يلمس حفظ الطفل (يمرر ?manual ويمسح مفتاح الحفظ قبل الفحص). */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 8153, CDP = 9353, PAGE = "/bayt-games/mesk/index.html?debug=1&manual=1";
const VIEWS = [
  { name: "w390-debug", width: 390, height: 844, page: "/bayt-games/mesk/index.html?debug=1&manual=1" },
  { name: "w1280-debug", width: 1280, height: 800, page: "/bayt-games/mesk/index.html?debug=1&manual=1" },
  { name: "w390-student", width: 390, height: 844, page: "/bayt-games/mesk/index.html?manual=1" },
  { name: "w1280-student", width: 1280, height: 800, page: "/bayt-games/mesk/index.html?manual=1" },
];
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".mjs": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".json": "application/json", ".mp3": "audio/mpeg", ".ogg": "audio/ogg" };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const file = path.join(ROOT, url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("nf"); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(file).pipe(res);
});

async function main() {
  await new Promise((r) => server.listen(PORT, "127.0.0.1", r));
  const profile = "/tmp/mesk-world-" + Date.now();
  const chrome = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + CDP, "--user-data-dir=" + profile, "--no-first-run", "about:blank"], { stdio: "ignore" });
  let target = null;
  for (let i = 0; i < 60 && !target; i++) {
    await new Promise((r) => setTimeout(r, 250));
    try { const list = await (await fetch("http://127.0.0.1:" + CDP + "/json/list")).json(); target = list.find((t) => t.type === "page"); } catch (e) {}
  }
  if (!target) { console.log("NO_TARGET"); process.exit(1); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const errors = [];
  const send = (m, p = {}) => new Promise((res, rej) => { const mid = ++id; pending.set(mid, { res, rej }); ws.send(JSON.stringify({ id: mid, method: m, params: p })); });
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id).res(m.result); pending.delete(m.id); }
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(JSON.stringify(m.params.args.map((a) => a.value)));
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text + " " + ((m.params.exceptionDetails.exception || {}).description || ""));
  });
  await new Promise((r) => ws.addEventListener("open", r));
  await send("Runtime.enable"); await send("Page.enable");
  const evaluate = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r && r.exceptionDetails) return { __err: r.exceptionDetails.text };
    return r && r.result ? r.result.value : undefined;
  };
  const out = [];
  for (const v of VIEWS) {
    await send("Emulation.setDeviceMetricsOverride", { width: v.width, height: v.height, deviceScaleFactor: 1, mobile: v.width < 500 });
    await send("Page.navigate", { url: "http://127.0.0.1:" + PORT + (v.page || PAGE) });
    await new Promise((r) => setTimeout(r, 3500));
    const info = await evaluate(`(() => ({
      ready: !!window.__ready,
      bagGeom: !!window.__bagGeom,
      bagGeomErr: window.__bagGeomErr || null,
      checks: (window.__bagGeomChecks || []).length,
      checksPassed: (window.__bagGeomChecks || []).filter(c => c.ok).length,
      mouth: window.__bagGeomMouth || null,
      worldRig: !!window.__bagRig,
      teacher: window.__T || null,
      hScroll: document.documentElement.scrollWidth > window.innerWidth + 1,
      studentView: !!window.__studentView,
      stageRect: (() => { const r = document.getElementById('stage').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.top)]; })(),
      toolsStrip: (() => { const t = document.getElementById('mesk-tools'); return t ? Math.round(t.getBoundingClientRect().height) : null; })()
    }))()`);
    const s = await send("Page.captureScreenshot", { format: "png" });
    const file = "/downloads/bagworld-" + v.name + ".png";
    fs.writeFileSync(file, Buffer.from(s.data, "base64"));
    out.push({ view: v.name, size: v.width + "x" + v.height, ...info, shot: file });
  }
  console.log(JSON.stringify({ views: out, consoleErrors: errors.slice(0, 8) }, null, 1));
  ws.close(); chrome.kill("SIGKILL"); server.close();
}
main().catch((e) => { console.log("ERR " + e.message); process.exit(1); });

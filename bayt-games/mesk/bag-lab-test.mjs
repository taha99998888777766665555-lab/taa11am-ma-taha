/* اختبار مختبر حقيبة مسك: يفحص الهندسة المقيسة على ٣٩٠ و١٢٨٠، ويأخذ لقطات.
   الاستخدام: node bayt-games/mesk/bag-lab-test.mjs
   لا يلمس بيانات المتصفح: ملف تعريف مؤقت. لا شبكة: خادم محلي فقط. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 8152, CDP = 9352, PAGE = "/bayt-games/mesk/bag-lab.html";
const VIEWS = [
  { name: "w390", width: 390, height: 844 },
  { name: "w1280", width: 1280, height: 800 },
];
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".mjs": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".json": "application/json" };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const file = path.join(ROOT, url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("nf"); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(file).pipe(res);
});

async function main() {
  await new Promise((r) => server.listen(PORT, "127.0.0.1", r));
  const profile = "/tmp/mesk-baglab-" + Date.now();
  const chrome = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + CDP, "--user-data-dir=" + profile, "--no-first-run", "about:blank"], { stdio: "ignore" });

  let target = null;
  for (let i = 0; i < 60 && !target; i++) {
    await new Promise((r) => setTimeout(r, 250));
    try { const list = await (await fetch("http://127.0.0.1:" + CDP + "/json/list")).json(); target = list.find((t) => t.type === "page"); } catch (e) {}
  }
  if (!target) { console.log("NO_TARGET"); process.exit(1); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const errors = [];
  const send = (method, params = {}) => new Promise((resolve, reject) => { const mid = ++id; pending.set(mid, { resolve, reject }); ws.send(JSON.stringify({ id: mid, method, params })); });
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id).resolve(m.result); pending.delete(m.id); }
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(JSON.stringify(m.params.args.map((a) => a.value)));
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text + " " + ((m.params.exceptionDetails.exception || {}).description || ""));
  });
  await new Promise((r) => ws.addEventListener("open", r));
  await send("Runtime.enable"); await send("Page.enable");

  const evaluate = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r && r.exceptionDetails) throw new Error(r.exceptionDetails.text + " " + ((r.exceptionDetails.exception || {}).description || ""));
    return r && r.result ? r.result.value : undefined;
  };
  const shot = async (name) => {
    const s = await send("Page.captureScreenshot", { format: "png" });
    const file = path.join("/downloads", "baglab-" + name + ".png");
    fs.writeFileSync(file, Buffer.from(s.data, "base64"));
    return file;
  };

  const report = { views: [], checks: null, consoleErrors: errors };
  for (const v of VIEWS) {
    await send("Emulation.setDeviceMetricsOverride", { width: v.width, height: v.height, deviceScaleFactor: 1, mobile: v.width < 500 });
    await send("Page.navigate", { url: "http://127.0.0.1:" + PORT + PAGE });
    await new Promise((r) => setTimeout(r, 1200));
    const ready = await evaluate("!!window.__bagLab");
    const base = await evaluate(`(() => {
      const L = window.__bagLab;
      return {
        ready: !!L,
        checksTotal: L ? L.checks.length : 0,
        checksPassed: L ? L.checks.filter(c => c.ok).length : 0,
        hScroll: document.documentElement.scrollWidth > window.innerWidth + 1,
        docW: document.documentElement.scrollWidth, winW: window.innerWidth,
        minTap: Math.min.apply(null, Array.from(document.querySelectorAll('button')).map(b => b.getBoundingClientRect().height)),
        state: L ? L.state : null,
        facts: document.getElementById('facts').textContent.replace(/\\s+/g, ' ').trim()
      };
    })()`);
    // الحالات الثلاث للسحب، محسوبة من الهندسة نفسها
    const drops = await evaluate(`(() => {
      const L = window.__bagLab, g = L.geo, m = g.mouth.bbox;
      const zip = g.zipLine.line[1], cx = (m[0] + m[2]) / 2;
      return {
        over: L.dropAt(cx, m[1] - 12),
        inside: L.dropAt(cx, (zip + m[3]) / 2),
        reject: L.dropAt(m[0] - 80, m[1] - 80),
        slots: L.rig.slots().length,
        capacity: L.rig.interior().capacity
      };
    })()`);
    // 1) مفتوحة نظيفة  2) المفصلات  3) صناديق التصادم  4) قناع الحجب  5) سحب فعلي إلى الداخل  6) حمل بيد واحدة
    const shots = [];
    await evaluate(`window.__bagLab.setState('open')`);
    await new Promise((r) => setTimeout(r, 200));
    shots.push(await shot(v.name + "-open"));
    await evaluate(`document.getElementById('bHinge').click()`);
    await new Promise((r) => setTimeout(r, 150));
    shots.push(await shot(v.name + "-hinges"));
    await evaluate(`document.getElementById('bHinge').click(); document.getElementById('bBox').click()`);
    await new Promise((r) => setTimeout(r, 150));
    shots.push(await shot(v.name + "-collision"));
    await evaluate(`document.getElementById('bBox').click(); document.getElementById('bMask').click()`);
    await new Promise((r) => setTimeout(r, 150));
    shots.push(await shot(v.name + "-mask"));
    const dropResult = await evaluate(`(async () => {
      document.getElementById('bMask').click();
      const L = window.__bagLab, m = L.geo.mouth.bbox, zip = L.geo.zipLine.line[1];
      const target = L.clientPoint((m[0] + m[2]) / 2, (zip + m[3]) / 2);
      const d = document.getElementById('drag'), r = d.getBoundingClientRect();
      const opts = (x, y) => ({ clientX: x, clientY: y, pointerId: 7, bubbles: true, isPrimary: true });
      d.dispatchEvent(new PointerEvent('pointerdown', opts(r.left + 20, r.top + 20)));
      d.dispatchEvent(new PointerEvent('pointermove', opts(target.x, target.y)));
      const tag = document.getElementById('dropTag').textContent;
      d.dispatchEvent(new PointerEvent('pointerup', opts(target.x, target.y)));
      await new Promise(res => setTimeout(res, 120));
      return { tag, items: L.items, state: L.state };
    })()`);
    await new Promise((r) => setTimeout(r, 200));
    shots.push(await shot(v.name + "-drop-inside"));
    await evaluate(`(() => { document.getElementById('bBig').click(); })()`);
    await new Promise((r) => setTimeout(r, 200));
    shots.push(await shot(v.name + "-big-item-masked"));
    await evaluate(`(() => { document.getElementById('bBig').click(); document.getElementById('bBack').click(); })()`);
    await new Promise((r) => setTimeout(r, 200));
    shots.push(await shot(v.name + "-carry"));
    report.views.push({ view: v.name, size: v.width + "x" + v.height, ready, ...base, drops, dropResult, shots });
  }
  report.checks = await evaluate(`window.__bagLab ? window.__bagLab.checks.filter(c => !c.ok).map(c => c.id) : ['no-lab']`);
  console.log(JSON.stringify(report, null, 1));
  ws.close(); chrome.kill("SIGKILL"); server.close();
  fs.rmSync(profile, { recursive: true, force: true });
}
main().catch((e) => { console.log("ERR " + e.message); process.exit(1); });

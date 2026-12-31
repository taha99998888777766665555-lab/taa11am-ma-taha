/* فحص سلوكي لصفحة الإتقان والاعتماد — ٣٩٠ و١٢٨٠ مع لقطات.
   التشغيل: node cert-log/mastery-check.mjs */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 8172, CDP = 9372, PAGE = "/cert-log/mastery.html";
const VIEWS = [{ name: "w390", width: 390, height: 844 }, { name: "w1280", width: 1280, height: 800 }];
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".mjs": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const file = path.join(ROOT, url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("nf"); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(file).pipe(res);
});

async function main() {
  await new Promise((r) => server.listen(PORT, "127.0.0.1", r));
  const profile = "/tmp/cert-mastery-" + Date.now();
  const chrome = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + CDP, "--user-data-dir=" + profile, "--no-first-run", "about:blank"], { stdio: "ignore" });
  let target = null;
  for (let i = 0; i < 60 && !target; i++) {
    await new Promise((r) => setTimeout(r, 250));
    try { const list = await (await fetch("http://127.0.0.1:" + CDP + "/json/list")).json(); target = list.find((t) => t.type === "page"); } catch (e) {}
  }
  if (!target) { console.log("NO_TARGET"); process.exit(1); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const errors = [];
  const send = (m, p = {}) => new Promise((res) => { const mid = ++id; pending.set(mid, { res }); ws.send(JSON.stringify({ id: mid, method: m, params: p })); });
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
    if (r && r.exceptionDetails) return { __err: r.exceptionDetails.text + " " + ((r.exceptionDetails.exception || {}).description || "") };
    return r && r.result ? r.result.value : undefined;
  };
  const shot = async (n) => { const s = await send("Page.captureScreenshot", { format: "png" }); const f = "/downloads/certmastery-" + n + ".png"; fs.writeFileSync(f, Buffer.from(s.data, "base64")); return f; };

  const report = { views: [], consoleErrors: errors };
  for (const v of VIEWS) {
    await send("Emulation.setDeviceMetricsOverride", { width: v.width, height: v.height, deviceScaleFactor: 1, mobile: v.width < 500 });
    await send("Page.navigate", { url: "http://127.0.0.1:" + PORT + PAGE });
    await new Promise((r) => setTimeout(r, 900));
    await evaluate("localStorage.clear()");
    await send("Page.navigate", { url: "http://127.0.0.1:" + PORT + PAGE });
    await new Promise((r) => setTimeout(r, 900));

    const res = await evaluate(`(async () => {
      const G = window.__certGate, out = {};
      out.hScroll = document.documentElement.scrollWidth > window.innerWidth + 1;
      out.minTap = Math.min.apply(null, Array.from(document.querySelectorAll('button')).map(b => Math.round(b.getBoundingClientRect().height)));

      // لا استحقاق قبل الإتقان
      const early = G.gate.request({ cert_type: 'letters', student: { id: 'stu_demo_001', name: 'سارة الخيالية' }, records: [], name_mode: 'named' });
      out.early = { ok: early.ok, reason: early.reason };

      // ثلاث جلسات ٤/٥ ثم طلب آلي
      document.querySelector('[data-session="four"]').click();
      document.querySelector('[data-session="four"]').click();
      document.querySelector('[data-session="four"]').click();
      out.masteryTag = document.getElementById('mastery').textContent.trim();
      document.getElementById('bRequest').click();
      out.afterRequest = { issued: G.log.list().length, pending: G.gate.pending().length, msg: document.getElementById('msg').textContent };

      // اعتماد المعلم
      const btn = document.querySelector('[data-approve]');
      out.hasApproveButton = !!btn;
      btn.click();
      const issued = G.log.list();
      out.afterApprove = { issued: issued.length, approvedBy: issued[0] && issued[0].approved_by, name: issued[0] && issued[0].child_name, mode: issued[0] && issued[0].name_mode, issuedBy: issued[0] && issued[0].issued_by };

      // إصدار بلا اسم مباشرة من المعلم
      document.getElementById('fType').value = 'numbers';
      document.getElementById('fMode').value = 'anonymous';
      document.getElementById('bTeacherIssue').click();
      const all = G.log.list();
      const anon = all.filter(c => c.name_mode === 'anonymous')[0] || null;
      out.anonymous = anon ? { child_name: anon.child_name, mode: anon.name_mode, approved_by: anon.approved_by, cardHasName: document.getElementById('certBody').textContent.includes('سارة الخيالية') } : null;
      out.total = all.length;
      return out;
    })()`);
    await new Promise((r) => setTimeout(r, 250));
    const s1 = await shot(v.name);
    report.views.push({ view: v.name, size: v.width + "x" + v.height, ...res, shot: s1 });
  }
  console.log(JSON.stringify(report, null, 1));
  ws.close(); chrome.kill("SIGKILL"); server.close();
}
main().catch((e) => { console.log("ERR " + e.message); process.exit(1); });

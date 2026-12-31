/* فحص واجهة دور المعلم — ٣٩٠ و١٢٨٠ مع لقطات.
   التشغيل: node cert-log/teacher-check.mjs */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 8182, CDP = 9382, PAGE = "/cert-log/teacher.html";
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
  const profile = "/tmp/cert-teacher-" + Date.now();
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
  const shot = async (n) => { const s = await send("Page.captureScreenshot", { format: "png" }); const f = "/downloads/certteacher-" + n + ".png"; fs.writeFileSync(f, Buffer.from(s.data, "base64")); return f; };

  const report = { views: [], consoleErrors: errors };
  for (const v of VIEWS) {
    await send("Emulation.setDeviceMetricsOverride", { width: v.width, height: v.height, deviceScaleFactor: 1, mobile: v.width < 500 });
    await send("Page.navigate", { url: "http://127.0.0.1:" + PORT + PAGE });
    await new Promise((r) => setTimeout(r, 600));
    await evaluate("localStorage.clear()");
    await send("Page.navigate", { url: "http://127.0.0.1:" + PORT + PAGE });
    await new Promise((r) => setTimeout(r, 800));

    const res = await evaluate(`(async () => {
      const T = window.__teacher, out = {};
      out.hScroll = document.documentElement.scrollWidth > window.innerWidth + 1;
      out.minTap = Math.min.apply(null, Array.from(document.querySelectorAll('button')).map(b => Math.round(b.getBoundingClientRect().height)));

      document.getElementById('bSeed').click();
      out.seeded = { pending: T.pending().length, cards: document.querySelectorAll('[data-req]').length, tables: document.querySelectorAll('[data-req] table').length };

      // اعتماد بلا اسم معلم مرفوض
      const nameBox = document.getElementById('fTeacher');
      const keep = nameBox.value; nameBox.value = '';
      document.querySelector('[data-approve]').click();
      out.noTeacher = { issued: T.log.list().length, msg: document.getElementById('msg').textContent };
      nameBox.value = keep;

      // اعتماد باسم المعلم
      document.querySelector('[data-approve]').click();
      const issued = T.log.list();
      out.approved = { issued: issued.length, by: issued[0] && issued[0].approved_by, mode: issued[0] && issued[0].name_mode, pending: T.pending().length };

      // رفض بلا سبب مرفوض، ثم بسبب
      const rejBtn = document.querySelector('[data-reject]');
      rejBtn.click();
      out.rejectNoReason = { status: (T.gate.allRequests().filter(r => r.status === 'pending') || []).length, msg: document.getElementById('msg').textContent };
      const rejId = rejBtn.dataset.reject;
      document.querySelector('[data-reason="' + rejId + '"]').value = 'يحتاج جلسة رابعة';
      rejBtn.click();
      out.rejectWithReason = T.gate.allRequests().filter(r => r.status === 'rejected').map(r => ({ id: r.id, reason: r.rejected_reason }));

      // عرض شهادة ثم تسجيل طبعة
      document.querySelector('[data-view]').click();
      out.previewShown = !!document.querySelector('#preview .cert');
      document.querySelector('[data-print]').click();
      out.printCount = (T.log.list()[0] || {}).print_count;

      // إلغاء بلا سبب مرفوض ثم بسبب
      const revBtn = document.querySelector('[data-revoke]');
      revBtn.click();
      out.revokeNoReason = (T.log.list()[0] || {}).revoked;
      document.querySelector('[data-revoke-reason]').value = 'خطأ إداري في النوع';
      revBtn.click();
      out.revoked = (T.log.list()[0] || {}).revoked;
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

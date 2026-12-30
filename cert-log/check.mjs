/* فحص سلوكي في متصفح حقيقي لسجل الشهادات وربطه بحقيبة مسك.
   الاستخدام: node cert-log/check.mjs */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 8147, CDP = 9347;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".mjs": "application/javascript; charset=utf-8", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml" };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const file = path.join(ROOT, url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("nf"); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(file).pipe(res);
});

async function main() {
  await new Promise(r => server.listen(PORT, "127.0.0.1", r));
  const profile = "/tmp/cert-check-" + Date.now();
  const chrome = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + CDP, "--user-data-dir=" + profile, "--no-first-run", "about:blank"], { stdio: "ignore" });
  let target = null;
  for (let i = 0; i < 60 && !target; i++) {
    await new Promise(r => setTimeout(r, 250));
    try { const l = await (await fetch("http://127.0.0.1:" + CDP + "/json/list")).json(); target = l.find(t => t.type === "page"); } catch (e) {}
  }
  if (!target) { console.log("NO_TARGET"); process.exit(1); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const errors = [];
  const send = (m, p = {}) => new Promise((res, rej) => { const mid = ++id; pending.set(mid, { res, rej }); ws.send(JSON.stringify({ id: mid, method: m, params: p })); });
  ws.addEventListener("message", ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id).res(m.result); pending.delete(m.id); }
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(JSON.stringify(m.params.args.map(a => a.value)));
  });
  await new Promise(r => ws.addEventListener("open", r));
  await send("Runtime.enable"); await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });

  const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); return r && r.result ? r.result.value : undefined; };
  const go = async (url, wait = 700) => { await send("Page.navigate", { url }); await new Promise(r => setTimeout(r, wait)); };

  const out = {};

  await go("http://127.0.0.1:" + PORT + "/cert-log/index.html");
  await ev(`localStorage.removeItem('taa_cert_log_demo')`);
  await go("http://127.0.0.1:" + PORT + "/cert-log/index.html");
  out.emptyRows = await ev(`document.querySelectorAll('#rows tr').length`);
  await ev(`document.getElementById('btnSeed').click()`);
  await new Promise(r => setTimeout(r, 250));
  out.afterSeed = await ev(`document.querySelectorAll('#rows tr').length`);
  out.firstIssued = await ev(`(() => { const t = document.querySelector('#rows tr'); return t ? t.children[2].textContent.trim().slice(0,60) : null; })()`);
  out.certIdCell = await ev(`(() => { const t = document.querySelector('#rows tr'); return t ? t.children[1].textContent.trim() : null; })()`);
  out.verificationCell = await ev(`(() => { const t = document.querySelector('#rows tr'); return t ? t.children[6].textContent.trim() : null; })()`);
  const idBefore = await ev(`document.querySelector('#rows tr').dataset.id`);

  /* إعادة طباعة مرتين: العدد يرتفع ولا تُضاف شهادة */
  await ev(`document.querySelector('#rows tr button[data-act="print"]').click()`);
  await new Promise(r => setTimeout(r, 200));
  await ev(`document.getElementById('btnClose').click()`);
  await ev(`document.querySelector('#rows tr button[data-act="print"]').click()`);
  await new Promise(r => setTimeout(r, 200));
  out.afterReprints = await ev(`document.querySelectorAll('#rows tr').length`);
  out.printCell = await ev(`document.querySelector('#rows tr').children[5].textContent.trim()`);
  out.issuedUnchanged = await ev(`(() => { const s = JSON.parse(localStorage.getItem('taa_cert_log_demo')); return s.certificates[0].issued_at; })()`);
  out.idStable = await ev(`(() => { const s = JSON.parse(localStorage.getItem('taa_cert_log_demo')); return s.certificates[0].cert_id; })()`) === idBefore;
  out.logActions = await ev(`(() => { const s = JSON.parse(localStorage.getItem('taa_cert_log_demo')); return s.certificates[0].issuance_log.map(e => e.action); })()`);
  out.snapshotFrozen = await ev(`(() => { const s = JSON.parse(localStorage.getItem('taa_cert_log_demo')); const c = s.certificates[0]; return c.condition_snapshot.observed + "/" + c.condition_snapshot.required; })()`);
  out.pendingVisible = await ev(`document.body.textContent.includes('بانتظار قرار المالك')`);
  out.rightsSeparated = await ev(`document.body.textContent.includes('شهادات الحقوق')`);
  out.disclosureOnPage = await ev(`document.body.textContent.includes('غير موقّع')`);
  out.signedFlag = await ev(`(() => { const s = JSON.parse(localStorage.getItem('taa_cert_log_demo')); return s.certificates.every(c => c.signed === false); })()`);
  out.printCss = await ev(`Array.from(document.styleSheets).some(s => { try { return Array.from(s.cssRules).some(r => r.conditionText && r.conditionText.includes('print')); } catch (e) { return false; } })`);
  out.viewOpens = await (async () => { await ev(`document.querySelector('#rows tr button[data-act="view"]').click()`); await new Promise(r => setTimeout(r, 150)); return ev(`document.getElementById('modal').classList.contains('open')`); })();
  await ev(`document.getElementById('btnClose').click()`);

  const shot1 = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(ROOT, "cert-log", "shot-log.png"), Buffer.from(shot1.data, "base64"));

  /* الربط: تبويب شهاداتي في الحقيبة يقرأ السجل */
  await go("http://127.0.0.1:" + PORT + "/mesk-bag/index.html");
  await ev(`Array.from(document.querySelectorAll('#tabs button')).find(b => b.textContent.includes('شهاداتي')).click()`);
  await new Promise(r => setTimeout(r, 250));
  out.bagCertCards = await ev(`document.querySelectorAll('#grid .card').length`);
  out.bagCertTitles = await ev(`Array.from(document.querySelectorAll('#grid .card h3')).map(h => h.textContent).slice(0,6)`);
  out.bagLink = await ev(`!!document.querySelector('#grid a[href*="cert-log"]')`);
  const shot2 = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(ROOT, "cert-log", "shot-bag-certs.png"), Buffer.from(shot2.data, "base64"));

  /* هاتف أفقي */
  await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: false });
  await go("http://127.0.0.1:" + PORT + "/cert-log/index.html");
  out.phoneHScroll = await ev(`document.documentElement.scrollWidth > window.innerWidth + 1`);
  out.phoneMinTap = await ev(`Math.min.apply(null, Array.from(document.querySelectorAll('button')).filter(b => b.offsetParent !== null).map(b => b.getBoundingClientRect().height))`);
  const shot3 = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(ROOT, "cert-log", "shot-phone.png"), Buffer.from(shot3.data, "base64"));

  out.consoleErrors = errors;
  console.log(JSON.stringify(out, null, 1));
  ws.close(); chrome.kill("SIGKILL"); server.close();
  fs.rmSync(profile, { recursive: true, force: true });
}
main().catch(e => { console.log("ERR " + e.message); process.exit(1); });

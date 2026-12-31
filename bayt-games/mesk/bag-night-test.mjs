/* فحص ليلي لحقيبة مسك: الفتح والإغلاق، السحب والإفلات، التصادم، الحفظ والاسترجاع،
   ولا سحب للمكافأة عند الخطأ. ٣٩٠ و١٢٨٠ مع لقطات.
   التشغيل: node bayt-games/mesk/bag-night-test.mjs */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 8162, CDP = 9362, PAGE = "/bayt-games/mesk/bag-night.html";
const VIEWS = [{ name: "w390", width: 390, height: 844 }, { name: "w1280", width: 1280, height: 800 }];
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
  const profile = "/tmp/mesk-night-" + Date.now();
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
  const shot = async (n) => { const s = await send("Page.captureScreenshot", { format: "png" }); const f = "/downloads/bagnight-" + n + ".png"; fs.writeFileSync(f, Buffer.from(s.data, "base64")); return f; };

  const report = { views: [], consoleErrors: errors };
  for (const v of VIEWS) {
    await send("Emulation.setDeviceMetricsOverride", { width: v.width, height: v.height, deviceScaleFactor: 1, mobile: v.width < 500 });
    await send("Page.navigate", { url: "http://127.0.0.1:" + PORT + PAGE });
    await new Promise((r) => setTimeout(r, 1400));
    const res = await evaluate(`(async () => {
      const L = window.__nightLab, R = L.R, out = {};
      out.ready = !!L;
      out.hScroll = document.documentElement.scrollWidth > window.innerWidth + 1;
      out.minTap = Math.min.apply(null, Array.from(document.querySelectorAll('button')).map(b => Math.round(b.getBoundingClientRect().height)));

      // ١) الفتح والإغلاق
      L.setState('open'); const openFrame = (document.querySelector('#stage .layer') || {}).style ? true : false;
      out.open = { state: L.state, frame: window.__nightLab.rig.frameFor('open') };
      L.setState('closed'); out.close = { state: L.state, frame: L.rig.frameFor('closed') };
      L.setState('onBack'); out.onBack = { state: L.state, frame: L.rig.frameFor('onBack') };

      // ٢) التصادم: نقطة بعيدة تُرفض، ونقطة في الفتحة تُقبل
      const m = L.rig.geometry.mouth.bbox, zip = L.rig.geometry.zipLine.line[1];
      out.collision = { far: L.dropAt(m[0] - 200, m[1] - 200).state, inside: L.dropAt((m[0]+m[2])/2, (zip+m[3])/2).state };

      // ٣) المحاولات بالعقد: صحيحة أولى ثم خاطئة بمساعدة — ولا سحب مكافأة
      const click = (id, n = 1) => { for (let i = 0; i < n; i++) document.getElementById(id).click(); };
      click('bFirst', 6);
      const before = R.coins();
      click('bWrongHelp', 10);
      const after = R.coins();
      out.noDeduction = { before, after, held: after.effort >= before.effort && after.mastery >= before.mastery && after.independence >= before.independence };

      // محاولة مخالفة للعقد: تُرفض ولا تصل إلى المكافآت
      const beforeBad = R.coins();
      click('bBad');
      out.contractReject = { rejected: L.sink.stats().rejected, coinsUnchanged: R.coins().effort === beforeBad.effort, msg: document.getElementById('sessionInfo').textContent.includes('آخر رفض') };

      // محاولة تعميم: تُسجّل ولا تدخل الإتقان الأساسي
      const genBefore = R.generalizationAttempts();
      click('bGen');
      out.generalization = { added: R.generalizationAttempts() - genBefore };

      // ٤) الإتقان ثم المنح: ثلاث جلسات متتالية بإجابات أولى صحيحة
      for (const s of ['m1','m2','m3']) { click('bNewSession'); click('bFirst', 5); }
      out.mastery = { eligible: R.evaluateMastery().eligible, grant: R.grant('book', { type: 'mastery' }).ok, coins: R.coins() };

      // ٥) الحقيبة: ملكية ثلاثة عناصر، ثم سعة خانتين فقط
      while (R.coins().effort < 40) R.applyAttempt({ correct: true, helped: false, sessionId: 'buy' });
      const b1 = R.buy('pencil'), b2 = R.buy('ball');
      const owned = R.owned().slice();
      const cap = L.rig.slots().length;
      const p1 = R.putInBag('pencil', cap), p2 = R.putInBag('ball', cap), p3 = R.putInBag('book', cap);
      out.bag = { bought: [b1.ok, b2.ok], owned, capacity: cap, one: p1.ok, two: p2.ok, third: p3, kept: R.owned().length === owned.length };

      // ٦) الحفظ والاسترجاع
      const snap = JSON.stringify({ coins: R.coins(), bag: R.bag(), owned: R.owned() });
      const saveRes = R.save();
      R.applyAttempt({ correct: true, helped: false, sessionId: 'after-save' });
      R.takeFromBag('ball');
      const changed = JSON.stringify({ coins: R.coins(), bag: R.bag(), owned: R.owned() });
      const restoreRes = R.restore();
      const restored = JSON.stringify({ coins: R.coins(), bag: R.bag(), owned: R.owned() });
      out.saveRestore = { save: saveRes.ok, restore: restoreRes.ok, changedDiffers: changed !== snap, restoredMatches: restored === snap };

      // ٧) السحب الفعلي إلى الفتحة
      L.setState('open');
      const target = L.clientPoint((m[0]+m[2])/2, (zip+m[3])/2);
      const itemEl = document.querySelector('.item[data-item="pencil"]');
      const r = itemEl.getBoundingClientRect();
      const opt = (x, y) => ({ clientX: x, clientY: y, bubbles: true, pointerId: 3, isPrimary: true });
      itemEl.dispatchEvent(new PointerEvent('pointerdown', opt(r.left + 10, r.top + 10)));
      document.dispatchEvent(new PointerEvent('pointermove', opt(target.x, target.y)));
      const tagText = document.getElementById('dropTag').textContent;
      document.dispatchEvent(new PointerEvent('pointerup', opt(target.x, target.y)));
      out.dragDrop = { tag: tagText, inBag: L.R.bag().includes('pencil') };
      L.paint(); L.draw();
      return out;
    })()`);
    await new Promise((r) => setTimeout(r, 300));
    const s1 = await shot(v.name + "-open");
    await evaluate(`window.__nightLab.setState('closed')`);
    await new Promise((r) => setTimeout(r, 200));
    const s2 = await shot(v.name + "-closed");
    report.views.push({ view: v.name, size: v.width + "x" + v.height, ...res, shots: [s1, s2] });
  }
  console.log(JSON.stringify(report, null, 1));
  ws.close(); chrome.kill("SIGKILL"); server.close();
}
main().catch((e) => { console.log("ERR " + e.message); process.exit(1); });

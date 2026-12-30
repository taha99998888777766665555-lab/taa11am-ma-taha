/* يشغّل فحص المتصفح الحقيقي: خادم ساكن + Chrome بلا واجهة + قراءة النتيجة عبر CDP.
   الاستخدام: node tests/eventlog-idb/run-browser.mjs
   لا يلمس بيانات المتصفح الشخصية: ملف تعريف مؤقت في /tmp. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PORT = 8137;
const CDP_PORT = 9333;
const PROFILE = "/tmp/eventlog-chrome-" + Date.now();
const PAGE = "/tests/eventlog-idb/browser.html";

const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".mjs": "application/javascript; charset=utf-8", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };

const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split("?")[0]);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end("not found"); return;
    }
    res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(res);
});

function getJSON(url) {
    return fetch(url).then(r => r.json());
}

async function main() {
    await new Promise(r => server.listen(PORT, "127.0.0.1", r));
    const chrome = spawn("google-chrome", [
        "--headless=new", "--no-sandbox", "--disable-gpu",
        "--remote-debugging-port=" + CDP_PORT,
        "--user-data-dir=" + PROFILE,
        "--no-first-run", "--disable-extensions",
        "about:blank"
    ], { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    chrome.stderr.on("data", d => { stderr += d.toString(); });

    let target = null;
    for (let i = 0; i < 60 && !target; i++) {
        await new Promise(r => setTimeout(r, 250));
        try {
            const list = await getJSON("http://127.0.0.1:" + CDP_PORT + "/json/list");
            target = list.find(t => t.type === "page");
        } catch (e) { /* لم يفتح بعد */ }
    }
    if (!target) { console.log("BROWSER_FAILED no page target"); console.log(stderr.slice(-400)); process.exit(1); }

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    let id = 0;
    const pending = new Map();
    const send = (method, params = {}) => new Promise((resolve, reject) => {
        const mid = ++id;
        pending.set(mid, { resolve, reject });
        ws.send(JSON.stringify({ id: mid, method, params }));
    });
    ws.addEventListener("message", ev => {
        const msg = JSON.parse(ev.data);
        if (msg.id && pending.has(msg.id)) { pending.get(msg.id).resolve(msg.result); pending.delete(msg.id); }
    });
    await new Promise(r => ws.addEventListener("open", r));

    const throttle = Number(process.env.THROTTLE || 0);
    if (throttle > 0) {
        await send("Emulation.setCPUThrottlingRate", { rate: throttle });
        console.log("CPU throttle x" + throttle);
    }
    await send("Page.enable");
    await send("Page.navigate", { url: "http://127.0.0.1:" + PORT + PAGE });

    const evaluate = async (expr) => {
        const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
        return r && r.result ? r.result.value : undefined;
    };

    let text = "";
    const deadline = Date.now() + 40000;
    while (Date.now() < deadline) {
        text = await evaluate("(document.getElementById('out')||{}).textContent || ''");
        if (text.includes("ALL PASS") || text.includes("FAILED:") || text.includes("ERROR ")) { break; }
        await new Promise(r => setTimeout(r, 500));
    }

    const ua = await evaluate("navigator.userAgent");
    const shot = await send("Page.captureScreenshot", { format: "png" });
    if (shot && shot.data) { fs.writeFileSync(path.join(ROOT, "tests", "eventlog-idb", "browser-result.png"), Buffer.from(shot.data, "base64")); }

    console.log("BROWSER " + ua);
    console.log("---- page output ----");
    console.log(text.trim());
    console.log("--------------------");

    ws.close();
    chrome.kill("SIGKILL");
    server.close();
    fs.rmSync(PROFILE, { recursive: true, force: true });
    if (!/ALL PASS/.test(text)) process.exitCode = 1;
}

main().catch(e => { console.log("RUNNER_ERROR " + e.message); process.exit(1); });

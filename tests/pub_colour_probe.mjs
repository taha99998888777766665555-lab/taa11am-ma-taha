// إعادة إنتاج بلاغ «فانوس» على النسخة المنشورة: نفتح نشاط التلوين للحرف ا، ونقارن مستطيل الهدف
// (R) بموضع كل حرف حقيقي من الشيبَر (Range على نص بنفس الخط) — قياس مستقل عن حساب الكود.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core';
const ROOT = '/workspace/pub';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
(async () => {
  const out = {};
  await new Promise(r => server.listen(8420, r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage(); await pg.setViewport({ width: 1366, height: 768 });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8420/bayt-games/index.html', { waitUntil: 'load' });
  await pg.waitForFunction('window.__hubReady', { timeout: 30000 });
  // افتح التلوين لحرف الألف حتى تظهر كلمة فانوس (الاختيار عشوائي داخل اللعبة)
  let tries = 0, word = '';
  for (; tries < 40; tries++) {
    await pg.evaluate(() => { __hub.store.set('sound', false); __hub.openGame('colour', 1); });
    await new Promise(r => setTimeout(r, 700));
    word = await pg.evaluate(() => (window.__colour || {}).word || '');
    if (word === 'فانوس') break;
  }
  out.tries = tries + 1; out.word = word;
  if (word !== 'فانوس') { out.note = 'لم تظهر فانوس في المحاولات'; console.log(JSON.stringify(out)); await b.close(); server.close(); return; }
  out.probe = await pg.evaluate(() => {
    const C = window.__colour; const word = C.word, i = C.i, R = C.R;
    // الحقيقة المستقلة: نصوص بنفس الخط، ومستطيل كل حرف عبر Range
    const span = document.createElement('span');
    span.style.cssText = 'position:absolute;left:-9999px;top:0;font:600 260px "Readex Pro";direction:rtl;white-space:pre';
    span.textContent = word; document.body.appendChild(span);
    const node = span.firstChild; const chars = [];
    for (let k = 0; k < word.length; k++) { const r = document.createRange(); r.setStart(node, k); r.setEnd(node, k + 1); const bb = r.getBoundingClientRect(); chars.push({ k, ch: word[k], left: bb.left, right: bb.right, w: bb.width }); }
    const wl = Math.min(...chars.map(c => c.left)), wr = Math.max(...chars.map(c => c.right)), ww = wr - wl || 1;
    // الكانفس: مستطيل الكلمة يبدأ من rx - tw
    const m = document.createElement('canvas').getContext('2d'); m.font = '600 260px "Readex Pro"';
    const tw = m.measureText(word).width;
    const canvasLeft = (450 + tw / 2) - tw, canvasW = tw || 1;
    const norm = x => (x - wl) / ww;
    const normC = x => (x - canvasLeft) / canvasW;
    const rc = normC((R.x1 + R.x2) / 2);
    let best = null, bd = 9;
    for (const c of chars) { const d = Math.abs(norm((c.left + c.right) / 2) - rc); if (d < bd) { bd = d; best = c; } }
    span.remove();
    return { i, R, canvasLeft, tw, chars: chars.map(c => ({ k: c.k, ch: c.ch, norm: +norm((c.left + c.right) / 2).toFixed(3), w: +c.w.toFixed(1) })), rectNorm: +rc.toFixed(3), rectBrackets: best && { k: best.k, ch: best.ch }, parts: (window.__colour_parts || []).map(p => ({ role: p.role, n: p.n, box: p.box })) };
  });
  // هل التلوين فوق الألف يُقبل؟
  out.paint = await pg.evaluate(async () => {
    const cv = document.querySelector('canvas.cl-cv'); const b = cv.getBoundingClientRect(); const sx = (b.width - 10) / 900, sy = (b.height - 10) / 360;
    const parts = window.__colour_parts || []; const body = parts.find(p => p.role === 'body') || parts[0]; if (!body) return { err: 'no parts' };
    const rows = {}; body.pts.forEach(([x, y]) => { if (y % 4 === 0) (rows[y] = rows[y] || []).push(x); });
    const send = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { clientX: b.left + 5 + x * sx, clientY: b.top + 5 + y * sy, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
    for (const y of Object.keys(rows).map(Number).sort((a, b) => a - b)) { const xs = rows[y].sort((a, b) => a - b); send('pointerdown', xs[0], y); send('pointermove', xs[xs.length - 1], y); send('pointerup', xs[xs.length - 1], y); }
    await new Promise(r => setTimeout(r, 300));
    return { coverage: window.__colourCoverage, parts: parts.map(p => ({ role: p.role, box: p.box })) };
  });
  out.errs = errs.slice(0, 3);
  await pg.screenshot({ path: '/tmp/shots/pub_colour.png' });
  console.log(JSON.stringify(out));
  await b.close(); server.close();
})();

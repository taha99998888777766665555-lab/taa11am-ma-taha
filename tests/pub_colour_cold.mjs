// الفرضية: مستطيل الهدف R يُحسب قبل تحميل خط Readex Pro، فيُبنى على مقاييس خط بديل (أول فتح فقط).
// الاختبار: صفحة جديدة تمامًا، تثبيت العشوائية لاختيار «فانوس»، فتح واحد، ثم مقارنة R بموضع الألف الحقيقي.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core';
const ROOT = '/workspace/pub';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
const measure = () => {
  const C = window.__colour, word = C.word, R = C.R;
  const span = document.createElement('span');
  span.style.cssText = 'position:absolute;left:-9999px;top:0;font:600 260px "Readex Pro";direction:rtl;white-space:pre';
  span.textContent = word; document.body.appendChild(span);
  const node = span.firstChild; const chars = [];
  for (let k = 0; k < word.length; k++) { const r = document.createRange(); r.setStart(node, k); r.setEnd(node, k + 1); const bb = r.getBoundingClientRect(); chars.push({ k, ch: word[k], left: bb.left, right: bb.right, w: bb.width }); }
  const wl = Math.min(...chars.map(c => c.left)), wr = Math.max(...chars.map(c => c.right)), ww = wr - wl || 1;
  const m = document.createElement('canvas').getContext('2d'); m.font = '600 260px "Readex Pro"'; const tw = m.measureText(word).width;
  const canvasLeft = (450 + tw / 2) - tw, canvasW = tw || 1;
  const rc = ((R.x1 + R.x2) / 2 - canvasLeft) / canvasW;
  let best = null, bd = 9; for (const c of chars) { const d = Math.abs(((c.left + c.right) / 2 - wl) / ww - rc); if (d < bd) { bd = d; best = c; } }
  span.remove();
  return { word, i: C.i, R, tw: Math.round(tw), rectBrackets: best && { k: best.k, ch: best.ch, dist: +bd.toFixed(3) }, chars: chars.map(c => ({ ch: c.ch, norm: +((c.left + c.right) / 2 - wl).toFixed(0) / ww })) };
};
(async () => {
  const out = {};
  await new Promise(r => server.listen(8421, r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage(); await pg.setViewport({ width: 1366, height: 768 });
  await pg.goto('http://localhost:8421/bayt-games/index.html', { waitUntil: 'load' });
  await pg.waitForFunction('window.__hubReady', { timeout: 30000 });
  out.fontsReadyBefore = await pg.evaluate(() => document.fonts.check('600 260px "Readex Pro"'));
  await pg.evaluate(() => { __hub.store.set('sound', false); const r = Math.random; let k = 0; Math.random = () => (9 + 0.5) / 11; __hub.openGame('colour', 1); Math.random = r; });
  await new Promise(r2 => setTimeout(r2, 900));
  out.cold = await pg.evaluate(measure);
  out.fontsReadyAfter = await pg.evaluate(() => document.fonts.check('600 260px "Readex Pro"'));
  // بعد تحميل الخط: افتح مرة أخرى بنفس الكلمة وقارن
  await pg.evaluate(() => { const r = Math.random; Math.random = () => (9 + 0.5) / 11; __hub.openGame('colour', 1); Math.random = r; });
  await new Promise(r2 => setTimeout(r2, 900));
  out.warm = await pg.evaluate(measure);
  await pg.screenshot({ path: '/tmp/shots/pub_colour_cold.png' });
  console.log(JSON.stringify(out));
  await b.close(); server.close();
})();

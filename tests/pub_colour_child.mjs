// محاكاة تتبّع طفل واقعي (لا تتبّع مثالي): سحبتان عموديتان بتردد بسيط داخل الألف، ثم قياس التغطية والنتيجة.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core';
const ROOT = '/workspace/pub';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
(async () => {
  await new Promise(r => server.listen(8423, r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage(); await pg.setViewport({ width: 1366, height: 768 });
  await pg.goto('http://localhost:8423/bayt-games/index.html', { waitUntil: 'load' });
  await pg.waitForFunction('window.__hubReady', { timeout: 30000 });
  const out = {};
  for (const [label, wobble, passes] of [['straight2', 0, 2], ['wobble6', 6, 2], ['wobble10_1', 10, 1], ['offcentre12', 12, 2]]) {
    out[label] = await pg.evaluate(async ([wobble, passes]) => {
      const r0 = Math.random; Math.random = () => (9 + 0.5) / 11; __hub.store.set('sound', false); __hub.openGame('colour', 1); Math.random = r0;
      await new Promise(r => setTimeout(r, 800));
      const C = window.__colour; const parts = window.__colour_parts || []; const body = parts.find(p => p.role === 'body');
      if (!body) return { err: 'no body' };
      const cv = document.querySelector('canvas.cl-cv'); const bb = cv.getBoundingClientRect(); const sx = (bb.width - 10) / 900, sy = (bb.height - 10) / 360;
      const send = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { clientX: bb.left + 5 + x * sx, clientY: bb.top + 5 + y * sy, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      const xs = body.pts.map(p => p[0]), ys = body.pts.map(p => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2 + wobble, y0 = Math.min(...ys) + 6, y1 = Math.max(...ys) - 6;
      for (let k = 0; k < passes; k++) { send('pointerdown', cx, y0); for (let y = y0; y <= y1; y += 18) send('pointermove', cx + (k ? -8 : 8) * Math.sin(y / 40), y); send('pointerup', cx, y1); }
      await new Promise(r => setTimeout(r, 300));
      return { word: C.word, i: C.i, R: [Math.round(C.R.x1), Math.round(C.R.x2)], bodyBox: body.box, cov: (window.__colourCoverage || []).map(x => +x.toFixed(3)), won: getComputedStyle(document.querySelector('.g-colour .pal')).display === 'none' };
    }, [wobble, passes]);
  }
  await pg.screenshot({ path: '/tmp/shots/pub_colour_child.png' });
  console.log(JSON.stringify(out));
  await b.close(); server.close();
})();

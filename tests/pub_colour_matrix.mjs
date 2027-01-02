// مصفوفة نشاط التلوين على النسخة المنشورة (HEAD العام): كل حرف، كل كلمة مؤهلة، حالتان:
//   rectOk  — مستطيل الهدف يطابق موضع الحرف المطلوب فعليًا (قياس مستقل عبر Range على الشيبَر)
//   passable — تتبّع كامل لحبر الحرف يُقبل (التغطية ≥ العتبة) — أي أن الطفل يستطيع إنهاء النشاط
// التشغيل: node tests/pub_colour_matrix.mjs [من] [إلى]   (فهارس الحروف)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core';
const ROOT = process.env.SERVE_ROOT || '/workspace/pub';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
(async () => {
  const from = +(process.argv[2] || 1), to = +(process.argv[3] || 28);
  await new Promise(r => server.listen(8422, r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage(); await pg.setViewport({ width: 1366, height: 768 });
  const errs = []; pg.on('pageerror', e => errs.push(e.message.slice(0, 120)));
  await pg.goto('http://localhost:8422/index.html', { waitUntil: 'load' });
  await pg.waitForFunction('window.__hubReady', { timeout: 30000 });
  const rows = [];
  for (let id = from; id <= to; id++) {
    const cands = await pg.evaluate(id => { const l = __hub.DATA.letters.find(x => x.id === id); const isT = (ch) => id === 1 ? 'اأإآ'.includes(ch) : ch === l.glyph; const all = l.words.filter(w => [...w.word].some(isT)); const short = all.filter(w => w.word.length <= 5); return { glyph: l.glyph, name: l.name, words: (short.length ? short : all).map(w => w.word) }; }, id);
    if (!cands.words.length) { rows.push({ id, glyph: cands.glyph, note: 'لا كلمة' }); continue; }
    for (let j = 0; j < cands.words.length; j++) {
      const res = await pg.evaluate(async ([id, j, want]) => {
        const open = () => { const r = Math.random; Math.random = () => (j + 0.5) / Math.max(1, (window.__candLen || 1)); __hub.openGame('colour', id); Math.random = r; };
        const l = __hub.DATA.letters.find(x => x.id === id); const isT = ch => id === 1 ? 'اأإآ'.includes(ch) : ch === l.glyph;
        const all = l.words.filter(w => [...w.word].some(isT)); const short = all.filter(w => w.word.length <= 5);
        window.__candLen = (short.length ? short : all).length;
        open(); await new Promise(r => setTimeout(r, 750));
        const C = window.__colour; if (!C) return { err: 'no __colour' };
        const word = C.word, R = C.R;
        // الحقيقة: موضع الحرف المطلوب من الشيبَر
        const span = document.createElement('span');
        span.style.cssText = 'position:absolute;left:-9999px;top:0;font:600 260px "Readex Pro";direction:rtl;white-space:pre';
        span.textContent = word; document.body.appendChild(span);
        const node = span.firstChild; const chars = [];
        for (let k = 0; k < word.length; k++) { const rr = document.createRange(); rr.setStart(node, k); rr.setEnd(node, k + 1); const bb = rr.getBoundingClientRect(); chars.push({ k, ch: word[k], l: bb.left, r: bb.right }); }
        const wl = Math.min(...chars.map(c => c.l)), wr = Math.max(...chars.map(c => c.r)), ww = wr - wl || 1;
        const m = document.createElement('canvas').getContext('2d'); m.font = '600 260px "Readex Pro"'; const tw = m.measureText(word).width;
        const cl = (450 + tw / 2) - tw; const rc = ((R.x1 + R.x2) / 2 - cl) / (tw || 1);
        let best = null, bd = 9; for (const c of chars) { const d = Math.abs(((c.l + c.r) / 2 - wl) / ww - rc); if (d < bd) { bd = d; best = c; } }
        span.remove();
        // تتبّع كامل: نمرّر على كل خلايا الحبر ثم نقيس التغطية
        const cv = document.querySelector('canvas.cl-cv'); const bb2 = cv.getBoundingClientRect(); const sx = (bb2.width - 10) / 900, sy = (bb2.height - 10) / 360;
        const send = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { clientX: bb2.left + 5 + x * sx, clientY: bb2.top + 5 + y * sy, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
        const parts = window.__colour_parts || [];
        for (const p of parts) { const rowsY = {}; p.pts.forEach(([x, y]) => { if (y % 4 === 0) (rowsY[y] = rowsY[y] || []).push(x); });
          for (const y of Object.keys(rowsY).map(Number).sort((a, b) => a - b)) { const xs = rowsY[y].sort((a, b) => a - b); send('pointerdown', xs[0], y); send('pointermove', xs[xs.length - 1], y); send('pointerup', xs[xs.length - 1], y); } }
        await new Promise(r => setTimeout(r, 250));
        const cov = window.__colourCoverage || [];
        const roles = parts.map(p => p.role); const need = roles.map(r => r === 'body' ? 0.7 : 0.6);
        const won = !document.querySelector('.g-colour .pal') || getComputedStyle(document.querySelector('.g-colour .pal')).display === 'none';
        return { word, want, i: C.i, target: chars.find(c => isT(c.ch)) ? chars.find(c => isT(c.ch)).ch : null, brackets: best && best.ch, dist: +bd.toFixed(3), cov: cov.map(x => +x.toFixed(3)), need, won, parts: roles.length };
      }, [id, j, cands.words[j]]);
      rows.push({ id, glyph: cands.glyph, word: res.word, want: cands.words[j], match: res.word === cands.words[j], target: res.target, brackets: res.brackets, dist: res.dist, cov: res.cov, won: res.won, parts: res.parts, err: res.err });
    }
  }
  fs.writeFileSync('/tmp/colour_matrix.json', JSON.stringify({ rows, errs: errs.slice(0, 5) }, null, 1));
  const bad = rows.filter(r => r.err || (r.match && (r.brackets !== r.target || r.won !== true)));
  console.log(JSON.stringify({ letters: to - from + 1, rows: rows.length, bad: bad.length, sample: bad.slice(0, 12) }));
  await b.close(); server.close();
})();

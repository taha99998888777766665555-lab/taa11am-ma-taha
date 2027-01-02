// قواعد التغذية الراجعة الجديدة: اللمسة القريبة من الحرف تُرشد ولا تُحسب خطأً، واللمسة الخالية لا تُحسب خطأً،
// وتلوين حرف آخر هو الخطأ الحقيقي. الدليل: إكمال النشاط بعد ٣ لمسات قريبة يُسجَّل «مستقل» لا «بمساعدة».
const out = {};
await pg.evaluate(() => { __hub.store.reset(); __hub.store.set('sound', false); const r = Math.random; Math.random = () => (9 + 0.5) / 11; __hub.openGame('colour', 1); Math.random = r; });
await new Promise(r => setTimeout(r, 900));
out.word = await pg.evaluate(() => window.__colour.word);
const pt = await pg.evaluate(() => { const C = window.__colour; const cv = document.querySelector('canvas.cl-cv'); const b = cv.getBoundingClientRect(); const sx = (b.width - 10) / 900; return { R: C.R, left: b.left + 5, top: b.top + 5, sx }; });
const tap = async (x, y) => pg.evaluate(([x, y, left, top, sx]) => { const cv = document.querySelector('canvas.cl-cv'); const b = cv.getBoundingClientRect(); const sy = (b.height - 10) / 360; const ev = t => cv.dispatchEvent(new PointerEvent(t, { clientX: b.left + 5 + x * sx, clientY: b.top + 5 + y * sy, bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true })); ev('pointerdown'); ev('pointerup'); }, [x, y, pt.left, pt.top, pt.sx]);
out.prompts = [];
for (let k = 0; k < 3; k++) { await tap(pt.R.x2 + 20, 160); await new Promise(r => setTimeout(r, 120)); out.prompts.push(await pg.evaluate(() => document.querySelector('.g-colour .g-prompt').textContent)); }
out.afterNearWon = await pg.evaluate(() => getComputedStyle(document.querySelector('.g-colour .pal')).display === 'none');
out.complete = await pg.evaluate(async () => {
  const parts = window.__colour_parts || []; const body = parts.find(p => p.role === 'body');
  const cv = document.querySelector('canvas.cl-cv'); const b = cv.getBoundingClientRect(); const sx = (b.width - 10) / 900, sy = (b.height - 10) / 360;
  const send = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { clientX: b.left + 5 + x * sx, clientY: b.top + 5 + y * sy, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
  const rows = {}; body.pts.forEach(([x, y]) => { if (y % 4 === 0) (rows[y] = rows[y] || []).push(x); });
  for (const y of Object.keys(rows).map(Number).sort((a, b) => a - b)) { const xs = rows[y].sort((a, b) => a - b); send('pointerdown', xs[0], y); send('pointermove', xs[xs.length - 1], y); send('pointerup', xs[xs.length - 1], y); }
  await new Promise(r => setTimeout(r, 300));
  const log = __hub.store.s.log.filter(x => x.game === 'colour');
  return { won: getComputedStyle(document.querySelector('.g-colour .pal')).display === 'none', kind: log.length ? log[log.length - 1].kind : null };
});
// اللمسات القريبة والخالية لا تُحسب خطأً: الإكمال بعدها يُسجَّل «مستقل» (يطابق عنوان الاختبار)
out.ok = out.word === 'فانوس' && out.afterNearWon === false && out.complete.won === true && out.complete.kind === 'independent';
return out;

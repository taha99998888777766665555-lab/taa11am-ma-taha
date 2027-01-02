// خطأ «تلوين حرف آخر» معزولًا في جلسة نظيفة: لمسة واحدة على حبر «ف» داخل الكلمة (خارج هامش الألف)،
// ثم إكمال صحيح — يجب أن تُظهر رسالة «حرف آخر» وأن تُسجَّل المحاولة «بمساعدة».
const out = {};
await pg.evaluate(() => { __hub.store.reset(); __hub.store.set('sound', false); const r = Math.random; Math.random = () => (9 + 0.5) / 11; __hub.openGame('colour', 1); Math.random = r; });
await new Promise(r => setTimeout(r, 900));
out.word = await pg.evaluate(() => window.__colour.word);
out.promptBefore = await pg.evaluate(() => document.querySelector('.g-colour .g-prompt').textContent);
// نبحث عن نقطة على حبر حرف آخر: نمرّ على شبكة داخل عرض الكلمة (خارج هامش الحرف الهدف) حتى تظهر رسالة «حرف آخر»
const probe = async (x, y) => pg.evaluate(([x, y]) => { const cv = document.querySelector('canvas.cl-cv'); const b = cv.getBoundingClientRect(); const sx = (b.width - 10) / 900, sy = (b.height - 10) / 360; const ev = t => cv.dispatchEvent(new PointerEvent(t, { clientX: b.left + 5 + x * sx, clientY: b.top + 5 + y * sy, bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true })); ev('pointerdown'); ev('pointerup'); return document.querySelector('.g-colour .g-prompt').textContent; }, [x, y]);
out.hits = [];
let hit = null;
for (const x of [120, 180, 240, 300, 760, 820]) for (const y of [120, 190, 250]) { const t = await probe(x, y); if (t.includes('حرف آخر')) { hit = { x, y, t }; break; } }
out.hit = hit; out.promptAfter = hit ? hit.t : (await pg.evaluate(() => document.querySelector('.g-colour .g-prompt').textContent));
out.complete = await pg.evaluate(async () => {
  const body = (window.__colour_parts || []).find(p => p.role === 'body');
  const cv = document.querySelector('canvas.cl-cv'); const b = cv.getBoundingClientRect(); const sx = (b.width - 10) / 900, sy = (b.height - 10) / 360;
  const send = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { clientX: b.left + 5 + x * sx, clientY: b.top + 5 + y * sy, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
  const rows = {}; body.pts.forEach(([x, y]) => { if (y % 4 === 0) (rows[y] = rows[y] || []).push(x); });
  for (const y of Object.keys(rows).map(Number).sort((a, b) => a - b)) { const xs = rows[y].sort((a, b) => a - b); send('pointerdown', xs[0], y); send('pointermove', xs[xs.length - 1], y); send('pointerup', xs[xs.length - 1], y); }
  await new Promise(r => setTimeout(r, 300));
  const log = __hub.store.s.log.filter(x => x.game === 'colour');
  return { won: getComputedStyle(document.querySelector('.g-colour .pal')).display === 'none', kind: log.length ? log[log.length - 1].kind : null };
});
out.ok = out.word === 'فانوس' && !!out.hit && out.promptAfter.includes('حرف آخر') && out.complete.won === true && out.complete.kind === 'assisted';
return out;

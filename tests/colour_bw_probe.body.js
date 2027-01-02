// قياس أثر عرض الفرشاة على التغطية بنفس الكلمة ونفس التتبّع تمامًا (فانوس/الألف، خط مستقيم بلا تردد، ٣ مرات).
const out = {};
await pg.evaluate(() => { __hub.store.reset(); __hub.store.set('sound', false); const r = Math.random; Math.random = () => (9 + 0.5) / 11; __hub.openGame('colour', 1); Math.random = r; });
await new Promise(r => setTimeout(r, 900));
out.res = await pg.evaluate(async () => {
  const C = window.__colour; const body = (window.__colour_parts || []).find(p => p.role === 'body');
  const cv = document.querySelector('canvas.cl-cv'); const b = cv.getBoundingClientRect(); const sx = (b.width - 10) / 900, sy = (b.height - 10) / 360;
  const send = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { clientX: b.left + 5 + x * sx, clientY: b.top + 5 + y * sy, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
  const xs = body.pts.map(p => p[0]), ys = body.pts.map(p => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, y0 = Math.min(...ys) + 6, y1 = Math.max(...ys) - 6;
  for (let k = 0; k < 3; k++) { send('pointerdown', cx, y0); send('pointermove', cx, y1); send('pointerup', cx, y1); }
  await new Promise(r => setTimeout(r, 250));
  return { word: C.word, i: C.i, cov: (window.__colourCoverage || []).map(x => +x.toFixed(3)), bodyCells: body.pts.length, bodyBox: body.box, R: [Math.round(C.R.x1), Math.round(C.R.x2)] };
});
out.ok = true;
return out;

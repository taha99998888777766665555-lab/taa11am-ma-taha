const out = { mode: process.env.MOBILE === '1' ? 'phone' : 'desktop', rows: [] };
const mount = async (id, word, maskOff) => { await pg.evaluate(() => { window.__colour = null; window.__colourCancels = 0; __hub.home(); }); await sleep(140);
  await pg.evaluate(([i, w, mo]) => { window.__colourWord = w; if (mo) __hub.store.set('colourInkMask', 'off'); else __hub.store.set('colourInkMask', 'on'); __hub.openGame('colour', i); }, [id, word, maskOff]); await sleep(850);
  return pg.evaluate(() => { const c = window.__colour; const cv = document.querySelector('canvas.cl-cv'); const body = window.__colour_parts.filter(p => p.role === 'body')[0];
    const bc = body.pts.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]).map(v => v / body.pts.length);
    return { word: c.word, bc, geo: { clientW: cv.clientWidth, clientH: cv.clientHeight, clientLeft: cv.clientLeft, clientTop: cv.clientTop, offW: cv.offsetWidth } }; }); };
const run = async (pts) => { if (out.mode === 'phone') await touch.stroke(pts); else { await pg.mouse.move(pts[0][0], pts[0][1]); await pg.mouse.down(); for (let i = 1; i < pts.length; i++) await pg.mouse.move(pts[i][0], pts[i][1]); await pg.mouse.up(); } await sleep(220);
  return pg.evaluate(() => ({ ink: window.__colour_ink(), cancels: window.__colourCancels || 0, ev: window.__ev || null })); };
for (const maskOff of [false, true]) {
  const m = await mount(6, 'حبل', maskOff);
  const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc = bb.width / m.geo.offW;
  const toPage = (x, y) => [bb.x + (m.geo.clientLeft + x * m.geo.clientW / 900) * sc, bb.y + (m.geo.clientTop + y * m.geo.clientH / 360) * sc];
  const [cx, cy] = m.bc;
  const tap = await run([toPage(cx, cy)]);
  const tapN = tap.ink ? tap.ink.n : 0;
  const m2 = await mount(6, 'حبل', maskOff); const bb2 = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc2 = bb2.width / m2.geo.offW;
  const tp2 = (x, y) => [bb2.x + (m2.geo.clientLeft + x * m2.geo.clientW / 900) * sc2, bb2.y + (m2.geo.clientTop + y * m2.geo.clientH / 360) * sc2];
  const drag = await run([tp2(cx - 4, cy), tp2(cx + 4, cy)]);
  out.rows.push({ maskOff, tapPainted: tapN, tapCancels: tap.cancels, dragPainted: drag.ink ? drag.ink.n : 0,
    dragErrPx: drag.ink ? Math.round(Math.hypot(drag.ink.x - cx, drag.ink.y - cy) * 10) / 10 : null, dragCancels: drag.cancels, at: [Math.round(cx), Math.round(cy)], scale: Math.round(sc * 1000) / 1000 });
}
return out;

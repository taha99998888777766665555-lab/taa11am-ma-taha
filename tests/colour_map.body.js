// colour: a tap on a known screen point must put the brush ink within 2px of the canvas pixel under the finger (three screen sizes, three points each, a fresh round each time because the word is random). The brush is 34px wide, so only the ink position, not coverage, can show a mapping error.
const out = {}; await pg.evaluate(() => __hub.store.set('sound', false));
const openColour = async () => { await pg.evaluate(() => { __hub.home(); }); await sleep(200); await pg.evaluate(() => { [...document.querySelectorAll('.ltile')].find(b => b.querySelector('.lg').textContent.trim() === 'ب').click(); }); await sleep(250); await pg.evaluate(() => { [...document.querySelectorAll('.gcard')].find(b => b.textContent.includes('لوّن')).click(); }); await pg.waitForFunction(() => window.__colour_parts && window.__colour_ink, { timeout: 8000 }); await sleep(500); };
for (const [w, h] of [[1366, 768], [844, 390], [768, 1024]]) {
  await pg.setViewport({ width: w, height: h }); await sleep(200); const errs = [];
  for (const which of [0, 1, 2]) {
    await openColour();
    const b = await pg.evaluate(() => { const c = document.querySelector('canvas.cl-cv'), r = c.getBoundingClientRect(), s = r.width / c.offsetWidth; return { x: r.left + c.clientLeft * s, y: r.top + c.clientTop * s, w: c.clientWidth * s, h: c.clientHeight * s }; });
    const body = (await pg.evaluate(() => window.__colour_parts)).find(q => q.role === 'body');
    // body cells whose whole 30px neighbourhood is inside the body (the brush is not cut by the part clip)
    const set = new Set(body.pts.map(([x, y]) => x + ',' + y)); const deep = body.pts.filter(([x, y]) => { for (let dx = -16; dx <= 16; dx += 4) for (let dy = -16; dy <= 16; dy += 4) if (!set.has((x + dx) + ',' + (y + dy))) return false; return true; });
    if (!deep.length) { errs.push(999); continue; }
    const [x, y] = deep[Math.floor((deep.length - 1) * which / 2)];
    await pg.mouse.move(b.x + x / 900 * b.w, b.y + y / 360 * b.h); await pg.mouse.down(); await pg.mouse.move(b.x + x / 900 * b.w + 0.5, b.y + y / 360 * b.h, { steps: 2 }); await pg.mouse.up(); await sleep(100);
    const ink = await pg.evaluate(() => window.__colour_ink()); errs.push(ink ? +Math.hypot(ink.x - x, ink.y - y).toFixed(1) : 999);
  }
  out[w + 'x' + h] = { points: errs.length, maxErr: Math.max(...errs) };
}
return out;

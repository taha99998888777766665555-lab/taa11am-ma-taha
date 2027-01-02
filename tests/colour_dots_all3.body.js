const out = {};
const cases = [['ك',0],['ل',0],['م',0],['ن',1],['ه',0],['و',0],['ي',2]];
for (const [g, nd] of cases) {
  await pg.evaluate(() => { __hub.home(); });
  await sleep(200);
  await pg.evaluate((g) => { [...document.querySelectorAll('.ltile')].find(b => b.textContent.replace(/\u0640/g,'').trim() === g).click(); }, g);
  await sleep(200);
  await pg.evaluate(() => { [...document.querySelectorAll('.gcard')].find(b => b.textContent.includes('لوّن')).click(); });
  await sleep(900);
  const info = await pg.evaluate(() => ({ parts: window.__colour_parts, R: window.__colour.R, word: window.__colour.word }));
  const cvb = await (await pg.$('canvas.cl-cv')).boundingBox();
  const bw = 5, sx = (cvb.width - 2 * bw) / 900, sy = (cvb.height - 2 * bw) / 360; // canvas content box sits inside a 5px border and CSS stretches it a little
  const paintBox = async (b) => { const [x0, y0, x1, y1] = b; for (let y = y0 - 2; y <= y1 + 2; y += 8) { await pg.mouse.move(cvb.x + bw + (x0 - 2) * sx, cvb.y + bw + y * sy); await pg.mouse.down(); await pg.mouse.move(cvb.x + bw + (x1 + 2) * sx, cvb.y + bw + y * sy, { steps: 6 }); await pg.mouse.up(); } };
  // trace the part's own cells (contiguous runs per row), not its bounding box: a joined body's box also covers neighbouring dots
  const paintPart = async (q) => { const rows = {}; q.pts.forEach(([x, y]) => { if (y % 4 === 0) (rows[y] = rows[y] || []).push(x); }); for (const y of Object.keys(rows).map(Number).sort((a, b) => a - b)) { const xs = rows[y].sort((a, b) => a - b); const runs = []; let s = xs[0], p = xs[0]; for (const x of xs.slice(1)) { if (x - p > 6) { runs.push([s, p]); s = x; } p = x; } runs.push([s, p]); for (const [a, b] of runs) { await pg.mouse.move(cvb.x + bw + a * sx, cvb.y + bw + y * sy); await pg.mouse.down(); await pg.mouse.move(cvb.x + bw + b * sx, cvb.y + bw + y * sy, { steps: 3 }); await pg.mouse.up(); } } };
  const done = () => pg.evaluate(() => (document.querySelector('.g-colour .pal')||{style:{}}).style.display==='none');
  const body = info.parts.find(q => q.role === 'body'); const dots = info.parts.filter(q => q.role === 'dot');
  await paintPart(body); const afterBody = await done();
  for (const d of dots.slice(0, Math.max(0, dots.length - 1))) await paintPart(d);
  const afterAlmost = dots.length ? await done() : null;
  if (dots.length) await paintPart(dots[dots.length - 1]);
  out[g] = { cov: await pg.evaluate(() => window.__colourCoverage), partsN: info.parts.map(q => q.n),  word: info.word, expectedDots: nd, foundDots: dots.length, afterBodyOnly: afterBody, afterAllButOneDot: afterAlmost, afterAll: await done() };
}
return out;

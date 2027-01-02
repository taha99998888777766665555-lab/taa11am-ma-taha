// حدود قناع الحروف المتصلة في «ألوان الحروف»: سحبة أفقية واحدة داخل صندوق الحرف المستهدف فقط،
// ثم قياس: التغطية المسجّلة، والطلاء داخل الحرف، وداخل حروف مجاورة، وخارج كل الصناديق.
// يُشغَّل على البناء المنشور (HUBROOT=/tmp/pubdist) وعلى فرع التطوير (HUBROOT=/tmp/shipdist).
const out = { root: process.env.HUBROOT || '?', rows: [] };
await pg.evaluate(() => __hub.store.set('sound', false)); await pg.evaluate(() => __hub.home()); await sleep(250);
const IDS = [1, 2, 3, 5, 6, 7, 12, 13, 14, 18, 20, 22, 23, 24, 25, 28];
for (const id of IDS) {
  await pg.evaluate(() => { window.__colour = null; __hub.home(); }); await sleep(140);
  await pg.evaluate(i => __hub.openGame('colour', i), id); await sleep(760);
  const info = await pg.evaluate(() => { const c = window.__colour; if (!c) return null;
    const cv = document.querySelector('canvas.cl-cv'); if (!cv) return null; const md = cv.getContext('2d').getImageData(0, 0, 900, 360).data;
    const o = c.OCC[0]; let cy = 0, n = 0;
    for (let y = 0; y < 360; y++) for (let x = Math.max(0, Math.round(o.R.x1)); x <= Math.min(899, Math.round(o.R.x2)); x++) if (md[(y * 900 + x) * 4 + 3] > 128) { cy += y; n++; }
    return { word: c.word, box: { x1: Math.round(o.R.x1), x2: Math.round(o.R.x2) }, cy: n ? Math.round(cy / n) : 190,
      boxes: c.OCC.map(q => ({ x1: Math.round(q.R.x1), x2: Math.round(q.R.x2) })) }; });
  if (!info) { out.rows.push({ id, skip: 'no mount' }); continue; }
  const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc = bb.width / 900;
  const y = info.cy;
  await pg.mouse.move(bb.x + (info.box.x1 + 2) * sc, bb.y + y * sc); await pg.mouse.down();
  for (let x = info.box.x1 + 2; x <= info.box.x2 - 2; x += 6) await pg.mouse.move(bb.x + x * sc, bb.y + y * sc);
  await pg.mouse.up(); await sleep(260);
  const m = await pg.evaluate(() => { const c = window.__colour; const md = document.querySelector('canvas.cl-cv').getContext('2d').getImageData(0, 0, 900, 360).data;
    const bs = c.OCC.map(o => ({ x1: o.R.x1, x2: o.R.x2 })); const inb = (x, b) => x >= b.x1 && x <= b.x2;
    let own = 0, others = 0, outside = 0;
    for (let yy = 0; yy < 360; yy++) for (let x = 0; x < 900; x++) { const k = (yy * 900 + x) * 4;
      const a = md[k + 3], r = md[k], g = md[k + 1], b = md[k + 2];
      if (!(a > 128 && r > 170 && g > 30 && g < 130 && b > 30 && b < 130)) continue; // #e63946
      if (inb(x, bs[0])) own++; else if (bs.some(q => inb(x, q))) others++; else outside++; }
    return { own, others, outside, cov: window.__colourCoverage || null }; });
  out.rows.push({ id, word: info.word, boxW: info.box.x2 - info.box.x1, cov: m.cov && Math.round(Math.min(...m.cov) * 1000) / 1000,
    own: m.own, others: m.others, outside: m.outside, bleed: m.own ? Math.round((m.others / m.own) * 1000) / 1000 : null });
}
const r = out.rows.filter(x => !x.skip);
out.summary = { letters: r.length, lowCoverage: r.filter(x => (x.cov || 0) < 0.8).length, bleedOnNeighbours: r.filter(x => (x.others || 0) > 20).length,
  paintOutsideBoxes: r.filter(x => (x.outside || 0) > 20).length };
return out;

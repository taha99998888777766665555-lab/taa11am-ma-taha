const out = { root: process.env.HUBROOT || '?', rows: [] };
await pg.evaluate(() => __hub.store.set('sound', false)); await pg.evaluate(() => __hub.home()); await sleep(250);
const mount = async (id) => { await pg.evaluate(() => { window.__colour = null; __hub.home(); }); await sleep(150);
  await pg.evaluate(i => __hub.openGame('colour', i), id); await sleep(800); };
const won = () => pg.evaluate(() => !!document.querySelector('.g-colour .again'));
for (const id of [6, 12]) {
  const r = { id };
  await mount(id);
  const g = await pg.evaluate(() => { const c = window.__colour; const o = c.OCC[0]; return { word: c.word, x1: o.R.x1, x2: o.R.x2, cy: 190 }; });
  r.word = g.word;
  const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc = bb.width / 900;
  // A: سحبة تبدأ خارج صندوق الحرف (٤٠px إلى يمينه) وتمتد ٦٠px داخله
  await pg.mouse.move(bb.x + (g.x2 + 40) * sc, bb.y + g.cy * sc); await pg.mouse.down();
  for (let k = 1; k <= 6; k++) await pg.mouse.move(bb.x + (g.x2 + 40 - k * 15) * sc, bb.y + g.cy * sc);
  await pg.mouse.up(); await sleep(400);
  r.outsideStartWins = await won(); r.covA = await pg.evaluate(() => window.__colourCoverage || null);
  // B: خربشة تغطي كل اللوحة
  await mount(id);
  await pg.mouse.move(bb.x + 20, bb.y + 40); await pg.mouse.down();
  for (let y = 40; y < 330; y += 40) { for (let x = 20; x < bb.width - 20; x += 40) await pg.mouse.move(bb.x + x, bb.y + y); }
  await pg.mouse.up(); await sleep(500);
  r.scribbleWins = await won(); r.covB = await pg.evaluate(() => window.__colourCoverage || null);
  out.rows.push(r);
}
return out;

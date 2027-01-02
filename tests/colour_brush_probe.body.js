// تحقق قابل للتكرار من أن رقم الفرشاة يغيّر السماكة فعلًا: مجسّ معزول + الفرشاة المستخدمة في مقطع حقيقي.
const out = { rows: [] };
await pg.evaluate(() => __hub.store.set('sound', false)); await pg.evaluate(() => __hub.home()); await sleep(250);
for (const b of [22, 26, 30]) {
  await pg.evaluate(v => __hub.store.set('colourBrush', v), b);
  await pg.evaluate(() => { window.__colour = null; __hub.home(); }); await sleep(120);
  await pg.evaluate(() => __hub.openGame('colour', 6)); await sleep(700);
  const probe = await pg.evaluate(() => window.__colour.brushProbe(160));
  const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc = bb.width / 900;
  await pg.mouse.move(bb.x + 200 * sc, bb.y + 190 * sc); await pg.mouse.down(); await pg.mouse.move(bb.x + 260 * sc, bb.y + 190 * sc); await pg.mouse.up(); await sleep(200);
  const used = await pg.evaluate(() => window.__colour.brushUsed());
  out.rows.push({ set: b, probe, used });
}
return out;

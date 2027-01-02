// قياس حاسم على طبقة الطلاء: كم بكسلًا مطليًا يملكه الجار؟ (بخريطة ملكية واحدة)
const out = { rows: [] };
await pg.evaluate(() => __hub.store.set('sound', false)); await pg.evaluate(() => __hub.home()); await sleep(250);
for (const [id, mode] of [[6,'mask'],[6,'off'],[2,'mask'],[2,'off']]) {
  await pg.evaluate(m => __hub.store.set('colourInkMask', m), mode);
  await pg.evaluate(() => { window.__colour = null; __hub.home(); }); await sleep(140);
  await pg.evaluate(i => __hub.openGame('colour', i), id); await sleep(800);
  const info = await pg.evaluate(() => window.__colour ? window.__colour.word : null);
  if (!info) { out.rows.push({ id, mode, skip: 1 }); continue; }
  const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc = bb.width / 900;
  for (const y of [110, 190, 260]) { await pg.mouse.move(bb.x + 8 * sc, bb.y + y * sc); await pg.mouse.down();
    for (let x = 8; x <= 892; x += 10) await pg.mouse.move(bb.x + x * sc, bb.y + y * sc); await pg.mouse.up(); await sleep(80); }
  const r = await pg.evaluate(() => {
    const c = window.__colour; const EO = c.ownerMap(); const ti = new Set(c.OCC.map(o => o.j));
    const pcv = document.querySelector('canvas.cl-cv');
    // طبقة الطلاء غير معروضة، فنقيس ما يُعرض: اللوحة النهائية، ونميّز البكسل المطلي بلون اللوحة الأولى (#e63946 تقريبًا)
    const d = pcv.getContext('2d').getImageData(0, 0, 900, 360).data;
    let t = 0, n = 0, u = 0;
    for (let q = 0; q < 900 * 360; q++) { const R = d[q * 4], G = d[q * 4 + 1], B = d[q * 4 + 2];
      if (!(R > 180 && G > 40 && G < 130 && B > 40 && B < 130)) continue;
      const o = EO.own[q]; if (o < 0) u++; else if (ti.has(o)) t++; else n++; }
    return { target: t, neighbour: n, unowned: u, won: !!document.querySelector('.g-colour .again') };
  });
  out.rows.push({ id, mode, word: info, ...r });
}
return out;

// «ألوان الحروف»: هل يكفي اللمس للنجاح؟ وما مقدار تسرّب الطلاء إلى الحروف المجاورة؟
// يُشغَّل على البناء المنشور فعلًا (HUBROOT=/tmp/pubdist) وعلى فرع التطوير (HUBROOT=/tmp/shipdist) للمقارنة.
const out = { root: process.env.HUBROOT || '?', rows: [] };
const setS = (k, v) => pg.evaluate(([k, v]) => __hub.store.set(k, v), [k, v]);
await setS('sound', false); await pg.evaluate(() => __hub.home()); await sleep(250);

const mount = async (id) => { await pg.evaluate(() => { window.__colour = null; __hub.home(); }); await sleep(150);
  await pg.evaluate(i => __hub.openGame('colour', i), id); await sleep(800); };

const state = () => pg.evaluate(() => { const c = window.__colour; if (!c) return null;
  return { word: c.word, prompt: (document.querySelector('.g-colour .g-prompt') || {}).textContent || null,
    won: !!document.querySelector('.g-colour .again'), cov: window.__colourCoverage || null,
    box: c.R ? { x1: Math.round(c.R.x1), x2: Math.round(c.R.x2) } : null,
    boxes: (c.OCC || []).map(o => ({ j: o.j, x1: Math.round(o.R.x1), x2: Math.round(o.R.x2) })) }; });

const canvasBox = async () => { const b = await (await pg.$('canvas.cl-cv')).boundingBox(); return { b, sc: b.width / 900 }; };

for (const id of [2, 6, 12, 24]) {
  const row = { id };
  // ١) نقرة واحدة في مركز حبر الحرف
  await mount(id); let st = await state(); if (!st) { row.skip = 'no mount'; out.rows.push(row); continue; }
  row.word = st.word; row.prompt = st.prompt; row.boxes = st.boxes;
  const { b, sc } = await canvasBox();
  const ink = await pg.evaluate(() => { const c = window.__colour; const o = c.OCC[0]; const md = document.querySelector('canvas.cl-cv').getContext('2d').getImageData(0, 0, 900, 360).data;
    let sx = 0, sy = 0, n = 0; for (let y = 0; y < 360; y++) for (let x = Math.max(0, Math.round(o.R.x1)); x <= Math.min(899, Math.round(o.R.x2)); x++) { if (md[(y * 900 + x) * 4 + 3] > 128) { sx += x; sy += y; n++; } }
    return n ? { x: sx / n, y: sy / n, n } : null; });
  if (!ink) { row.skip = 'no ink'; out.rows.push(row); continue; }
  await pg.mouse.move(b.x + ink.x * sc, b.y + ink.y * sc); await pg.mouse.down(); await pg.mouse.up(); await sleep(450);
  row.tap = await state(); row.tapWins = !!(row.tap && row.tap.won);
  // ٢) سحبة قصيرة 40px داخل صندوق الحرف فقط
  await mount(id);
  await pg.mouse.move(b.x + ink.x * sc, b.y + ink.y * sc); await pg.mouse.down();
  for (let k = 1; k <= 4; k++) await pg.mouse.move(b.x + (ink.x + k * 10) * sc, b.y + ink.y * sc);
  await pg.mouse.up(); await sleep(450);
  row.short = await state(); row.shortWins = !!(row.short && row.short.won);
  // ٣) تسرّب: سحبة أفقية عبر مركز الحرف بعرض صندوقه، ثم عدّ البكسل المطلي داخل صندوق الحرف وخارج كل الصناديق
  await mount(id);
  const st2 = await state(); const bx = st2.boxes.find(q => q.j === 0) || { x1: 500, x2: 600 };
  await pg.mouse.move(b.x + (bx.x1 + 2) * sc, b.y + ink.y * sc); await pg.mouse.down();
  for (let x = bx.x1 + 2; x <= bx.x2 - 2; x += 6) await pg.mouse.move(b.x + x * sc, b.y + ink.y * sc);
  await pg.mouse.up(); await sleep(300);
  row.bleed = await pg.evaluate(() => { const c = window.__colour; const md = document.querySelector('canvas.cl-cv').getContext('2d').getImageData(0, 0, 900, 360).data;
    const inside = (x, o) => x >= o.R.x1 && x <= o.R.x2; const bs = c.OCC.map(o => ({ j: o.j, R: o.R }));
    let own = 0, others = 0, outside = 0;
    for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { const a = md[(y * 900 + x) * 4 + 3];
      const q = md[(y * 900 + x) * 4]; const g = md[(y * 900 + x) * 4 + 1]; const bl = md[(y * 900 + x) * 4 + 2];
      const painted = a > 128 && q > 150 && g > 90 && bl < 120; // لون الطلاء الافتراضي #e63946-ish
      if (!painted) continue; if (bs.some(o => inside(x, o))) { if (inside(x, bs[0])) own++; else others++; } else outside++; }
    return { own, others, outside, cov: window.__colourCoverage || null }; });
  row.bleedRatio = row.bleed && (row.bleed.others + row.bleed.outside) > 0 ? Math.round((row.bleed.others / (row.bleed.own + row.bleed.others)) * 1000) / 10 : 0;
  out.rows.push(row);
}
out.tapWinsCount = out.rows.filter(r => r.tapWins).length; out.shortWinsCount = out.rows.filter(r => r.shortWins).length;
return out;

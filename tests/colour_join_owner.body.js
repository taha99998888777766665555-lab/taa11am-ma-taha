// «نجم» والكلمات المتصلة: هل يقع في صندوق الحرف المستهدف حبر يملكه الجار؟ وكم يمدّ الإطار فوق الجار؟
const out = { root: process.env.HUBROOT || '?', rows: [] };
const CASES = (typeof CASES_JSON !== 'undefined') ? CASES_JSON : [[5, 'نجم'], [5, 'شجرة'], [6, 'حبل'], [4, 'ثعبان']];
await pg.evaluate(() => __hub.store.set('sound', false));
for (const [id, word] of CASES) {
  await pg.evaluate(() => { window.__colour = null; __hub.home(); }); await sleep(140);
  await pg.evaluate(([i, w]) => { window.__colourWord = w; __hub.store.set('colourFrame', 1); __hub.openGame('colour', i); }, [id, word]); await sleep(900);
  const m = await pg.evaluate(() => { const c = window.__colour; if (!c) return null; const EO = c.ownerMap(); const TI = new Set(c.OCC.map(o => o.j));
    const boxes = window.__colourBoxes || []; const n = c.word.length;
    const inBox = {}, ownBox = {}, foreign = {};
    for (let j = 0; j < n; j++) { inBox[j] = { n: 0, bb: [1e9, 1e9, -1, -1] }; ownBox[j] = { n: 0, bb: [1e9, 1e9, -1, -1] }; foreign[j] = 0; }
    for (let q = 0; q < 900 * 360; q++) { if (!c.inkAt(q % 900, (q / 900) | 0)) continue; const x = q % 900, y = (q / 900) | 0, j = EO.own[q];
      for (let k = 0; k < n; k++) { const b = boxes[k]; if (!b) continue; if (x >= b[0] && x <= b[1]) { const t = inBox[k]; t.n++; if (x < t.bb[0]) t.bb[0] = x; if (y < t.bb[1]) t.bb[1] = y; if (x > t.bb[2]) t.bb[2] = x; if (y > t.bb[3]) t.bb[3] = y; if (j >= 0 && j !== k) foreign[k]++; } }
      if (j >= 0) { const t = ownBox[j]; t.n++; if (x < t.bb[0]) t.bb[0] = x; if (y < t.bb[1]) t.bb[1] = y; if (x > t.bb[2]) t.bb[2] = x; if (y > t.bb[3]) t.bb[3] = y; } }
    const t = [...TI];
    return { word: c.word, boxes, targets: t.map(j => ({ j, box: boxes[j], inBox: inBox[j].n, foreignInBox: foreign[j], own: ownBox[j].n, ownBB: ownBox[j].bb, parts: (window.__colour_parts || []).filter(p => p.occ === j).map(p => p.role + ':' + p.n) })) }; });
  if (!m) { out.rows.push({ id, word, skip: 1 }); continue; }
  // صندوق الإطار المرسوم (بالبكسل البنفسجي) مع إظهار الإطار دائمًا
  const fr = await pg.evaluate(() => { const cv = document.querySelector('canvas.cl-cv'); const d = cv.getContext('2d').getImageData(0, 0, 900, 360).data;
    let x1 = 1e9, y1 = 1e9, x2 = -1, y2 = -1, n = 0; for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { const q = (y * 900 + x) * 4; if (Math.abs(d[q] - 199) < 26 && Math.abs(d[q + 1] - 125) < 30 && Math.abs(d[q + 2] - 255) < 26) { n++; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; } }
    return { purplePx: n, frameBox: n ? [x1, y1, x2, y2] : null }; });
  out.rows.push({ id, word: m.word, boxes: m.boxes, targets: m.targets, frame: fr.frameBox });
}
return out;

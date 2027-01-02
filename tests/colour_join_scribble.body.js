// (أ) قياس الوصلة: حبر الحرف مقابل «الوصلة المشتركة» مقابل حبر الجار المحجوب داخل صندوق الحرف، وامتداد الإطار.
// (ب) خربشة طفل على مقاس الهاتف (سحبات أفقية/رأسية سريعة): كم بكسل ظهر على الجار فعلًا على اللوحة المرئية، ومن أين.
const out = { root: process.env.HUBROOT || '?', mode: process.env.MOBILE === '1' ? 'phone' : 'desktop', rows: [] };
out.env = await pg.evaluate(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, touch: 'ontouchstart' in window }));
const CASES = [[4, 'ثعبان'], [6, 'حبل'], [3, 'توت']];
const mount = async (id, word) => {
  await pg.evaluate(() => { window.__colour = null; window.__colourCancels = 0; __hub.home(); }); await sleep(140);
  await pg.evaluate(([i, w]) => { window.__colourWord = w; __hub.openGame('colour', i); }, [id, word]); await sleep(850);
  return pg.evaluate(() => { const c = window.__colour; if (!c || typeof c.ownerMap !== 'function') return null;
    const cv = document.querySelector('canvas.cl-cv');
    const EO = c.ownerMap(); const TI = new Set(c.OCC.map(o => o.j));
    const per = {}; for (const j of TI) per[j] = { body: 0, shared: 0, bb: [1e9, 1e9, -1, -1], bbAll: [1e9, 1e9, -1, -1] };
    let nbInBox = 0, nbBox = [1e9, 1e9, -1, -1];
    for (let q = 0; q < 900 * 360; q++) { const j = EO.own[q]; if (j < 0) continue; if (!c.inkAt(q % 900, (q / 900) | 0)) continue;
      const x = q % 900, y = (q / 900) | 0;
      if (TI.has(j)) { const p = per[j]; const k2 = EO.kind[q] === 2; if (k2) p.shared++; else p.body++;
        const B = p.bbAll; if (x < B[0]) B[0] = x; if (y < B[1]) B[1] = y; if (x > B[2]) B[2] = x; if (y > B[3]) B[3] = y;
        if (!k2) { const A = p.bb; if (x < A[0]) A[0] = x; if (y < A[1]) A[1] = y; if (x > A[2]) A[2] = x; if (y > A[3]) A[3] = y; } } }
    // حبر الجار داخل صندوق تقدّم الحرف المستهدف (يُحجب بالقناع = الجزء الذي «لا يستجيب» لو ظهر للطفل)
    for (const o of c.OCC) for (let y = 0; y < 360; y++) for (let x = Math.max(0, o.R0.x1 | 0); x <= Math.min(899, o.R0.x2 | 0); x++) { const q = y * 900 + x; const j = EO.own[q]; if (j < 0 || TI.has(j)) continue; if (!c.inkAt(x, y) && EO.kind[q] === 1) { } nbInBox++; if (x < nbBox[0]) nbBox[0] = x; if (y < nbBox[1]) nbBox[1] = y; if (x > nbBox[2]) nbBox[2] = x; if (y > nbBox[3]) nbBox[3] = y; }
    return { word: c.word, occ: c.OCC.map(o => o.j), per, nbInBox, nbBox, R0: c.OCC.map(o => [o.R0.x1, o.R0.x2]),
      geo: { clientW: cv.clientWidth, clientH: cv.clientHeight, clientLeft: cv.clientLeft, clientTop: cv.clientTop, offW: cv.offsetWidth, offH: cv.offsetHeight } }; });
};
for (const [id, word] of CASES) {
  const row = { id, word };
  let m = await mount(id, word);
  if (!m) { out.rows.push({ ...row, skip: 1 }); continue; }
  const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc = bb.width / m.geo.offW;
  const toPage = (x, y) => [bb.x + (m.geo.clientLeft + x * m.geo.clientW / 900) * sc, bb.y + (m.geo.clientTop + y * m.geo.clientH / 360) * sc];
  // (أ) جدول الوصلة: كم بكسل من حبر الحرف جسم/وصلة، وكم يمدّ الإطار فوق الجار
  row.join = Object.entries(m.per).map(([j, p]) => ({ j: +j, body: p.body, shared: p.shared, sharedPct: p.body + p.shared ? Math.round(p.shared / (p.body + p.shared) * 1000) / 10 : 0,
    frameOverhang: [p.bb[0] - p.bbAll[0], p.bb[1] - p.bbAll[1], p.bbAll[2] - p.bb[2], p.bbAll[3] - p.bb[3]] }));
  row.neighbourInkInsideBox = m.nbInBox; row.neighbourInkBox = m.nbBox;
  // (ب) خربشة طفل: ٥ سحبات أفقية + ٢ رأسية عبر الحرف كله، سريعة (نقاط قليلة = إصبع يمر بسرعة)
  const bbInk = await pg.evaluate(() => { const c = window.__colour, EO = c.ownerMap(), TI = new Set(c.OCC.map(o => o.j)); let x1 = 1e9, y1 = 1e9, x2 = -1, y2 = -1;
    for (let q = 0; q < 900 * 360; q++) { const j = EO.own[q]; if (j < 0 || !TI.has(j) || !c.inkAt(q % 900, (q / 900) | 0)) continue; const x = q % 900, y = (q / 900) | 0; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; } return [x1, y1, x2, y2]; });
  const sweeps = [];
  for (let k = 0; k < 5; k++) { const y = bbInk[1] + (bbInk[3] - bbInk[1]) * (k + 0.5) / 5; const a = [], b = []; for (let i = 0; i <= 8; i++) { a.push(toPage(bbInk[0] - 20 + (bbInk[2] - bbInk[0] + 40) * i / 8, y)); } sweeps.push(a); }
  for (let k = 0; k < 2; k++) { const x = bbInk[0] + (bbInk[2] - bbInk[0]) * (k + 0.5) / 2; const a = []; for (let i = 0; i <= 8; i++) a.push(toPage(x, bbInk[1] - 20 + (bbInk[3] - bbInk[1] + 40) * i / 8)); sweeps.push(a); }
  for (const sw of sweeps) { if (out.mode === 'phone') await touch.stroke(sw); else { await pg.mouse.move(sw[0][0], sw[0][1]); await pg.mouse.down(); for (let i = 1; i < sw.length; i++) await pg.mouse.move(sw[i][0], sw[i][1]); await pg.mouse.up(); } await sleep(120); }
  await sleep(400);
  row.scribble = await pg.evaluate(() => { const c = window.__colour, EO = c.ownerMap(), TI = new Set(c.OCC.map(o => o.j));
    const d = document.querySelector('canvas.cl-cv').getContext('2d').getImageData(0, 0, 900, 360).data;
    const PAL = [[230, 57, 70], [255, 159, 28], [255, 210, 63], [46, 196, 182], [58, 134, 255], [155, 93, 222]];
    const isPal = q => PAL.some(p => Math.abs(d[q] - p[0]) < 26 && Math.abs(d[q + 1] - p[1]) < 26 && Math.abs(d[q + 2] - p[2]) < 26);
    const cls = { targetBody: 0, targetShared: 0, neighbourBody: 0, neighbourShared: 0, unowned: 0 }; let nbBox = [1e9, 1e9, -1, -1];
    for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { const q = (y * 900 + x) * 4; if (!isPal(q)) continue; const j = EO.own[y * 900 + x];
      if (j < 0) { cls.unowned++; continue; } const k = (TI.has(j) ? 'target' : 'neighbour') + (EO.kind[y * 900 + x] === 2 ? 'Shared' : 'Body'); cls[k]++;
      if (k === 'neighbourBody' || k === 'neighbourShared') { if (x < nbBox[0]) nbBox[0] = x; if (y < nbBox[1]) nbBox[1] = y; if (x > nbBox[2]) nbBox[2] = x; if (y > nbBox[3]) nbBox[3] = y; } }
    return { won: !!document.querySelector('.g-colour .again'), visible: cls, neighbourBox: nbBox[2] >= 0 ? nbBox : null, cov: window.__colourCoverage || null, cancels: window.__colourCancels || 0, errs: typeof c.errs === 'function' ? c.errs() : null }; });
  out.rows.push(row);
}
return out;

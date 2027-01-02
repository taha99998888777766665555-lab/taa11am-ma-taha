// «اللمس الحقيقي» على مقاس الهاتف: هل يذهب الطلاء إلى البكسل الذي تحت الإصبع؟
// يقيس: (١) خطأ الإحداثيات (مركز الطلاء − موضع اللمس) بالبكسل على لوحة ٩٠٠×٣٦٠،
//        (٢) تغطية/خلايا/اتصال/فوز عند تتبّع حبر الحرف بإصبع (حدث لمس حقيقي عبر CDP)،
//        (٣) تسرّب الحبر إلى الجيران (exactStats)،
//        (٤) صندوق إطار المساعدة المرسوم فعليًا (بكسل بنفسجي) مقابل حبر الحرف المستهدف،
//        (٥) عدد إلغاءات المؤشر (pointercancel) — وهو ما يجعل «أجزاء لا تستجيب» على الجهاز.
const out = { root: process.env.HUBROOT || '?', mode: process.env.MOBILE === '1' ? 'phone' : 'desktop', rows: [] };
out.env = await pg.evaluate(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, touch: 'ontouchstart' in window }));
const CASES = [[5, 'نجم'], [28, 'سيارة'], [5, 'شجرة'], [4, 'ثعبان'], [6, 'حبل'], [3, 'توت']];
const mount = async (id, word) => {
  await pg.evaluate(() => { window.__colour = null; window.__colourCancels = 0; __hub.home(); }); await sleep(140);
  await pg.evaluate(([i, w]) => { window.__colourWord = w; __hub.openGame('colour', i); }, [id, word]); await sleep(850);
  return pg.evaluate(() => { const c = window.__colour; if (!c) return null;
    const cv = document.querySelector('canvas.cl-cv'); const hasOwn = typeof c.ownerMap === 'function', hasInk = typeof c.inkAt === 'function';
    let x1 = 1e9, y1 = 1e9, x2 = -1, y2 = -1, n = 0;
    if (hasOwn && hasInk) { const EO = c.ownerMap();
      for (let q = 0; q < 900 * 360; q++) if (EO.own[q] >= 0 && c.OCC.some(o => o.j === EO.own[q]) && c.inkAt(q % 900, (q / 900) | 0)) { const x = q % 900, y = (q / 900) | 0; n++; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; } }
    else { n = -1; for (const o of c.OCC) { x1 = Math.min(x1, o.R0.x1); x2 = Math.max(x2, o.R0.x2); y1 = Math.min(y1, 20); y2 = Math.max(y2, 340); } }
    return { word: c.word, occ: c.OCC.map(o => o.j), inkN: n, inkBox: [x1, y1, x2, y2], hasOwn, hasInk,
      parts: window.__colour_parts.map(p => ({ occ: p.occ, role: p.role, n: p.n, box: p.box, pts: p.pts })),
      geo: { clientW: cv.clientWidth, clientH: cv.clientHeight, clientLeft: cv.clientLeft, clientTop: cv.clientTop, offW: cv.offsetWidth, offH: cv.offsetHeight } }; });
};
const paint = async (pts, per = 1) => { if (out.mode === 'phone') { await touch.stroke(pts); } else { await pg.mouse.move(pts[0][0], pts[0][1]); await pg.mouse.down(); for (let i = 1; i < pts.length; i++) await pg.mouse.move(pts[i][0], pts[i][1]); await pg.mouse.up(); } };
for (const [id, word] of CASES) {
  const row = { id, word };
  // (١) مجسّ الإحداثيات: نقرة واحدة في مركز حبر الجسم، ثم مركز الطلاء الفعلي
  let m = await mount(id, word);
  if (!m) { out.rows.push({ ...row, skip: 1 }); continue; }
  const bb = await (await pg.$('canvas.cl-cv')).boundingBox();
  const sc = bb.width / m.geo.offW;
  const toPage = (x, y) => [bb.x + (m.geo.clientLeft + x * m.geo.clientW / 900) * sc, bb.y + (m.geo.clientTop + y * m.geo.clientH / 360) * sc];
  const body = m.parts.filter(p => p.role === 'body').sort((a, b) => b.n - a.n)[0];
  const bc = body.pts.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]).map(v => v / body.pts.length);
  await paint([toPage(bc[0], bc[1])]);
  await sleep(250);
  const probe = await pg.evaluate(() => ({ ink: window.__colour_ink(), cancels: window.__colourCancels || 0, cov: window.__colourCoverage || null }));
  row.scale = Math.round(sc * 1000) / 1000; row.tapCanvas = bc.map(v => Math.round(v));
  row.tapErrPx = probe.ink ? Math.round(Math.hypot(probe.ink.x - bc[0], probe.ink.y - bc[1]) * 10) / 10 : null;
  row.tapPainted = probe.ink ? probe.ink.n : 0; row.cancelsTap = probe.cancels;
  // (٢)+(٣) تتبّع حبر الحرف كاملًا بإصبع (سحبة مستقلة لكل موضع)
  m = await mount(id, word);
  const occs = [...new Set(m.parts.map(p => p.occ))];
  for (const occ of occs) {
    const path = await pg.evaluate((o) => { const parts = (window.__colour_parts || []).filter(p => p.occ === o); const pts = parts.flatMap(p => p.pts || []);
      if (!pts.length) return []; let cur = 0, best = 1e9; for (let i = 0; i < pts.length; i++) { const s = pts[i][1] * 900 + pts[i][0]; if (s < best) { best = s; cur = i; } }
      const used = new Uint8Array(pts.length); const out2 = [];
      for (let s = 0; s < pts.length; s++) { used[cur] = 1; out2.push(pts[cur]); let nx = -1, nd = 1e18; const [x0, y0] = pts[cur];
        for (let i = 0; i < pts.length; i++) { if (used[i]) continue; const dx = pts[i][0] - x0, dy = pts[i][1] - y0, d2 = dx * dx + dy * dy; if (d2 < nd) { nd = d2; nx = i; } } if (nx < 0) break; cur = nx; }
      const k = Math.max(1, Math.ceil(out2.length / 45)); return out2.filter((_, i) => i % k === 0); }, occ);
    if (!path.length) continue;
    await paint(path.map(([x, y]) => toPage(x, y)));
    await sleep(220);
  }
  await sleep(400);
  const res = await pg.evaluate((ib) => { const c = window.__colour; const cv = document.querySelector('canvas.cl-cv'); const d = cv.getContext('2d').getImageData(0, 0, 900, 360).data;
    const PAL = [[230, 57, 70], [255, 159, 28], [255, 210, 63], [46, 196, 182], [58, 134, 255], [155, 93, 222]];
    const isPal = q => PAL.some(p => Math.abs(d[q] - p[0]) < 26 && Math.abs(d[q + 1] - p[1]) < 26 && Math.abs(d[q + 2] - p[2]) < 26);
    let vis = 0, visOut = 0, ox1 = 1e9, oy1 = 1e9, ox2 = -1, oy2 = -1;
    for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { const q = (y * 900 + x) * 4; if (!isPal(q)) continue; vis++; if (x < ib[0] - 8 || x > ib[2] + 8 || y < ib[1] - 8 || y > ib[3] + 8) { visOut++; if (x < ox1) ox1 = x; if (x > ox2) ox2 = x; if (y < oy1) oy1 = y; if (y > oy2) oy2 = y; } }
    return { won: !!document.querySelector('.g-colour .again'), cov: window.__colourCoverage || null, cells: window.__colourCells || null, conn: window.__colourConnect || null, cancels: window.__colourCancels || 0,
      stats: typeof c.exactStats === 'function' ? c.exactStats() : null, errs: typeof c.errs === 'function' ? c.errs() : null,
      visible: { painted: vis, outsideTargetBox: visOut, outBox: visOut ? [ox1, oy1, ox2, oy2] : null } }; }, m.inkBox);
  row.trace = { won: res.won, cov: res.cov && res.cov.map(v => Math.round(v * 1000) / 1000), cells: res.cells, conn: res.conn, cancels: res.cancels, errs: res.errs };
  const st = res.stats && res.stats.ink_painted; row.leak = st ? { neighbourBodyPainted: st.neighbourBody[1], neighbourSharedPainted: st.neighbourShared[1], targetBodyPainted: st.targetBody[1] } : null;
  row.visible = res.visible;
  // (٤) إطار المساعدة: ثلاث نقرات خارج الحرف، ثم صندوق البكسل البنفسجي المرسوم
  m = await mount(id, word);
  const outX = Math.max(6, m.inkBox[0] - 90), outY = Math.round((m.inkBox[1] + m.inkBox[3]) / 2);
  for (let k = 0; k < 3; k++) { await paint([toPage(outX, outY + k * 6)]); await sleep(180); }
  await sleep(250);
  const fr = await pg.evaluate(() => { const cv = document.querySelector('canvas.cl-cv'); const d = cv.getContext('2d').getImageData(0, 0, 900, 360).data;
    let x1 = 1e9, y1 = 1e9, x2 = -1, y2 = -1, n = 0;
    for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { const q = (y * 900 + x) * 4; if (Math.abs(d[q] - 199) < 26 && Math.abs(d[q + 1] - 125) < 30 && Math.abs(d[q + 2] - 255) < 26) { n++; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; } }
    const hit = new Uint8Array(900 * 360); for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { const q = (y * 900 + x) * 4; if (Math.abs(d[q] - 199) < 26 && Math.abs(d[q + 1] - 125) < 30 && Math.abs(d[q + 2] - 255) < 26) hit[y * 900 + x] = 1; }
    const seen = new Uint8Array(900 * 360), rects = [];
    for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { const k0 = y * 900 + x; if (!hit[k0] || seen[k0]) continue; let a = x, b = x, c2 = y, e = y; const st = [k0]; seen[k0] = 1;
      while (st.length) { const k = st.pop(), px = k % 900, py = (k / 900) | 0; if (px < a) a = px; if (px > b) b = px; if (py < c2) c2 = py; if (py > e) e = py;
        for (const m of [k - 1, k + 1, k - 900, k + 900]) { if (m < 0 || m >= 324000 || seen[m] || !hit[m]) continue; seen[m] = 1; st.push(m); } }
      rects.push([a, c2, b, e]); }
    return { purplePx: n, box: n ? [x1, y1, x2, y2] : null, rects: rects.sort((p, q) => q[0] - p[0]), helpOn: !!document.querySelector('.g-prompt.near'), cancels: window.__colourCancels || 0 }; });
  row.frame = { inkBox: m.inkBox, drawn: fr.box, purplePx: fr.purplePx,
    insideInkPlus6: fr.box ? (fr.box[0] >= m.inkBox[0] - 8 && fr.box[1] >= m.inkBox[1] - 8 && fr.box[2] <= m.inkBox[2] + 8 && fr.box[3] <= m.inkBox[3] + 8) : null,
    wOverInk: fr.box ? (fr.box[2] - fr.box[0]) - (m.inkBox[2] - m.inkBox[0]) : null, hOverInk: fr.box ? (fr.box[3] - fr.box[1]) - (m.inkBox[3] - m.inkBox[1]) : null, rects: fr.rects, cancels: fr.cancels };
  out.rows.push(row);
}
return out;

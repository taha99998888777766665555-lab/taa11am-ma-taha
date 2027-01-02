// محاكاة تلوين طبيعي (شرط المالك ٦): تتبّع بطيء، تتبّع مرتجف، تتبّع متقطع برفع الإصبع، وتكرار المحاولة.
// المتوقع: كلها تنجح (لا معاقبة على الخروج البسيط أو التقطّع)، وصفر تسرّب على الحرف المجاور.
const out = { root: process.env.HUBROOT || '?', rows: [] };
await pg.evaluate(() => __hub.store.set('sound', false)); await pg.evaluate(() => __hub.home()); await sleep(250);
const SLICE = (typeof SLICE_FROM !== 'undefined') ? [SLICE_FROM, SLICE_TO] : [0, 6];
const allIds = await pg.evaluate(() => __hub.DATA.letters.map(l => l.id));
const use = allIds.slice(SLICE[0], SLICE[1]);

const mount = async (id) => { await pg.evaluate(() => { window.__colour = null; window.__eo = null; __hub.home(); }); await sleep(120);
  await pg.evaluate(i => { window.__colourFixed = true; __hub.openGame('colour', i); }, id); await sleep(750); return pg.evaluate(() => !!window.__colour); };
const measure = () => pg.evaluate(() => { const c = window.__colour; if (!c) return null; if (!window.__eo) window.__eo = c.ownerMap(); const EO = window.__eo; const ti = new Set(c.OCC.map(o => o.j));
  const cv = document.querySelector('canvas.cl-cv'); const d = cv.getContext('2d').getImageData(0, 0, 900, 360).data; let t = 0, n = 0, u = 0;
  for (let q = 0; q < 900 * 360; q++) { const R = d[q * 4], G = d[q * 4 + 1], B = d[q * 4 + 2];
    if (!(R > 180 && G > 40 && G < 130 && B > 40 && B < 130)) continue; const o = EO.own[q]; if (o < 0) u++; else if (ti.has(o)) t++; else n++; }
  return { won: !!document.querySelector('.g-colour .again'), cov: window.__colourCoverage || null, target: t, neighbour: n, unowned: u, word: c.word }; });

const path = (wobble, stepDiv) => pg.evaluate(([wob, sd]) => { const pts = (window.__colour_parts || []).flatMap(p => p.pts || []); if (!pts.length) return [];
  let cur = 0, best = 1e9; for (let i = 0; i < pts.length; i++) { const s = pts[i][1] * 900 + pts[i][0]; if (s < best) { best = s; cur = i; } }
  const used = new Uint8Array(pts.length); const pth = [];
  for (let s = 0; s < pts.length; s++) { used[cur] = 1; pth.push(pts[cur]); let nx = -1, nd = 1e18; const [x0, y0] = pts[cur];
    for (let i = 0; i < pts.length; i++) { if (used[i]) continue; const dx = pts[i][0] - x0, dy = pts[i][1] - y0, d2 = dx * dx + dy * dy; if (d2 < nd) { nd = d2; nx = i; } } if (nx < 0) break; cur = nx; }
  const k = Math.max(1, Math.ceil(pth.length / sd)); return pth.filter((_, i) => i % k === 0).map(([x, y], i) => [x + wob * Math.sin(i / 1.7), y + wob * Math.cos(i / 2.3)]); }, [wobble, stepDiv]);

for (const id of use) {
  const row = { id };
  const ALL = [['slow', 2, 90, 0], ['shaky', 7, 45, 0], ['interrupted', 3, 45, 3], ['retry', 2, 45, 0]];
  const V = (typeof VARIANTS !== 'undefined') ? ALL.filter(v => VARIANTS.includes(v[0])) : ALL;
  for (const [name, wob, steps, lift] of V) {
    if (!await mount(id)) { row[name] = 'skip'; continue; }
    const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc = bb.width / 900;
    const P = (x, y) => [bb.x + x * sc, bb.y + y * sc];
    const w = await path(wob, steps);
    if (!w.length) { row[name] = 'nopath'; continue; }
    if (name === 'retry') { // أكمل المحاولة الأولى ثم اضغط «مرة أخرى» ثم أعد التلوين
      const a = P(w[0][0], w[0][1]); await pg.mouse.move(a[0], a[1]); await pg.mouse.down(); for (let i = 1; i < w.length; i++) { const p = P(w[i][0], w[i][1]); await pg.mouse.move(p[0], p[1]); } await pg.mouse.up(); await sleep(350);
      const b = await pg.$('.g-colour .again'); if (!b) { row[name] = 'no-again'; continue; } await b.click(); await sleep(700);
      const w2 = await path(wob, steps); const q0 = P(w2[0][0], w2[0][1]); await pg.mouse.move(q0[0], q0[1]); await pg.mouse.down();
      for (let i = 1; i < w2.length; i++) { const p = P(w2[i][0], w2[i][1]); await pg.mouse.move(p[0], p[1]); } await pg.mouse.up();
    } else {
      let i = 0; const p0 = P(w[0][0], w[0][1]); await pg.mouse.move(p0[0], p0[1]); await pg.mouse.down();
      for (i = 1; i < w.length; i++) { const p = P(w[i][0], w[i][1]); await pg.mouse.move(p[0], p[1]);
        if (lift && i % lift === 0) { await pg.mouse.up(); await sleep(60); const q = P(w[i][0], w[i][1]); await pg.mouse.move(q[0], q[1]); await pg.mouse.down(); } }
      await pg.mouse.up();
    }
    await sleep(400); const m = await measure();
    row[name] = m ? { won: m.won, cov: m.cov && Math.round(Math.min(...m.cov) * 1000) / 1000, n: m.neighbour, u: m.unowned } : 'null';
  }
  out.rows.push(row);
}
out.summary = { letters: out.rows.length,
  slowWins: out.rows.filter(r => r.slow && r.slow.won).length, shakyWins: out.rows.filter(r => r.shaky && r.shaky.won).length,
  interruptedWins: out.rows.filter(r => r.interrupted && r.interrupted.won).length, retryWins: out.rows.filter(r => r.retry && r.retry.won).length,
  anyBleed: out.rows.filter(r => ['slow','shaky','interrupted','retry'].some(k => r[k] && r[k].n > 0)).length };
return out;

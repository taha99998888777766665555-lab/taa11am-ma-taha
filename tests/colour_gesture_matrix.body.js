// مصفوفة الإيماءات في «ألوان الحروف»: لكل حرف — نقرة، ضغطة صغيرة، خربشة عريضة، تلوين على الجار فقط،
// سحبة سريعة، بداية خارج الحدود، تتبّع طبيعي (يجب أن يفوز)، ثم إعادة اللعب (يجب أن يفوز).
// يُقاس على قماش العرض النهائي (ما يراه الطفل) بخريطة ملكية واحدة من __colour.ownerMap().
const out = { root: process.env.HUBROOT || '?', rows: [] };
const M = /[\u064B-\u065F\u0670\u0640\u200C\u200D]/g;
await pg.evaluate(() => { __hub.store.set('sound', false); }); await pg.evaluate(() => __hub.home()); await sleep(250);
const SLICE = (typeof SLICE_FROM !== 'undefined') ? [SLICE_FROM, SLICE_TO] : [0, 99];
const GSET = (typeof GESTURES !== 'undefined') ? GESTURES : ['tap','dab','scribble','neighbour','fast','out','trace','again'];
const allIds = await pg.evaluate(() => __hub.DATA.letters.map(l => l.id));
const use = allIds.slice(SLICE[0], SLICE[1]);

const mount = async (id) => { await pg.evaluate(() => { window.__colour = null; window.__eo = null; __hub.home(); }); await sleep(120);
  await pg.evaluate(i => { window.__colourFixed = true; __hub.openGame('colour', i); }, id); await sleep(750); return pg.evaluate(() => !!window.__colour); };
const measure = () => pg.evaluate(() => {
  const c = window.__colour; if (!c) return null; if (!window.__eo) window.__eo = c.ownerMap(); const EO = window.__eo; const ti = new Set(c.OCC.map(o => o.j));
  const cv = document.querySelector('canvas.cl-cv'); const d = cv.getContext('2d').getImageData(0, 0, 900, 360).data;
  let t = 0, n = 0, u = 0;
  for (let q = 0; q < 900 * 360; q++) { const R = d[q * 4], G = d[q * 4 + 1], B = d[q * 4 + 2];
    if (!(R > 180 && G > 40 && G < 130 && B > 40 && B < 130)) continue;
    const o = EO.own[q]; if (o < 0) u++; else if (ti.has(o)) t++; else n++; }
  return { target: t, neighbour: n, unowned: u, cov: window.__colourCoverage || null, won: !!document.querySelector('.g-colour .again'), word: c.word, cellMin: (window.__colourCells || {}).min, conn: (window.__colourConnect || {}).share };
});
const box = async () => { const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); return { bb, sc: bb.width / 900 }; };
const inkCentre = () => pg.evaluate(() => { const c = window.__colour; const o = c.OCC[0];
  const cv = document.querySelector('canvas.cl-cv'); const d = cv.getContext('2d').getImageData(0, 0, 900, 360).data;
  let sx = 0, sy = 0, n = 0; for (let y = 0; y < 360; y++) for (let x = Math.max(0, Math.round(o.R.x1)); x <= Math.min(899, Math.round(o.R.x2)); x++) if (d[(y * 900 + x) * 4 + 3] > 128) { sx += x; sy += y; n++; }
  return n ? { x: sx / n, y: sy / n, boxes: c.OCC.map(q => ({ x1: Math.round(q.R.x1), x2: Math.round(q.R.x2) })) } : null; });

for (const id of use) {
  const row = { id };
  for (const g of GSET) {
    if (!await mount(id)) { row[g] = 'skip'; continue; }
    const { bb, sc } = await box(); const ic = await inkCentre(); if (!ic) { row[g] = 'noink'; continue; }
    const P = (x, y) => [bb.x + x * sc, bb.y + y * sc];
    if (g === 'tap') { const p = P(ic.x, ic.y); await pg.mouse.move(p[0], p[1]); await pg.mouse.down(); await pg.mouse.up(); }
    if (g === 'dab') { const p = P(ic.x, ic.y); await pg.mouse.move(p[0], p[1]); await pg.mouse.down(); await pg.mouse.move(p[0] + 8, p[1] + 6); await pg.mouse.up(); }
    if (g === 'scribble') { for (const y of [110, 190, 260]) { const a = P(6, y); await pg.mouse.move(a[0], a[1]); await pg.mouse.down(); for (let x = 6; x <= 894; x += 40) { const q = P(x, y); await pg.mouse.move(q[0], q[1]); } await pg.mouse.up(); } }
    if (g === 'neighbour') { const nb = ic.boxes.find((b, k) => k !== 0) || ic.boxes[0];
      const y = ic.y; const a = P(nb.x1 + 6, y); await pg.mouse.move(a[0], a[1]); await pg.mouse.down();
      for (let x = nb.x1 + 6; x <= nb.x2 - 6; x += 20) { const q = P(x, y); await pg.mouse.move(q[0], q[1]); } await pg.mouse.up(); }
    if (g === 'fast') { const a = P(20, 120), b = P(880, 260); await pg.mouse.move(a[0], a[1]); await pg.mouse.down(); await pg.mouse.move(b[0], b[1]); await pg.mouse.up(); }
    if (g === 'out') { const a = P(-30, 190); await pg.mouse.move(a[0], a[1]); await pg.mouse.down(); for (let x = -30; x <= 930; x += 120) { const q = P(x, 190); await pg.mouse.move(q[0], q[1]); } await pg.mouse.up(); }
    if (g === 'trace' || g === 'again') {
      const pts = await pg.evaluate(() => (window.__colour_parts || []).flatMap(p => p.pts || []));
      if (pts.length) {
        let cur = 0, best = 1e9; for (let i = 0; i < pts.length; i++) { const s = pts[i][1] * 900 + pts[i][0]; if (s < best) { best = s; cur = i; } }
        const used = new Uint8Array(pts.length); const path = [];
        for (let s = 0; s < pts.length; s++) { used[cur] = 1; path.push(pts[cur]); let nx = -1, nd = 1e18; const [x0, y0] = pts[cur];
          for (let i = 0; i < pts.length; i++) { if (used[i]) continue; const dx = pts[i][0] - x0, dy = pts[i][1] - y0, d2 = dx * dx + dy * dy; if (d2 < nd) { nd = d2; nx = i; } } if (nx < 0) break; cur = nx; }
        const k = Math.max(1, Math.ceil(path.length / 45)); const walk = path.filter((_, i) => i % k === 0);
        const at = (i) => { const [x, y] = walk[i]; return [x + 4 * Math.sin(i / 2.1), y + 4 * Math.cos(i / 2.7)]; };
        let p0 = at(0); const s0 = P(p0[0], p0[1]); await pg.mouse.move(s0[0], s0[1]); await pg.mouse.down();
        for (let i = 1; i < walk.length; i++) { const q = P(at(i)[0], at(i)[1]); await pg.mouse.move(q[0], q[1]); } await pg.mouse.up();
      }
    }
    await sleep(320);
    const m = await measure(); row[g] = m ? { won: m.won, cov: m.cov && Math.round(Math.min(...m.cov) * 1000) / 1000, cellMin: m.cellMin, conn: m.conn, t: m.target, n: m.neighbour, u: m.unowned } : 'null';
    if (g === 'again' && m) { const b = await pg.$('.g-colour .again'); if (b) { await b.click(); await sleep(750); const pts2 = await pg.evaluate(() => (window.__colour_parts || []).flatMap(p => p.pts || []));
        if (pts2.length) { let cur = 0, best = 1e9; for (let i = 0; i < pts2.length; i++) { const s2 = pts2[i][1] * 900 + pts2[i][0]; if (s2 < best) { best = s2; cur = i; } }
          const used2 = new Uint8Array(pts2.length); const path2 = [];
          for (let s2 = 0; s2 < pts2.length; s2++) { used2[cur] = 1; path2.push(pts2[cur]); let nx = -1, nd = 1e18; const [x0, y0] = pts2[cur];
            for (let i = 0; i < pts2.length; i++) { if (used2[i]) continue; const dx = pts2[i][0] - x0, dy = pts2[i][1] - y0, d2 = dx * dx + dy * dy; if (d2 < nd) { nd = d2; nx = i; } } if (nx < 0) break; cur = nx; }
          const k2 = Math.max(1, Math.ceil(path2.length / 70)); const w2 = path2.filter((_, i) => i % k2 === 0);
          const a2 = (i) => { const [x, y] = w2[i]; return [x + 4 * Math.sin(i / 2.1), y + 4 * Math.cos(i / 2.7)]; };
          const q0 = P(a2(0)[0], a2(0)[1]); await pg.mouse.move(q0[0], q0[1]); await pg.mouse.down();
          for (let i = 1; i < w2.length; i++) { const q = P(a2(i)[0], a2(i)[1]); await pg.mouse.move(q[0], q[1]); } await pg.mouse.up(); await sleep(400);
          const m2 = await measure(); row.again = m2 ? { won: m2.won, cov: m2.cov && Math.round(Math.min(...m2.cov) * 1000) / 1000, t: m2.target, n: m2.neighbour, u: m2.unowned } : 'null'; } } }
  }
  out.rows.push(row);
}
out.summary = { letters: out.rows.length,
  tapWins: out.rows.filter(r => r.tap && r.tap.won).length, dabWins: out.rows.filter(r => r.dab && r.dab.won).length,
  scribbleWins: out.rows.filter(r => r.scribble && r.scribble.won).length, neighbourWins: out.rows.filter(r => r.neighbour && r.neighbour.won).length,
  fastWins: out.rows.filter(r => r.fast && r.fast.won).length, outWins: out.rows.filter(r => r.out && r.out.won).length,
  traceWins: out.rows.filter(r => r.trace && r.trace.won).length, againWins: out.rows.filter(r => r.again && r.again.won).length,
  anyBleed: out.rows.filter(r => ['tap','dab','scribble','neighbour','fast','out','trace'].some(g => r[g] && r[g].n > 0)).length,
  anyUnowned: out.rows.filter(r => ['tap','dab','scribble','neighbour','fast','out','trace'].some(g => r[g] && r[g].u > 0)).length };
return out;

// 28-letter matrix for the colour activity on the SHIPPED build.
// Method: for every letter, open the activity with the teacher help frame on, record the frame box against the letter's
// own ink, then trace the letter's own shape with a finger-like path (nearest-neighbour walk over the glyph's ink cells,
// ±4px wobble, brush 40 — the same brush the activity uses) and record coverage and completion.
// A letter that still fails after tracing its own shape is a candidate for review, not proof of a bug.
const out = { rows: [] };
const setS = (k, v) => pg.evaluate(([k, v]) => __hub.store.set(k, v), [k, v]);
await setS('sound', false); await pg.evaluate(() => __hub.home()); await sleep(300);
const ids = await pg.evaluate(() => __hub.DATA.letters.map(l => l.id));
for (const id of ids) {
  const row = { id };
  try {
    await setS('colourFrame', 1);
    await pg.evaluate(i => __hub.openGame('colour', i), id);
    await sleep(850);
    const info = await pg.evaluate(() => { if (!window.__colour) return null; const R = __colour.R, ps = window.__colour_parts || [];
      const cv = document.querySelector('canvas.cl-cv'), d = cv.getContext('2d').getImageData(0, 0, 900, 360).data;
      let ix0 = 1e9, ix1 = -1, iy0 = 1e9, iy1 = -1, fx0 = 1e9, fx1 = -1, fy0 = 1e9, fy1 = -1, fn = 0;
      for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { const q = (y * 900 + x) * 4;
        if (Math.abs(d[q] - 199) < 26 && Math.abs(d[q + 1] - 125) < 30 && Math.abs(d[q + 2] - 255) < 26) { fn++; if (x < fx0) fx0 = x; if (x > fx1) fx1 = x; if (y < fy0) fy0 = y; if (y > fy1) fy1 = y; } }
      for (let y = 0; y < 360; y++) for (let x = Math.max(0, Math.round(R.x1)); x <= Math.min(899, Math.round(R.x2)); x++) { const q = (y * 900 + x) * 4;
        if (Math.abs(d[q] - 239) < 18 && Math.abs(d[q + 1] - 224) < 18 && Math.abs(d[q + 2] - 184) < 24) { if (x < ix0) ix0 = x; if (x > ix1) ix1 = x; if (y < iy0) iy0 = y; if (y > iy1) iy1 = y; } }
      const pts = []; for (const p of ps) for (const q of p.pts) pts.push(q);
      return { word: __colour.word, R: { x1: R.x1, x2: R.x2 }, ink: { x0: ix0, x1: ix1, y0: iy0, y1: iy1 }, frame: fn ? { x0: fx0, x1: fx1, y0: fy0, y1: fy1 } : null, parts: ps.length, pts }; });
    if (!info) { row.skip = 'no colour game'; out.rows.push(row); continue; }
    row.word = info.word; row.parts = info.parts; row.ink = info.ink;
    row.frame = info.frame;
    row.frameHugs = !!info.frame && info.frame.x0 >= info.ink.x0 - 14 && info.frame.x1 <= info.ink.x1 + 14 && info.frame.y0 >= info.ink.y0 - 14 && info.frame.y1 <= info.ink.y1 + 14;
    row.frameNotFullHeight = !!info.frame && !(info.frame.y0 <= 21 && info.frame.y1 >= 339);
    // finger path: nearest-neighbour walk over the letter's ink cells, then a ±4px wobble while stroking
    const P = info.pts; const N = P.length;
    const path = []; const used = new Uint8Array(N);
    let cur = 0, best = 1e9; for (let i = 0; i < N; i++) { const s = P[i][1] * 900 + P[i][0]; if (s < best) { best = s; cur = i; } } // start at the top-right cell
    for (let step = 0; step < N; step++) { used[cur] = 1; path.push(P[cur]); let nx = -1, nd = 1e18; const [x0, y0] = P[cur];
      for (let i = 0; i < N; i++) { if (used[i]) continue; const dx = P[i][0] - x0, dy = P[i][1] - y0, d2 = dx * dx + dy * dy; if (d2 < nd) { nd = d2; nx = i; } }
      if (nx < 0) break; cur = nx; }
    row.pathLen = path.length;
    const k = Math.max(1, Math.ceil(path.length / 70)); const walk = path.filter((_, i) => i % k === 0);
    const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc = bb.width / 900;
    const at = (i) => { const [x, y] = walk[i]; const w = 4 * Math.sin(i / 2.1); return [x + w, y + 4 * Math.cos(i / 2.7)]; };
    let p0 = at(0); await pg.mouse.move(bb.x + p0[0] * sc, bb.y + p0[1] * sc); await pg.mouse.down();
    for (let i = 1; i < walk.length; i++) { const p = at(i); await pg.mouse.move(bb.x + p[0] * sc, bb.y + p[1] * sc); }
    await pg.mouse.up(); await sleep(400);
    const res = await pg.evaluate(() => ({ cov: window.__colourCoverage, again: !!document.querySelector('.g-colour .again') }));
    row.cov = res.cov && Math.round(Math.min(...res.cov) * 1000) / 1000; row.won = res.again;
    await setS('colourFrame', 0);
  } catch (e) { row.err = String(e.message).slice(0, 90); }
  out.rows.push(row);
  await pg.evaluate(() => { __hub.home(); }); await sleep(110);
}
const tried = out.rows.filter(r => r.cov !== undefined);
out.summary = { tried: tried.length, won: tried.filter(r => r.won).length, lost: tried.filter(r => !r.won).length,
  hugs: out.rows.filter(r => r.frameHugs).length, notFullHeight: out.rows.filter(r => r.frameNotFullHeight).length,
  skipped: out.rows.filter(r => r.skip).length, errors: out.rows.filter(r => r.err).length };
out.ok = out.summary.tried > 0 && out.summary.errors === 0;
return out;

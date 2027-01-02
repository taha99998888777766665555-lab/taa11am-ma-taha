// «جميع الأشكال الصالحة»: لكل حرف، كلمتان مختلفتان (أول كلمة وآخر كلمة في بياناته)، وتتبّع كامل لكل منهما.
// يسجّل: الكلمة، مواضع الحرف فيها (OCC)، تغطية كل موضع، والفوز.
const out = { root: process.env.HUBROOT || '?', rows: [] };
await pg.evaluate(() => __hub.store.set('sound', false)); await pg.evaluate(() => __hub.home()); await sleep(250);
const SLICE = (typeof SLICE_FROM !== 'undefined') ? [SLICE_FROM, SLICE_TO] : [0, 8];
const all = await pg.evaluate(() => __hub.DATA.letters.map(l => ({ id: l.id, words: l.words.map(w => w.word) })));
const use = all.slice(SLICE[0], SLICE[1]);
for (const L of use) {
  const picks = [L.words[0], L.words[L.words.length - 1]].filter((w, i, a) => w && a.indexOf(w) === i);
  for (const word of picks) {
    await pg.evaluate(() => { window.__colour = null; window.__eo = null; __hub.home(); }); await sleep(110);
    await pg.evaluate(([i, w]) => { window.__colourWord = w; __hub.openGame('colour', i); }, [L.id, word]); await sleep(700);
    const info = await pg.evaluate(() => { const c = window.__colour; if (!c) return null; return { word: c.word, occ: c.OCC.map(o => o.j), parts: (window.__colour_parts || []).map(p => ({ occ: p.occ, role: p.role, n: p.n })) }; });
    if (!info) { out.rows.push({ id: L.id, word, skip: 1 }); continue; }
    const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc = bb.width / 900;
    // سحبة مستقلة لكل موضع من مواضع الحرف (السلوك الطبيعي للطفل عندما يتكرر الحرف)
    const occs = [...new Set(info.parts.map(p => p.occ))];
    for (const occ of occs) {
      const w = await pg.evaluate((o) => { const parts = (window.__colour_parts || []).filter(p => p.occ === o); const pts = parts.flatMap(p => p.pts || []);
        if (!pts.length) return []; let cur = 0, best = 1e9; for (let i = 0; i < pts.length; i++) { const s = pts[i][1] * 900 + pts[i][0]; if (s < best) { best = s; cur = i; } }
        const used = new Uint8Array(pts.length); const path = [];
        for (let s = 0; s < pts.length; s++) { used[cur] = 1; path.push(pts[cur]); let nx = -1, nd = 1e18; const [x0, y0] = pts[cur];
          for (let i = 0; i < pts.length; i++) { if (used[i]) continue; const dx = pts[i][0] - x0, dy = pts[i][1] - y0, d2 = dx * dx + dy * dy; if (d2 < nd) { nd = d2; nx = i; } } if (nx < 0) break; cur = nx; }
        const k = Math.max(1, Math.ceil(path.length / 45)); return path.filter((_, i) => i % k === 0).map(([x, y], i) => [x + 3 * Math.sin(i / 2), y + 3 * Math.cos(i / 2.5)]); }, occ);
      if (!w.length) continue;
      const p0 = [bb.x + w[0][0] * sc, bb.y + w[0][1] * sc]; await pg.mouse.move(p0[0], p0[1]); await pg.mouse.down();
      for (let i = 1; i < w.length; i++) await pg.mouse.move(bb.x + w[i][0] * sc, bb.y + w[i][1] * sc);
      await pg.mouse.up(); await sleep(300);
    }
    await sleep(300);
    const res = await pg.evaluate(() => ({ won: !!document.querySelector('.g-colour .again'), cov: window.__colourCoverage || null }));
    out.rows.push({ id: L.id, word: info.word, occ: info.occ, parts: info.parts.length, cov: res.cov && res.cov.map(v => Math.round(v * 1000) / 1000), won: res.won });
  }
}
const ok = out.rows.filter(r => !r.skip && !r.nopath);
out.summary = { pairs: ok.length, won: ok.filter(r => r.won).length, letters: use.length,
  multiOccurrence: ok.filter(r => (r.occ || []).length > 1).length, minCov: Math.min(...ok.flatMap(r => r.cov || [1])) };
return out;

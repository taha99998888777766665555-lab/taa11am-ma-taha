const out = { rows: [] };
for (const mode of ['normal', 'noZWJ']) {
  await pg.evaluate(() => { window.__colour = null; __hub.home(); }); await sleep(140);
  await pg.evaluate((m) => {
    if (m === 'noZWJ') { if (!window.__origFill) window.__origFill = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (t, x, y, mx) { return window.__origFill.call(this, String(t).replace(/\u200d/g, ''), x, y, mx); }; }
    else if (window.__origFill) { CanvasRenderingContext2D.prototype.fillText = window.__origFill; }
    window.__colourWord = 'سيارة'; __hub.openGame('colour', 28); }, mode); await sleep(950);
  const m = await pg.evaluate(() => { const c = window.__colour; if (!c) return null; const EO = c.ownerMap(); const TI = new Set(c.OCC.map(o => o.j));
    const boxes = {}; for (const o of c.OCC) boxes[o.j] = [Math.round(o.R0.x1), Math.round(o.R0.x2)];
    const per = {}; for (let j = 0; j < c.word.length; j++) per[j] = { owned: 0, outside: 0, maxDx: 0, wrongBox: 0 };
    for (let q = 0; q < 900 * 360; q++) { const j = EO.own[q]; if (j < 0 || !c.inkAt(q % 900, (q / 900) | 0)) continue; const x = q % 900; per[j].owned++; const b = boxes[j];
      if (b) { if (x < b[0]) { per[j].outside++; per[j].maxDx = Math.max(per[j].maxDx, b[0] - x); } else if (x > b[1]) { per[j].outside++; per[j].maxDx = Math.max(per[j].maxDx, x - b[1]); } }
      for (const k in boxes) { const bb = boxes[k]; if (+k !== j && x >= bb[0] && x <= bb[1]) per[j].wrongBox++; } }
    const t = [...TI][0]; const tp = (window.__colour_parts || []).filter(p => p.occ === t);
    let bx1 = 1e9, bx2 = -1; for (const p of tp) { bx1 = Math.min(bx1, p.box[0]); bx2 = Math.max(bx2, p.box[2]); }
    return { word: c.word, target: t, box: boxes[t], parts: tp.map(p => p.role + ':' + p.n), partBoxWidth: tp.length ? bx2 - bx1 : null, per, occ: c.OCC.map(o => o.j) }; });
  if (!m) { out.rows.push({ mode, skip: 1 }); continue; }
  const bb = await (await pg.$('canvas.cl-cv')).boundingBox();
  const g = await pg.evaluate(() => { const c = document.querySelector('canvas.cl-cv'); return { cl: c.clientLeft, ct: c.clientTop, cw: c.clientWidth, ch: c.clientHeight, ow: c.offsetWidth }; });
  const sc = bb.width / g.ow; const tp = (x, y) => [bb.x + (g.cl + x * g.cw / 900) * sc, bb.y + (g.ct + y * g.ch / 360) * sc];
  const B = m.box;
  for (let k = 0; k < 5; k++) { const y = 120 + k * 30; const a = []; for (let i = 0; i <= 8; i++) a.push(tp(B[0] - 30 + (B[1] - B[0] + 60) * i / 8, y)); await touch.stroke(a); await sleep(100); }
  await sleep(300);
  const r = await pg.evaluate(() => { const c = window.__colour, EO = c.ownerMap(), TI = new Set(c.OCC.map(o => o.j));
    const d = document.querySelector('canvas.cl-cv').getContext('2d').getImageData(0, 0, 900, 360).data;
    const PAL = [[230, 57, 70], [255, 159, 28], [255, 210, 63], [46, 196, 182], [58, 134, 255], [155, 93, 222]];
    const isPal = q => PAL.some(p => Math.abs(d[q] - p[0]) < 26 && Math.abs(d[q + 1] - p[1]) < 26 && Math.abs(d[q + 2] - p[2]) < 26);
    let t = 0, n = 0, nb = [1e9, -1]; for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { if (!isPal((y * 900 + x) * 4)) continue; const j = EO.own[y * 900 + x]; if (j >= 0 && TI.has(j)) t++; else if (j >= 0) { n++; nb[0] = Math.min(nb[0], x); nb[1] = Math.max(nb[1], x); } }
    return { paintedTarget: t, paintedNeighbour: n, neighbourX: n ? nb : null, won: !!document.querySelector('.g-colour .again') }; });
  out.rows.push({ mode, ...m, ...r });
}
return out;

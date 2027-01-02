const out = { rows: [] };
const DELAY = +(typeof FONTDELAY !== 'undefined' ? FONTDELAY : 3000);
const probe = async (tag) => {
  const m = await pg.evaluate(() => { const c = window.__colour; if (!c) return null; const EO = c.ownerMap(); const TI = new Set(c.OCC.map(o => o.j));
    let x1 = 1e9, y1 = 1e9, x2 = -1, y2 = -1; for (let q = 0; q < 900 * 360; q++) { const j = EO.own[q]; if (j < 0 || !TI.has(j) || !c.inkAt(q % 900, (q / 900) | 0)) continue; const x = q % 900, y = (q / 900) | 0; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; }
    const cv = document.querySelector('canvas.cl-cv'); const g2 = cv.getContext('2d'); g2.font = '600 260px "Readex Pro"';
    const probeW = g2.measureText('ثعبان').width; const fontStatus = [...document.fonts].filter(f => /Readex/.test(f.family)).map(f => f.weight + ':' + f.status).join(',');
    return { word: c.word, inkBox: [x1, y1, x2, y2], parts: (window.__colour_parts || []).map(p => p.role + ':' + p.n), cols: c.OCC.map(o => [Math.round(o.R0.x1), Math.round(o.R0.x2)]), probeW: Math.round(probeW), fontStatus }; });
  if (!m) { out.rows.push({ tag, skip: 1 }); return null; }
  const bb = await (await pg.$('canvas.cl-cv')).boundingBox();
  const g = await pg.evaluate(() => { const c = document.querySelector('canvas.cl-cv'); return { cl: c.clientLeft, ct: c.clientTop, cw: c.clientWidth, ch: c.clientHeight, ow: c.offsetWidth }; });
  const sc = bb.width / g.ow; const tp = (x, y) => [bb.x + (g.cl + x * g.cw / 900) * sc, bb.y + (g.ct + y * g.ch / 360) * sc];
  for (let k = 0; k < 5; k++) { const y = m.inkBox[1] + (m.inkBox[3] - m.inkBox[1]) * (k + 0.5) / 5; const a = []; for (let i = 0; i <= 8; i++) a.push(tp(m.inkBox[0] - 20 + (m.inkBox[2] - m.inkBox[0] + 40) * i / 8, y)); await touch.stroke(a); await sleep(100); }
  await sleep(350);
  const r = await pg.evaluate(() => { const c = window.__colour, EO = c.ownerMap(), TI = new Set(c.OCC.map(o => o.j));
    const d = document.querySelector('canvas.cl-cv').getContext('2d').getImageData(0, 0, 900, 360).data;
    const PAL = [[230, 57, 70], [255, 159, 28], [255, 210, 63], [46, 196, 182], [58, 134, 255], [155, 93, 222]];
    const isPal = q => PAL.some(p => Math.abs(d[q] - p[0]) < 26 && Math.abs(d[q + 1] - p[1]) < 26 && Math.abs(d[q + 2] - p[2]) < 26);
    let t = 0, n = 0; for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { if (!isPal((y * 900 + x) * 4)) continue; const j = EO.own[y * 900 + x]; if (j >= 0 && TI.has(j)) t++; else if (j >= 0) n++; }
    return { paintedTarget: t, paintedNeighbour: n, won: !!document.querySelector('.g-colour .again'), cov: window.__colourCoverage || null }; });
  out.rows.push({ tag, ...m, ...r });
  return m;
};
// A: صفحة جديدة + خط مؤجّل ٣ ثوان + تركيب فوري (الحارس متجاوَز) — يحاكي هاتفًا باردًا
await pg.setCacheEnabled(false); await pg.setRequestInterception(true);
pg.on('request', async r => { try { if (/\.woff2|fonts\.googleapis|readex/i.test(r.url())) { await new Promise(z => setTimeout(z, DELAY)); } await r.continue(); } catch (e) { } });
await pg.goto('http://localhost:8125/?cold=' + Date.now()); await pg.waitForFunction('window.__hubReady', { timeout: 30000 });
await pg.evaluate(() => __hub.store.set('sound', false)); await pg.evaluate(() => __hub.home()); await sleep(200);
await pg.evaluate(() => { window.__colourNoFontWait = 1; window.__colourWord = 'ثعبان'; __hub.openGame('colour', 4); }); await sleep(700);
await probe('cold-noWait');
await sleep(4000); await probe('cold-afterFont');
return out;

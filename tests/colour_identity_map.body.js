// ربط معرف الحرف بمساره الهندسي: هل يقع الحبر المنسوب للحرف داخل صندوقه (advance box)؟
// يقيس لكل كلمة: صناديق المواضع R0، وملكية الحبر (own/kind)، وكم بكسل حبر نُسب إلى حرف وهو خارج صندوقه، وأقصى انزياح،
// وعرض الإطار مقابل عرض الصندوق. الفرق بين «الملكية بالبادئة» و«التقسيم بالصندوق» هو موضع الخلل.
const out = { root: process.env.HUBROOT || '?', mode: process.env.MOBILE === '1' ? 'phone' : 'desktop', rows: [] };
out.env = await pg.evaluate(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, touch: 'ontouchstart' in window }));
const CASES = (typeof CASES_JSON !== 'undefined') ? CASES_JSON : [[28, 'سيارة'], [5, 'شجرة'], [4, 'ثعبان'], [6, 'حبل'], [3, 'توت']];
for (const [id, word] of CASES) {
  await pg.evaluate(() => { window.__colour = null; window.__colourCancels = 0; __hub.home(); }); await sleep(140);
  await pg.evaluate(([i, w]) => { window.__colourWord = w; __hub.openGame('colour', i); }, [id, word]); await sleep(900);
  const m = await pg.evaluate(() => { const c = window.__colour; if (!c || typeof c.ownerMap !== 'function') return null;
    const EO = c.ownerMap(); const TI = new Set(c.OCC.map(o => o.j));
    const boxes = {}; for (const o of c.OCC) boxes[o.j] = [Math.round(o.R0.x1), Math.round(o.R0.x2)];
    const n = c.word.length;
    // إحصاء لكل حرف: حبر منسوب إليه، ومنه ما يقع خارج صندوقه، وأقصى انزياح
    const per = {}; for (let j = 0; j < n; j++) per[j] = { owned: 0, outside: 0, maxDx: 0, inBoxAny: 0, boxOwned: 0 };
    for (let q = 0; q < 900 * 360; q++) { const j = EO.own[q]; if (j < 0) continue; if (!c.inkAt(q % 900, (q / 900) | 0)) continue;
      const x = q % 900; const b = boxes[j];
      per[j].owned++;
      if (b) { if (x < b[0]) { per[j].outside++; per[j].maxDx = Math.max(per[j].maxDx, b[0] - x); } else if (x > b[1]) { per[j].outside++; per[j].maxDx = Math.max(per[j].maxDx, x - b[1]); } }
      // كم من الحبر المنسوب إلى j يقع فعليًا داخل صندوق حرف آخر
      for (let k = 0; k < n; k++) { const bb = boxes[k]; if (bb && x >= bb[0] && x <= bb[1] && k !== j) per[j].wrongBox = (per[j].wrongBox || 0) + 1; }
    }
    // الحبر الموجود فعليًا داخل صندوق كل حرف (أي مالك) — المرجع المستقل عن الملكية
    for (let q = 0; q < 900 * 360; q++) { if (!c.inkAt(q % 900, (q / 900) | 0)) continue; const x = q % 900; for (let k = 0; k < n; k++) { const bb = boxes[k]; if (bb && x >= bb[0] && x <= bb[1]) per[k].inBoxAny++; } }
    const parts = (window.__colour_parts || []).map(p => ({ occ: p.occ, role: p.role, n: p.n, box: p.box }));
    const targets = [...TI].map(j => ({ j, box: boxes[j], per: per[j], parts: parts.filter(p => p.occ === j) }));
    return { word: c.word, len: n, targets, per, face: window.__colourFace ? window.__colourFace() : null }; });
  if (!m) { out.rows.push({ id, word, skip: 1 }); continue; }
  out.rows.push({ id, word: m.word, len: m.len, face: m.face, targets: m.targets.map(t => ({ j: t.j, box: t.box, owned: t.per.owned, outsideBox: t.per.outside, maxDx: Math.round(t.per.maxDx), inOtherBox: t.per.wrongBox || 0, inkPhysicallyInBox: t.per.inBoxAny, parts: t.parts.map(p => p.role + ':' + p.n) })) });
}
return out;

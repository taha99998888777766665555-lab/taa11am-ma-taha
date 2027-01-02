// «فانوس» + تلوين الألف: تتبّع طفل واقعي (تردد ±٦px) يجب أن يُقبل، والتتبّع المثالي يجب أن يُقبل بفارق مريح.
// يقيس أيضًا سقف التغطية الممكن (__colourCeil) والعتبة النسبية، ويطبع الحالة لكل نمط تتبّع.
const out = {};
for (const [label, wobble, passes] of [['perfect', 0, 3], ['wobble6', 6, 2], ['wobble10_1', 10, 1], ['offcentre12', 12, 2]]) {
  out[label] = await pg.evaluate(async ([wobble, passes]) => {
    const r0 = Math.random; Math.random = () => (9 + 0.5) / 11; __hub.store.set('sound', false); __hub.openGame('colour', 1); Math.random = r0;
    await new Promise(r => setTimeout(r, 800));
    const C = window.__colour; const parts = window.__colour_parts || []; const body = parts.find(p => p.role === 'body');
    if (!body) return { err: 'no body' };
    const cv = document.querySelector('canvas.cl-cv'); const bb = cv.getBoundingClientRect(); const sx = (bb.width - 10) / 900, sy = (bb.height - 10) / 360;
    const send = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { clientX: bb.left + 5 + x * sx, clientY: bb.top + 5 + y * sy, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
    const xs = body.pts.map(p => p[0]), ys = body.pts.map(p => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2 + wobble, y0 = Math.min(...ys) + 6, y1 = Math.max(...ys) - 6;
    for (let k = 0; k < passes; k++) { send('pointerdown', cx, y0); for (let y = y0; y <= y1; y += 18) send('pointermove', cx + (k ? -8 : 8) * Math.sin(y / 40), y); send('pointerup', cx, y1); }
    await new Promise(r => setTimeout(r, 300));
    return { word: C.word, i: C.i, cov: (window.__colourCoverage || []).map(x => +x.toFixed(3)), ceil: (window.__colourCeil || []).map(x => +x.toFixed(3)), won: getComputedStyle(document.querySelector('.g-colour .pal')).display === 'none' };
  }, [wobble, passes]);
}
out.ok = out.perfect && out.perfect.won === true && out.wobble6 && out.wobble6.won === true;
return out;

// shipped colour activity, reported case: word فانوس with the target letter alef (owner report 31 Dec 2026).
// Runs against the SHIPPED source (integration/taallam-games/source), not src/:
//   1. a natural finger trace along the alef must complete the activity;
//   2. a stroke that starts beside the letter must give guidance, not an error;
//   3. the help frame must hug the letter's own ink, not a full-height advance column that sits beside the noon.
const out = {};
const framePx = () => pg.evaluate(() => { const cv = document.querySelector('canvas.cl-cv'), d = cv.getContext('2d').getImageData(0, 0, 900, 360).data;
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, n = 0;
  for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { const q = (y * 900 + x) * 4; if (Math.abs(d[q] - 199) < 26 && Math.abs(d[q + 1] - 125) < 30 && Math.abs(d[q + 2] - 255) < 26) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  return n ? { x0, x1, y0, y1, n } : null; });
const st = () => pg.evaluate(() => ({ cov: window.__colourCoverage, prompt: (document.querySelector('.g-colour .g-prompt') || {}).textContent,
  again: !!document.querySelector('.g-colour .again'), progress: ((__hub.store.s.progress.colour || {})['1']) || 0 }));

await pg.evaluate(() => { __hub.store.set('sound', false); __hub.store.set('colourFrame', 0); __hub.home(); });
await pg.evaluate(() => { window.__colourWord = 'فانوس'; __hub.openGame('colour', 1); });
await sleep(2400);
out.word = await pg.evaluate(() => __colour.word);
const R = await pg.evaluate(() => __colour.R);
out.R = { x1: Math.round(R.x1), x2: Math.round(R.x2) };
out.ink = await pg.evaluate(() => { const cv = document.querySelector('canvas.cl-cv'), d = cv.getContext('2d').getImageData(0, 0, 900, 360).data, R = __colour.R;
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let y = 0; y < 360; y++) for (let x = Math.max(0, Math.round(R.x1)); x <= Math.min(899, Math.round(R.x2)); x++) { const q = (y * 900 + x) * 4;
    if (Math.abs(d[q] - 239) < 18 && Math.abs(d[q + 1] - 224) < 18 && Math.abs(d[q + 2] - 184) < 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  return { x0, x1, y0, y1 }; });
const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc = bb.width / 900;
const cx = (out.ink.x0 + out.ink.x1) / 2;
const traceAt = async (x, steps) => { await pg.mouse.move(bb.x + x * sc, bb.y + 40 * sc); await pg.mouse.down();
  for (let i = 1; i <= steps; i++) { const y = 40 + (280 * i / steps); const wob = 6 * Math.sin(i / 3); await pg.mouse.move(bb.x + (x + wob) * sc, bb.y + y * sc); }
  await pg.mouse.up(); await sleep(450); };

out.frameAtStart = await framePx();
// 1) three strokes that start BESIDE the letter (the owner's repeated attempts): guidance, no error, no completion
out.near = [];
for (let k = 0; k < 3; k++) { await traceAt(out.R.x1 - 20, 4); const s = await st(); out.near.push({ prompt: s.prompt, cov: s.cov && Math.round(s.cov[0] * 1000) / 1000, again: s.again }); }
out.frameAfterNear = await framePx();
out.frameHugsInk = !!out.frameAfterNear && out.frameAfterNear.x0 >= out.ink.x0 - 14 && out.frameAfterNear.x1 <= out.ink.x1 + 14
  && out.frameAfterNear.y0 >= out.ink.y0 - 14 && out.frameAfterNear.y1 <= out.ink.y1 + 14;
out.frameNotFullHeight = !!out.frameAfterNear && !(out.frameAfterNear.y0 <= 21 && out.frameAfterNear.y1 >= 339);
// 2) a natural trace on the letter completes the activity in one go
await traceAt(cx, 20);
const s2 = await st();
out.afterNatural = { cov: s2.cov && Math.round(s2.cov[0] * 1000) / 1000, again: s2.again, progress: s2.progress };
out.ok = out.word === 'فانوس' && out.frameAtStart === null && out.near.every(n => !n.again) && out.frameHugsInk && out.frameNotFullHeight
  && out.afterNatural.again === true && out.afterNatural.progress > 0;
await pg.screenshot({ path: '/tmp/shots/ship_colour_fanus.png' });
return out;

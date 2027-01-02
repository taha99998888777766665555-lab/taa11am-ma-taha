// colour: the target-letter frame is hidden in independent play; shown after 2 consecutive wrong touches (help) or when the teacher setting colourFrame=1. Pixel check of the dashed frame colour on the canvas.
const out = {};
const open = async () => { await pg.evaluate(() => { __hub.store.set('sound', false); __hub.home(); }); await sleep(200); await pg.evaluate(() => { [...document.querySelectorAll('.ltile')].find(b => b.textContent.trim() === 'ب').click(); }); await sleep(200); await pg.evaluate(() => { [...document.querySelectorAll('.gcard')].find(b => b.textContent.includes('لوّن')).click(); }); await sleep(900); };
const frameInk = () => pg.evaluate(() => { const cv = document.querySelector('canvas.cl-cv'), R = window.__colour.R, d = cv.getContext('2d').getImageData(Math.round(R.x1) - 2, 120, 5, 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 160 && d[i + 2] > 200) n++; return n; });
const tap = async (x) => { const bb = await (await pg.$('canvas.cl-cv')).boundingBox(), sc = bb.width / 900; await pg.mouse.move(bb.x + x * sc, bb.y + 20 * sc); await pg.mouse.down(); await pg.mouse.up(); await sleep(200); };
await pg.evaluate(() => __hub.store.set('colourFrame', 0)); await open();
out.hiddenAtStart = (await frameInk()) === 0;
const R = await pg.evaluate(() => window.__colour.R); const outX = R.x1 > 120 ? 40 : R.x2 + 40;
await tap(outX); out.hiddenAfterOneWrong = (await frameInk()) === 0; await tap(outX); out.shownAfterTwoWrong = (await frameInk()) > 0;
await pg.evaluate(() => __hub.store.set('colourFrame', 1)); await open(); out.shownWhenTeacherOn = (await frameInk()) > 0;
await pg.evaluate(() => __hub.store.set('colourFrame', 0));
out.ok = out.hiddenAtStart && out.hiddenAfterOneWrong && out.shownAfterTwoWrong && out.shownWhenTeacherOn; return out;

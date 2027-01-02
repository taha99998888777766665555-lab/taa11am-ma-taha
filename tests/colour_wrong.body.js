// colour: wrong input must be rejected. Painting outside the target letter's region (other letters of the word) must not count or finish; painting only the body of a dotted letter must not finish.
const out = {};
await pg.evaluate(() => { __hub.store.set('sound', false); __hub.home(); }); await sleep(200);
await pg.evaluate(() => { [...document.querySelectorAll('.ltile')].find(b => b.textContent.trim() === 'ب').click(); }); await sleep(200);
await pg.evaluate(() => { [...document.querySelectorAll('.gcard')].find(b => b.textContent.includes('لوّن')).click(); }); await sleep(900);
const info = await pg.evaluate(() => ({ R: window.__colour.R, parts: window.__colour_parts }));
const cvb = await (await pg.$('canvas.cl-cv')).boundingBox(), bw = 5, sc = (cvb.width - 2 * bw) / 900, scy = (cvb.height - 2 * bw) / 360; /* canvas content box sits inside a 5px border and CSS stretches it */ const R = info.R;
const paint = async (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y += 8) { await pg.mouse.move(cvb.x + bw + x0 * sc, cvb.y + bw + y * scy); await pg.mouse.down(); await pg.mouse.move(cvb.x + bw + x1 * sc, cvb.y + bw + y * scy, { steps: 6 }); await pg.mouse.up(); } };
const done = () => pg.evaluate(() => !!document.querySelector('.g-colour .again') || getComputedStyle(document.querySelector('.g-colour .pal') || document.body).display === 'none');
const left = R.x1 > 120, x0 = left ? 5 : R.x2 + 5, x1 = left ? R.x1 - 5 : 895; out.regionOutside = [x0, x1];
await paint(x0, 5, x1, 355); await sleep(400);
out.outsideCov = await pg.evaluate(() => window.__colourCoverage); out.outsideCovLow = !out.outsideCov || out.outsideCov.every(c => c < .2); out.outsideNotDone = !(await done());
const body = info.parts.find(q => q.role === 'body'), dots = info.parts.filter(q => q.role === 'dot');
await paint(body.box[0] - 2, body.box[1] - 2, body.box[2] + 2, body.box[3] + 2); await sleep(500);
out.dots = dots.length; out.bodyOnlyNotDone = dots.length ? !(await done()) : 'no dot'; out.bodyOnlyCov = await pg.evaluate(() => window.__colourCoverage);
out.ok = out.outsideCovLow && out.outsideNotDone && out.bodyOnlyNotDone !== false;
return out;

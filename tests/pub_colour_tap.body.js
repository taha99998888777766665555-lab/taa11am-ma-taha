const out = { root: process.env.HUBROOT || '?', rows: [] };
await pg.evaluate(() => __hub.store.set('sound', false)); await pg.evaluate(() => __hub.home()); await sleep(250);
for (const id of [1, 8, 10, 11, 27]) {
  await pg.evaluate(() => { window.__colour = null; __hub.home(); }); await sleep(150);
  await pg.evaluate(i => __hub.openGame('colour', i), id); await sleep(800);
  const info = await pg.evaluate(() => { const c = window.__colour; if (!c) return null; const o = c.OCC[0];
    const md = document.querySelector('canvas.cl-cv').getContext('2d').getImageData(0, 0, 900, 360).data;
    let sx = 0, sy = 0, n = 0; for (let y = 0; y < 360; y++) for (let x = Math.max(0, Math.round(o.R.x1)); x <= Math.min(899, Math.round(o.R.x2)); x++) if (md[(y * 900 + x) * 4 + 3] > 128) { sx += x; sy += y; n++; }
    return { word: c.word, prompt: (document.querySelector('.g-colour .g-prompt') || {}).textContent || '', ink: n ? { x: sx / n, y: sy / n } : null, w: o.R.x2 - o.R.x1 }; });
  if (!info || !info.ink) { out.rows.push({ id, skip: 'no ink' }); continue; }
  const bb = await (await pg.$('canvas.cl-cv')).boundingBox(); const sc = bb.width / 900;
  await pg.mouse.move(bb.x + info.ink.x * sc, bb.y + info.ink.y * sc); await pg.mouse.down(); await pg.mouse.up(); await sleep(450);
  const r = await pg.evaluate(() => ({ won: !!document.querySelector('.g-colour .again'), cov: window.__colourCoverage || null }));
  out.rows.push({ id, word: info.word, prompt: info.prompt, boxW: Math.round(info.w), tapWins: r.won, cov: r.cov });
}
return out;

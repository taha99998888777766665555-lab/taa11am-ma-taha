// Generic hub driver: node tests/hub.js '<async js body returning value>' [shotprefix]
const puppeteer = require('puppeteer-core'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = process.env.HUBROOT ? path.resolve(process.env.HUBROOT) : path.join(__dirname, '..', 'dist'); // HUBROOT: run the same bodies against a build of the shipped source (integration/taallam-games/source) instead of dist/
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; fs.readFile(path.join(root, p), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(p)] || 'application/octet-stream' }); r.end(d); } }); });
(async () => {
  await new Promise(r => srv.listen(+process.env.PORT || 8125, r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const VW = +process.env.VW || 1366, VH = +process.env.VH || 768, DPR = +process.env.DPR || 1, MOB = process.env.MOBILE === '1';
  const pg = await b.newPage(); await pg.setViewport({ width: VW, height: VH, deviceScaleFactor: DPR, isMobile: MOB, hasTouch: MOB });
  pg.on('response', r => { if (r.status() === 404) console.log('404:', r.url()); }); pg.on('pageerror', e => console.log('pageerror:', e.message)); pg.on('console', m => { if (m.type() === 'error') console.log('console.error:', m.text()); });
  await pg.goto('http://localhost:' + (process.env.PORT || 8125) + '/'); await pg.waitForFunction('window.__hubReady', { timeout: 30000 });
  await pg.evaluate('__hub.store.set("sound",false)');
  global.pg = pg; global.sleep = ms => new Promise(r => setTimeout(r, ms));
  global.shot = n => pg.screenshot({ path: '/tmp/shots/' + n + '.png' });
  fs.mkdirSync('/tmp/shots', { recursive: true });
  global.drag = async (fromSel, toSel, i = 0) => { const a = (await pg.$$(fromSel))[i], t = await pg.$(toSel); const ab = await a.boundingBox(), tb = await t.boundingBox(); await pg.mouse.move(ab.x + ab.width / 2, ab.y + ab.height / 2); await pg.mouse.down(); await pg.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2, { steps: 8 }); await pg.mouse.up(); };
  if (process.env.REC) { fs.mkdirSync('/tmp/frames', { recursive: true }); let i = 0; global.recOn = true; (async () => { while (global.recOn) { try { await pg.screenshot({ path: `/tmp/frames/f${String(i++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 80 }); } catch (e) {} await new Promise(r => setTimeout(r, 120)); } })(); }
  // real touch (CDP Input.dispatchTouchEvent): what a finger sends, not a synthesised mouse. Requires MOBILE=1 so the page sees touch support.
  const cdp = await pg.target().createCDPSession();
  const tp = (x, y) => ({ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 });
  global.touch = {
    start: (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [tp(x, y)] }),
    move: (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [tp(x, y)] }),
    end: () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
    tap: async (x, y) => { await touch.start(x, y); await touch.end(); },
    stroke: async (pts) => { if (!pts.length) return; await touch.start(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) await touch.move(pts[i][0], pts[i][1]); await touch.end(); },
  };
  const fn = new (Object.getPrototypeOf(async function () {}).constructor)(process.argv[2]);
  try { console.log(JSON.stringify(await fn())); } catch (e) { console.log('ERR', e.message); }
  global.recOn = false; await new Promise(r => setTimeout(r, 400)); await b.close(); srv.close();
})();

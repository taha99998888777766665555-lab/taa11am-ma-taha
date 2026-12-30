/* يقيس ارتكاز القدم داخل دالة الرسم الحقيقية للتطبيق (chunk-6TITTJKT.js).
   يرسم الإطارات الاثني عشر على أرض ثابتة ويقرأ آخر صف معتم ومركز القدم فيه من البكسلات،
   مرة بالسلوك القائم ومرة بالارتكاز المقترح، ثم يعرض تراكب الإطارات للمقارنة البصرية. */
import { b as drawCharacter } from '../qafiz-platformer/chunk-6TITTJKT.js';

const GROUND_X = 310, GROUND_Y = 340;
const RUN_PHASES = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];
const CASES = [
  { key: 'idle', state: 'idle', phase: 0 },
  ...RUN_PHASES.map((phase, i) => ({ key: 'run' + i, state: 'run', phase })),
  { key: 'jump', state: 'jump', phase: 0 },
  { key: 'fall', state: 'fall', phase: 0 },
  { key: 'celebrate', state: 'celebrate', phase: 0 },
];

function ctxOf(id) { const cv = document.getElementById(id); return { cv, ctx: cv.getContext('2d') }; }
const B = ctxOf('cvBefore'), A = ctxOf('cvAfter');

function measureOne({ cv, ctx }, c) {
  ctx.clearRect(0, 0, cv.width, cv.height);
  drawCharacter(ctx, GROUND_X, GROUND_Y, { state: c.state, phase: c.phase, facing: 1, squash: 1 });
  const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
  let lowest = -1, top = -1;
  for (let y = 0; y < cv.height; y++) {
    for (let x = 0; x < cv.width; x++) {
      if (d[(y * cv.width + x) * 4 + 3] > 8) { if (y > lowest) lowest = y; if (top < 0) top = y; }
    }
  }
  if (lowest < 0) return { key: c.key, drawn: false };
  let l = cv.width, r = -1;
  for (let x = 0; x < cv.width; x++) if (d[(lowest * cv.width + x) * 4 + 3] > 8) { if (x < l) l = x; if (x > r) r = x; }
  return { key: c.key, drawn: true, feetY: lowest, footX: (l + r) / 2, top };
}

function runPass(panel) {
  const rows = CASES.map(c => measureOne(panel, c)).filter(r => r.drawn);
  const ys = rows.map(r => r.feetY), xs = rows.map(r => r.footX), ts = rows.map(r => r.top);
  return { rows, drift: Math.max(...ys) - Math.min(...ys), jitter: Math.max(...xs) - Math.min(...xs), topSpread: Math.max(...ts) - Math.min(...ts) };
}

function overlay(panel, alpha, rows) {
  const { cv, ctx } = panel;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.globalAlpha = alpha;
  for (const c of CASES) drawCharacter(ctx, GROUND_X, GROUND_Y, { state: c.state, phase: c.phase, facing: 1, squash: 1 });
  ctx.globalAlpha = 1;
  // نقاط القدم المقيسة لكل إطار: مبعثرة قبل، متراصّة بعد
  ctx.fillStyle = '#c0392b';
  for (const r of rows) { ctx.beginPath(); ctx.arc(r.footX, r.feetY, 2.5, 0, 6.284); ctx.fill(); }
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(GROUND_X, 20); ctx.lineTo(GROUND_X, cv.height - 10); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#2b6e46';
  ctx.beginPath(); ctx.moveTo(10, GROUND_Y); ctx.lineTo(cv.width - 10, GROUND_Y); ctx.stroke();
}


function zoomFeet(srcId, dstId) {
  const src = document.getElementById(srcId), dst = document.getElementById(dstId);
  const z = dst.getContext('2d');
  z.imageSmoothingEnabled = false;
  z.clearRect(0, 0, dst.width, dst.height);
  z.drawImage(src, GROUND_X - 70, GROUND_Y - 50, 140, 58, 0, 0, dst.width, dst.height);
}

function report() {
  globalThis.__CHAR_ANCHORS_OFF__ = true;
  const before = runPass(B);
  globalThis.__CHAR_ANCHORS_OFF__ = false;
  const after = runPass(A);
  overlay(B, 0.3, before.rows); overlay(A, 0.3, after.rows);
  zoomFeet('cvBefore', 'zoomBefore'); zoomFeet('cvAfter', 'zoomAfter');

  const fmt = n => (Math.round(n * 10) / 10).toFixed(1);
  document.getElementById('tbl').innerHTML = `<table>
    <tr><th>المقياس</th><th>قبل (السلوك القائم)</th><th>بعد (ارتكاز القدم)</th></tr>
    <tr><td>انجراف القدم رأسيًا</td><td class="before">${fmt(before.drift)}</td><td class="after">${fmt(after.drift)}</td></tr>
    <tr><td>اهتزاز القدم أفقيًا</td><td class="before">${fmt(before.jitter)}</td><td class="after">${fmt(after.jitter)}</td></tr>
    <tr><td>تفاوت أعلى الرأس</td><td class="before">${fmt(before.topSpread)}</td><td class="after">${fmt(after.topSpread)}</td></tr>
  </table>`;
  document.getElementById('out').textContent = JSON.stringify({
    before: { drift: before.drift, jitter: before.jitter, topSpread: before.topSpread, rows: before.rows },
    after: { drift: after.drift, jitter: after.jitter, topSpread: after.topSpread, rows: after.rows },
  }, null, 1);
  document.title = 'drift ' + fmt(before.drift) + '->' + fmt(after.drift) + ' jitter ' + fmt(before.jitter) + '->' + fmt(after.jitter);
  globalThis.__DONE__ = true;
}

let tries = 0;
const timer = setInterval(() => {
  tries++;
  const probe = measureOne(B, CASES[0]);
  if (probe.drawn || tries > 80) { clearInterval(timer); report(); }
}, 100);

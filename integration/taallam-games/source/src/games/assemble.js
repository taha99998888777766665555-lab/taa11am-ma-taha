// Game 2 (rebuilt, Phase 3): assemble the letter from REAL cut-out pieces of its own glyph.
import { isBlockedAudio } from '../core/blocked_audio.js';
// The glyph (Readex Pro, same font as everywhere) is rendered to a mask; dots are separate pieces (connected components) and the body is cut into k slices with a wavy cut.
// Level n = total pieces (2, 3, 4, then 6 if the teacher raises the maximum). The child drags each piece from the tray to its silhouette on the board; pieces of ANOTHER letter are distractors and are rejected.
// When all pieces are placed they merge into the real letter, which is then named aloud. No circles/squares: every piece is a real part of the letter.
import { pointHint } from './hint.js';
import { CUTS, KNOB } from './puzzle_cuts.js';
import { shownGlyph, el, DATA, store, audio, draggable, reinforce, shuffle, rand, buddy, againBtn } from '../core/core.js';
const BW = 640, BH = 390, FONT = '600 250px "Readex Pro"';
const COLS = ['#e8453c', '#2f8fe0', '#3aa655', '#f0a020', '#8a56c9', '#17a2a2'];
function fitFont(x, glyph) { let size = 250; x.font = FONT.replace('250px', size + 'px'); let m = x.measureText(glyph); const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; const k = Math.min(BW * .86 / (w || 1), BH * .84 / (h || 1)); size = Math.max(150, Math.min(520, Math.floor(size * k))); x.font = FONT.replace('250px', size + 'px'); return x.measureText(glyph); }
function render(glyph) { const c = document.createElement('canvas'); c.width = BW; c.height = BH; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#000'; const m = fitFont(x, glyph); x.fillText(glyph, BW / 2, BH / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); return x.getImageData(0, 0, BW, BH); }
// Cut a glyph into pieces: { dots: [mask...], body slices }. Returns [{ kind, mask:Uint8Array, bbox, n }]
export function cutGlyph(glyph, total, dotCount) {
  const img = render(glyph), a = img.data, lab = new Int32Array(BW * BH).fill(-1); const comps = [];
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = y * BW + x; if (lab[i] !== -1 || a[i * 4 + 3] < 128) continue; const id = comps.length, st = [i], cells = []; lab[i] = id;
    while (st.length) { const p = st.pop(); cells.push(p); const px = p % BW, py = (p / BW) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= BW || ny >= BH) continue; const q = ny * BW + nx; if (lab[q] === -1 && a[q * 4 + 3] >= 128) { lab[q] = id; st.push(q); } } }
    comps.push(cells); }
  const real = comps.filter(c => c.length >= 40).sort((p, q) => q.length - p.length);
  let dots = real.slice(1); const body = real[0] || [];
  // dots that touch in the font form one component: split the largest into the missing number of dots by x position (same rule as the colour game)
  if (dotCount && dots.length >= 1 && dots.length < dotCount) { const q = dots[0], kk = dotCount - dots.length + 1; const xs = q.map(c => c % BW); const lo = Math.min(...xs), hi = Math.max(...xs); const grp = Array.from({ length: kk }, () => []); q.forEach(c => grp[Math.min(kk - 1, Math.floor(((c % BW) - lo) / (hi - lo + 1) * kk))].push(c)); dots = [...grp, ...dots.slice(1)]; }
  if (total >= 2 && real.length) { // levels 2..6: k REAL slices of the whole letter; dots always stay with the slice they lie in (never separate pieces)
    const all = real.flat(); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (const p of all) { const x = p % BW, y = (p / BW) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } const tall = (y1 - y0) > 1.3 * (x1 - x0);
    const kk = Math.min(6, total); const sl = Array.from({ length: kk }, () => []); const slotOf = (x, y) => { const u = tall ? (y - y0) + 14 * Math.sin(x / 23) : (x - x0) + 14 * Math.sin(y / 23); return Math.max(0, Math.min(kk - 1, Math.floor(u / ((tall ? y1 - y0 : x1 - x0) + 1) * kk))); }; for (const p of body) sl[slotOf(p % BW, (p / BW) | 0)].push(p); for (const d of dots) { let sx = 0, sy = 0; for (const p of d) { sx += p % BW; sy += (p / BW) | 0; } const k = slotOf(sx / d.length, sy / d.length); for (const p of d) sl[k].push(p); }
    const mk2 = cells => { const m = new Uint8Array(BW * BH); let a0 = 1e9, a1 = -1, b0 = 1e9, b1 = -1; for (const p of cells) { m[p] = 1; const x = p % BW, y = (p / BW) | 0; if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; } return { kind: 'body', mask: m, bbox: { x0: a0, y0: b0, x1: a1, y1: b1 }, n: cells.length }; };
    return { pieces: sl.filter(a => a.length).map(mk2), dotsFound: real.length - 1, inkTotal: all.length };
  }
  const nd = dots.length;
  const k = Math.max(nd ? 1 : 2, Math.min(5, total - nd));
  const mk = (cells, kind) => { const m = new Uint8Array(BW * BH); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (const p of cells) { m[p] = 1; const x = p % BW, y = (p / BW) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { kind, mask: m, bbox: { x0, y0, x1, y1 }, n: cells.length }; };
  const out = dots.map(d => mk(d, 'dot'));
  let bx0 = 1e9, bx1 = -1; for (const p of body) { const x = p % BW; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; }
  const sl = Array.from({ length: k }, () => []); for (const p of body) { const x = p % BW, y = (p / BW) | 0; const u = (x - bx0) + 14 * Math.sin(y / 23); sl[Math.max(0, Math.min(k - 1, Math.floor(u / (bx1 - bx0 + 1) * k)))].push(p); }
  sl.forEach(s => { if (s.length) out.push(mk(s, 'body')); });
  return { pieces: out, dotsFound: nd, inkTotal: real.reduce((s, c) => s + c.length, 0) };
}

// Two-piece puzzle cut (exactly 2 body pieces, S-curve edge across one stroke, dots stay with the piece they lie on). Parameters come from CUTS; if the S-curve would split the ink into more than two connected parts on this renderer, the wave is reduced step by step (never more than 2 pieces).
// Jigsaw cut: straight inner cut line with a round tab (piece A) and socket (piece B) set on the stroke centre; the outer outline is the glyph mask itself, never altered.
function cutKnob(g, { cx = .5, cy = .5, th = 90, kr = .4, nk = .2, dir = 1, along = 0 } = {}) {
  const ink = new Uint8Array(BW * BH); const d = render(g).data; for (let i = 0; i < BW * BH; i++) ink[i] = d[i * 4 + 3] >= 128 ? 1 : 0;
  const lab = new Int32Array(BW * BH).fill(-1), comps = []; for (let i = 0; i < BW * BH; i++) { if (!ink[i] || lab[i] !== -1) continue; const id = comps.length, st = [i], cells = []; lab[i] = id; while (st.length) { const p = st.pop(); cells.push(p); const x = p % BW, y = (p / BW) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= BW || yy >= BH) continue; const q = yy * BW + xx; if (ink[q] && lab[q] === -1) { lab[q] = id; st.push(q); } } } comps.push(cells); }
  comps.sort((a, b) => b.length - a.length); const big = comps.filter(c => c.length >= 40), body = big[0], dots = big.slice(1);
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (const p of body) { const x = p % BW, y = (p / BW) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const px = x0 + cx * (x1 - x0), py = y0 + cy * (y1 - y0), t = th * Math.PI / 180, lx = Math.cos(t), ly = Math.sin(t), nx = -ly * dir, ny = lx * dir; // l = along the cut line, n = from A (u<0) towards B? (A has u<0 where u = (p-pt).n_fixed)
  const bm = new Uint8Array(BW * BH); for (const p of body) bm[p] = 1;
  // stroke run along the cut line nearest to the cut point: scan v from -400..400
  let best = null, cur = null; for (let v = -400; v <= 400; v++) { const x = Math.round(px + lx * v), y = Math.round(py + ly * v); const on = x >= 0 && y >= 0 && x < BW && y < BH && bm[y * BW + x]; if (on) { if (!cur) cur = { a: v, b: v }; else cur.b = v; } else if (cur) { const mid = (cur.a + cur.b) / 2, len = cur.b - cur.a + 1; if (!best || Math.abs(mid - along) < Math.abs((best.a + best.b) / 2 - along)) best = { ...cur, len }; cur = null; } }
  if (cur) { cur.len = cur.b - cur.a + 1; if (!best || Math.abs((cur.a + cur.b) / 2 - along) < Math.abs((best.a + best.b) / 2 - along)) best = cur; }
  if (!best) return null; const T = best.len, vm = (best.a + best.b) / 2, r = kr * T, h = nk * T, cxk = px + lx * vm, cyk = py + ly * vm;
  const A = [], B = []; const side = (x, y) => (x - px) * nx + (y - py) * ny; // <0 : A ; >=0 : B
  for (const p of body) { const x = p % BW, y = (p / BW) | 0; let a = side(x, y) < 0; // knob lives on the B side of the line but belongs to A
    if (!a) { const u = side(x, y), v = (x - cxk) * lx + (y - cyk) * ly; const wN = h + .9 * h * Math.pow(Math.max(0, 1 - u / (.9 * r)), 2); const inNeck = u < r * 1.1 && Math.abs(v) <= wN; const inHead = Math.hypot(u - r * 1.55, v) <= r; if (inNeck || inHead) a = true; }
    (a ? A : B).push(p); }
  for (const dd of dots) { let sx = 0, sy = 0; for (const p of dd) { sx += p % BW; sy += (p / BW) | 0; } (side(sx / dd.length, sy / dd.length) < 0 ? A : B).push(...dd); }
  const mk = (cells, w) => { const mm = new Uint8Array(BW * BH); let a0 = 1e9, a1 = -1, b0 = 1e9, b1 = -1; for (const p of cells) { mm[p] = 1; const x = p % BW, y = (p / BW) | 0; if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; } return { kind: 'body', mask: mm, bbox: { x0: a0, y0: b0, x1: a1, y1: b1 }, n: cells.length, w }; };
  return { pieces: [mk(A, 'A'), mk(B, 'B')], ampUsed: 'knob', ampFull: 'knob', inkTotal: body.length + dots.reduce((s, d) => s + d.length, 0) };
}
export function cutGlyph2(glyph) {
  if (KNOB[glyph]) { const k = cutKnob(glyph, KNOB[glyph]); if (k) return k; }
  const img = render(glyph), a = img.data, ink = new Uint8Array(BW * BH); for (let i = 0; i < BW * BH; i++) ink[i] = a[i * 4 + 3] >= 128 ? 1 : 0;
  const label = (mask) => { const lab = new Int32Array(BW * BH).fill(-1), comps = []; for (let i = 0; i < BW * BH; i++) { if (!mask[i] || lab[i] !== -1) continue; const id = comps.length, st = [i], cells = []; lab[i] = id; while (st.length) { const p = st.pop(); cells.push(p); const px = p % BW, py = (p / BW) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= BW || ny >= BH) continue; const q = ny * BW + nx; if (mask[q] && lab[q] === -1) { lab[q] = id; st.push(q); } } } comps.push(cells); } return comps; };
  const comps = label(ink).filter(c => c.length >= 40).sort((p, q) => q.length - p.length); const body = comps[0] || [], dots = comps.slice(1);
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (const p of body) { const x = p % BW, y = (p / BW) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, P = CUTS[glyph] || { cx: .5, cy: .5, th: 0, W: .12, amp: 0, lam: 2.2 };
  const px = x0 + P.cx * bw, py = y0 + P.cy * bh, W = P.W * Math.max(bw, bh), t = P.th * Math.PI / 180, dx = Math.cos(t), dy = Math.sin(t), nx = -dy, ny = dx;
  const side = (x, y, amp) => { const u = (x - px) * nx + (y - py) * ny, v = (x - px) * dx + (y - py) * dy; return u - amp * W * Math.sin(2 * Math.PI * v / (P.lam * W)); };
  for (const k of [1, .75, .5, .25, 0]) {
    const amp = P.amp * k, A = [], B = []; for (const p of body) (side(p % BW, (p / BW) | 0, amp) < 0 ? A : B).push(p);
    const m = new Uint8Array(BW * BH); for (const p of A) m[p] = 1; const nA = label(m).length; const m2 = new Uint8Array(BW * BH); for (const p of B) m2[p] = 1; const nB = label(m2).length;
    if (nA !== 1 || nB !== 1 || Math.min(A.length, B.length) < .2 * body.length) continue;
    for (const d of dots) { let sx = 0, sy = 0; for (const p of d) { sx += p % BW; sy += (p / BW) | 0; } (side(sx / d.length, sy / d.length, amp) < 0 ? A : B).push(...d); }
    const mk = (cells, w) => { const mm = new Uint8Array(BW * BH); let a0 = 1e9, a1 = -1, b0 = 1e9, b1 = -1; for (const p of cells) { mm[p] = 1; const x = p % BW, y = (p / BW) | 0; if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; } return { kind: 'body', mask: mm, bbox: { x0: a0, y0: b0, x1: a1, y1: b1 }, n: cells.length, w }; };
    return { pieces: [mk(A, 'A'), mk(B, 'B')], ampUsed: k, ampFull: P.amp, inkTotal: body.length + dots.reduce((s, d) => s + d.length, 0) };
  }
  return null;
}
// Snap helper tolerance (layout px). Jigsaw letters (tab/socket) snap closer: the child should see the tab sit in the socket, the snap only finishes the last few pixels.
export function mergeTol(dim, jigsaw) { return jigsaw ? Math.min(60, Math.max(40, .18 * dim)) : Math.max(55, .3 * dim); }
function canvasFull() { const c = document.createElement('canvas'); c.width = BW; c.height = BH; c.className = 'asmx-sil'; c.style.left = '0'; c.style.top = '0'; c.style.opacity = 0; c.style.transition = 'opacity .5s'; c.style.zIndex = 2; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#d62f1f'; const m = fitFont(x, cur_glyph); x.fillText(cur_glyph, BW / 2, BH / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); return c; }
let cur_glyph = '';
function canvasOf(piece, color, pad = 6) { const { x0, y0, x1, y1 } = piece.bbox; const w = x1 - x0 + 1 + pad * 2, h = y1 - y0 + 1 + pad * 2; const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const im = x.createImageData(w, h); const col = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) if (piece.mask[yy * BW + xx]) { const o = ((yy - y0 + pad) * w + (xx - x0 + pad)) * 4; im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); return { c, pad }; }
const sizes = l => { return [2]; const out = [2]; for (const n of [3, 4, 5, 6]) { if (n > (store.s.asmMax || 4)) continue; out.push(n); } return out; };
// letters whose parts look alike are never used as distractors for each other
const GROUPS = ['بتثنيئى', 'جحخ', 'دذ', 'رزو', 'سش', 'صض', 'طظ', 'عغ', 'فق', 'كل', 'اأإآ', 'هة', 'م'];
const grpOf = g => GROUPS.findIndex(q => q.includes(g));
// 20x20 shape signature of a piece (stretched to its box) and a similarity score; distractors must differ from the real halves
function sig(p) { const { x0, y0, x1, y1 } = p.bbox, w = x1 - x0 + 1, h = y1 - y0 + 1, N = 20, g = new Uint8Array(N * N); for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) if (p.mask[yy * BW + xx]) g[Math.min(N - 1, ((yy - y0) / h * N) | 0) * N + Math.min(N - 1, ((xx - x0) / w * N) | 0)] = 1; return { g, ar: w / h }; }
function sim(a, b) { let i = 0, u = 0; for (let k = 0; k < a.g.length; k++) { if (a.g[k] && b.g[k]) i++; if (a.g[k] || b.g[k]) u++; } const iou = u ? i / u : 0; const arClose = Math.abs(Math.log(a.ar / b.ar)) < .3; return arClose ? iou + .12 : iou; }
if (typeof document !== 'undefined' && !document.getElementById('asmx2-puzzle-style')) { const st = document.createElement('style'); st.id = 'asmx2-puzzle-style'; st.textContent = '.g-assemble .asmx2-card{background:none!important;border:none!important;box-shadow:none!important}.g-assemble .asmx2-card .asmx2-piece{filter:drop-shadow(0 4px 4px #0006)}.g-assemble .asmx2-card.merged .asmx2-piece{filter:drop-shadow(0 0 14px #ffd23f)}'; document.head.appendChild(st); } // puzzle pieces have no card/square behind them
let CW = 230, CH = 200; const INK = '#d62f1f';
export default {
  id: 'assemble', title: 'تجميع أجزاء الحرف', icon: '٢',
  playable: () => true,
  mount(root, ctx) {
    const l = ctx.letter; let alive = true; const wrap = el('div', 'g-assemble asmx asmx2'); root.innerHTML = ''; root.appendChild(wrap);
    const G = shownGlyph(l); cur_glyph = G; const DL = (e, x) => { (window.__asmLog = window.__asmLog || []).push([Math.round(performance.now()), e, x === undefined ? '' : x]); }; /* diagnostic */ const levels = sizes(l); let lv = 0, wrongs = 0, helped = 0; const rs = {};
    const prompt = el('div', 'g-prompt', 'اسمع اسم الحرف، ثم اسحب القطعتين الصحيحتين وقرّبهما ليكوّنا الحرف'); wrap.appendChild(prompt);
    const react = buddy(wrap, 'as-buddy'); const hear = el('button', 'btn asmx2-hear', '🔊 أعد السماع'); wrap.appendChild(hear); if (isBlockedAudio(l.sound)) { hear.hidden = true; hear.disabled = true; } /* لا زر ميت لصوت محجوب */ hear.onclick = () => { react('hop'); helped++; store.log('assemble', l.id, 'help'); audio.voice(l.sound); };
    const play = el('div', 'asmx2-play'); wrap.appendChild(play);
    const K = () => { const w = root.closest('#stage') || root; return w.getBoundingClientRect().width / (w.offsetWidth || 1); };
    const hp = pointHint(wrap, { game: 'assemble', avoid: () => [...wrap.querySelectorAll('.asmx2-card, .g-prompt, .asmx2-hear, .as-buddy')] }); const lvBadge = el('div', 'asm-lv', ''); wrap.appendChild(lvBadge);
    function level() {
      lvBadge.textContent = `المستوى ${lv + 1} من ${levels.length}`.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
      DL('level', lv); play.innerHTML = ''; const total = levels[lv]; let merged = false;
      CW = 430; CH = 340;
      const cut2 = cutGlyph2(G) || { pieces: cutGlyph(G, 2, l.dots ? l.dots.count : 0).pieces.map((p, i) => Object.assign(p, { w: 'AB'[i] })) }; // two pieces only, no distractors (owner 16:40 puzzle spec)
      const [A, B] = cut2.pieces; const chosen = [];
      const maxDim = Math.max(...[A, B].map(p => Math.max(p.bbox.x1 - p.bbox.x0 + 1, p.bbox.y1 - p.bbox.y0 + 1))); const S = Math.min(1, (CH - 26) / maxDim, (CW - 26) / maxDim);
      const items = [{ p: A, ok: true, w: 'A' }, { p: B, ok: true, w: 'B' }, ...chosen.map(d => ({ p: d.p, ok: false, from: d.from }))];
      const area = () => play.getBoundingClientRect();
      const cols = Math.min(3, items.length), rows = Math.ceil(items.length / cols); const slots = shuffle(Array.from({ length: items.length }, (_, i) => i));
      const PW = play.offsetWidth || 1300, PH = play.offsetHeight || 560;
      const ext = [];
      { const o = document.createElement('canvas'); o.width = BW; o.height = BH; o.className = 'asmx2-outline'; drawGlyph(o.getContext('2d'), G, 'rgba(70,70,70,.30)', 'rgba(50,50,50,.50)', 4); o.style.cssText = `position:absolute;pointer-events:none;z-index:0;width:${BW * S}px;height:${BH * S}px;left:${(PW - BW * S) / 2}px;top:${(PH - BH * S) / 2}px`; play.appendChild(o); } // faint full-letter outline (guide, not a target)
      items.forEach((it, i) => {
        const card = el('div', 'asmx2-card'); card.style.width = CW + 'px'; card.style.height = CH + 'px';
        const { c } = canvasOf(it.p, it.w === 'A' ? '#e8453c' : '#2f8fe0', 0); const sc = Math.min(S, (CW - 26) / c.width, (CH - 26) / c.height); c.style.width = c.width * sc + 'px'; c.style.height = c.height * sc + 'px'; c.className = 'asmx2-piece'; card.appendChild(c);
        const sl = slots[i], cx = sl % cols, cy = (sl / cols) | 0, cw = PW / cols, ch = PH / rows; const jx = (cw - CW) * .35 * (Math.random() - .5), jy = (ch - CH) * .35 * (Math.random() - .5);
        card.style.left = Math.max(0, Math.min(PW - CW, cx * cw + (cw - CW) / 2 + jx)) + 'px'; card.style.top = Math.max(0, Math.min(PH - CH, cy * ch + (ch - CH) / 2 + jy)) + 'px'; play.appendChild(card);
        const rec = { node: card, piece: c, ok: it.ok, w: it.w, sc, p: it.p }; ext.push(rec);
        const clamp = () => { const r = card.getBoundingClientRect(), a = area(), k = K(); let dx = 0, dy = 0; if (r.left < a.left) dx = a.left - r.left; else if (r.right > a.right) dx = a.right - r.right; if (r.top < a.top) dy = a.top - r.top; else if (r.bottom > a.bottom) dy = a.bottom - r.bottom; if (dx || dy) { const tx = parseFloat(card.dataset.tx || 0) + dx / k, ty = parseFloat(card.dataset.ty || 0) + dy / k; card.dataset.tx = tx; card.dataset.ty = ty; card.style.transform = `translate(${tx}px,${ty}px)`; } };
        // Option 1 (Taha): when a drag starts, the pop-in (cardpop) of THAT card ends at once, without a size jump under the finger: the grab point stays under the pointer and the card follows the pointer fully. Cards nobody touches keep their pop-in.
        const endPop = (e) => { const run = card.getAnimations ? card.getAnimations().filter(a => a.animationName === 'cardpop') : []; if (!run.length) return; const r0 = card.getBoundingClientRect(), w0 = card.offsetWidth || r0.width, s = r0.width / (w0 || 1), k = K(); run.forEach(a => a.finish()); if (e && s > 0 && Math.abs(s - 1) > .001) { const cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2; rec.off = { x: (e.clientX - cx) * (1 - 1 / s) / k, y: (e.clientY - cy) * (1 - 1 / s) / k }; const tx = parseFloat(card.dataset.tx || 0) + rec.off.x, ty = parseFloat(card.dataset.ty || 0) + rec.off.y; card.dataset.tx = tx; card.dataset.ty = ty; card.style.transform = `translate(${tx}px,${ty}px)`; } };
        draggable(card, { onStart: (n, e) => { rec.off = null; { const r0 = card.getBoundingClientRect(); rec.start = { x: r0.left + r0.width / 2, y: r0.top + r0.height / 2 }; } endPop(e); card.style.zIndex = 20 + (++z); }, onMove: () => { if (rec.off) { const tx = parseFloat(card.dataset.tx || 0) + rec.off.x, ty = parseFloat(card.dataset.ty || 0) + rec.off.y; card.dataset.tx = tx; card.dataset.ty = ty; card.style.transform = `translate(${tx}px,${ty}px)`; } clamp(); }, onDrop: node => { clamp(); settle(rec); { const r1 = card.getBoundingClientRect(); if (rec.start && Math.hypot(r1.left + r1.width / 2 - rec.start.x, r1.top + r1.height / 2 - rec.start.y) > 20) rec.placed = true; /* this piece has now really been moved once */ } return true; } });
      });
      let z = 0;
      window.__asmLayout = { PW, PH, ow: play.offsetWidth, oh: play.offsetHeight, lv, pos: ext.map(o => [o.node.style.left, o.node.style.top, o.w || '-']) }; // diagnostic: layout inputs at level start
      const ctr = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      function settle(rec) {
        DL('settle', (rec.w || 'D') + (merged ? ' (merged)' : '') + ' lv' + lv);
        if (merged) return; const k = K();
        if (!rec.ok) { // a distractor dropped on top of a real half is nudged away; it never merges
          for (const o of ext) { if (!o.ok) continue; const a = rec.node.getBoundingClientRect(), b = o.node.getBoundingClientRect(); const ov = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)); if (ov > a.width * a.height * .35) { audio.no(); hp.wrong(() => (ext.find(o => o.ok && !o.node.classList.contains('merged')) || {}).node); wrongs++; store.log('assemble', l.id, 'wrong'); const tx = parseFloat(rec.node.dataset.tx || 0), ty = parseFloat(rec.node.dataset.ty || 0); rec.node.style.transition = 'transform .3s'; const dir = ctr(a).x < ctr(b).x ? -1 : 1; rec.node.dataset.tx = tx + dir * (CW + 20); rec.node.style.transform = `translate(${tx + dir * (CW + 20)}px,${ty}px)`; setTimeout(() => { rec.node.style.transition = ''; const r2 = rec.node.getBoundingClientRect(), a2 = area(); if (r2.left < a2.left || r2.right > a2.right) { const t2 = parseFloat(rec.node.dataset.tx) - dir * 2 * (CW + 20); rec.node.dataset.tx = t2; rec.node.style.transform = `translate(${t2}px,${ty}px)`; } setTimeout(() => { if (!merged) uncover(rec); }, 60); /* the nudged distractor must not land on the other half */ }, 340); break; } }
          return; }
        const me = ext.find(o => o.w === rec.w), other = ext.find(o => o.ok && o.w !== rec.w); if (!other) return;
        // expected vector from the other half's centre to this one, from the real cut geometry
        const bc = p => ({ x: (p.bbox.x0 + p.bbox.x1) / 2, y: (p.bbox.y0 + p.bbox.y1) / 2 }); const cm = bc(me.p), co = bc(other.p);
        const exp = { x: (cm.x - co.x) * S, y: (cm.y - co.y) * S }; const a = ctr(me.piece.getBoundingClientRect()), b = ctr(other.piece.getBoundingClientRect()); const act = { x: (a.x - b.x) / k, y: (a.y - b.y) / k };
        const tol = mergeTol(Math.max(me.piece.offsetWidth, me.piece.offsetHeight), !!KNOB[G]); const dist = Math.hypot(exp.x - act.x, exp.y - act.y);
        if (dist <= tol) { mergeNow(me, other, { x: exp.x - act.x, y: exp.y - act.y }); return; }
        { // wrong attempt (owner 22:44, restricted 22:45: never on the first positioning of the first piece, only when the other piece has already been moved): the piece was really dragged (moved > 20 screen px from where it was picked up) and released in the work area (centres within 1.5 x the larger piece side (width or height) of the other piece, or the pieces overlap > 15% of the smaller one) without fitting. Far-away drops and taps without a move are not counted.
          const pa = me.piece.getBoundingClientRect(), pb = other.piece.getBoundingClientRect(), cn = me.node.getBoundingClientRect(); const ov = Math.max(0, Math.min(pa.right, pb.right) - Math.max(pa.left, pb.left)) * Math.max(0, Math.min(pa.bottom, pb.bottom) - Math.max(pa.top, pb.top));
          const moved = rec.start ? Math.hypot(cn.left + cn.width / 2 - rec.start.x, cn.top + cn.height / 2 - rec.start.y) : 0; const cd = Math.hypot((pa.left + pa.right - pb.left - pb.right) / 2, (pa.top + pa.bottom - pb.top - pb.bottom) / 2); const near = cd <= 1.5 * Math.max(pa.width, pa.height, pb.width, pb.height) || ov > .15 * Math.min(pa.width * pa.height, pb.width * pb.height);
          DL('drop', 'lv' + lv + ' moved' + Math.round(moved) + ' cd' + Math.round(cd) + ' near' + near);
          if (moved > 20 && near && other.placed) { audio.no(); hp.wrong(() => other.node); wrongs++; store.log('assemble', l.id, 'wrong'); DL('wrongFit', 'lv' + lv); } }
        uncover(rec);
      }
      // a dropped card must never hide another card (the child could not pick it up any more): slide it sideways until the other card shows again (stays inside the area)
      function uncover(rec) { const k = K(); const others = ext.filter(o => o !== rec && !o.node.classList.contains('merged')); const cov = (a, b) => { const bx = b.left + b.width / 2, by = b.top + b.height / 2; return bx > a.left && bx < a.right && by > a.top && by < a.bottom; }; const a = rec.node.getBoundingClientRect(), rb = others.map(o => o.node.getBoundingClientRect()); const hidden = rb.filter(b => cov(a, b)); if (!hidden.length) return; // only when another card's centre is hidden: halves legitimately overlap while the child is lining them up
        // ONE slide for all covered cards: a slide per covered card could cancel itself out (two covered centres on opposite sides = net 0) and leave the card hidden. Try sideways offsets (nearest first, both sides) and take the first where no card centre stays covered; if none, the old single slide.
        const ar = area(); const b0 = hidden[0]; const dir0 = (a.left + a.width / 2) < (b0.left + b0.width / 2) ? -1 : 1; let best = null; for (const m of [.65, -.65, 1.3, -1.3, 1.95, -1.95]) { let dx = dir0 * m * a.width; let nl = Math.max(ar.left, Math.min(ar.right - a.width, a.left + dx)); dx = nl - a.left; if (Math.abs(dx) < 1) continue; const na = { left: a.left + dx, right: a.right + dx, top: a.top, bottom: a.bottom }; if (!rb.some(b => cov(na, b))) { best = dx; break; } }
        if (best === null) { let dx = dir0 * (a.width * .65); if (a.left + dx < ar.left || a.right + dx > ar.right) dx = -dx; let nl = Math.max(ar.left, Math.min(ar.right - a.width, a.left + dx)); best = nl - a.left; }
        const tx = parseFloat(rec.node.dataset.tx || 0) + best / k, ty = parseFloat(rec.node.dataset.ty || 0); rec.node.style.transition = 'transform .25s'; rec.node.dataset.tx = tx; rec.node.dataset.ty = ty; rec.node.style.transform = `translate(${tx}px,${ty}px)`; setTimeout(() => { rec.node.style.transition = ''; }, 300); }
      function queueMergePulse(pieces) {
        // Let the actual CSS entrance finish before animating the same filter.
        // Spend its time inside the existing 2.2s envelope; do not delay completion.
        const start = performance.now();
        const entered = pieces.map(piece => new Promise(resolve => {
          const fade = (piece.getAnimations?.() || []).find(a => a.transitionProperty === 'filter');
          if (!fade) { setTimeout(() => resolve(true), 500); return; }
          let timer;
          const settled = ready => {
            clearTimeout(timer);
            piece.removeEventListener('transitionend', end);
            piece.removeEventListener('transitioncancel', end);
            resolve(ready);
          };
          const end = ev => { if (ev.target === piece && ev.propertyName === 'filter') settled(ev.type === 'transitionend'); };
          piece.addEventListener('transitionend', end);
          piece.addEventListener('transitioncancel', end);
          timer = setTimeout(() => settled(fade.playState === 'finished'), 700);
        }));
        void Promise.all(entered).then(done => {
          if (!done.every(Boolean) || !alive || store.s.reduce || pieces.some(p => !p.isConnected || !p.animate)) return;
          const duration = 2200 - (performance.now() - start);
          if (duration <= 0) return;
          const pulse = [14, 16, 0, 16, 14].map(px => ({ filter: `drop-shadow(0 0 ${px}px #ffd23f)` }));
          const active = pieces.map(p => p.animate(pulse, { duration }));
          const guard = new MutationObserver(() => { if (store.s.reduce) active.forEach(a => a.cancel()); });
          guard.observe(document.body, { attributes: true, attributeFilter: ['class'] });
          void Promise.allSettled(active.map(a => a.finished)).then(() => guard.disconnect());
        });
      }
      async function mergeNow(me, other, d) {
        DL('mergeNow', 'lv' + lv + ' by ' + me.w); hp.right(); merged = true; const tx = parseFloat(me.node.dataset.tx || 0) + d.x, ty = parseFloat(me.node.dataset.ty || 0) + d.y; me.node.style.transition = 'transform .25s'; me.node.dataset.tx = tx; me.node.dataset.ty = ty; me.node.style.transform = `translate(${tx}px,${ty}px)`; me.node.dataset.locked = 1; other.node.dataset.locked = 1; audio.pop();
        await new Promise(r => setTimeout(r, 300)); if (!alive) return;
        const jig = !!KNOB[G]; let tHold = 0;
        if (jig) { // jigsaw letter: the finished letter slides onto the grey shadow (the placement spot), then holds ~2.5 s with a soft glow before the completion screen
          const ol = play.querySelector('.asmx2-outline'), A = ext.find(o => o.w === 'A');
          if (ol && A) { const kk = K(), r0 = ol.getBoundingClientRect(), ar = A.piece.getBoundingClientRect(); const dx = (r0.left + A.p.bbox.x0 * (r0.width / BW) - ar.left) / kk, dy = (r0.top + A.p.bbox.y0 * (r0.height / BH) - ar.top) / kk;
            for (const o of [me, other]) { const tx2 = parseFloat(o.node.dataset.tx || 0) + dx, ty2 = parseFloat(o.node.dataset.ty || 0) + dy; o.node.style.transition = 'transform .45s'; o.node.dataset.tx = tx2; o.node.dataset.ty = ty2; o.node.style.transform = `translate(${tx2}px,${ty2}px)`; }
            await new Promise(r => setTimeout(r, 500)); if (!alive) return; }
          tHold = Date.now();
        }
        for (const o of ext) if (!o.ok) o.node.style.opacity = 0; for (const o of [me, other]) { o.node.classList.add('merged'); } if (jig && !store.s.reduce) queueMergePulse([me.piece, other.piece]); play.classList.add('done'); react('hop'); audio.win(); { const rg = el('div', 'asmx2-ring'); const a0 = me.node.getBoundingClientRect(), b0 = other.node.getBoundingClientRect(), pr0 = play.getBoundingClientRect(); rg.style.left = ((a0.left + b0.right) / 2 - pr0.left) + 'px'; rg.style.top = ((a0.top + b0.bottom) / 2 - pr0.top) + 'px'; play.appendChild(rg); setTimeout(() => rg.remove(), 900); }
        const pr = me.piece.getBoundingClientRect(), qr = other.piece.getBoundingClientRect(), w = root.getBoundingClientRect(); reinforce(wrap, (pr.left + qr.right) / 2 - w.left, (pr.top + qr.bottom) / 2 - w.top, 'أحسنت!');
        await audio.voice(l.sound); if (!alive) return; await new Promise(r => setTimeout(r, 900)); if (!alive) return; if (jig) { const rest = 2500 - (Date.now() - tHold); if (rest > 0) await new Promise(r => setTimeout(r, rest)); if (!alive) return; const ol2 = play.querySelector('.asmx2-outline'); if (ol2) { ol2.style.transition = 'opacity .5s'; ol2.style.opacity = 0; } /* the grey shadow is hidden once the letter is complete */ } store.round(rs, 'assemble', l.id, lv, levels.length, wrongs, helped); lv++; DL('lv++', lv);
        if (lv < levels.length) { level(); return; }
        store.outcome('assemble', l.id, wrongs, helped || rs.hint, { rounds: levels.length }); store.done('assemble', l.id); againBtn(wrap, ctx); if (alive) audio.phrase('praise_ahsant');
      }
      window.__asm = { total, levels, lv, S, items: ext, area, merged: () => merged, expect: () => { const me = ext.find(o => o.w === 'B'), other = ext.find(o => o.w === 'A'); const bc = p => ({ x: (p.bbox.x0 + p.bbox.x1) / 2, y: (p.bbox.y0 + p.bbox.y1) / 2 }); return { x: (bc(me.p).x - bc(other.p).x) * S * K(), y: (bc(me.p).y - bc(other.p).y) * S * K() }; } };
      if (audio.PROMPT_ON) audio.prompt('assemble_prompt').then(() => { if (alive) audio.voice(l.sound); }); else audio.voice(l.sound);
    }
    play.style.position = 'absolute';
    Promise.resolve(document.fonts.load(FONT, G)).catch(() => {}).then(() => { if (alive) level(); });
    return { destroy() { hp.destroy(); alive = false; audio.stop(); } };
  },
};
window.__cut = cutGlyph;
export const GEO = { BW, BH, FONT };
export function drawGlyph(x, glyph, fill, stroke, lw = 6) { x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const m = fitFont(x, glyph); const y = BH / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; if (fill) { x.fillStyle = fill; x.fillText(glyph, BW / 2, y); } if (stroke) { x.lineJoin = 'round'; x.lineWidth = lw; x.strokeStyle = stroke; x.strokeText(glyph, BW / 2, y); } }

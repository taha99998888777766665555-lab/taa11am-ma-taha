// Game 10 (rebuilt, Phase 3): build the letter from shapes.
// The real glyph is drawn HOLLOW (outline only). Its ink area is covered by spots (a grid of shape-sized cells that lie inside the glyph, plus one spot on every dot).
// Each spot shows the faint outline of a star / circle / square; the child drags the matching shape from the tray into it. When every spot is filled, the shapes dissolve
// into the real solid letter, which is then named aloud. Spot size is chosen so the body needs at most 14 shapes. Dots are filled too.
import { el, store, audio, draggable, win, againBtn, shuffle, reinforce, shownGlyph } from '../core/core.js';
import { cutGlyph, drawGlyph, GEO } from './assemble.js';
import { pointHint } from './hint.js';
const KINDS = ['star', 'circle', 'square'];
const LV = [{ sizes: [84, 96, 110, 124, 140], max: 9, th: .12 }, { sizes: [58, 64, 72, 84, 96], max: 17, th: .08 }, { sizes: [40, 44, 48, 52, 58, 64, 72, 84], max: 30, th: .05 }];
export function planSpots(l, lv = 2) {
  const { BW, BH } = GEO; const { pieces } = cutGlyph(shownGlyph(l), 3, l.dots ? l.dots.count : 0); const body = new Uint8Array(BW * BH); const dots = [];
  for (const p of pieces) { if (p.kind === 'body') for (let i = 0; i < p.mask.length; i++) { if (p.mask[i]) body[i] = 1; } else dots.push(p); }
  let spots = [];
  for (const S of LV[lv].sizes) { spots = [];
    let bx0 = BW, bx1 = 0, by0 = BH, by1 = 0; for (let i = 0; i < body.length; i++) if (body[i]) { const x = i % BW, y = (i / BW) | 0; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
    for (let gy = by0 - S / 2; gy <= by1 + S / 2; gy += S) for (let gx = bx0 - S / 2; gx <= bx1 + S / 2; gx += S) { let c = 0, t = 0; for (let y = gy | 0; y < gy + S; y += 3) for (let x = gx | 0; x < gx + S; x += 3) { t++; if (x >= 0 && y >= 0 && x < BW && y < BH && body[y * BW + x]) c++; } if (t && c / t >= LV[lv].th) spots.push({ x: gx + S / 2, y: gy + S / 2, s: S, body: 1 }); }
    if (spots.length <= LV[lv].max) break; }
  const d = dots.map(p => ({ x: (p.bbox.x0 + p.bbox.x1) / 2, y: (p.bbox.y0 + p.bbox.y1) / 2, s: Math.max(p.bbox.x1 - p.bbox.x0, p.bbox.y1 - p.bbox.y0) + 14, dot: 1 }));
  /* alef (owner 21:09): the hamza is too small for the grid, so it got no spot and stayed an empty outline. Ink left uncovered by every grid spot, as a blob of at least 12x12 px and 150 px of ink, gets one spot like a dot. Alef only; any error here leaves the old result. */
  const hz = []; if (shownGlyph(l) === '\u0623') { try { const cov = new Uint8Array(BW * BH); for (const s of spots) for (let y = Math.max(0, (s.y - s.s / 2) | 0); y < Math.min(BH, s.y + s.s / 2); y++) for (let x = Math.max(0, (s.x - s.s / 2) | 0); x < Math.min(BW, s.x + s.s / 2); x++) cov[y * BW + x] = 1;
    const seen = new Uint8Array(BW * BH); for (let i = 0; i < body.length; i++) { if (!body[i] || cov[i] || seen[i]) continue; const st = [i]; seen[i] = 1; let n = 0, x0 = BW, x1 = 0, y0 = BH, y1 = 0; while (st.length) { const p = st.pop(); n++; const px = p % BW, py = (p / BW) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; for (const q of [p - 1, p + 1, p - BW, p + BW]) { if (q < 0 || q >= body.length || seen[q] || !body[q] || cov[q]) continue; if (Math.abs((q % BW) - px) > 1) continue; seen[q] = 1; st.push(q); } } if (n >= 150 && x1 - x0 >= 12 && y1 - y0 >= 12) hz.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, s: Math.max(x1 - x0, y1 - y0) + 14, dot: 1 }); } } catch (e) { hz.length = 0; } }
  return [...spots, ...d, ...hz].map((s, i) => ({ ...s, k: KINDS[i % 3] }));
}
export default { id: 'shapes', title: 'ابنِ الحرف من الأشكال', icon: '١٠',
  mount(root, ctx) {
    const l = ctx.letter; let alive = true; const wrap = el('div', 'g-shapes shx'); root.innerHTML = ''; root.appendChild(wrap); const hp = pointHint(wrap, { game: 'shapes', avoid: () => [...wrap.querySelectorAll('.shx-board, .shx-s, .asm-tray, .shape, .g-prompt')] }); let wrongs = 0, n = 0, lv = Math.max(0, Math.min(2, (store.s.shapesStart || 1) - 1));
    wrap.appendChild(el('div', 'g-prompt', 'املأ الحرف: ضع كل شكل في مكانه المناسب'));
    const board = el('div', 'shx-board'); wrap.appendChild(board); board.style.width = GEO.BW + 'px'; board.style.height = GEO.BH + 'px'; board.style.transformOrigin = '50% 0'; board.style.transform = 'translate(-6px,-6px) scale(1.12)';
    const tray = el('div', 'shx-tray'); wrap.appendChild(tray);
    /* short reinforcement after EACH round (the final one is the celebration in merge()): praise text + sparks over the board, the approved word أحسنت, never the letter name */
    window.__shxCheers = 0; const cheer = () => { const br = board.getBoundingClientRect(), wr = wrap.getBoundingClientRect(); reinforce(wrap, br.left - wr.left + br.width / 2, br.top - wr.top + br.height / 2, 'أحسنت'); audio.ok(); window.__shxCheers = (window.__shxCheers || 0) + 1; };
    function go() {
      if (!alive) return; n = 0; board.innerHTML = ''; tray.innerHTML = ''; const cv = document.createElement('canvas'); cv.width = GEO.BW; cv.height = GEO.BH; cv.className = 'shx-hollow'; drawGlyph(cv.getContext('2d'), shownGlyph(l), '#fffdf4', '#3a1d08', 5); board.appendChild(cv);
      const mk = document.createElement('canvas'); mk.width = GEO.BW; mk.height = GEO.BH; drawGlyph(mk.getContext('2d'), shownGlyph(l), '#000', null); const layer = el('div', 'shx-layer'); layer.style.cssText = `position:absolute;left:0;top:0;width:${GEO.BW}px;height:${GEO.BH}px;-webkit-mask-image:url(${mk.toDataURL()});mask-image:url(${mk.toDataURL()});-webkit-mask-size:100% 100%;mask-size:100% 100%`; board.appendChild(layer);
      const spots = planSpots(l, lv); const slots = spots.map(s => { const d = el('div', 'shx-s shx-' + s.k + ' slot'); d.style.cssText += `;left:${s.x - s.s / 2}px;top:${s.y - s.s / 2}px;width:${s.s}px;height:${s.s}px`; layer.appendChild(d); return { s, d, done: false }; });
      const COL = { star: '#f0b323', circle: '#2f8fe0', square: '#3aa655' };
      for (const sp of shuffle(spots.map((s, i) => ({ s, i })))) { const k = sp.s.k, sz = Math.min(64, Math.max(48, sp.s.s)); /* visible pieces: at least 48 px */ const p = el('div', 'shx-s shx-' + k + ' piece'); p.style.width = p.style.height = sz + 'px'; p.style.background = COL[k]; p.style.boxShadow = '0 0 0 3px #3a1d08, 0 4px 0 3px #0003'; tray.appendChild(p);
        draggable(p, { onDrop: node => { const br = board.getBoundingClientRect(), r = node.getBoundingClientRect(), sc = br.width / GEO.BW; const cx = (r.left + r.width / 2 - br.left) / sc, cy = (r.top + r.height / 2 - br.top) / sc;
          const near = slots.filter(q => !q.done && Math.hypot(cx - q.s.x, cy - q.s.y) <= Math.max(26, q.s.s * .7)).sort((a, b) => Math.hypot(cx - a.s.x, cy - a.s.y) - Math.hypot(cx - b.s.x, cy - b.s.y))[0];
          if (!near) return false;
          if (near.s.k !== k) { audio.no(); hp.wrong(() => (slots.find(q => !q.done && q.s.k === k) || {}).d); wrongs++; store.log('shapes', l.id, 'wrong'); return false; }
          hp.right(); near.done = true; near.d.style.background = COL[k]; near.d.classList.add('filled'); near.d.style.border = '0'; node.remove(); n++; audio.pop(); if (n === slots.length) { if (lv < 2) { cheer(); lv++; setTimeout(go, 1100); } else merge(); } return true; } }); }
      window.__shx = { level: lv, slots: slots.map(q => ({ k: q.s.k, x: q.s.x, y: q.s.y, dot: !!q.s.dot })), tray: () => [...tray.children] };
    }
    async function merge() {
      const full = document.createElement('canvas'); full.width = GEO.BW; full.height = GEO.BH; full.className = 'shx-hollow'; full.style.opacity = 0; full.style.transition = 'opacity .6s'; full.style.zIndex = 4; drawGlyph(full.getContext('2d'), shownGlyph(l), '#d62f1f', null); board.appendChild(full);
      await new Promise(r => setTimeout(r, 60)); full.style.opacity = 1; board.querySelectorAll('.shx-layer').forEach(d => { d.style.transition = 'opacity .6s'; d.style.opacity = 0; });
      win(wrap, root); store.outcome('shapes', l.id, wrongs, 0); store.done('shapes', l.id); await audio.voice(l.sound); if (alive) againBtn(wrap, ctx);
    }
    Promise.resolve(document.fonts.load(GEO.FONT, shownGlyph(l))).catch(() => {}).then(go);
    return { destroy() { hp.destroy(); alive = false; audio.stop(); } };
  } };

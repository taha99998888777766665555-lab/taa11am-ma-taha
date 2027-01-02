// Game 8: letter ninja. Letters float up in gentle arcs; a swipe through the target letter slices it into two halves along the swipe (soft sparkles, no violence). Distractors just wobble.
import { quickHint } from './hint.js';
import { createLetterArt } from '../shared/letter_art.js';
import { el, store, audio, win, buddy, againBtn, pointerPos, DATA, shuffle, reinforce, shownGlyph } from '../core/core.js';
export default { id: 'ninja', title: 'نينجا الحروف', icon: '٨',
  mount(root, ctx) {
    const l = ctx.letter; const W = 1100, H = 560; const wrap = el('div', 'g-ninja'); root.appendChild(wrap); wrap.appendChild(el('div', 'g-prompt', `اقطع حرف ${shownGlyph(l)} بإصبعك`));
    const react = buddy(wrap, 'nj-buddy', null); /* the picture belongs to THIS letter (letter_art table), never a fixed duck */ fetch('assets/data/letter_art.json').then(r => r.json()).then(j => { const a = createLetterArt(j).artFor(l.id); window.__ninjaArt = a; if (a.stand) { react.img.src = a.stand; react.img.style.visibility = ''; react.img.dataset.letter = String(l.id); } }).catch(() => {}); const score = el('div', 'nj-score', ''); wrap.appendChild(score); const upd = () => { score.textContent = `${got} من ${need}`.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); }; const cv = el('canvas', 'nj-cv'); cv.width = W; cv.height = H; wrap.appendChild(cv); const c = cv.getContext('2d'); const need = Math.max(1, Math.min(9, store.s.ninjaNeed || 3)); let got = 0, wrongs = 0, wlast = 0, finished = false; upd();
    const slow = [.8, 1.2, 1.8][Math.max(1, Math.min(3, store.s.ninjaSpeed || (store.s.difficulty === 1 ? 1 : 2))) - 1]; const items = [], halves = [], sparks = [], trail = []; const qh = quickHint('ninja', () => { if (store.s.hintGlow !== 0) items.forEach(it => { if (it.target && !it.cut) it.hint = 2.4; }); }); // after 2 wrong swipes in a row the correct letters get a pulsing ring for ~2 s; they keep moving
    const others = shuffle(DATA.letters.filter(x => x.id !== l.id));
    function spawn() { if (finished) return; const target = Math.random() < .45; const L = target ? l : others[Math.floor(Math.random() * 8)]; let x = 150 + Math.random() * (W - 300); for (let t = 0; t < 20; t++) { if (items.every(i => i.cut || Math.abs(i.x - x) > 260)) break; x = 150 + Math.random() * (W - 300); }
      const g = 140 * slow, apex = 110 + Math.random() * 70, vy = -Math.sqrt(2 * g * (H + 80 - apex)); items.push({ col: ['#ffd23f', '#ffffff', '#7fe0ff', '#ff9ec4', '#a6f08a'][Math.floor(Math.random() * 5)], L, target, x, y: H + 80, vx: (W / 2 - x) * .12 * (Math.random() * .6 + .3) / 60 * slow, vy, g, rot: 0, vr: (Math.random() - .5) * .5, cut: false, wob: 0 }); }
    let acc = 0, last = performance.now(), raf = 0;
    function frame(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; acc += dt; if (acc > 2.6 && items.filter(i => !i.cut).length < 2) { acc = 0; spawn(); }
      c.clearRect(0, 0, W, H); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b4a7a00'); g.addColorStop(1, '#6a8fc200'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      // stars come from the night scene background
      for (const it of items) { if (it.target && it.hint > 0 && !it.cut) { it.hint -= dt; c.save(); c.strokeStyle = '#ffd23f'; c.lineWidth = 8; c.globalAlpha = .55 + .35 * Math.sin(it.hint * 9); c.beginPath(); c.arc(it.x, it.y, 150 + 8 * Math.sin(it.hint * 9), 0, 6.283); c.stroke(); c.restore(); } it.vy += it.g * dt; it.x += it.vx * 60 * dt; it.y += it.vy * dt; it.rot += it.vr * dt; it.wob = Math.max(0, it.wob - dt); drawLetter(shownGlyph(it.L), it.x, it.y, it.rot + Math.sin(it.wob * 30) * .2, it.col, 210); }
      for (let i = items.length - 1; i >= 0; i--) if (items[i].y > H + 120 && items[i].vy > 0) items.splice(i, 1);
      for (const h of halves) { h.vy += 260 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; h.life -= dt; drawHalf(h); }
      for (let i = halves.length - 1; i >= 0; i--) if (halves[i].life <= 0) halves.splice(i, 1);
      for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; c.globalAlpha = Math.max(0, s.life * 2); c.fillStyle = s.c; c.fillText('★', s.x, s.y); c.globalAlpha = 1; } for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);
      if (trail.length) { c.strokeStyle = '#ffe680'; c.lineWidth = 10; c.lineCap = 'round'; c.globalAlpha = .8; c.beginPath(); trail.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); c.globalAlpha = 1; if (pointerId === null) trail.shift(); else if (trail.length > 10) trail.shift(); }
      raf = requestAnimationFrame(frame); }
    function drawLetter(g, x, y, rot, col, size) { c.save(); c.translate(x, y); c.rotate(rot); c.font = `600 ${size}px "Readex Pro"`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#0006'; c.fillText(g, 4, 6); c.fillStyle = col; c.fillText(g, 0, 0); c.restore(); }
    function drawHalf(h) { c.save(); c.globalAlpha = Math.max(0, Math.min(1, h.life)); c.translate(h.x, h.y); c.rotate(h.rot); const a = h.ang - h.base, dx = Math.cos(a), dy = Math.sin(a), px = -dy * h.side, py = dx * h.side, R = 300;
      c.beginPath(); c.moveTo(-dx * R, -dy * R); c.lineTo(dx * R, dy * R); c.lineTo(dx * R + px * R, dy * R + py * R); c.lineTo(-dx * R + px * R, -dy * R + py * R); c.closePath(); c.clip(); c.font = '600 210px "Readex Pro"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd23f'; c.fillText(h.g, 0, 0); c.restore(); }
    function sliceIt(it, a, b) { it.cut = true; const idx = items.indexOf(it); if (idx >= 0) items.splice(idx, 1); const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const side of [-1, 1]) halves.push({ g: shownGlyph(it.L), x: it.x, y: it.y, vx: (-Math.sin(ang) * side) * 90 + it.vx * 30, vy: (Math.cos(ang) * side) * 60 - 40, rot: it.rot, base: it.rot, vr: side * .4, ang: ang, side, life: 1.6 });
      for (let i = 0; i < 10; i++) sparks.push({ x: it.x, y: it.y, vx: (Math.random() - .5) * 220, vy: (Math.random() - .8) * 200, life: .6 + Math.random() * .4, c: ['#ffd23f', '#fff', '#9be7ff'][i % 3] }); }
    function segHit(a, b, it, r) { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1; let t = ((it.x - a[0]) * dx + (it.y - a[1]) * dy) / L2; t = Math.max(0, Math.min(1, t)); return Math.hypot(a[0] + dx * t - it.x, a[1] + dy * t - it.y) < r; }
    let pointerId = null, prev = null, swipe = [], pendingHits = 0, wrongSeen = new Set(); // wrongSeen: distractors already met in THIS swipe (Instinct 17 Dec: the 0.5 s wobble guard expired during one long contact and logged the same wrong letter 3 times)
    const clearSwipe = () => { const hits = swipe; pointerId = null; prev = null; swipe = []; pendingHits = 0; wrongSeen = new Set(); return hits; };
    cv.addEventListener('pointerdown', e => {
      if (finished || pointerId !== null || !e.isPrimary || e.button !== 0) return;
      try { cv.setPointerCapture(e.pointerId); } catch (_) { return; }
      pointerId = e.pointerId; prev = pointerPos(e, cv); trail.length = 0; trail.push(prev);
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerId !== pointerId) return;
      const p = pointerPos(e, cv); trail.push(p);
      if (Math.hypot(p[0] - prev[0], p[1] - prev[1]) < 4) return;
      for (const it of [...items]) {
        if (got + pendingHits >= need) break;
        if (!segHit(prev, p, it, 90)) continue;
        // Keep the visible cut during the swipe, but do not score an interrupted contact.
        if (it.target) { sliceIt(it, prev, p); pendingHits++; swipe.push(true); }
        else if (!(it.wob > 0) && !wrongSeen.has(it)) { wrongSeen.add(it); it.wob = .5; swipe.push(false); } /* suppress hits during wobble without marking the distractor seen; the first eligible hit is still only once per swipe */
      }
      prev = p;
    });
    cv.addEventListener('pointerup', e => {
      if (e.pointerId !== pointerId) return;
      for (const correct of clearSwipe()) {
        if (correct) {
          got++; upd(); react('hop'); qh.right(); audio.ok();
          store.outcome('ninja', l.id, wrongs - wlast, 0, { step: got, of: need }); wlast = wrongs; /* one summary row per target (unchanged); step/of lets attemptStats tell 1/3 from a finished attempt */
          if (got >= need) { end(); break; }
        } else { audio.no(); react('oops'); qh.wrong(); wrongs++; store.log('ninja', l.id, 'wrong'); }
      }
    });
    const cancel = e => { if (e.pointerId === pointerId) clearSwipe(); };
    cv.addEventListener('pointercancel', cancel); cv.addEventListener('lostpointercapture', cancel);
    function end() { finished = true; store.done('ninja', l.id); win(wrap, root); audio.voice(l.sound).then(() => againBtn(wrap, ctx)); }
    spawn(); setTimeout(spawn, 700); raf = requestAnimationFrame(frame);
    window.__ninja = { items, halves, spawn, get got() { return got; } };
    return { destroy() { clearSwipe(); cancelAnimationFrame(raf); audio.stop(); finished = true; } };
  } };

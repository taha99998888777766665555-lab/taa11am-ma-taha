// Gentle idle hint shared by games: after `ms` without a touch, pulse the element(s) returned by getTargets(). Off when reduce-motion is on.
import { store } from '../core/core.js';
export function idleHint(wrap, getTargets, ms = 12000) {
  let t = 0, anims = [];
  const stop = () => { anims.forEach(a => a.cancel()); anims = []; };
  const arm = () => { clearTimeout(t); stop(); t = setTimeout(show, ms); };
  const show = () => {
    if (store.s.reduce || store.s.hintOff) { arm(); return; }
    const els = (getTargets() || []).filter(Boolean);
    anims = els.map(e => e.animate([{ filter: 'drop-shadow(0 0 0 #ffd23f)', outline: '0 solid transparent' }, { filter: 'drop-shadow(0 0 14px #ffd23f) brightness(1.15)' }, { filter: 'drop-shadow(0 0 0 #ffd23f)' }], { duration: 1200, iterations: 3 }));
    t = setTimeout(arm, 5000);
  };
  wrap.addEventListener('pointerdown', arm, true); arm();
  const onMode = () => { stop(); arm(); }; window.addEventListener('bhl-mode', onMode); // mode switch mid-activity: drop any pulse and restart the idle timer (show() re-checks hintOff)
  return { destroy() { clearTimeout(t); stop(); window.removeEventListener('bhl-mode', onMode); }, arm };
}

// Light hint for fast games (shoot, ninja) where a walking pilot would block the action: after `streak` wrong answers in a row, onGive() pulses the correct
// item(s) once (the game does the drawing; the child still has to pick), the hint is logged, and the next correct answer counts as assisted.
// Off when the teacher disables hints (assessment). Usage: const qh = quickHint('ninja', () => glowTargets()); qh.wrong(); qh.right();
// streak: explicit number wins; else the teacher setting store.s.hintStreak (3|4|5); else the legacy 2 (backward compatible).
const streakOf = v => v || ([3, 4, 5].includes(Number(store.s.hintStreak)) ? Number(store.s.hintStreak) : 2);
export function quickHint(game, onGive, { streak } = {}) {
  window.__hinted = window.__hinted || {}; delete window.__hinted[game]; let n = 0, given = false;
  const onMode = () => { n = 0; }; window.addEventListener('bhl-mode', onMode); // the wrong streak starts over when the mode changes
  return { destroy() { window.removeEventListener('bhl-mode', onMode); }, wrong() { n++; if (n >= streakOf(streak) && !store.s.hintOff) { n = 0; given = true; window.__hinted[game] = 1; window.__hintShown = (window.__hintShown || 0) + 1; store.set('hintsGiven', (store.s.hintsGiven || 0) + 1); logHint(game, 'given'); onGive(); } },
    right() { n = 0; if (given) { given = false; logHint(game, 'assisted'); } } };
}

// Wrong-answer hint: after `streak` consecutive wrong answers the approved pilot walks to the correct answer and points at it
// (thumbs-up pose, arrow, glow). He stands BESIDE the target in the free spot that overlaps the fewest protected elements
// (words, other answers, prompts), never on top of them. Generic API so any game or teacher library can plug in:
//   const hp = pointHint(wrapEl, { avoid: () => [elements that must stay readable] });  hp.wrong(() => correctElement);  hp.right();  hp.destroy();
// Assessment log: independent vs assisted. store.s.hintLog = { game: { given, assisted } } plus store.s.hintEvents (last 200: { g, k: 'given'|'assisted', t }).
// 'assisted' = the child's next correct answer after a hint was shown; those answers must not count as independent.
export function logHint(game, kind) {
  const L = store.s.hintLog || {}; const g = L[game] || { given: 0, assisted: 0 }; g[kind]++; L[game] = g; store.set('hintLog', L);
  const ev = (store.s.hintEvents || []).concat([{ g: game, k: kind, t: Date.now() }]).slice(-200); store.set('hintEvents', ev);
}
export function pointHint(wrap, { streak, avoid = () => [], game = '?' } = {}) {
  window.__hinted = window.__hinted || {}; delete window.__hinted[game];
  let assisted = false, n = 0, cur = null, timers = [], pend = 0, committed = true;
  // a hint counts as GIVEN the moment the child can see the pilot (not only when the walk ends): a touch or a correct answer during the walk must still be logged and make the answer assisted. Idempotent per hint.
  const commit = () => { if (committed) return; committed = true; store.set('hintsGiven', (store.s.hintsGiven || 0) + 1); logHint(game, 'given'); assisted = true; window.__hinted[game] = 1; };
  const clear = (keep) => { timers.forEach(clearTimeout); timers.forEach(clearInterval); timers = []; if (cur) { const pl = cur.pilot; cur.arrow.remove(); cur.glow && cur.glow.cancel(); cur = null; if (!keep && !store.s.reduce && pl.isConnected) leave(pl); else pl.remove(); } };
  const EX = 70, PH = 160; // pointing frames are EX px wider than walk frames (arm side)
  const leave = (pl) => { const W = wrap.offsetWidth || 1000, toR = parseFloat(pl.style.left) + 52 > W / 2, d = toR ? '' : 'l'; let f = 0; const iv = setInterval(() => { f = (f + 1) % 8; pl.src = 'assets/parts/pw' + d + f + '.webp'; }, 110);
    pl.style.transition = 'none'; pl.style.left = (parseFloat(pl.style.left) + (pl.dataset.pt === 'l' ? +pl.dataset.off : 0)) + 'px'; pl.src = 'assets/parts/pw' + d + '0.webp'; void pl.offsetWidth; pl.style.transition = 'left 1.5s linear'; pl.style.left = (toR ? W + 40 : -145) + 'px'; setTimeout(() => { clearInterval(iv); pl.remove(); }, 1600); };
  const scale = () => { const r = wrap.getBoundingClientRect(); return (r.width / (wrap.offsetWidth || r.width || 1)) || 1; };
  const ovl = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  function show(target) {
    clear(true); if (store.s.hintOff) return; if (!target || !target.isConnected) return; committed = false; window.__hintShown = (window.__hintShown || 0) + 1;
    const wr = wrap.getBoundingClientRect(), s = scale(), W = wrap.offsetWidth || wr.width / s, WH = wrap.offsetHeight || wr.height / s;
    const rel = e => { const r = e.getBoundingClientRect(); return { l: (r.left - wr.left) / s, r: (r.right - wr.left) / s, t: (r.top - wr.top) / s, b: (r.bottom - wr.top) / s }; };
    const T = rel(target), tx = (T.l + T.r) / 2;
    const prot = [...new Set([...(avoid() || []), ...[...(target.parentElement ? target.parentElement.children : [])]])].filter(e => e && e !== target && !target.contains(e) && !e.contains(target) && e.isConnected && !e.classList.contains('hint-pilot') && !e.classList.contains('hint-arrow')).map(rel); prot.push({ ...T, l: T.l + 4, r: T.r - 4 }); // the answer itself must stay visible too
    const U = { l: Math.min(...prot.map(q => q.l)), r: Math.max(...prot.map(q => q.r)) };
    // Try the full-size pilot first; if every spot would cover something, shrink him (down to ~65%) until one spot covers nothing.
    let H, PW, off, bx, best = null;
    for (const k of [1, .85, .72, .62]) {
      H = PH * k; PW = 105 * k; off = H / 166 * EX; const gap = 8 + off;
      bx = (c) => ({ l: c.x - (c.face === 'l' ? off : 0), r: c.x + PW + (c.face === 'l' ? 0 : off), t: c.y, b: c.y + H }); // box includes the outstretched pointing arm
      const clampX = x => Math.max(0, Math.min(W - PW, x)), clampY = y => Math.max(0, Math.min(WH - H, y)), feet = Math.min(WH - 4, Math.max(H, T.b));
      const cands = [
        { x: T.l - PW - gap, y: feet - H, face: 'r' }, { x: T.r + gap, y: feet - H, face: 'l' },
        { x: U.l - PW - gap, y: feet - H, face: 'r' }, { x: U.r + gap, y: feet - H, face: 'l' },
        { x: tx - PW / 2, y: T.t - H - 36, face: 'r' }, { x: tx - PW / 2, y: T.b + 8, face: 'r' }, { x: tx - PW - off, y: T.b + 8, face: 'r' }, { x: tx + 10, y: T.b + 8, face: 'l' }].map(c => ({ ...c, x: clampX(c.x), y: clampY(c.y) }));
      let kb = null; for (const c of cands) { const ov = prot.reduce((s2, q) => s2 + ovl(bx(c), q), 0); c.ov = ov; c.sc = ov + Math.hypot(c.x + PW / 2 - tx, c.y + H - T.b) * 6; if (!kb || c.sc < kb.sc) kb = c; }
      kb.H = H; kb.PW = PW; kb.off = off; kb.bx = bx; if (!best || kb.ov < best.ov) best = kb; if (best.ov < 1) break;
    }
    H = best.H; PW = best.PW; off = best.off; bx = best.bx;
    window.__hintProt = prot; window.__hintPlace = { x: best.x, y: best.y, overlap: prot.reduce((a, q) => a + ovl(bx(best), q), 0) };
    const arrow = document.createElement('div'); arrow.className = 'hint-arrow'; arrow.textContent = '▼'; arrow.style.left = tx + 'px'; arrow.style.top = Math.max(0, T.t - 62) + 'px';
    const pilot = document.createElement('img'); pilot.className = 'hint-pilot'; pilot.src = 'assets/parts/pw0.webp'; pilot.alt = '';
    const fromRight = best.x + PW / 2 > W / 2, sx = fromRight ? W + 40 : -PW - 40, flip = best.face === 'l' || (best.face === 'r' && false);
    const wd = sx > best.x ? 'l' : ''; pilot.src = 'assets/parts/pw' + wd + '0.webp'; pilot.style.left = sx + 'px'; pilot.style.top = best.y + 'px'; pilot.style.height = H + 'px'; pilot.style.transform = 'none'; // walk frames exist for both directions, no mirroring
    wrap.appendChild(pilot); cur = { pilot, arrow };
    const pointPose = () => { pilot.style.transition = 'none'; pilot.dataset.pt = best.face === 'l' ? 'l' : 'r'; pilot.dataset.off = off; pilot.src = 'assets/parts/ppt_' + pilot.dataset.pt + '.webp'; pilot.style.left = (best.x - (best.face === 'l' ? off : 0)) + 'px'; }; // finish facing the target with the arm out
    if (store.s.reduce) { pointPose(); if (store.s.hintArrow !== 0) wrap.appendChild(arrow); finish(); return; }
    let f = 0; const iv = setInterval(() => { f = (f + 1) % 8; pilot.src = 'assets/parts/pw' + wd + f + '.webp'; }, 110); timers.push(iv);
    requestAnimationFrame(() => requestAnimationFrame(() => { pilot.style.transition = 'left 1.7s linear'; pilot.style.left = best.x + 'px'; }));
    timers.push(setTimeout(() => { clearInterval(iv); pointPose(); if (store.s.hintArrow !== 0) wrap.appendChild(arrow); finish(); }, 1800));
    function finish() { window.__hintPointed = (window.__hintPointed || 0) + 1; commit(); if (store.s.hintGlow !== 0 && target.animate && cur) cur.glow = target.animate([{ filter: 'drop-shadow(0 0 0 #ffd23f)' }, { filter: 'drop-shadow(0 0 18px #ffd23f) brightness(1.15)' }, { filter: 'drop-shadow(0 0 0 #ffd23f)' }], { duration: 1000, iterations: 4 }); timers.push(setTimeout(clear, 4800)); }
  }
  wrap.addEventListener('pointerdown', () => { if (cur) commit(); if (cur && window.__hintPointed) clear(); }, true);
  const onMode = () => { clearTimeout(pend); n = 0; if (store.s.hintOff) clear(true); }; window.addEventListener('bhl-mode', onMode); // switching to assessment mid-activity: remove a visible pilot, arrow and glow and cancel a pending one
  return { wrong(getTarget) { n++; if (n >= streakOf(streak)) { n = 0; clearTimeout(pend); pend = setTimeout(() => show(getTarget()), 450); } }, right() { n = 0; clearTimeout(pend); if (cur) commit(); if (assisted) { assisted = false; logHint(game, 'assisted'); } }, destroy() { clearTimeout(pend); clear(true); window.removeEventListener('bhl-mode', onMode); } };
}

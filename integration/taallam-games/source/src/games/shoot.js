// Game 3: shoot flying letters. The pilot raises a (imaginary) light-aim tool; letters fly across; touch the target letter, the pilot aims, a light beam hits and the letter falls with reinforcement.
import { isBlockedAudio } from '../core/blocked_audio.js';
import { idleHint, quickHint } from './hint.js';
import { el, store, audio, win, againBtn, DATA, shuffle, rand, shownGlyph } from '../core/core.js';
export default { id: 'shoot', title: 'أطلق الحروف الطائرة', icon: '٣',
  mount(root, ctx) {
    const l = ctx.letter; const wrap = el('div', 'g-shoot'); root.appendChild(wrap); const HEAR = !!store.s.shootHear; let gone = false; const prompt = el('div', 'g-prompt', HEAR ? 'استمع جيدًا: المس الحرف الذي سمعته' : `المس حرف ${shownGlyph(l)} ليسقط`); wrap.appendChild(prompt);
    const sky = el('div', 'sh-sky'); wrap.appendChild(sky);
    const pilot = el('img', 'sh-pilot'); pilot.src = 'assets/parts/pp5.webp'; sky.appendChild(pilot); const tool = el('div', 'sh-tool', ''); sky.appendChild(tool);
    const beam = el('div', 'sh-beam'); sky.appendChild(beam);
    const box = el('div', 'sh-box'); box.innerHTML = '<div class="sh-box-in"></div><div class="sh-box-n"></div>'; sky.appendChild(box); const boxIn = box.querySelector('.sh-box-in'), boxN = box.querySelector('.sh-box-n');
    const setN = () => { boxN.textContent = `${hits} من ${need}`.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); }; 
    const hearBtn = el('button', 'btn sh-hear', '🔊 أعد السماع'.replace('🔊 ', '')); wrap.appendChild(hearBtn); if (isBlockedAudio(l.sound)) { hearBtn.hidden = true; hearBtn.disabled = true; } hearBtn.onclick = () => { store.log('shoot', l.id, 'help'); audio.voice(l.sound); }; if (!HEAR) hearBtn.style.display = 'none'; else setTimeout(() => { if (audio.PROMPT_ON) audio.prompt('shoot_prompt').then(() => { if (!gone) audio.voice(l.sound); }); else audio.voice(l.sound); }, 500);
    const others = shuffle(DATA.letters.filter(x => x.id !== l.id)); let hits = 0, pendingHits = 0, wrongs = 0, wlast = 0, finished = false;  const need = Math.max(1, Math.min(9, store.s.shootNeed || 3)); const dur = [11, 7.5, 5][Math.max(1, Math.min(3, store.s.shootSpeed || (store.s.difficulty === 1 ? 1 : 2))) - 1];
    let pt0; const pose = (n, ms) => { pilot.src = 'assets/parts/' + n + '.webp'; clearTimeout(pt0); if (ms) pt0 = setTimeout(() => { pilot.src = 'assets/parts/pp5.webp'; }, ms); };
    const animPilot = k => { pilot.classList.remove('r-hop', 'r-sway'); void pilot.offsetWidth; pilot.classList.add('r-' + k); };
    const recoil = () => { pilot.classList.remove('recoil'); void pilot.offsetWidth; pilot.classList.add('recoil'); };
    function fire(node, good) { const pr = pilot.getBoundingClientRect(), nr = node.getBoundingClientRect(), sr = sky.getBoundingClientRect(), k = sr.width / sky.offsetWidth; const x1 = (pr.left + pr.width * .8 - sr.left) / k, y1 = (pr.top + pr.height * .35 - sr.top) / k, x2 = (nr.left + nr.width / 2 - sr.left) / k, y2 = (nr.top + nr.height / 2 - sr.top) / k; const len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1);
      beam.style.cssText = `left:${x1}px;top:${y1}px;width:${len}px;transform:rotate(${ang}rad);opacity:1`; setTimeout(() => beam.style.opacity = 0, 250); { const deg = Math.max(-14, Math.min(14, ang * 57.3 * 0.5)); pilot.style.transformOrigin = '50% 100%'; pilot.style.transition = 'transform .18s'; pilot.style.transform = `rotate(${deg}deg)`; setTimeout(() => { pilot.style.transform = ''; }, 900); } }
    // A drag is never an answer. Match the shared game's 8 CSS-pixel tap slop.
    let press = null; const tapSlop = 8;
    const matching = (node, e) => press && press.node === node && press.id === e.pointerId;
    const moved = e => Math.hypot(e.clientX - press.x, e.clientY - press.y) > tapSlop;
    function launch(isT) { if (finished) return; const L = isT ? l : others[Math.floor(Math.random() * 6)]; const n = el('div', 'sh-let' + (isT ? ' t' : ''), shownGlyph(L)); const y = 10 + Math.random() * 88; n.style.top = y + "px"; /* lane stays above the pilot (pilot top is about 300px in the sky, letters are 200px tall) */ n.style.animationDuration = dur + 's, 1.6s'; n.style.animationIterationCount = '1, 1'; n.style.animationFillMode = 'forwards, forwards'; /* hub.css (line 204 + 555) gives the fade-in 'shin' iteration-count infinite and fill none: every letter blinked out each 1.6 s (measured: opacity 100 -> 1 at 1.6 s). One fade-in, kept. */ sky.appendChild(n);
      const hitIt = e => { e.preventDefault(); if (n.dataset.dead || finished || hits + pendingHits >= need) return; if (!isT) { audio.pop(); /* a wrong letter only wobbles (Web Animations 'rotate', composes with the flight). The old .wob class set animation:none, which cancelled the flight and the fade-in (opacity 0 = the letter vanished, then it restarted from the right edge). */ if (n.animate) n.animate([{ rotate: '0deg' }, { rotate: '10deg' }, { rotate: '-8deg' }, { rotate: '0deg' }], { duration: 450, easing: 'ease-in-out' }); pose('pp1', 900); animPilot('sway'); wrongs++; qh.wrong(); store.log('shoot', l.id, 'wrong'); return; }
        // Reserve the mark now: two quick taps cannot both claim the last slot during the fall delay.
        n.dataset.dead = 1; pendingHits++; qh.right(); recoil(); fire(n, true); setTimeout(() => { pose('pk1', 1100); animPilot('hop'); }, 250); audio.tone([880, 1175], .12, 'square', .06); setTimeout(() => { const r = n.getBoundingClientRect(), sr = sky.getBoundingClientRect(); n.style.animation = 'none'; n.style.left = (r.left - sr.left) / (sr.width / sky.offsetWidth) + 'px'; n.classList.add('fall'); audio.ok(); store.outcome('shoot', l.id, wrongs - wlast, 0, { step: hits + 1, of: need }); wlast = wrongs; /* step/of: see ninja.js */ pendingHits--; hits++; setN(); { const sp = el('div', 'sh-spark'); sp.style.left = n.style.left; sp.style.top = (parseFloat(n.style.top) || 100) + 'px'; sky.appendChild(sp); setTimeout(() => sp.remove(), 700); } { const m = el('span', 'sh-mini', l.glyph); boxIn.appendChild(m); box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump'); } if (hits >= need) { finished = true; store.done('shoot', l.id); setTimeout(() => { win(wrap, root); audio.voice(l.sound).then(() => againBtn(wrap, ctx)); }, 600); } }, 250); };
      n.addEventListener('pointerdown', e => {
        if (press || n.dataset.dead || finished || !e.isPrimary || e.button !== 0) return;
        try { n.setPointerCapture(e.pointerId); } catch (_) { return; }
        press = { node: n, id: e.pointerId, x: e.clientX, y: e.clientY, dragged: false };
        e.preventDefault();
      });
      n.addEventListener('pointermove', e => { if (matching(n, e) && moved(e)) press.dragged = true; });
      n.addEventListener('pointerup', e => {
        if (!matching(n, e)) return;
        const tap = !press.dragged && !moved(e);
        press = null; // the browser implicitly releases capture after up or cancel
        if (tap) hitIt(e);
      });
      const cancel = e => { if (matching(n, e)) press = null; };
      n.addEventListener('pointercancel', cancel);
      n.addEventListener('lostpointercapture', cancel);
      n.addEventListener('animationend', e => {
        if (e.target !== n || (e.animationName !== 'fl' && e.animationName !== 'fall')) return;
        if (press && press.node === n) press = null;
        n.remove();
      }); /* only the flight (or the fall) ends the letter: the fade-in animation ending must not remove it */ }
    let k = 0; const tick = () => { if (finished) return; launch(k % 2 === 0); k++; timer = setTimeout(tick, dur * 1000 / 3.2); }; let timer = setTimeout(tick, 400);
    const qh = quickHint('shoot', () => { if (store.s.hintGlow === 0) return; [...sky.querySelectorAll('.sh-let.t')].filter(n => !n.dataset.dead && n.animate).forEach(n => n.animate([{ boxShadow: '0 0 0 0 #ffd23f' }, { boxShadow: '0 0 0 26px #ffd23f00', offset: .8 }, { boxShadow: '0 0 0 0 #ffd23f' }], { duration: 900, iterations: 3 })); }); // fast game: a light pulse around the target letters after 2 wrong taps in a row, nothing blocks the sky
    setN(); window.__shoot = { wrap, need, HEAR }; const hint = idleHint(wrap, () => [...sky.querySelectorAll('.sh-let.t')].filter(n => !n.dataset.dead)); return { destroy() { gone = true; press = null; clearTimeout(timer); finished = true; hint.destroy(); audio.stop(); } };
  } };

// Game 5: plane passengers. Drag the pictures whose word starts with the target letter into the plane door; they board and take a seat; the plane takes off when complete.
// Approved instruction (owner 2026-12-04 17:11), built in takeoff_logic.js PROMPT: ضَعْ فِي الطَّائِرَةِ كُلَّ كَلِمَةٍ فِيهَا حَرْفُ + the glyph.
import { idleHint, pointHint } from './hint.js';
import { el, store, audio, draggable, hit, win, againBtn, shuffle, pic, disp } from '../core/core.js';
import { goodPool, pickRound, PROMPT } from './takeoff_logic.js';
import { contains } from '../core/letter_position.js'; // the ONE position rule (playable below; the round logic is in takeoff_logic.js, same module)
import { DATA } from '../core/core.js';
export default { id: 'passengers', title: 'ركّاب الطائرة', icon: '٥',
  playable: l => goodPool(l).length >= 2 && l.words.some(w => contains(w.word, l.glyph)),
  mount(root, ctx) {
    const l = ctx.letter; const NG = Math.max(2, Math.min(5, store.s.passN || (store.s.difficulty === 2 ? 4 : 3))); const { good, bad } = pickRound(l, DATA.letters, NG, shuffle); const HIDE = !!store.s.hideWords; let n = 0, wrongs = 0; const rs = {}; /* rs: per-decision rows (one per correct boarding) */
    const wrap = el('div', 'g-pass'); root.appendChild(wrap); let gone = false; wrap.appendChild(el('div', 'g-prompt', PROMPT(l, disp(l))));
    const plane = el('div', 'ps-plane'); const K = 720 / 634, pt_ = (n, x, y, w, c) => `<img src="assets/parts/${n}.webp" class="psp ${c || ''}" style="left:${x * K}px;top:${y * K}px;width:${w * K}px">`;
    plane.innerHTML = pt_('plane_gear_main', 130, 205, 95, 'gear') + pt_('plane_gear_nose', 455, 210, 85, 'gear') + pt_('plane_wing', 215, 30, 270, 'wing') + '<img src="assets/parts/plane_fuselage_open.webp" class="ps-img"><div class="ps-door"></div>' + pt_('plane_prop', 536, 86, 172, 'prop') + '<img src="assets/parts/plane_stairs.webp" class="ps-stairs">'; wrap.appendChild(plane);
    const seats = good.map((g, i) => { const s = el('div', 'ps-seat'); s.style.left = 176 + i * 74 + 'px'; plane.appendChild(s); return s; });
    const door = plane.querySelector('.ps-door'); plane.classList.add('hint'); const pilot = el('img', 'ps-pilot'); pilot.src = 'assets/parts/pp5.webp'; wrap.appendChild(pilot); const animPilot = k => { pilot.classList.remove('r-hop', 'r-sway'); void pilot.offsetWidth; pilot.classList.add('r-' + k); }; let pt; const pose = (n, ms) => { pilot.src = 'assets/parts/' + n + '.webp'; clearTimeout(pt); pt = setTimeout(() => { pilot.src = 'assets/parts/pp5.webp'; }, ms); };
    const ground = el('div', 'ps-ground'); wrap.appendChild(ground); const hp = pointHint(wrap, { game: 'passengers', avoid: () => [plane, ...ground.children] });
    for (const w of shuffle([...good.map(w => ({ w, ok: true })), ...bad.map(w => ({ w, ok: false }))])) { const a = el('div', 'ps-an', `<div class="e">${pic(w.w)}</div><div class="t">${HIDE ? '' : w.w.word}</div>`); if (HIDE) a.addEventListener('pointerdown', () => audio.voice(w.w.audio)); ground.appendChild(a); if (w.ok) a.dataset.ok = 1;
      draggable(a, { onDrop: node => { if (!hit(node, door, 45)) return false; if (!w.ok) { audio.pop(); pose('pp1', 1000); animPilot('sway'); hp.wrong(() => ground.querySelector('.ps-an[data-ok="1"]:not([data-locked])')); wrongs++; store.log('passengers', l.id, 'wrong'); return false; }
        const seat = seats[n++]; hp.right(); audio.pop(); pose('pk1', 1100); animPilot('hop'); node.dataset.locked = 1; const e = node.querySelector('.e'), from = node.getBoundingClientRect(); node.remove(); seat.appendChild(e); e.style.visibility = 'hidden'; plane.classList.add('boarding'); setTimeout(() => plane.classList.remove('boarding'), 900);
          const to = e.getBoundingClientRect(), dr = door.getBoundingClientRect(), g = e.cloneNode(true); g.className = 'ps-flyer'; g.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:104px;z-index:50;pointer-events:none`; document.body.appendChild(g);
          const sx = from.left, sy = from.top, dx = dr.left + dr.width / 2 - 40, dy = dr.top + dr.height - 80, tx = to.left, ty = to.top;
          g.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx - sx}px,${dy - sy - 40}px) scale(.8)`, offset: .45 }, { transform: `translate(${dx - sx}px,${dy - sy}px) scale(.7)`, offset: .6 }, { transform: `translate(${tx - sx}px,${ty - sy}px) scale(.55)` }], { duration: 1000, easing: 'ease-in-out' }).onfinish = () => { g.remove(); e.style.visibility = ''; }; audio.voice(w.w.audio);
        store.round(rs, 'passengers', l.id, n - 1, good.length, wrongs, 0);
        if (n === good.length) { store.outcome('passengers', l.id, wrongs, rs.hint ? 1 : 0); store.done('passengers', l.id); setTimeout(() => { plane.classList.add('fly'); plane.classList.add('takeoff'); win(wrap, root, 'انطلقت الطائرة!'); if (!gone) audio.phrase('passengers_done'); setTimeout(() => againBtn(wrap, ctx), 2500); }, 1200); } return true; } }); }
    const hint = idleHint(wrap, () => { return [...ground.querySelectorAll('.ps-an[data-ok="1"]')].filter(a => !a.dataset.locked).slice(0, 1); /* by identity (data-ok), works when the word labels are hidden */ }); return { destroy() { gone = true; hp.destroy(); hint.destroy(); audio.stop(); } };
  } };

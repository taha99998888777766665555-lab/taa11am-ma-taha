// Game 11 (rebuilt, Phase 3): letter-form memory with real words.
// Study phase: each correct form of the letter is shown with a real workbook word that contains it in that position (e.g. ب: بطة / جبل / عنب / باب).
// Then the forms are hidden, the words show a blank, the cards are shuffled and the child puts each form into the blank of its word.
// Levels 2 -> 3 -> 4 words. Letters that do not connect (ا د ذ ر ز و) have only 2 forms; letters without a recorded word for a form skip that form.
import { el, store, audio, draggable, hit, win, shuffle, forms, pic } from '../core/core.js';
import { centerInk } from '../core/core.js';
import { pointHint } from './hint.js';
import { positions } from '../core/letter_position.js'; /* ONE shared letter-position rule (owner 2026-12-04): match AND joining form come from the shared module */
const FORM_AR = { isolated: 'منفصل', initial: 'أول الكلمة', medial: 'وسط الكلمة', final: 'متصل بما قبله' };
const ORDER = ['initial', 'medial', 'final', 'isolated'];
// words for each form: [{ form, W, i }]
function plan(l) {
  const out = {}; for (const w of l.words) { if (!w.emojiImg || w.word.length > 7) continue; for (const p of positions(w.word, l.glyph)) (out[p.form] = out[p.form] || []).push({ form: p.form, W: w, i: p.index }); }
  return out;
}
function fitWord(w) { w.style.fontSize = ''; let fs = parseFloat(getComputedStyle(w).fontSize); const max = (w.parentElement.clientWidth || 260) - 24; for (let k = 0; k < 14 && w.scrollWidth > max && fs > 40; k++) { fs *= .92; w.style.fontSize = fs + 'px'; } }
export default { id: 'formsmem', title: 'ذاكرة أشكال الحرف', icon: '١١',
  playable: l => { const p = plan(l); return Object.keys(p).length >= 2; },
  mount(root, ctx) {
    const l = ctx.letter; const S = store.s; const P = plan(l); const keys = ORDER.filter(k => P[k] && P[k].length);
    const T = l.id === 1 ? { ...l, glyph: 'أ', joinsNext: false } : l; const F = forms(T);
    const MAXW = Math.max(2, Math.min(4, S.fmMax || 4)); const levels = [Math.min(2, keys.length), Math.min(3, keys.length), keys.length].map(v => Math.min(v, MAXW)).filter((v, i, a) => a.indexOf(v) === i);
    let lv = 0, wrongs = 0, helped = 0, alive = true; const rs = {}; const timers = []; const wait = ms => new Promise(r => timers.push(setTimeout(r, ms)));
    const MODEL_MS = Math.max(2, Math.min(15, S.modelSecs || 6)) * 1000;
    const wrap = el('div', 'g-forms fmx'); root.appendChild(wrap); const hp = pointHint(wrap, { game: 'formsmem', avoid: () => [...wrap.querySelectorAll('.fmx-cell, .fm-card, .g-prompt, .fmx-bar')] });
    const bar = el('div', 'fmx-bar'); wrap.appendChild(bar); const prompt = el('div', 'g-prompt', ''); bar.appendChild(prompt);
    const replay = el('button', 'btn fm-model', 'أرني النموذج'); bar.appendChild(replay);
    const board = el('div', 'fmx-board'); wrap.appendChild(board); const tray = el('div', 'fmx-tray'); wrap.appendChild(tray);
    let cells = [], used = new Set(), cur = null;
    const build = (set) => { cells = []; board.innerHTML = ''; tray.innerHTML = '';
      for (const it of set) { const c = el('div', 'fmx-cell'); c.innerHTML = `<div class="fmx-pic">${pic(it.W)}</div><div class="fmx-word"></div>`; board.appendChild(c); it.cell = c; it.wordEl = c.querySelector('.fmx-word'); it.picEl = c.querySelector('.fmx-pic'); c.onclick = () => audio.voice(it.W.audio); cells.push(it); } };
    const render = (it, mode) => { // mode: 'study' shows the letter in the word; 'blank' hides it; 'done' shows it
      it.wordEl.innerHTML = [...it.W.word].map((c, k) => k === it.i ? `<span class="hole ${mode === 'blank' ? '' : 'on'}">${c}</span>` : c).join(''); fitWord(it.wordEl); it.cell.classList.toggle('lit', mode !== 'blank'); };
    async function level() {
      if (!alive) return; const n = levels[lv]; const pickKeys = shuffle(keys).slice(0, n).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
      const set = pickKeys.map(k => { const pool = P[k]; const pick = pool.filter(x => !used.has(x.W.word)); const it = (pick.length ? pick : pool)[Math.floor(Math.random() * (pick.length || pool.length))]; used.add(it.W.word); return { ...it }; });
      build(set); cur = set; await study();
    }
    async function study() {
      prompt.textContent = 'تأمّل: كل شكل في كلمته'; replay.disabled = true; cells.forEach(it => render(it, 'study')); tray.innerHTML = '';
      
      for (const it of cells) { if (!alive) return; it.cell.classList.add('pulse'); await audio.voice(it.W.audio); it.cell.classList.remove('pulse'); await wait(250); }
      await wait(Math.max(600, MODEL_MS - 1500 * cells.length)); if (!alive) return; ask();
    }
    function ask() {
      prompt.textContent = 'ضع كل شكل في مكانه من الكلمة'; replay.disabled = false; tray.innerHTML = ''; cells.forEach(it => { render(it, 'blank'); it.done = false; });
      for (const it of shuffle(cells)) { const card = el('div', 'fm-card', F[it.form]); card.dataset.i = cells.indexOf(it); it.wordEl.dataset.i = cells.indexOf(it); tray.appendChild(card); // data-i: card and its word share an index (lets tests aim a deliberately wrong drop) centerInk(card, F[it.form], '600 90px "Readex Pro"');
        draggable(card, { onDrop: node => { const target = cells.find(c => !c.done && hit(node, c.wordEl.querySelector('.hole'), 46)); if (!target) return false;
          if (target !== it) { audio.no(); hp.wrong(() => it.wordEl.querySelector('.hole')); wrongs++; store.log('formsmem', l.id, 'wrong', { want: target.form, got: it.form }); card.classList.add('shake'); return false; }
          hp.right(); node.remove(); it.done = true; render(it, 'done'); audio.ok && audio.ok(); audio.voice(it.W.audio); if (cells.every(c => c.done)) finishLevel(); return true; } }); }
    }
    async function finishLevel() {
      win(wrap, root); await wait(1400); if (!alive) return; store.round(rs, 'formsmem', l.id, lv, levels.length, wrongs, helped); lv++;
      if (lv < levels.length) { level(); return; }
      store.outcome('formsmem', l.id, wrongs, helped || rs.hint, { rounds: levels.length }); store.done('formsmem', l.id); prompt.textContent = 'أحسنت! أكملت كل المستويات'; if (alive) audio.phrase('formsmem_done');
      const b = el('button', 'btn big again', 'مرة أخرى'); b.onclick = () => ctx.restart(); bar.appendChild(b);
    }
    replay.onclick = async () => { if (!cells.length || replay.disabled) return; helped++; store.log('formsmem', l.id, 'help'); const was = cells.map(c => c.done); replay.disabled = true; cells.forEach(it => render(it, 'study')); await wait(Math.max(2500, MODEL_MS / 2)); if (!alive) return; cells.forEach((it, k) => render(it, was[k] ? 'done' : 'blank')); replay.disabled = false; };
    window.__formsmem = { F, keys, levels, cur: () => cur };
    level();
    return { destroy() { hp.destroy(); alive = false; timers.forEach(clearTimeout); audio.stop(); } };
  } };

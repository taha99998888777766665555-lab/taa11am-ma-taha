// Game 9 (rebuilt, Phase 3): missing letter in a workbook word.
// Round: picture + full word are shown and the word is spoken; then the picture and the target letter are hidden; the child drags the card with the correct
// positional FORM into the gap; the letter connects (real text shaping), the picture and the full word come back. Several rounds, no word repeated in a session.
import { el, store, audio, draggable, hit, win, shuffle, forms, DATA, pic, shownGlyph } from '../core/core.js';
import { isBlockedAudio } from '../core/blocked_audio.js';
import { centerInk } from '../core/core.js';
import { pointHint } from './hint.js';
import { trayOptions } from './missing_opts.js';
import { positions } from '../core/letter_position.js'; /* ONE shared letter-position rule (owner 2026-12-04): any position, diacritics ignored, alef family merged */
const idxs = (l, w) => positions(w, l.glyph).map(p => p.index);
// target glyph used for cards: alef words in the workbook use the hamza form
const tl = (l, w, i) => l.id === 1 ? { ...l, glyph: w[i], joinsNext: false } : l;
const NONJ = ['ا', 'أ', 'إ', 'آ', 'د', 'ذ', 'ر', 'ز', 'و', 'ؤ'];
function formIn(w, i) { const pj = i > 0 && !NONJ.includes(w[i - 1]) && /[\u0621-\u064A]/.test(w[i - 1]); const nj = i < w.length - 1 && !NONJ.includes(w[i]); return pj && nj ? 'medial' : pj ? 'final' : nj ? 'initial' : 'isolated'; }
const FORM_AR = { isolated: 'منفصل', initial: 'أول', medial: 'وسط', final: 'آخر' };
export default { id: 'missing', title: 'الحرف الناقص', icon: '٩',
  playable: l => l.words.some(w => idxs(l, w.word).length),
  mount(root, ctx) {
    const l = ctx.letter; const S = store.s; const ROUNDS = Math.max(1, Math.min(8, S.rounds || 4));
    const pool = shuffle(l.words.filter(w => idxs(l, w.word).length && w.word.length <= 7 && w.emojiImg));
    const used = []; let round = 0, wrongs = 0, helped = 0; const rs = {}; let alive = true; const timers = [];
    const wrap = el('div', 'g-missing'); root.appendChild(wrap);
    const bar = el('div', 'ms-bar'); wrap.appendChild(bar);
    const prompt = el('div', 'g-prompt', ''); bar.appendChild(prompt);
    const counter = el('div', 'ms-count', ''); bar.appendChild(counter);
    const stage = el('div', 'ms-stage'); wrap.appendChild(stage);
    const picEl = el('div', 'ms-pic'); stage.appendChild(picEl);
    const word = el('div', 'ms-word'); stage.appendChild(word);
    const tray = el('div', 'asm-tray ms-tray'); wrap.appendChild(tray);
    const replay = el('button', 'btn fm-model', 'أرني النموذج'); bar.appendChild(replay);
    const duck = el('img', 'ms-duck'); duck.src = 'assets/parts/duck_happy.webp'; duck.alt = ''; wrap.appendChild(duck);
    const react = c => { duck.classList.remove('hop', 'oops'); void duck.offsetWidth; duck.classList.add(c); };
    if (isBlockedAudio('assets/audio/words/x.mp3')) { }
    const hear = el('button', 'btn ms-hear', '🔊 اسمع الكلمة'); hear.onclick = () => { if (cur) { react('hop'); audio.voice(cur.W.audio); } }; bar.appendChild(hear); /* زر الاستماع لا يُعرض ميتًا: إن كان ملف الكلمة محجوبًا (قائمة pending_audio) يُخفى الزر ويُعطَّل بدل ضغطٍ بلا صوت. */ const hearState = () => { const ok = !!(cur && cur.W && cur.W.audio) && !isBlockedAudio(cur.W.audio); hear.hidden = !ok; hear.disabled = !ok; };
    const hp = pointHint(wrap, { game: 'missing', avoid: () => [word, picEl, bar, duck, ...tray.children] }); let okCard = null;
    const later = f => { const t = setTimeout(() => alive && f(), 0); timers.push(t); return t; };
    const wait = ms => new Promise(r => timers.push(setTimeout(r, ms)));
    let cur = null;
    async function show(W, i, full) { // full: picture and complete word visible
      word.innerHTML = [...W.word].map((c, k) => k === i ? `<span class="hole ${full ? 'on' : ''}">${c}</span>` : c).join('');
      picEl.classList.toggle('hidden', !full); picEl.innerHTML = full ? pic(W) : '';
      word.classList.toggle('lit', !!full);
    }
    async function start() {
      if (!alive) return; tray.innerHTML = ''; const W = pool.find(w => !used.includes(w.word)) || pool[round % pool.length]; used.push(W.word);
      const ii = idxs(l, W.word); const i = ii[Math.floor(Math.random() * ii.length)]; const T = tl(l, W.word, i); const k = formIn(W.word, i); const F = forms(T);
      cur = { W, i, F, k, T }; hearState(); counter.textContent = `الجولة ${round + 1} من ${ROUNDS}`.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
      prompt.textContent = 'انظر إلى الكلمة جيدًا'; await show(W, i, true); await audio.voice(W.audio); await wait(900); if (!alive) return;
      prompt.textContent = 'أي حرف ناقص؟ اسحب الشكل الصحيح إلى مكانه'; replay.disabled = false; await show(W, i, false); const hole = word.querySelector('.hole');
      // options: the correct form, the other forms of the same letter, and (harder) another letter
      const opts = trayOptions(F, k, shuffle(['isolated', 'initial', 'medial', 'final']), S.difficulty === 2 ? 4 : 3, !!T.joinsNext, shuffle(DATA.letters.filter(x => x.id !== l.id)).map(shownGlyph)); /* >= 3 cards, none look alike */
      for (const o of shuffle(opts)) { const c = el('div', 'fm-card', o.t); tray.appendChild(c); if (o.ok) okCard = c; centerInk(c, o.t, '600 90px "Readex Pro"');
        draggable(c, { onDrop: node => { if (!hit(node, hole, 40)) return false;
          if (!o.ok) { audio.no(); react('oops'); hp.wrong(() => okCard); wrongs++; store.log('missing', l.id, 'wrong', { form: o.form }); c.classList.add('shake'); return false; }
          hp.right(); node.remove(); tray.innerHTML = ''; hole.classList.add('on'); done(W, i); return true; } }); }
    }
    async function done(W, i) {
      replay.disabled = true; react('hop'); win(wrap, root); await show(W, i, true); prompt.textContent = 'أحسنت! الحرف اتصل بالكلمة'; await audio.voice(W.audio); await wait(1100); if (!alive) return;
      store.round(rs, 'missing', l.id, round, ROUNDS, wrongs, helped); round++; if (round < ROUNDS && used.length < pool.length) { start(); return; }
      store.outcome('missing', l.id, wrongs, helped || rs.hint, { rounds: round }); store.done('missing', l.id);
      replay.disabled = true; const b = el('button', 'btn big again', 'مرة أخرى'); b.onclick = () => ctx.restart(); bar.appendChild(b); prompt.textContent = 'انتهت الجولات'; if (alive) audio.phrase('missing_end');
    }
    replay.onclick = async () => { if (!cur || replay.disabled) return; replay.disabled = true; helped++; store.log('missing', l.id, 'help'); const hole = word.querySelector('.hole'); const keep = tray.style.visibility; picEl.classList.remove('hidden'); picEl.innerHTML = pic(cur.W); hole.classList.add('on'); word.classList.add('lit'); await audio.voice(cur.W.audio); await wait(1200); if (!alive || word.classList.contains('done')) return; picEl.classList.add('hidden'); picEl.innerHTML = ''; hole.classList.remove('on'); word.classList.remove('lit'); replay.disabled = false; };
    window.__missing = { cur: () => cur, rounds: ROUNDS };
    start();
    return { destroy() { hp.destroy(); alive = false; timers.forEach(clearTimeout); audio.stop(); } };
  } };

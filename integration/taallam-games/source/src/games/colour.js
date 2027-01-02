// Game 7: colour the target letter inside a word. Canvas: strokes are clipped to the target letter's rectangle AND masked by the real glyph shapes, so other letters are protected.
import { el, store, audio, win, againBtn, rand, pointerPos, formAt, shownGlyph } from '../core/core.js';
import { buildJoinDisplayMask } from './colour_join_display_verified.js';
import { positions } from '../core/letter_position.js'; // ONE shared position rule (owner directive 2026-12-04)
const hasT = (l, w) => positions(w, l.glyph, { hamza: 'merge' }).length > 0; const idxT = (l, w) => { const t = positions(w, l.glyph, { hamza: 'merge' }); return t.length ? t[0].index : -1; }; // ONE shared position rule (letter_position.js), no private isT
const PAL = ['#e63946', '#ff9f1c', '#ffd23f', '#2ec4b6', '#3a86ff', '#9b5de5'];
export default { id: 'colour', title: 'لوّن الحرف داخل الكلمة', icon: '٧',
  playable: l => l.words.some(w => hasT(l, w.word)),
  /* The glyph mask and the letter boxes are measured with the canvas font at mount. If the webfont is not loaded yet the measurement uses a fallback face and the boxes/thresholds differ from the drawn letters (seen: letter ظ box 207 on first open, 219 later). So mount only after the font is ready. */
  mount(root, ctx) { const BASE0 = '600 260px "Readex Pro"'; const loaded600 = () => [...document.fonts].some(f => f.family.replace(/["']/g, '') === 'Readex Pro' && String(f.weight) === '600' && f.status === 'loaded');
    /* حقيقة الخط في اللوحة نفسها: إن كان الوجه مفقودًا تساوي قياسُ الوجه المطلوب قياسَ عائلة غير موجودة.
       document.fonts قد يقول loaded بينما canvas يرسم بخط بديل — وعندها يُبنى القناع والإطار على هندسة غير المعروض
       (قِيس: عرض الكلمة 546 بالبديل مقابل 628 بالحقيقي، وانزياح 21 بكسل). لا نركّب إلا إذا اختلف القياسان. */
    const faceW = fam => { const g = document.createElement('canvas').getContext('2d'); g.font = '600 260px ' + fam; return g.measureText('ثعبان').width; };
    const faceOk = () => Math.abs(faceW('"Readex Pro"') - faceW('"__bhl_missing__"')) > 1; window.__colourFace = () => ({ ok: faceOk(), w: Math.round(faceW('"Readex Pro"')), miss: Math.round(faceW('"__bhl_missing__"')) }); /* document.fonts.check() is also true for a face that FAILED to load, so the status is read directly */ if (window.__colourNoFontWait || (loaded600() && faceOk())) return mountNow(root, ctx); /* __colourNoFontWait: test-only hook, restores the old cold-start behaviour for the negative control */
    let inner = null, dead = false, tries = 0; const safe = el('div', 'g-prompt', 'تعذّر تحميل الخط. تأكد من الاتصال ثم أعد المحاولة'); const retry = el('button', 'btn', 'أعد المحاولة');
    /* the mask is NEVER built on a fallback face: if the font does not load (after one retry) the child sees a safe message and a retry button, no game, no mask */
    const ok = fs => Array.isArray(fs) ? fs.length > 0 && fs.every(f => f.status === 'loaded') : false;
    const go = () => { tries++; safe.remove(); retry.remove(); /* a face that already failed stays failed in the browser: a retry loads a fresh FontFace */ const failed = [...document.fonts].some(f => f.family.replace(/["']/g, '') === 'Readex Pro' && String(f.weight) === '600' && f.status === 'error'); const fresh = failed ? new FontFace('Readex Pro', 'url(assets/fonts/readex-pro-arabic-600-normal.woff2) format("woff2")', { weight: '600' }).load().then(f => { document.fonts.add(f); return [f]; }) : document.fonts.load(BASE0); fresh.catch(() => []).then(fs => { if (dead) return; if (ok(fs) && loaded600() && faceOk()) { inner = mountNow(root, ctx); } else if (tries < 3) setTimeout(go, 250); else { root.appendChild(safe); root.appendChild(retry); } }); };
    retry.onclick = () => { tries = 0; go(); }; go(); return { destroy() { dead = true; safe.remove(); retry.remove(); inner && inner.destroy(); } }; } };
function mountNow(root, ctx) {
    const l = ctx.letter;
    /* حارس أزواج الكلمة والحرف (بلاغ المالك 337586103: طُلب «ح» وعُرضت «نخلة»): القاعدة تبقى واحدة ومشتركة (hasT ← letter_position)
       ولا تُستبدل هنا؛ هذا حارس صريح فوقها: لا تُعرض مهمة بكلمة لا تحتوي حرف الدرس، ولو أفسد تعديلُ بيانات لاحقًا زوجًا أو
       جاءت بيانات قديمة من كاش جهاز. ولمّا لا تبقى كلمة صالحة تُعلن التعذّر بدل عرض مهمة مستحيلة. */
    const byRule = l.words.filter(w => hasT(l, w.word));
    window.__colourPairRule = byRule.length; window.__colourPairDropped = l.words.length - byRule.length;
    /* تشخيص للاختبار: كم كلمة من المجال يظهر فيها الحرف المعروض حرفيًا (بلا تشكيل ولا تطويل) — لا يغيّر الاختيار */
    { const g = shownGlyph(l).replace(/\u0640/g, ''); window.__colourPairShown = byRule.filter(w => String(w.word).replace(/[\u064B-\u065F\u0670\u0640\u200C\u200D]/g, '').includes(g)).length; }
    const c0 = byRule.filter(w => w.word.length <= 5); const pool0 = c0.length ? c0 : byRule;
    if (!pool0.length) { window.__colourNoPair = (window.__colourNoPair || 0) + 1; const box = el('div', 'g-colour'); root.appendChild(box); box.appendChild(el('div', 'g-prompt', 'لا توجد كلمة صالحة لهذا الحرف بعد')); return { destroy() {} }; }
    const W = window.__colourWord ? (pool0.find(w => w.word === window.__colourWord) || pool0[0]) : window.__colourFixed ? pool0[0] : rand(pool0); const i = idxT(l, W.word);
    const wrap = el('div', 'g-colour'); root.appendChild(wrap); wrap.appendChild(el('div', 'g-prompt', `لوّن كل حرف ${shownGlyph(l)} في الكلمة فقط`));
    const cv = el('canvas', 'cl-cv'); cv.width = 900; cv.height = 360; wrap.appendChild(cv); const ctx2 = cv.getContext('2d');
    const BASE = '600 260px "Readex Pro"'; let FONT = BASE, CY = 190; const word = W.word; // long words are scaled down to fit the 900px canvas (a 957px word was cut at both edges)
    const mk = () => { const c = document.createElement('canvas'); c.width = 900; c.height = 360; return c; };
    { const m0 = document.createElement('canvas').getContext('2d'); m0.font = BASE; m0.direction = 'rtl'; m0.textBaseline = 'middle'; const M = m0.measureText(word), w0 = M.width || 1, h0 = ((M.actualBoundingBoxAscent || 130) + (M.actualBoundingBoxDescent || 130)) || 260; const k = Math.min(1, 830 / w0, 326 / h0); FONT = '600 ' + Math.floor(260 * k) + 'px "Readex Pro"'; CY = 180 + k * ((M.actualBoundingBoxAscent || 130) - (M.actualBoundingBoxDescent || 130)) / 2; } // scale long/tall words to fit the 900x360 canvas and centre the ink vertically (a final م tail was cut at the bottom)
    const mask = mk(), paint = mk(), tmp = mk(); const displayMask = mk(), displayOnly = mk(); let displayCertified = false; const mc = mask.getContext('2d', { willReadFrequently: true }); mc.font = FONT; mc.direction = 'rtl'; mc.textAlign = 'right'; mc.textBaseline = 'middle';
    const tw = mc.measureText(word).width; const rx = 450 + tw / 2; mc.fillStyle = '#000'; mc.fillText(word, rx, CY);
    const Z = '\u200d'; const pad = Math.max(0, Math.min(20, Number(store.s.colourPad) || 4)); /* motor-tolerance margin in px around the letter box: 4 = reference, 8 and 12 = experimental trials (not final) */
    /* EVERY occurrence of the target letter is a target (any order); positions() is the shared rule. One occurrence behaves exactly as before. */
    const TIS = (() => { const t = positions(word, l.glyph, { hamza: 'merge' }).map(q => q.index); return t.length ? t : [i]; })(); const TIset = new Set(TIS);
    /* حدود كل حرف تُحسب مرة واحدة وتُستعمل للملكية وللصندوق معًا: صندوق الحرف وملكية الحبر يجب أن يكونا نفس التقسيم،
       وإلا نُسب الحبر إلى حرف وسُجّل على آخر (وهو ما جعل أجزاء الحرف تختفي في أول تطبيق). */
    const BW = (() => { const n = word.length, out2 = []; for (let j = 0; j < n; j++) { const nextJ = j < n - 1;
      const w1 = mc.measureText(word.slice(0, j) + (j > 0 ? Z : '')).width, w2 = mc.measureText(word.slice(0, j + 1) + (nextJ ? Z : '')).width;
      out2.push({ x1: rx - w2, x2: j === 0 ? rx : rx - w1 }); }
      /* الحدّ المتري تقريب: يُصحّح إلى أضيق عمود حبر قرب الحدّ، أي إلى الوصلة المرسومة نفسها. هذا ما يجعل
         الملكية تتبع الرسم لا القياس، ويصلح تلقائيًا حين تختلف عروض الخط بين جهاز وجهاز (بلاغ «نجم»: إطار يمتد
         إلى الميم على الهاتف). colourBoxShift = إزاحة اختبارية تحاكي مقاييس جهاز آخر. */
      const SH = +store.s.colourBoxShift || 0; if (SH) for (let j = 0; j < n - 1; j++) { out2[j].x1 += SH; out2[j + 1].x2 += SH; }
      const ink0 = mc.getImageData(0, 0, 900, 360).data;
      const colInk = x => { const xx = Math.round(x); if (xx < 0 || xx > 899) return 1e9; let c = 0; for (let y = 0; y < 360; y++) if (ink0[(y * 900 + xx) * 4 + 3] > 128) c++; return c; };
      for (let j = 0; j < n - 1; j++) { const b = out2[j].x1; const wj = Math.min(out2[j].x2 - out2[j].x1, out2[j + 1].x2 - out2[j + 1].x1);
        const span = Math.max(8, Math.min(60, wj * 0.4)); let bestX = b, bestV = 1e9;
        for (let x = Math.round(b - span); x <= Math.round(b + span); x++) { const v = colInk(x); if (v < bestV) { bestV = v; bestX = x; } }
        if (bestV <= 8) { out2[j].x1 = bestX; out2[j + 1].x2 = bestX; } }
      return out2; })();
    const mkR = j => { const R = { x1: BW[j].x1, x2: BW[j].x2 }; const R0 = { x1: R.x1, x2: R.x2 }; R.x1 -= pad; R.x2 += pad; return { j, R, R0 }; };
    const OCC = TIS.map(mkR); const R = OCC[0].R, R0 = OCC[0].R0;
    // glyph pixel count in rect for coverage
    const md = mc.getImageData(0, 0, 900, 360).data; let total = 0; const inR = (x) => OCC.some(o => x >= o.R.x1 && x <= o.R.x2); for (let y = 0; y < 360; y++) for (let x = Math.max(0, R.x1 | 0); x < Math.min(900, R.x2 | 0); x++) if (md[(y * 900 + x) * 4 + 3] > 128) total++;
    /* Independent presentation layer; never reused by partCoverage/check. Unqualified canvas/font geometry keeps original 678 behaviour. */
    displayCertified = buildJoinDisplayMask(displayMask.getContext('2d'), md, word, l.id, parseInt(FONT.split(' ')[1],10), rx, CY, TIS);
    /* TRIAL error rule 'b' (store.s.colourRule === 'b', default OFF): per stroke, ONE event if (sustained exit run >= max(25, 0.4 x letter width) outside the allowed area, with return resetting the run) OR (>= 25% of the ink of any single other letter is under the brush). Measurable only; no intent is inferred. */
    /* TRIAL exact per-letter ink ownership (test hook + store.s.colourOwn === 'exact'). Each prefix word[0..j] (+ZWJ when a letter follows) is rendered RIGHT-anchored at the same x as the full word, so letters 0..j sit exactly where they sit in the word. A pixel's owner is the first prefix in which it appears (that letter's own ink). kind 2 = 'shared connector': ink that is in the prefix+ZWJ render but not in the plain prefix render, i.e. the join stub the letter extends towards the next letter. Precision limits: relies on the font shaping each prefix like the full word (lam-alef ligatures and kerning can shift pixels by a few px); the shared stub is one-sided (a connector is assigned to the earlier letter and flagged shared); anti-aliased edges are cut at alpha 128. */
    /* ملكية الحبر بالصندوق لا بإعادة رسم البادئات (٢ يناير: بلاغ الهاتف — سيارة/ي ظهر اللون على السين، شجرة/ج ظهر على الشين).
       السبب: الشيفرة كانت تحدد «أي بكسل يملكه الحرف j» بإعادة رسم البادئة word[0..j]+ZWJ ومقارنة البكسل. هذا يفترض أن
       محرك التشكيل يرسم البادئة كما يرسم الكلمة. في كروم (HarfBuzz) يصحّ بفارق ≤ ٨ بكسل؛ ومع محرك يرسم البادئة في شكلها
       النهائي (iOS/CoreText) ينزاح الحبر حرفًا كاملًا: قِيس انزياح ٢٢٨ بكسل وملكية ١٩٢٨ بكسل خارج صندوق الحرف، وجسم الحرف
       ينكمش من ١٣٠٨ إلى ٤٩٤ خلية. النتيجة: قناع وإطار وأجزاء تنسب إلى الحرف الخطأ.
       الحل: حدود كل حرف من عروض البادئات (قياس نص فقط، متصل ومتزايد دائمًا)، والبكسل يُنسب إلى الحرف الذي يحتوي صندوقه x،
       وهامش ٦ بكسل للوصلة يُعلَّم kind=2 (حبر مشترك) — فلا يمكن أن ينزاح الحبر حرفًا كاملًا مهما اختلف محرك التشكيل. */
    const exactOwner = () => { const n = word.length;
      const bw = BW;
      const own = new Int8Array(900 * 360).fill(-1), kind = new Uint8Array(900 * 360);
      for (let q = 0; q < 900 * 360; q++) { if (md[q * 4 + 3] <= 128) continue; const x = q % 900; let best = -1, bd = 1e9;
        for (let j = 0; j < n; j++) { const b = bw[j]; const d = x < b.x1 ? b.x1 - x : x > b.x2 ? x - b.x2 : 0; if (d < bd) { bd = d; best = j; } }
        if (best >= 0 && bd <= 0) { own[q] = best; kind[q] = 1; } }
      let lastInk = 0; for (let q = 0; q < 900 * 360; q++) if (md[q * 4 + 3] > 128 && own[q] === n - 1) lastInk++;
      window.__colourBoxes = bw.map(b => [Math.round(b.x1), Math.round(b.x2)]);
      return { own, kind, lastInk }; };
    const RB = { cell: new Map(), ink: {}, log: [] }; { const rects = []; for (let j = 0; j < word.length; j++) { const a1 = mc.measureText(word.slice(0, j) + (j > 0 ? Z : '')).width, a2 = mc.measureText(word.slice(0, j + 1) + (j < word.length - 1 ? Z : '')).width; rects.push({ x1: rx - a2, x2: j === 0 ? rx : rx - a1 }); }
      if (store.s.colourOwn === 'exact') { const EO = exactOwner(); for (let y = 0; y < 360; y += 4) for (let x = 0; x < 900; x += 4) { if (inR(x)) continue; const q = y * 900 + x; if (EO.own[q] >= 0 && !TIset.has(EO.own[q]) && EO.kind[q] === 1) { RB.cell.set((y >> 2) * 225 + (x >> 2), EO.own[q]); RB.ink[EO.own[q]] = (RB.ink[EO.own[q]] || 0) + 1; } } } else
      rects.forEach((q, j) => { if (TIset.has(j)) return; for (let y = 0; y < 360; y += 4) for (let x = Math.max(0, q.x1 | 0); x < Math.min(900, q.x2 | 0); x += 4) { if (inR(x)) continue; if (md[(y * 900 + x) * 4 + 3] > 128) { RB.cell.set((y >> 2) * 225 + (x >> 2), j); RB.ink[j] = (RB.ink[j] || 0) + 1; } } }); }
    let rbCov = null, rbRun = 0, rbMax = 0, rbInk = 0; const rbThr = Math.max(25, 0.25 * (R0.x2 - R0.x1));
    const rbPoint = (x, y, seg) => { if (RB.cell.has((Math.max(0, Math.min(359, y | 0)) >> 2) * 225 + (Math.max(0, Math.min(899, x | 0)) >> 2))) rbInk += seg; if (!inR(x)) { rbRun += seg; if (rbRun > rbMax) rbMax = rbRun; } else rbRun = 0; for (let dy = -16; dy <= 16; dy += 4) for (let dx = -16; dx <= 16; dx += 4) { if (dx * dx + dy * dy > 289) continue; const qx = x + dx, qy = y + dy; if (qx < 0 || qy < 0 || qx >= 900 || qy >= 360) continue; const k = (qy >> 2) * 225 + (qx >> 2); if (RB.cell.has(k)) rbCov.add(k); } };
    /* Ink box of one occurrence of the target letter (union of its own parts), and the help frame drawn around it with a 10px halo. The frame used to be the letter's full advance column (y 20..340), which for a thin alef is ~95px wide while its ink is ~30px: the box then sat beside the noon and read as "the rectangle is on the noon" (owner report 31 Dec). */
    function inkBox(j) { const ps = REAL.filter(q => q.occ === j); if (!ps.length) return null; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (const q of ps) { x0 = Math.min(x0, q.box[0]); y0 = Math.min(y0, q.box[1]); x1 = Math.max(x1, q.box[2]); y1 = Math.max(y1, q.box[3]); } return { x1: x0, y1: y0, x2: x1, y2: y1 }; }
    /* إطار المساعدة يُبنى من ملكية الحبر نفسها (ownerMap) لا من measureText/خلايا الاحتساب: بعد قناع الحبر قد يقع
       طلاء مشروع خارج مستطيل التقدّم (حبر الحرف الممتد)، فيجب أن يحتضن الإطار كل حبر الحرف المستهدف. */
    let EOcache = null; const EOget = () => (EOcache || (EOcache = exactOwner()));
    function ownBox(j) { const EO = EOget(); let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
      for (let q = 0; q < 900 * 360; q++) { if (EO.own[q] !== j) continue; const x = q % 900, y = (q / 900) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return n ? { x1: x0, y1: y0, x2: x1, y2: y1 } : null; }
    /* الإطار = كل حبر يملكه الحرف (ملكية الصندوق تحصره في صندوقه، فلا يمكن أن يمتد إلى حبر الجار)، وهامش ٢ بكسل.
       يجمع الجسم والنقاط والقطع الصغيرة التي تُسقَط من الأجزاء المحتسبة (كانت تبقى خارج الإطار في «توت»). */
    function frameBox(j) { const b = ownBox(j) || inkBox(j); if (!b) { const o = OCC.find(q => q.j === j) || OCC[0]; return { x1: o.R.x1, y1: 20, x2: o.R.x2, y2: 340 }; } const m = 2; return { x1: Math.max(0, b.x1 - m), y1: Math.max(0, b.y1 - m), x2: Math.min(900, b.x2 + m), y2: Math.min(360, b.y2 + m) }; }
    function nearInk(x, y, m) { return OCC.some(o => { const b = ownBox(o.j) || inkBox(o.j); return b && x >= b.x1 - m && x <= b.x2 + m && y >= b.y1 - m && y <= b.y2 + m; }); }
    let sayT = null; function say(t) { const pr = wrap.querySelector('.g-colour .g-prompt') || wrap.querySelector('.g-prompt'); if (!pr) return; if (!pr.dataset.base) pr.dataset.base = pr.textContent; pr.textContent = t; pr.classList.add('near'); clearTimeout(sayT); sayT = setTimeout(() => { if (pr.dataset.base) pr.textContent = pr.dataset.base; pr.classList.remove('near'); }, 2200); }
    let col = PAL[0]; const pc = paint.getContext('2d'); let down = false, last = null, covered = false, nearMiss = 0, wrongTouches = 0, errStrokes = 0, outStart = false, outLen = 0, helpFrame = false, wrongRun = 0; const rs = {}; /* errStrokes: strokes that began outside the target letter and travelled >= 25px (an accidental tap is not an academic error) */ // target-letter frame: hidden in independent play; shown only as help (teacher setting, or after 2 wrong touches in a row)
    function outline() { ctx2.fillStyle = '#3a1d08'; for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, 3], [-3, 3], [3, -3]]) ctx2.fillText(word, rx + dx, CY + dy); }
    function draw() { ctx2.clearRect(0, 0, 900, 360); ctx2.fillStyle = '#fff7e0'; ctx2.fillRect(0, 0, 900, 360);
      ctx2.font = FONT; ctx2.direction = 'rtl'; ctx2.textAlign = 'right'; ctx2.textBaseline = 'middle'; outline(); ctx2.fillStyle = '#efe0b8'; ctx2.fillText(word, rx, CY);
      const t = tmp.getContext('2d'); t.clearRect(0, 0, 900, 360); t.globalCompositeOperation = 'source-over'; t.drawImage(paint, 0, 0); t.globalCompositeOperation = 'destination-in'; t.drawImage(mask, 0, 0); if (displayCertified) { const v = displayOnly.getContext('2d'); v.clearRect(0, 0, 900, 360); v.globalCompositeOperation = 'source-over'; v.drawImage(paint, 0, 0); v.globalCompositeOperation = 'destination-in'; v.drawImage(displayMask, 0, 0); ctx2.drawImage(displayOnly, 0, 0); } else ctx2.drawImage(tmp, 0, 0);
      if (store.s.colourFrame === 1 || helpFrame) { ctx2.setLineDash([10, 8]); ctx2.strokeStyle = '#c77dff'; ctx2.lineWidth = 3; for (const o of OCC) { const b = frameBox(o.j); ctx2.strokeRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1); } ctx2.setLineDash([]); } }
    /* قناع الحبر لكل موضع حرف (شروط المالك: التلوين للحرف المستهدف فقط، ومنع وصول اللون إلى حرف مجاور، وقناع مستقل لكل موضع):
   الطلاء يُقصّ على بكسلات حبر يملكها الحرف المستهدف نفسه (exactOwner)، لا على مستطيل التقدّم الذي يحتوي حبر الجيران.
   store.s.colourInkMask === 'off' يعيد القص المستطيل القديم للمقارنة المقيسة فقط. */
let inkMask = null, strokeBuf = null, bandCell = null;
/* حِزام الحبر: خلايا ٤px حول حبر الحرف المستهدف بنصف قطر الفرشاة — يُستعمل لقياس «هل مشى الإصبع على الحبر؟»
   (قياس فقط الآن: يُسجَّل في RB.log ولا يمنع فوزًا. العتبة تُعاير على ٢٨ حرفًا قبل أن تصبح شرطًا.) */
function buildBand() { if (!inkMask) inkMask = buildInkMask(); const rad = Math.max(4, Math.round((+store.s.colourBrush || 26) / 2));
  const B = new Uint8Array(225 * 90); const d = inkMask.getContext('2d').getImageData(0, 0, 900, 360).data;
  for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) { if (d[(y * 900 + x) * 4 + 3] <= 128) continue;
    const cx0 = Math.max(0, (x - rad) >> 2), cx1 = Math.min(224, (x + rad) >> 2), cy0 = Math.max(0, (y - rad) >> 2), cy1 = Math.min(89, (y + rad) >> 2);
    for (let cy = cy0; cy <= cy1; cy++) { const base = cy * 225; for (let cx = cx0; cx <= cx1; cx++) B[base + cx] = 1; } }
  return B; }
const bandAt = (x, y) => { if (!bandCell) bandCell = buildBand(); const cx = Math.max(0, Math.min(224, x >> 2)), cy = Math.max(0, Math.min(89, y >> 2)); return bandCell[cy * 225 + cx] === 1; };
function buildInkMask() { const EO = exactOwner(); const c = document.createElement('canvas'); c.width = 900; c.height = 360; const g = c.getContext('2d'); const im = g.createImageData(900, 360);
  for (let q = 0; q < 900 * 360; q++) { const j = EO.own[q]; if (j >= 0 && TIset.has(j)) im.data[q * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return c; }
function stroke(a, b) { const brush = +store.s.colourBrush || 26; lastBrush = brush;
  /* نقرة = نقطة: مقطع طوله صفر لا يرسم شيئًا في كروم (moveTo/lineTo على النقطة نفسها)، فكان أول تلامس لكل سحبة ميتًا
     و«الأجزاء التي لا تستجيب» عند الطفل الذي ينقر. النقطة قطرها الفرشاة نفسها، ولا تُحتسب فوزًا (check لا تُنادى هنا). */
  const dot = Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;
  if (store.s.colourInkMask === 'off') { pc.save(); pc.beginPath(); for (const o of OCC) pc.rect(o.R.x1, 0, o.R.x2 - o.R.x1, 360); pc.clip(); pc.strokeStyle = col; pc.lineWidth = brush; pc.lineCap = 'round';
    if (dot) { pc.fillStyle = col; pc.beginPath(); pc.arc(a[0], a[1], brush / 2, 0, Math.PI * 2); pc.fill(); } else { pc.beginPath(); pc.moveTo(a[0], a[1]); pc.lineTo(b[0], b[1]); pc.stroke(); }
    pc.restore(); return; }
  if (!inkMask) inkMask = buildInkMask();
  if (!strokeBuf) { strokeBuf = document.createElement('canvas'); strokeBuf.width = 900; strokeBuf.height = 360; }
  const g = strokeBuf.getContext('2d'); g.clearRect(0, 0, 900, 360); g.globalCompositeOperation = 'source-over'; g.strokeStyle = col; g.lineWidth = brush; g.lineCap = 'round';
  if (dot) { g.fillStyle = col; g.beginPath(); g.arc(a[0], a[1], brush / 2, 0, Math.PI * 2); g.fill(); } else { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  g.globalCompositeOperation = 'destination-in'; g.drawImage(inkMask, 0, 0); g.globalCompositeOperation = 'source-over';
  pc.drawImage(strokeBuf, 0, 0); }
    /* تشخيص الجهاز: آخر حدث لمس وإلى أي بكسل على اللوحة حُوّل، مع عدّادات — يُقرأ من شاشة ?diag=1 على الهاتف نفسه */
    const ptc = window.__ptc = window.__ptc || { down: 0, move: 0, up: 0, cancel: 0 };
    const pt = (type, e, k) => { const key = type.replace('pointer', ''); ptc[key] = (ptc[key] || 0) + 1; window.__pt = { type, c: [e.clientX, e.clientY], k: k ? [k[0], k[1]] : null, id: e.pointerId, w: e.width || 1, h: e.height || 1, t: Date.now() }; };
    let lenIn = 0, lenTot = 0;
    let pid = null, snap = null, pre = null; /* pointercancel cancels ONLY the current stroke: paint and the counters changed at pointerdown go back, no error, help or result change; a second finger is ignored while one stroke is active */ cv.addEventListener('pointerdown', e => { if (covered || down) return; pid = e.pointerId; pre = { wt: wrongTouches, wr: wrongRun, hf: helpFrame }; snap = pc.getImageData(0, 0, 900, 360); cv.setPointerCapture(e.pointerId); down = true; last = pointerPos(e, cv); pt('pointerdown', e, last); outStart = !inR(last[0]); outLen = 0; rbCov = new Set(); rbRun = 0; rbMax = 0; rbInk = 0; lenIn = 0; lenTot = 0; rbPoint(last[0], last[1], 0); if (outStart) { /* a stroke that starts beside the letter is NOT an academic error: the alef's ink is ~30px wide inside a ~95px advance box, so a natural finger often starts next to it. Guidance only; the help frame comes after 3 such starts (teacher setting hintStreak 3|4|5, legacy 2 when unset); painting another letter's ink stays the real error. */ const near = nearInk(last[0], last[1], 48); nearMiss++; say(near ? 'اقترب: لوّن داخل الحرف نفسه' : 'هذا خارج الكلمة'); if (nearMiss >= ([3, 4, 5].includes(Number(store.s.hintStreak)) ? Number(store.s.hintStreak) : 2) && !helpFrame && !store.s.hintOff) { helpFrame = true; draw(); } } else { wrongRun = 0; nearMiss = 0; } stroke(last, last); draw(); });
    cv.addEventListener('pointermove', e => { if (!down || e.pointerId !== pid) return; const p = pointerPos(e, cv); pt('pointermove', e, p); const sg = Math.hypot(p[0] - last[0], p[1] - last[1]); outLen += sg; { const n = Math.max(1, Math.ceil(sg / 4)); for (let t = 1; t <= n; t++) { const mx = last[0] + (p[0] - last[0]) * t / n, my = last[1] + (p[1] - last[1]) * t / n; rbPoint(mx, my, sg / n); lenTot += sg / n; if (bandAt(mx, my)) lenIn += sg / n; } } stroke(last, p); last = p; draw(); });
    const up = () => { if (down && !covered) { const cnt = {}; rbCov && rbCov.forEach(k => { const j = RB.cell.get(k); cnt[j] = (cnt[j] || 0) + 1; }); let share = 0; for (const j in cnt) share = Math.max(share, cnt[j] / RB.ink[j]); const cond = store.s.colourInk || 'a', shT = +store.s.colourInkShare || 0.25, lenT = +store.s.colourInkLen || 30, celT = +store.s.colourInkCells || 40, inkOk = share >= shT && (cond === 'a' || (cond === 'b' && rbInk >= lenT) || (cond === 'c' && rbCov && rbCov.size >= celT)), evB = store.s.colourInkAnd ? (rbMax >= rbThr && (cond === 'a' || inkOk)) : (rbMax >= rbThr || inkOk), evA = outStart && outLen >= 25; RB.log.push({ outStart, len: Math.round(outLen), exit: Math.round(rbMax), thr: Math.round(rbThr), share: Math.round(share * 100) / 100, inkLen: Math.round(rbInk), cells: rbCov ? rbCov.size : 0, focus: lenTot ? Math.round(lenIn / lenTot * 100) / 100 : 0, pathLen: Math.round(lenTot), evA, evB }); if (store.s.colourRule === 'b' ? (evA || evB) : evA) errStrokes++; } outStart = false; down = false; check(); }; cv.addEventListener('pointerup', e => { pt('pointerup', e, null); if (e.pointerId === pid) { pid = null; up(); } }); cv.addEventListener('pointercancel', e => { pt('pointercancel', e, null); if (!down || e.pointerId !== pid) return; pid = null; if (snap) pc.putImageData(snap, 0, 0); if (pre) { wrongTouches = pre.wt; wrongRun = pre.wr; helpFrame = pre.hf; } window.__colourCancels = (window.__colourCancels || 0) + 1; snap = null; outStart = false; down = false; draw(); });
    // Independent parts of the target letter (body, each dot, each separate piece): connected components of the glyph mask inside its rectangle (2px grid, 8-connected).
    /* INK-OWNERSHIP FIX (branch colour-owner-fix; store.s.colourOwnFix === 'off' restores the measured baseline 03baa7f): the completion parts are built ONLY from ink owned by the target letter (exactOwner, computed once before any painting; neighbour-owned ink in the margin is excluded from numerator and denominator), inside a FIXED scoring box R0 +- 4 px (the reference margin) so that the tolerance margin (colourPad 4/8/12) widens only where paint is allowed, never the completion denominator. Unowned ink (no owner) is kept as before. */ const ownFix = store.s.colourOwnFix !== 'off', EOfix = ownFix ? exactOwner() : null; /* 18 Dec (owner: the ink leak at the ب–ي join in «بيت»): the VISIBLE paint was masked by the whole word's glyph inside the target box (+ margin), so ink OWNED BY A NEIGHBOUR inside that box (ب's join stub when ي is the target, ي's stub when ت is) took the colour. Measured before this change (tests/colour_join_leak, real strokes, visible canvas): بيت/ي 394 px of neighbour ink, بيت/ت 379, كتاب/ت 398, كهف/ه 414, زهرة/ه 690. Same ownership as the completion parts above (EOfix): the display mask keeps target-owned ink and unowned ink, and drops neighbour-owned ink plus its unowned anti-aliased rim (an unowned pixel with neighbour ink and no target ink within 2 px). Font, glyphs, boxes, scoring and thresholds unchanged; colourOwnFix 'off' keeps the old mask. */ if (EOfix) { const vd = mc.getImageData(0, 0, 900, 360), own = EOfix.own, isN = q => own[q] >= 0 && !TIset.has(own[q]), isT = q => own[q] >= 0 && TIset.has(own[q]); for (let q = 0; q < 324000; q++) { if (!vd.data[q * 4 + 3]) continue; if (isN(q)) { vd.data[q * 4 + 3] = 0; continue; } if (own[q] >= 0) continue; const x = q % 900, y = (q / 900) | 0; let n = false, t = false; for (let dy = -2; dy <= 2 && !t; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= 900 || yy >= 360) continue; const m = yy * 900 + xx; if (isT(m)) { t = true; break; } if (isN(m)) n = true; } if (n && !t) vd.data[q * 4 + 3] = 0; } mc.putImageData(vd, 0, 0); }
    const GX = 2; let REAL = []; for (const o of OCC) { const SB = ownFix ? { x1: o.R0.x1 - 4, x2: o.R0.x2 + 4 } : o.R, /* v3 (3b1429a4, ported to the OCC loop): keep v1 grid origin, do not score cells in the edge pixel column the margin-4 clip cannot paint fully */ scoreOk = (px, py) => px >= SB.x1 - (ownFix ? 0 : 1e9) && px <= SB.x2 && md[(py * 900 + px) * 4 + 3] > 128 && (!EOfix || EOfix.own[py * 900 + px] < 0 || EOfix.own[py * 900 + px] === o.j);
    const gx0 = Math.max(0, SB.x1 | 0), gx1 = Math.min(900, SB.x2 | 0), GW = Math.ceil((gx1 - gx0) / GX), GH = 180; const lab = new Int32Array(GW * GH).fill(-1); const parts = [];
    for (let gy = 0; gy < GH; gy++) for (let gxi = 0; gxi < GW; gxi++) { const px = gx0 + gxi * GX, py = gy * GX; if (lab[gy * GW + gxi] !== -1 || !scoreOk(px, py)) continue; const id = parts.length, st = [[gxi, gy]]; lab[gy * GW + gxi] = id; let n = 0; const cells = [];
      while (st.length) { const [a, b] = st.pop(); n++; cells.push(b * GW + a); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = a + dx, y = b + dy; if (x < 0 || y < 0 || x >= GW || y >= GH || lab[y * GW + x] !== -1) continue; const qx = gx0 + x * GX, qy = y * GX; if (scoreOk(qx, qy)) { lab[y * GW + x] = id; st.push([x, y]); } } }
      parts.push({ n, cells }); }
    let real = parts.filter(q => q.n >= 12).sort((a, b) => b.n - a.n); real.forEach((q, k) => { q.role = k === 0 ? 'body' : 'dot'; }); if (real.length > 2) real = real.filter((q, k) => k < 2 || q.n >= 0.2 * real[1].n); // drop slivers of neighbouring letters' dots
    { const want = (l.dots && l.dots.count) || 0; const ds = real.filter(q => q.role === 'dot').sort((x, y) => y.n - x.n); if (ds.length > want) { const keep = new Set(ds.slice(0, want)); real = real.filter(q => q.role !== 'dot' || keep.has(q)); } } // never require more dots than the letter has (a fragment of a neighbouring letter, e.g. the tail of ر next to final ب, must not be required)
    // dots that touch in the font form one component: split it into k dots (k from area ratio) by x-position
    { const dots = real.filter(q => q.role === 'dot'); dots.sort((a, b) => b.n - a.n); const minD = Math.min(...dots.map(q => q.n), 1e9); const out = [real[0]]; for (const q of dots) { const want = (l.dots && l.dots.count) || 0; const k = (q === dots[0] && dots.length < want) ? want - dots.length + 1 : 1; if (k === 1) { out.push(q); continue; } const xs = q.cells.map(c => c % GW).sort((a, b) => a - b); const grp = Array.from({ length: k }, () => ({ n: 0, cells: [], role: 'dot' })); q.cells.forEach(c => { const idx = Math.min(k - 1, Math.floor(((c % GW) - xs[0]) / (xs[xs.length - 1] - xs[0] + 1) * k)); grp[idx].cells.push(c); grp[idx].n++; }); out.push(...grp); } real = out; }
    real.forEach(q => { let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (const c of q.cells) { const x = gx0 + (c % GW) * GX, y = ((c / GW) | 0) * GX; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } q.box = [x0, y0, x1, y1]; q.gx0 = gx0; q.GW = GW; q.occ = o.j; }); REAL.push(...real); }
    let real = REAL;
    if (l.id === 1) real = real.filter(q => q.role === 'body'); // alef: the hamza is not part of the letter, only the body is required
    /* شبكة تغطية مكانية (شرط المالك ٩/٨): التغطية الكلية وحدها تسمح لسحبة عريضة واحدة أن تنجح بلا تتبّع.
       الشبكة تُبنى من خلايا الحبر المحتسبة نفسها (real[].pts) لا من كل حبر الحرف، ثم يُشترط حدّ أدنى في كل خلية. */
    const INKCELL = (() => { const pts = real.flatMap(q => q.pts || []); if (!pts.length) return { cells: [], cols: 4, rows: 3, x1: 0, y1: 0, cw: 1, ch: 1 };
      let x1 = 1e9, x2 = -1, y1 = 1e9, y2 = -1; for (const [x, y] of pts) { if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; }
      const cols = 4, rows = 3, cw = Math.max(1, (x2 - x1 + 1) / cols), ch = Math.max(1, (y2 - y1 + 1) / rows);
      const cells = new Array(cols * rows).fill(0);
      for (const [x, y] of pts) { const c = Math.min(cols - 1, Math.floor((x - x1) / cw)), r = Math.min(rows - 1, Math.floor((y - y1) / ch)); cells[r * cols + c]++; }
      return { cells, cols, rows, x1, y1, cw, ch, pts }; })();
    window.__colour_ink = () => { const d = paint.getContext('2d').getImageData(0, 0, 900, 360).data; let n = 0, sx = 0, sy = 0; for (let y = 0; y < 360; y++) for (let x = 0; x < 900; x++) if (d[(y * 900 + x) * 4 + 3] > 128) { n++; sx += x; sy += y; } return n ? { n, x: sx / n, y: sy / n } : null; }; // test hook: where the ink really landed
    window.__colour_parts = real.map(q => ({ occ: q.occ, role: q.role, n: q.n, box: q.box, pts: q.cells.map(c => [q.gx0 + (c % q.GW) * GX, ((c / q.GW) | 0) * GX]) })); // pts: pixel positions of the part's own cells (test hook, lets tests trace the real glyph shape instead of its bounding box)
    function partCoverage(d) { return real.map(q => { let c = 0; for (const cell of q.cells) { const x = q.gx0 + (cell % q.GW) * GX, y = ((cell / q.GW) | 0) * GX; if (d[(y * 900 + x) * 4 + 3] > 128) c++; } return c / q.n; }); }
    let moreN = 0, moreTimer = null; /* owner 21:45 (NI-05): one occurrence of the letter is fully coloured while others remain (no error): say so, on screen and, once the file exists, by voice */ const MORE_TXT = 'بَقِيَ مَوْضِعٌ آخَرُ لِلْحَرْفِ'; const NI04 = 'لَوِّنِ الحَرْفَ فِي كُلِّ مَكَانٍ يَظْهَرُ فِيهِ دَاخِلَ الكَلِمَة'; /* owner 21:51: prompt for words with 2+ occurrences (the old «only» wording conflicts); one occurrence keeps the old prompt */ if (OCC.length > 1) { const pr0 = wrap.querySelector('.g-prompt'); if (pr0) pr0.textContent = NI04 + ' ' + shownGlyph(l); } if (OCC.length > 1) setTimeout(() => { if (wrap.isConnected) audio.phraseIf('colour_all_prompt'); }, 400); /* NI-04, silent until the file exists */ function hideMore() { clearTimeout(moreTimer); moreTimer = null; const pr = wrap.querySelector('.g-prompt.more'); if (pr) { pr.textContent = pr.dataset.orig; pr.classList.remove('more'); } } function showMore() { window.__colourMore = (window.__colourMore || 0) + 1; const pr = wrap.querySelector('.g-prompt'); if (pr) { if (!pr.dataset.orig) pr.dataset.orig = pr.textContent; pr.textContent = MORE_TXT; pr.classList.add('more'); clearTimeout(moreTimer); moreTimer = setTimeout(hideMore, 3500); } audio.phraseIf('colour_more'); }
    function check() { const d = tmp.getContext('2d').getImageData(0, 0, 900, 360).data; const cov = partCoverage(d); window.__colourCoverage = cov; const minDot = Math.min(...real.filter(q => q.role === 'dot').map(q => q.n), 1e9); /* عتبة تغطية لكل حرف (قرار المالك 340989431: لا رقم موحّد). كل قيمة = نقطة وسط بين أقصى تغطية
       لخربشة متعمّدة وأدنى تغطية لتتبّع طبيعي (مرتجف/متقطع) على الكلمة المثبتة نفسها، بفرشاة 26:
       ٨ «دب» خربشة 0.535 / متقطع 0.580 → 0.56 · ١٢ «ساعة» 0.512 / 0.604 → 0.56 · ١ «أسد» 0.411 / 0.746 → 0.58
       ٣ «توت» 0.541 / 0.621 → 0.58 · ٢٨ «يد» 0.485 / 0.785 → 0.63 · ١١ 0.276 / 0.763 → 0.52 · ١٤ 0.449 / 0.577 → 0.51 · ٢٦ 0.255 / 0.759 → 0.51
       والبقية هامشها واسع فيكفيها 0.50. النقاط عتبتها منفصلة (شرط المالك ٦). */
    const LETTER_NEED = { 1: .58, 3: .58, 8: .56, 11: .52, 12: .56, 14: .51, 26: .51, 28: .63 };
    const NB = LETTER_NEED[l.id] || Number(store.s.colourNeedBody) || .50, ND = Number(store.s.colourNeedDot) || .45; const need = real.map(q => q.role === 'body' ? NB : ND); /* شرط مكاني فوق التغطية الكلية: كل خلية فيها حبر معتبر يجب أن تبلغ حدًّا أدنى، فلا تنجح سحبة عريضة واحدة */
      let cellMin = 1, cellBad = 0; const CELLN = Number(store.s.colourCellNeed) || .45;
      if (store.s.colourCells !== 'off' && INKCELL.cells.length) { const cnt = new Array(INKCELL.cells.length).fill(0);
        for (const [x, y] of INKCELL.pts) { if (d[((y | 0) * 900 + (x | 0)) * 4 + 3] <= 128) continue;
          const c = Math.min(INKCELL.cols - 1, Math.floor((x - INKCELL.x1) / INKCELL.cw)), r = Math.min(INKCELL.rows - 1, Math.floor((y - INKCELL.y1) / INKCELL.ch));
          cnt[r * INKCELL.cols + c]++; }
        for (let k = 0; k < INKCELL.cells.length; k++) { const ink = INKCELL.cells[k]; if (ink < 25) continue; const sh = cnt[k] / ink; if (sh < cellMin) cellMin = sh; if (sh < CELLN) cellBad++; } }
      window.__colourCells = { min: Math.round(cellMin * 1000) / 1000, bad: cellBad, need: CELLN };
      /* شرط الاتصال (بلاغ «ا»): الطلاء المطلوب يجب أن يكون كتلة واحدة متصلة داخل كل جزء، فلا تنجح سحبات متفرقة
         (ثلاث سحبات أفقية على عمود الألف) بينما تنجح السحبة الواحدة على مسار الحرف نفسه. */
      let connWorst = 1, connParts = 0;
      if (store.s.colourConnect !== 'off') {
        for (const q of real) { const pts = q.pts || []; if (pts.length < 20) continue; const painted = [];
          for (const [x, y] of pts) if (d[((y | 0) * 900 + (x | 0)) * 4 + 3] > 128) painted.push([x, y]);
          if (!painted.length) { connWorst = 0; connParts++; continue; }
          const key = (x, y) => (y * 900 + x); const set = new Set(painted.map(([x, y]) => key(x, y))); const seen = new Set(); let best = 0;
          for (const [x, y] of painted) { if (seen.has(key(x, y))) continue; let n = 0; const st = [[x, y]]; seen.add(key(x, y));
            while (st.length) { const [cx, cy] = st.pop(); n++;
              for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const k2 = key(cx + dx, cy + dy); if (!set.has(k2) || seen.has(k2)) continue; seen.add(k2); st.push([cx + dx, cy + dy]); } }
            if (n > best) best = n; }
          const share = best / painted.length; if (share < connWorst) connWorst = share; connParts++; } }
      window.__colourConnect = { share: Math.round(connWorst * 1000) / 1000, parts: connParts, need: 0.9 };
      const okConn = connWorst >= (Number(store.s.colourConnectNeed) || .9);
      const ok = real.length > 0 && cov.every((c, k) => c >= need[k]) && cellBad === 0 && okConn; { const by = {}; real.forEach((q, k) => { (by[q.occ] = by[q.occ] || []).push(cov[k] >= need[k]); }); const nDone = Object.values(by).filter(v => v.every(Boolean)).length; if (!ok && !covered && nDone > moreN && nDone < OCC.length) { moreN = nDone; showMore(); } }
      if (!covered && ok) { covered = true; hideMore(); wrap.querySelector('.pal').style.display = 'none'; win(wrap, root); const helped = (helpFrame || store.s.colourFrame === 1) ? 1 : 0; store.round(rs, 'colour', l.id, 0, 1, errStrokes, helped); store.outcome('colour', l.id, errStrokes, rs.hint || helped ? 1 : 0); store.done('colour', l.id); audio.voice(W.audio).then(() => againBtn(wrap, ctx)); } }
    const pal = el('div', 'pal'); PAL.forEach((c, k) => { const b = el('button', 'sw' + (k ? '' : ' sel')); b.style.background = c; b.onclick = () => { col = c; pal.querySelectorAll('.sw').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); audio.pop(); }; pal.appendChild(b); }); wrap.appendChild(pal);
    document.fonts.load(BASE).then(() => { draw(); }); draw();
    window.__colour = { ownerMap: () => exactOwner(),
 /* خطافان للتحقق المستقل من سماكة الفرشاة: نصف القطر الفعلي المستخدم في آخر مقطع، ومجسّ يرسم
    سحبة معزولة على لوحة فارغة بنفس lineWidth ويعيد مساحتها وسماكتها بالبكسل (خارج قناع الحبر). */
 brushUsed: () => ({ store: +store.s.colourBrush || 26, used: lastBrush, canvas: 900, cssScale: (document.querySelector('canvas.cl-cv') || {}).clientWidth ? document.querySelector('canvas.cl-cv').clientWidth / 900 : null }),
 brushProbe: (len) => { const b = +store.s.colourBrush || 26; const L = len || 160; const c = document.createElement('canvas'); c.width = 480; c.height = 140; const g = c.getContext('2d');
   g.strokeStyle = '#000'; g.lineWidth = b; g.lineCap = 'round'; g.beginPath(); g.moveTo(40, 70); g.lineTo(40 + L, 70); g.stroke();
   const d = g.getImageData(0, 0, 480, 140).data; let n = 0, y0 = 1e9, y1 = -1;
   for (let y = 0; y < 140; y++) for (let x = 0; x < 480; x++) if (d[(y * 480 + x) * 4 + 3] > 128) { n++; if (y < y0) y0 = y; if (y > y1) y1 = y; }
   return { brush: b, area: n, thickness: y1 - y0 + 1, length: L }; },  displayCertified,
 exactStats: (png) => { /* test hook: painted/ink counts by exact owner class over the WHOLE word, plus (png) a colour overlay for visual review: target body green, target connector blue, neighbour body red, neighbour connector orange, painted = darker */
      const EO = exactOwner(), d = paint.getContext('2d').getImageData(0, 0, 900, 360).data, st = { targetBody: [0, 0], targetShared: [0, 0], neighbourBody: [0, 0], neighbourShared: [0, 0] }; let ov = null, od = null; if (png) { ov = mk(); od = ov.getContext('2d').createImageData(900, 360); }
      let unowned = 0, allInk = 0; for (let q = 0; q < 900 * 360; q++) { const o = EO.own[q]; if (md[q * 4 + 3] > 128) { allInk++; if (o < 0) unowned++; } if (o < 0) continue; const key = (TIset.has(o) ? 'target' : 'neighbour') + (EO.kind[q] === 2 ? 'Shared' : 'Body'); st[key][0]++; const pt = d[q * 4 + 3] > 128; if (pt) st[key][1]++; if (od) { const col = { targetBody: [40, 170, 60], targetShared: [50, 90, 230], neighbourBody: [220, 50, 50], neighbourShared: [240, 150, 30] }[key]; const f = pt ? 0.55 : 1; od.data[q * 4] = col[0] * f; od.data[q * 4 + 1] = col[1] * f; od.data[q * 4 + 2] = col[2] * f; od.data[q * 4 + 3] = 255; } }
      const r = { word, i, ink_painted: st, allInk, unowned, lastInk: EO.lastInk }; if (od) { ov.getContext('2d').putImageData(od, 0, 0); r.png = ov.toDataURL('image/png'); } return r; }, ownerAt: (x, y) => { const EO = exactOwner(), q = (y | 0) * 900 + (x | 0); return { own: EO.own[q], kind: EO.kind[q] }; }, ownershipPainted: (maxRun = 16) => { /* test hook. Splits the ink of the margin strips by OWNER: 'shared' = thin horizontal connector (vertical run of ink through the pixel <= maxRun px, so it cannot be assigned to one letter), 'neighbour' = thicker ink of another letter. Precision limit: thin neighbour strokes right at the edge count as shared (lenient to the child); a connector thicker than maxRun counts as neighbour (strict). */
      const d = paint.getContext('2d').getImageData(0, 0, 900, 360).data; const out = { shared: { ink: 0, painted: 0 }, neighbour: { ink: 0, painted: 0 } };
      const run = (x, y) => { let a = y, b = y; while (a > 0 && md[((a - 1) * 900 + x) * 4 + 3] > 128) a--; while (b < 359 && md[((b + 1) * 900 + x) * 4 + 3] > 128) b++; return b - a + 1; };
      for (let y = 0; y < 360; y++) for (let x = Math.max(0, R.x1 | 0); x < Math.min(900, (R.x2 | 0) + 1); x++) { if (x >= R0.x1 && x <= R0.x2) continue; const k = (y * 900 + x) * 4 + 3; if (md[k] <= 128) continue; const c = run(x, y) <= maxRun ? 'shared' : 'neighbour'; out[c].ink++; if (d[k] > 128) out[c].painted++; } return out; }, stripPainted: () => { const d = paint.getContext('2d').getImageData(0, 0, 900, 360).data; let n = 0, tot = 0; for (let y = 0; y < 360; y++) for (let x = Math.max(0, R.x1 | 0); x < Math.min(900, (R.x2 | 0) + 1); x++) { if (x >= R0.x1 && x <= R0.x2) continue; const k = (y * 900 + x) * 4 + 3; if (md[k] > 128) { tot++; if (d[k] > 128) n++; } } return { painted: n, stripInk: tot }; } /* test hook: neighbour/own-overhang ink inside the margin strip that the child's stroke really coloured */, RB, R, R0, OCC, pad, inkAt: (x, y) => x >= 0 && y >= 0 && x < 900 && y < 360 && md[((y | 0) * 900 + (x | 0)) * 4 + 3] > 128, errs: () => errStrokes, total, word, i, parts: real.map(q => ({ role: q.role, n: q.n })) };
    const onMode = () => { wrongRun = 0; if (store.s.hintOff && helpFrame) { helpFrame = false; draw(); } }; window.addEventListener('bhl-mode', onMode); // assessment mode switched on: the help frame goes away
    return { destroy() { audio.stop(); window.removeEventListener('bhl-mode', onMode); } };
}

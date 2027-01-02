import { Session, HINDI, N, rng, spinPlan, spinAt } from './engine.js';
import { Teacher, createLibTeacher, createSuitTeacher } from './teacher.js';
import { Sfx } from './sfx.js';
import { roundRow, appendRow, incompleteRow, explorationRow, wheelSummary, letterId } from './hublog.js';
import { isBlockedAudio, loadBlockedList, blockedState } from '../core/blocked_audio.js';
import { resolveLetterAudio, studentMayPlay } from '../core/audio_route.js';
import { createHints } from '../shared/hint_system.js';
import { wheelDrag } from '../shared/touch_drag.js';
import { bindWheelInput, protectWheelZoom } from './input.js';
const NAMES = { 'أ': 'الألف', 'ب': 'الباء', 'ت': 'التاء', 'ث': 'الثاء', 'ج': 'الجيم', 'ح': 'الحاء', 'خ': 'الخاء', 'د': 'الدال', 'ذ': 'الذال', 'ر': 'الراء', 'ز': 'الزاي', 'س': 'السين', 'ش': 'الشين', 'ص': 'الصاد', 'ض': 'الضاد', 'ط': 'الطاء', 'ظ': 'الظاء', 'ع': 'العين', 'غ': 'الغين', 'ف': 'الفاء', 'ق': 'القاف', 'ك': 'الكاف', 'ل': 'اللام', 'م': 'الميم', 'ن': 'النون', 'ه': 'الهاء', 'و': 'الواو', 'ي': 'الياء' };
const IC = { search: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#1d6b2a" stroke-width="3" stroke-linecap="round"><circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/></svg>', target: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#6b35c9" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="#6b35c9"/></svg>', pad: '<svg width="38" height="34" viewBox="0 0 28 24" fill="#6b35c9"><rect x="1" y="5" width="26" height="15" rx="7"/><path d="M7 9v6M4 12h6" stroke="#fff" stroke-width="2"/><circle cx="19" cy="10" r="1.6" fill="#fff"/><circle cx="22" cy="13" r="1.6" fill="#fff"/></svg>', spin: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5"/></svg>', snd: '<svg width="34" height="34" viewBox="0 0 24 24" fill="#fff"><path d="M3 9v6h4l5 4V5L7 9z"/><path d="M15 8a5 5 0 0 1 0 8M17.5 5.5a9 9 0 0 1 0 13" stroke="#fff" stroke-width="2" fill="none"/></svg>', mute: '<svg width="34" height="34" viewBox="0 0 24 24" fill="#fff"><path d="M3 9v6h4l5 4V5L7 9z"/><path d="M16 9l5 6M21 9l-5 6" stroke="#fff" stroke-width="2"/></svg>', home: '<svg width="34" height="34" viewBox="0 0 24 24" fill="#fff"><path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z"/></svg>', gear: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>' };
const MODES = [['discover', 'الاكتشاف', IC.search], ['discriminate', 'التمييز', IC.target], ['understand', 'الفهم اللغوي', IC.pad]];
const Q = new URLSearchParams(location.search);
// ه alone looks like the numeral ٥ in this font: show the connected form so the child sees a letter, not a number
const fitHub = () => { const sp = hub.firstChild, ch = sp.textContent; const c = document.createElement('canvas').getContext('2d'); c.font = '600 150px Readex'; const m = c.measureText(ch); const iw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, ih = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; const k = Math.min(1, 128 / iw, 118 / ih); sp.style.fontSize = Math.floor(150 * k) + 'px'; const fs = 150 * k, fa = m.fontBoundingBoxAscent * k, fd = m.fontBoundingBoxDescent * k, base = (fs - (fa + fd)) / 2 + fa, inkC = base + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) * k / 2; sp.style.marginTop = '0'; sp.style.transform = `translateY(${(fs / 2 - inkC).toFixed(1)}px)`; sp.dataset.k = k.toFixed(2); };
const disp = l => l === 'ه' ? 'هـ' : l === 'ا' ? 'أ' : l; /* alef shown with hamza (owner 2026-12-04); data key stays ا */
const $ = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; if (p) p.append(e); return e; };
async function loadData() {
  const j = async u => { const r = await fetch(u); if (!r.ok) throw 0; return r.json(); };
  try { // reviewed content-worker schema: items.json + letters.json (slots/bank_targets) + questions.json (tag based)
    const [it, lt, qs] = await Promise.all([j('data/wheel/items.json'), j('data/wheel/letters.json'), j('data/wheel/questions.json')]);
    const by = Object.fromEntries(it.items.map(i => [i.id, i])); const mk = (id, role) => ({ ...by[id], role });
    const data = {}; for (const [L, l] of Object.entries(lt)) data[L] = { slots: l.slots.map(s => mk(s.item, s.role)), bank: [...(l.bank_targets || []).map(i => mk(i, 'target')), ...(l.bank_distractors || []).map(i => mk(i, 'distractor'))], conflicts: l.conflicts || [], complete: l.complete !== false, questions: qs.questions.filter(q => !q.letters || q.letters.includes(L)) };
    return { data, src: 'data/wheel (content worker)' };
  } catch (e) { }
  throw new Error('no data');
}
(async () => {
  const { data, src } = await loadData();
  const stage = document.getElementById('stage');
  let sectors = 0;   // must exist before the first render(): a call reaching layout() earlier threw 'Cannot access sectors before initialization'
  // كل حالة يقرأها render()/prompt()/layout()/spin() تُعلن هنا قبل أول نداء لها:
  // إعلانها لاحقًا رمى 'Cannot access X before initialization' ثلاث مرات (sectors, hinting, celebrationShow).
  let th = 0, anim = null, manual = false, zoomT = null;
  let hinting = false, hintTok = 0, spinCut = false;
  // التهيئة غير متزامنة (تحميل المعلم والبيانات)، ولمس زر أثناءها كان يصل إلى تعريفات لم تُهيأ بعد
  // فرمى 'Cannot access zoom/letterVoice/... before initialization'. اللمس قبل الجاهزية يُحفظ ويُطبَّق عند نهايتها.
  var READY = false, PENDING_MODE = null;
  // PROTOTYPE layout switch (?hintproto=1): ratio below 1.55 (4:3, 3:2, 5:4, portrait) uses the true 4:3 stage (1024x768), wider screens keep the 16:9 stage (1366x768). ?layout=43 / ?layout=169 force one.
  const smallH = (base = 385) => { /* 4:3 at small windows (stage scale < 0.9) the 44 real px touch rule makes the side panel taller; shrink the teacher so its head stays below the panel. ?oldplace=1 keeps the old fixed 385 for comparison. Computed from layout, never from motion. */ try { if (Q.get('oldplace') === '1') return base; const s = document.getElementById('side'), st = stage.getBoundingClientRect(), k = st.width / (stage.offsetWidth || 1024); if (!s || !(k < 0.9)) return base; const b = (s.getBoundingClientRect().bottom - st.top) / k; return Math.round(Math.max(300, Math.min(base, 765 - (b + 20)))); } catch (e) { return base; } };
  const geo0 = suit => document.body.classList.contains('l43') ? { home: 100, h: smallH(), standLeft: 95, standRight: 935, centerX: 512, noUp: true } : (Q.has('hintproto') ? { home: 150, h: smallH(+Q.get('teacherh') >= 300 && +Q.get('teacherh') <= 470 ? +Q.get('teacherh') : 344), standLeft: (suit && Q.get('suitleft') !== 'old' ? (+Q.get('suitleft') || 145) : 175), standRight: 1150, centerX: 683, noUp: true } : { home: 150, h: 470, standLeft: 245, standRight: 1110, centerX: 683 }); const geo = (suit = !!window.__suit) => { const g = (Q.has('hintproto') && Q.get('layout') === 'pv') ? { home: (suit ? 103 : 112), h: 300, standLeft: (suit ? 103 : 112), standRight: (suit ? 103 : 112), centerX: 384, ground: 1012, stay: true, noUp: true } : geo0(suit); if (Q.has('hintproto') && Q.get('stay') !== '0') g.stay = true; return g; }; window.__stageGeo = geo;
  const fit = () => { if (Q.has('hintproto')) { const f = Q.get('layout'); document.body.classList.toggle('pv', f === 'pv'); const w = f === '43' || f === 'pv' || (f !== '169' && innerWidth / innerHeight < 1.55); if (w !== document.body.classList.contains('l43')) { document.body.classList.toggle('l43', w); if (window.__onLayout) window.__onLayout(); } } const SW = stage.offsetWidth || 1366, s = Math.min(innerWidth / SW, innerHeight / (stage.offsetHeight || 768)); stage.style.transform = `scale(${s}) translate(-50%,-50%)`; document.documentElement.style.setProperty('--k', s); if (Q.has('hintproto') && window.__onLayout) { const hh = smallH(document.body.classList.contains('l43') ? 385 : 999); if (hh !== window.__lastSmallH) { window.__lastSmallH = hh; window.__onLayout(); } } }; fit(); addEventListener('resize', fit);
  const wkey = v => (v === 'ا' || v === 'إ' || v === 'آ') ? 'أ' : v; /* the hub passes the data glyph ا; the wheel data key for alef is أ */ const startLetter = data[wkey(Q.get('letter'))] ? wkey(Q.get('letter')) : 'ب'; const PATH = Q.get('path') === 'name' ? 'name' : 'sound'; /* hub path flag: sound (letter sound) or name (letter name) */
  const S = new Session(data, startLetter, Number(Q.get('seed')) || undefined);
  if (src.includes('wheel_pilot') && Q.has('debug')) { const bd = document.createElement('div'); /* owner 2026-12-04: TEMP markers stay out of student mode, kept for tests (?debug=1) */ bd.id = 'prov'; bd.textContent = 'بيانات تجريبية غير معتمدة'; bd.style.cssText = 'position:absolute;left:50%;top:76px;transform:translateX(-50%);z-index:20;background:#c0392b;color:#fff;padding:2px 16px;border-radius:12px;font:600 18px Readex'; stage.append(bd); }
  // Assessment switch: ONE source, the hub's teacher setting hintOff in localStorage 'bhl.demo.v1' (the wheel is a separate page but shares this storage on file:// and http). The wheel's own 'التلميحات' toggle writes the same value. ?nohints still turns hints off for that page only.
  let noQ = Q.has('nohints'); const HUBKEY = 'bhl.demo.v1';
  const assessOn = () => { try { return !!JSON.parse(localStorage.getItem(HUBKEY) || '{}').hintOff; } catch (e) { return false; } };
  const setHintOff = v => { try { const o = JSON.parse(localStorage.getItem(HUBKEY) || '{}'); if (v) o.hintOff = true; else delete o.hintOff; localStorage.setItem(HUBKEY, JSON.stringify(o)); } catch (e) { } };
  let lastAssess = assessOn(); const PROTO = Q.has('hintproto'); if (PROTO) document.body.classList.add('hp'); { const cv = Q.get('counter'); if (PROTO && cv !== 'right') document.body.classList.add(cv === 'tl' ? 'ctl' : 'cbc'); } window.__onLayout = () => { try { const g = geo(), m = T && T.mascot; { const bu = T && T.bubble, pv = document.body.classList.contains('pv'); if (bu) { if (pv) { if (!bu.__home) bu.__home = bu.parentElement; if (bu.parentElement !== stage) stage.append(bu); } else if (bu.__home && bu.parentElement !== bu.__home) bu.__home.append(bu); } } document.documentElement.style.setProperty('--bubb', (g.h + 33) + 'px'); if (T && T.relayout) T.relayout(); else if (m && m.setHeight) { m.setHeight(g.h); m.setPosition(g.home, g.ground || 765); } } catch (e) { } }; if (PROTO) fit(); let protoWrong = 0; window.__hintProto = PROTO; let roundMixed = false; window.__wheelHubRows = 0; let roundOpen = false, roundAid = null; window.__wheelIncomplete = 0; let exploreLogged = false; window.__wheelExplore = 0; const abandon = sub => { if (!PROTO || !roundOpen) return; roundOpen = false; if (S.mode === 'discover') { if (!exploreLogged) { exploreLogged = true; try { if (appendRow(explorationRow(S, sub, roundAid, 'discover'))) window.__wheelExplore++; } catch (e) { } } return; } try { const ok = appendRow(incompleteRow(S, assessOn() ? 'assess' : 'train', roundMixed, sub, roundAid, S.mode)); if (ok) window.__wheelIncomplete++; } catch (e) { } }; if (PROTO) { const sm = S.setMode.bind(S), sL = S.setLetter.bind(S); S.setMode = m => { if (m !== S.mode) abandon('mode-switch'); return sm(m); }; S.setLetter = l => { if (l !== S.letter) abandon('abandoned'); return sL(l); }; addEventListener('pagehide', () => abandon('abandoned')); roundOpen = true; roundAid = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); window.__aid = roundAid; } { const nr = S.newRound.bind(S); S.newRound = () => { clearCelebration(); if (PROTO) { abandon('abandoned'); roundOpen = true; roundAid = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); window.__aid = roundAid; } roundMixed = false; protoWrong = 0; exploreLogged = false; hints.reset(); for (const e of document.querySelectorAll('.hintRing')) e.classList.remove('hintRing'); return nr(); }; } const logRound = () => { roundOpen = false; try { const ok = appendRow(roundRow(S, assessOn() ? 'assess' : 'train', roundMixed, PROTO ? roundAid : null)); if (ok) window.__wheelHubRows++; } catch (e) { } roundMixed = false; };
  function clearHints() { for (const e of document.querySelectorAll('.hint, .hintA, .hintRing')) e.classList.remove('hint', 'hintA', 'hintRing'); stage.classList.remove('hintR'); }
  function syncAssess() { const a = assessOn(); if (a === lastAssess) return; lastAssess = a; roundMixed = true; document.body.classList.toggle('assess', a); if (!opt.hints) { clearHints(); try { hints.reset(); } catch (e) { } try { const v = sfx.voice; if (v && /(?:^|\/)w_look_here\.mp3(?:[?#]|$)/i.test(sfx.voicePath || '')) { sfx.tok = (sfx.tok || 0) + 1; v.pause(); v.currentTime = 0; } } catch (e) { } /* stop a running «انظر هنا» cleanly, other audio untouched */ } try { T.setHintsEnabled && T.setHintsEnabled(opt.hints); } catch (e) { } window.dispatchEvent(new Event('bhl-mode')); }
  window.addEventListener('storage', syncAssess); window.addEventListener('focus', syncAssess); document.addEventListener('visibilitychange', syncAssess);
  const sfx = new Sfx(); { const sLv = S.setLetter.bind(S); S.setLetter = l => { if (l !== S.letter) { try { sfx.stopVoice(); } catch (e) { } } return sLv(l); }; } /* a word of the old letter must not keep speaking after the letter changes (15 Dec, measured 5/5) */ const wm = (() => { try { return Object.assign({ discover: true, discriminate: true, understand: true }, JSON.parse(localStorage.getItem('wheel.words') || '{}')); } catch (e) { return { discover: true, discriminate: true, understand: true }; } })(); const opt = { calm: Q.has('calm'), fast: Q.has('fast'), sound: true, get hints() { return !noQ && !assessOn(); }, set hints(v) { if (v) noQ = false; setHintOff(!v); }, glow: true, arrow: false, nd: 2, get words() { return wm[S.mode] !== false; }, set words(v) { wm[S.mode] = v; try { localStorage.setItem('wheel.words', JSON.stringify(wm)); } catch (e) { } } };
  // Shared hint system (owner 2026-12-04): after `hintStreak` wrong answers in a row (teacher setting 3/4/5, default 3) the CORRECT card itself glows
  // (class hint-glow on the card element, so the glow follows the card when the wheel turns). The teacher stays where he is and only says «انظر هنا».
  // Off during assessment (hintOff in the hub store) or ?nohints. Store adapter reads/writes the hub's localStorage key (single source, same as hintOff).
  const hubStore = { get s() { try { return JSON.parse(localStorage.getItem(HUBKEY) || '{}'); } catch (e) { return {}; } }, set(k, v) { try { const o = JSON.parse(localStorage.getItem(HUBKEY) || '{}'); o[k] = v; localStorage.setItem(HUBKEY, JSON.stringify(o)); } catch (e) { } } };
  const hints = createHints({ game: 'wheel', store: hubStore, assessment: () => noQ, isDone: el => S.found.has(el.dataset.id), resolveTargets: () => { const c = S.correctIds(); return items.filter(it => it.style.display !== 'none' && c.has(it.dataset.id)); }, onSay: () => { T.say('انظر هنا'); speak('انظر هنا'); } });
  // scenery (separate elements)
  $('div', 'sun', stage); for (const [x, y, d] of [[80, 70, 0], [900, 40, -20], [450, 20, -40]]) { const c = $('div', 'cloud', stage); c.style.left = x + 'px'; c.style.top = y + 'px'; c.style.animationDelay = d + 's'; }
  $('div', 'hill', stage); $('div', 'path', stage);
  const title = $('div', '', stage); title.id = 'title'; title.textContent = 'عجلة الحروف'; if (Q.get('embed') === '1') title.style.display = 'none'; /* inside the hub the hub header already shows this title (owner 21:09): only this label is hidden, every control stays */
  const wrap = $('div', '', stage); wrap.id = 'wheelWrap'; $('div', '', wrap).id = 'ring'; $('div', '', wrap).id = 'ring2';
  for (let i = 0; i < 20; i++) { const b = $('div', 'bulb', wrap); const a = i * 18 * Math.PI / 180; b.style.left = (330 + 318 * Math.sin(a) - 8) + 'px'; b.style.top = (330 - 318 * Math.cos(a) - 8) + 'px'; b.style.animationDelay = (i * 0.08) + 's'; }
  const wheel = $('div', '', wrap); wheel.id = 'wheel';
  const COLS = ['#ffc4d6', '#b9e6ff', '#d9c8ff', '#cdf2b0', '#ffd0e6', '#fff0a6', '#c8d8ff', '#ffd9a8', '#bff0e0', '#f1c8ff'];
  const seps = []; for (let i = 0; i < N; i++) { const s = $('div', 'sep', wheel); seps.push(s); }
  const items = []; for (let i = 0; i < N; i++) { const it = $('div', 'item', wheel); const im = $('img', 'pic', it); im.draggable = false; $('div', '', it).className = 'labw'; const lab = $('span', 'lab', it.querySelector('.labw')); it.dataset.i = i; items.push(it); }
  const hub = $('div', '', wrap); hub.id = 'hub'; $('span', '', hub).textContent = disp(S.letter); $('div', '', wrap).id = 'pointer';
  const chip = $('div', '', stage); chip.id = 'chip';
  const side = $('div', '', stage); side.id = 'side'; $('h3', '', side).textContent = 'وضع اللعب';
  const mbtn = {}; for (const [m, n, ic] of MODES) { const b = $('button', 'mode', side); b.dataset.m = m; b.innerHTML = `${ic}${n}`; b.onclick = () => setMode(m); mbtn[m] = b; }
  const spinB = $('button', '', stage); spinB.id = 'spin'; spinB.innerHTML = IC.spin + ' تدوير العجلة';
  const bHome = $('button', 'ibtn', stage); bHome.id = 'bHome'; bHome.innerHTML = IC.home; const bSet = $('button', 'ibtn', stage); bSet.id = 'bSet'; bSet.innerHTML = IC.gear; const bSnd = $('button', 'ibtn', stage); bSnd.id = 'bSnd'; bSnd.innerHTML = IC.snd;
  const score = $('div', '', stage); score.id = 'score';
  // zoom/cele/panel are created here, before the awaits below: a mode tap during the teacher load reached closeZoom
  // before this line existed and threw 'Cannot access zoom before initialization' (measured with a real click).
  const zoom = $('div', '', stage); zoom.id = 'zoom'; const cele = $('div', '', stage); cele.id = 'cele'; const panel = $('div', '', stage); panel.id = 'panel';
  const troot = $('div', '', stage); troot.id = 'teacher';
  const speechBubble = $('div', '', troot); speechBubble.id = 'bubble';
  const teacherKey = 'wheel.teacher'; const validSkin = v => v === 'suit' ? 'suit' : 'shirt';
  const readTeacher = () => { try { return validSkin(localStorage.getItem(teacherKey)); } catch (_) { return 'shirt'; } };
  let teacherSkin = Q.has('teacher') ? validSkin(Q.get('teacher')) : readTeacher();
  let wantedSkin = teacherSkin, loadingTeacher = false, teacherShown = true, teacherButton = null, finishTeacherHint = null;
  async function prepareTeacher(skin, standFirst = false, quality = 'hd') {
    const slot = $('div', '', stage); slot.dataset.wheelTeacherSkin = skin;
    slot.style.cssText = 'position:absolute;inset:0;visibility:hidden;pointer-events:none';
    const scratch = document.createElement('div'); let next;
    try {
      next = skin === 'suit'
        ? await createSuitTeacher(slot, scratch, 'libs/teacher-mascot-formal/', () => geo(true), standFirst, quality)
        : await createLibTeacher(slot, scratch, 'libs/teacher-mascot-letters/', Q.get('mascot') === 'lib', standFirst);
      if (!next) { slot.remove(); return null; }
      if (next.suit) next.mascot.draw(); // paint the decoded first body before exposing its canvas
      else {
        if (!standFirst && Object.values(next.mascot.imgs).some(im => !im.naturalWidth)) throw new Error('shirt teacher frame not ready');
        const first = next.mascot.layers.find(layer => Number(layer.style.opacity) > 0);
        if (!first) throw new Error('shirt teacher has no first frame');
        if (first.decode) await first.decode();
        if (!first.naturalWidth) throw new Error('shirt teacher first frame not ready');
      }
      const dispose = next.dispose.bind(next); next.dispose = () => { try { dispose(); } finally { slot.remove(); } };
      next.slot = slot; next.bubble = speechBubble; next.say = html => { speechBubble.innerHTML = html; };
      return next;
    } catch (e) { if (next?.dispose) next.dispose(); slot.remove(); console.warn('teacher preparation failed', e); return null; }
  }
  window.__suit = teacherSkin === 'suit';
  // r3 (owner 18 Dec): the chosen teacher stands as soon as its first body is decoded (cold entry and live switch alike); each motion plays once its own frames are in.
  // If the main images fail, the fallback is the SAME teacher in the SAME clothes, never the other one, and only one teacher is ever on stage:
  // shirt -> the existing shirt drawings (assets/wheel/teacher/: same person, same shirt and backpack); suit -> the same suit library from its SD atlas.
  // Only if that also fails: no teacher on entry (the wheel and recordings stay usable), or the last working teacher stays on a switch.
  async function prepareChosen(skin) {
    let next = await prepareTeacher(skin, true);
    if (next) return next;
    if (skin === 'shirt') {
      // the drawings sit inside #teacher (its CSS places and sizes them); one hidden slot holds the picture until it is decoded
      const slot = $('div', '', troot); slot.dataset.wheelTeacherSkin = 'shirt'; slot.style.cssText = 'position:absolute;inset:0;visibility:hidden;pointer-events:none';
      let t;
      try { t = await Teacher.load(slot, 'assets/wheel/teacher/', speechBubble); }
      catch (e) { slot.remove(); console.warn('teacher fallback failed', e); return null; }
      const d = t.dispose.bind(t); t.dispose = () => { try { d(); } finally { slot.remove(); } };
      t.slot = slot; t.fallback = 'shirt-drawings'; return t;
    }
    next = await prepareTeacher('suit', false, 'sd'); if (next) next.fallback = 'suit-sd'; return next;
  }
  let T = await prepareChosen(teacherSkin);
  if (T) T.slot.style.visibility = '';
  else { const noop = () => {}; T = { unavailable: true, bubble: speechBubble, say: html => { speechBubble.innerHTML = html; }, seq: noop, show: noop, dispose: noop }; }
  window.__wheelTeacherFallback = T.fallback || (T.unavailable ? 'none' : null);
  window.__suit = !!T.suit;
  if (PROTO && T.lib) window.__onLayout();
  function syncTeacherButton() {
    if (!teacherButton || !teacherButton.isConnected) return;
    teacherButton.textContent = (teacherSkin === 'suit' ? 'بدلة' : 'قميص') + (T.unavailable ? ' (غير جاهز)' : ' (مفعّل)') + ' - تبديل';
    teacherButton.setAttribute('aria-busy', loadingTeacher ? 'true' : 'false');
  }
  async function requestTeacher(skin) {
    wantedSkin = validSkin(skin);
    if (loadingTeacher) return;
    loadingTeacher = true; syncTeacherButton();
    try {
      while (T.unavailable || wantedSkin !== teacherSkin) {
        const target = wantedSkin, next = await prepareChosen(target);
        if (wantedSkin !== target) { next?.dispose(); continue; }
        if (!next) { wantedSkin = teacherSkin; break; } // retain the last visibly working teacher on a failed load
        const outgoing = T;
        finishTeacherHint?.(); // settle only teacher-owned pointing, not the round or the correct card state
        T = next; teacherSkin = target; window.__suit = !!T.suit; window.__wheelTeacherFallback = T.fallback || null;
        if (!teacherShown) T.show(false);
        T.slot.style.visibility = ''; // commit the decoded actor and retire the old one in one JS turn
        outgoing.dispose();
        if (PROTO && T.lib) window.__onLayout();
        T.setHintsEnabled?.(opt.hints);
        if (sfx.voice && !sfx.voice.paused && !sfx.voice.ended) syncTeacherVoice(sfx.voice, true);
        try { localStorage.setItem(teacherKey, target); } catch (_) { }
        if (Q.has('teacher')) { const u = new URL(location.href); u.searchParams.delete('teacher'); Q.delete('teacher'); history.replaceState(history.state, '', u); }
      }
    } finally { loadingTeacher = false; syncTeacherButton(); }
  }
  window.addEventListener('storage', e => { if (e.key === teacherKey && (e.newValue === 'suit' || e.newValue === 'shirt') && !Q.has('teacher')) void requestTeacher(e.newValue).catch(err => console.warn('teacher switch failed', err)); }); /* 17 Dec (Claude, integration): the hub's settings panel writes the shared choice while the wheel is open in its frame; switch in place, same path as the panel button */

  const DISC_TEXT = 'اختر الصور التي في أسمائها حرف'; const DISC_SHOW = 'اِخْتَرِ الصُّوَرَ الَّتِي فِي أَسْمَائِهَا حَرْفُ'; /* on-screen text = the approved vocalized recording wording (owner 21:45); DISC_TEXT stays the audio-map key */ /* discrimination instruction (owner 19:33): on-screen text and the key of its spoken file (assets/audio/wheel/w_disc_contains.mp3, pending); the letter follows */
  let amap = {}; try { amap = await (await fetch('data/wheel_audio_map.json')).json(); } catch (e) { }
  let NAME_AUDIO = {}; try { const r = await fetch('data/letter_name_audio.json'); if (r.ok) NAME_AUDIO = await r.json(); } catch (e) { } /* approved letter NAME recordings {letter id: url}; absent until the owner generates them: the Letters path is then silent, never the sound file */
  // PROTO: synthetic recordings that are not approved for students are never played (audio only; words and pictures stay). One check in sfx.play covers every path (word, zoom card, prompts, sequences). One shared rule: src/core/blocked_audio.js (games worker, branch audio-block-helper 33d3c7f) + assets/data/pending_audio.json.
  let GUARD = [];
  { await loadBlockedList(); /* fails closed: until the list loaded, isBlockedAudio() is true for everything */ const extra = new Set(); const bn = p => String(p || '').split('?')[0].split('/').pop().replace(/\.[a-z0-9]+$/i, ''); /* w_disc_contains.mp3 (owner wording 19:33): played only when data/wheel_audio_map.json maps DISC_TEXT to it (audio lane adds the row with the file); no row = silent, and no request, so no 404 */ try { GUARD = await (await fetch('assets/data/letters.json')).json(); } catch (e) { } /* letters known => the name-path guard can fire */ const blocked = p => isBlockedAudio(p) || extra.has(bn(p)) || !studentMayPlay(p, PATH, GUARD, NAME_AUDIO); /* Letters path never plays an old letter-sound file; only the registered name map, silent when missing */ sfx.blocked = blocked; /* no URL flag can release a blocked recording to the child; teacher preview is a separate hub call */ window.__blockedAudio = { has: blocked, size: blockedState().n + extra.size, state: blockedState }; }
  // spoken audio: only existing recordings are played, one at a time (new one stops the previous). Returns false when none exists. Mouth sync hook: T.mascot.say({analyser|visemes}) once recordings and the library face frames exist.
  const speak = text => { const p = amap[text]; if (!p || !p.length) return false; return sfx.play(p[0]); };
  // mouth-sync hook: when a real recording starts, the teacher mouth follows it (suit teacher: library speak(audio), loudness driven; shirt teacher: library say({untilEnded}), mouth art pending). Nothing happens when no recording exists.
  let teacherAudioContext;
  function syncTeacherVoice(a, handoff = false) {
    const current = T, m = current.mascot;
    if (!m || m.motionAssetsReady === false) return; // only the visual lip-sync waits for cold-start art
    if (current.suit && m.speak) {
      if (handoff) {
        // Follow the playing element visually without replaying or rerouting it during a costume change.
        const follow = () => {
          if (T !== current) return;
          if (sfx.voice !== a || a.ended || a.paused) { if (!m.speech) m.setMouth(null); return; }
          m.setMouth(Math.floor(a.currentTime * 8) % 2 ? 'a' : null); requestAnimationFrame(follow);
        };
        follow();
      } else {
        if (teacherAudioContext && !m.actx) m.actx = teacherAudioContext;
        m.speak(a, { play: false }).catch(() => { }); teacherAudioContext = m.actx || teacherAudioContext;
      }
    } else if (m.say) m.say({ untilEnded: () => T !== current || a.ended || a.paused });
  }
  sfx.onVoice = a => syncTeacherVoice(a);
  // function declaration, not a const: setMode can reach promptAudio before this line runs
  function speakSeq(texts) { const ps = texts.map(t => !t ? null : String(t).startsWith('file:') ? String(t).slice(5) : amap[t] && amap[t][0]).filter(Boolean); return ps.length ? sfx.playSeq(ps) : false; }
  const letterVoice = () => { const id = letterId(S.letter); const path = resolveLetterAudio(GUARD.find(l => l.id === id), PATH, NAME_AUDIO); return path ? 'file:' + path : null; };
  lastAssess = null; syncAssess(); // apply the saved assessment switch to the teacher and the page at start
  const applyTh = () => { wheel.style.setProperty('--th', th + 'deg'); wheel.style.setProperty('--inv', (-th) + 'deg'); };
  const byId = id => S.round.items.find(x => x.id === id);
  // sector geometry follows the number of words in the round (10 normally, fewer for hard letters), spread evenly
  // sectors is declared with the other early state (see the top of the scope): render() runs before this point
  function layout(n) { if (n === sectors) return; sectors = n; const a = 360 / n; wheel.style.background = `conic-gradient(from ${-a / 2}deg,` + Array.from({ length: n }, (_, i) => `${COLS[i % COLS.length]} ${i * a}deg ${(i + 1) * a}deg`).join(',') + ')'; items.forEach((it, i) => { it.style.display = i < n ? '' : 'none'; it.style.setProperty('--a', (i * a) + 'deg'); const sc = n >= 10 ? 1 : Math.min(1.25, 1 + (10 - n) * .05); it.style.setProperty('--sc', sc); seps[i].style.display = i < n ? '' : 'none'; seps[i].style.setProperty('--a', (i * a + a / 2) + 'deg'); }); }
  function render() {
    layout(S.round.items.length);
    S.round.items.forEach((x, i) => { const it = items[i]; it.dataset.id = x.id; it.className = 'item'; const im = it.querySelector('img'); im.src = x.image; im.alt = x.word; it.setAttribute('aria-label', x.word); it.querySelector('.lab').textContent = x.word; if (S.found.has(x.id)) it.classList.add('ok'); });
    hub.firstChild.textContent = disp(S.letter); fitHub(); chip.textContent = 'حرف ' + (NAMES[S.letter] || S.letter);
    stage.classList.toggle('nowords', !opt.words); stage.classList.toggle('calm', opt.calm);
    for (const m in mbtn) mbtn[m].classList.toggle('on', m === S.mode);
    prompt(); updScore();
  }
  function promptAudio() { if (S.mode === 'discover') speak('المس أي صورة لتتعرف على كلمتها'); else if (S.mode === 'discriminate') speakSeq([DISC_TEXT, letterVoice()]) /* owner wording 19:33 (any position); the old prefix recording is never played; w_disc_contains.mp3 is student-blocked until it exists */; else if (S.question) speak(S.question.audio_text || S.question.text); else speak('لا يوجد سؤال مناسب، أدر العجلة'); }
  function prompt(audio) { if (hinting) return; if (audio) promptAudio(); if (S.mode === 'discover') T.say('المس أي صورة لتتعرف على كلمتها'); else if (S.mode === 'discriminate') T.say(`${DISC_SHOW} ${NAMES[S.letter] ? NAMES[S.letter].replace('ال', '') : ''}<br><em>${disp(S.letter)}</em>`); else T.say(S.question ? S.question.text : 'لا يوجد سؤال مناسب، أدِر العجلة'); }
  function updScore() { const c = S.correctIds(); if (PROTO) { score.innerHTML = ''; if (S.mode !== 'discover') { const l = document.createElement('div'); l.className = 'sl'; l.textContent = 'الإجابات الصحيحة'; const n = document.createElement('div'); n.className = 'sn'; n.textContent = `${HINDI(S.found.size)} من ${HINDI(c.size)}`; score.append(l, n); } return; } score.textContent = S.mode === 'discover' ? '' : `الإجابات الصحيحة: ${HINDI(S.found.size)} / ${HINDI(c.size)}`; }
  // spin: accelerate, cruise, decelerate; content is replaced while the wheel is at speed; stops centred on a sector (pointer is fixed and never selects)
  function spin() {
    if (S.spinning || anim || (PROTO && hinting)) return false; S.spinning = true; spinB.disabled = true; clearCelebration(); closeZoom(); T.seq([['point', 600], ['think', 4000]], 'greet'); T.say('انظر إلى العجلة...');
    /* physics: powered spin-up, then constant friction to rest, ending centred on a sector (Taha: the pointer settles clearly inside the sector) */
    const plan = spinPlan({ start: th, sectors, dur: opt.fast ? 700 : 4200, turns: 5 }); let swapped = false, lastTick = Math.floor(th / plan.st);
    anim = { t: 0, dur: plan.dur, step(dt) { this.t += dt; const f = spinAt(plan, this.t); th = f.angle; applyTh(); const seg = Math.floor(th / plan.st); if (seg !== lastTick) { lastTick = seg; if (!opt.fast) sfx.tick(); } if (!swapped && this.t / plan.dur > .45) { swapped = true; S.newRound(); render(); } if (f.done) { th = plan.end; applyTh(); anim = null; S.spinning = false; spinB.disabled = false; T.seq([['wave', 700]], 'greet'); prompt(true); } } };
    return true;
  }
  function setMode(m) { if (!READY) { PENDING_MODE = m; return; } if (S.spinning) return; if (S.mode !== m) sfx.stopVoice(); /* a silent next prompt must still stop the old voice */ closeZoom(); S.setMode(m); render(); T.seq([['wave', 600]], 'greet'); promptAudio(); }
  // markZoomOpening is called by closeZoom/openZoom, and a mode switch can reach them before this line runs:
  // a const binding here threw "Cannot access 'markZoomOpening' before initialization" (measured on the التمييز button).
  var zoomImpl = null;
  function markZoomOpening(x) {
    // lazy: a mode switch can reach closeZoom/openZoom before protectWheelZoom exists (var + try keeps it from throwing a TDZ error)
    try { if (!zoomImpl && typeof protectWheelZoom === 'function') zoomImpl = protectWheelZoom(zoom); if (zoomImpl) zoomImpl(x); } catch (e) { }
  }
  try { zoomImpl = protectWheelZoom(zoom); } catch (e) { }
  function closeZoom() { markZoomOpening(); zoom.classList.remove('on'); zoom.innerHTML = ''; }
  function openZoom(x, pointerUp) { markZoomOpening(pointerUp); zoom.innerHTML = ''; const c = $('div', 'card', zoom); const pic = $('div', 'zoom-picture', c); const im = $('img', '', pic); im.src = x.image; $('div', 'w', pic).textContent = x.vocalized || x.word; const b1 = $('button', '', c); b1.innerHTML = IC.snd.replace(/#fff/g,'#1b6fd0') + ' أعد الاستماع'; b1.onclick = e => { e.stopPropagation(); speak(x.word); }; const b2 = $('button', '', c); b2.textContent = 'تابع'; b2.onclick = e => { e.stopPropagation(); closeZoom(); }; zoom.classList.add('on'); zoom.onclick = e => { if (e.target === zoom) closeZoom(); }; T.seq([['point', 1800]], 'greet'); T.say('هذه كلمة: ' + x.word); speak(x.word); }
  const VAR = { ok: [['agree'], ['clap'], ['agree'], ['jump']], wrong: [['think'], ['encourage'], ['think'], ['calm']], cele: [[['cheer', 1500], ['clap', 1400]], [['jump', 1300], ['cheer', 1500]], [['clap', 1400], ['bow', 1500]], [['cheer', 1500], ['agree', 1400]]] }; const lastV = {};
  const VARP_CELE = [[['cheer', 800], ['clap', 1400], ['jump', 1200]], [['jump', 1200], ['cheer', 800], ['clap', 1400]], [['clap', 1400], ['cheer', 800], ['bow', 1300]], [['cheer', 800], ['agree', 1000], ['clap', 1400]]]; /* hintproto: 3 poses, clip-length slots, so the teacher does not stand still between them (measured frame by frame: cheer clip is about 0.5 s of a 1.5 s slot) */ function vary(k) { const L = (PROTO && k === 'cele') ? VARP_CELE : VAR[k]; let i; do { i = Math.floor(Math.random() * L.length); } while (L.length > 1 && i === lastV[k]); lastV[k] = i; return L[i]; }
  function react(k, ms) { if (!T.lib) { T.seq(k === 'wrong' ? [['think', ms]] : [['agree', ms]], 'greet'); return; } const v = vary(k); T.seq(v.map(p => [p, ms]), 'greet'); }
  var celebrationShow = null, celebrationHide = null;   // var: cancelCelebration() can run before this line (measured: 'Cannot access celebrationShow before initialization')
  function clearCelebration() {
    clearTimeout(celebrationShow); clearTimeout(celebrationHide);
    celebrationShow = celebrationHide = null;
    cele.classList.remove('on'); cele.innerHTML = '';
  }
  function queueCelebration(teacherStarted) {
    clearCelebration();
    const round = S.round;
    celebrationShow = setTimeout(() => {
      celebrationShow = null;
      if (S.round === round && S.done && !S.spinning) celebrate(teacherStarted);
    }, opt.fast ? 50 : 700);
  }
  function celebrate(teacherStarted) { clearCelebration(); const b = $('div', 'banner', cele); b.innerHTML = `أحسنت!<small>${S.mode === 'understand' ? 'أجبت إجابات صحيحة' : 'وجدت كل الصور'}: ${HINDI(S.found.size)}</small>`; const cols = ['#ff5a7a', '#ffd23f', '#3be06b', '#4aa8ff', '#b46bff']; if (!opt.calm) for (let i = 0; i < 60; i++) { const c = $('div', 'conf', cele); c.style.left = (Math.random() * (stage.offsetWidth || 1366)) + 'px'; c.style.background = cols[i % 5]; c.style.animationDelay = (Math.random() * .8) + 's'; } cele.classList.add('on'); sfx.cheer(); if (!teacherStarted) (T.lib ? T.seq(vary('cele'), 'greet') : T.seq([['cheer', 1500], ['agree', 1500]], 'greet')); T.say('أحسنت! أدِر العجلة لجولة جديدة'); celebrationHide = setTimeout(clearCelebration, opt.fast ? 600 : 3200); }
  // after two wrong answers in a row the teacher walks toward the wheel and points at one right picture (logged as assisted help). Placeholder motion: slide + point pose + glow, until the real walk cycle lands.
  function autoHint(keep) { const tok = ++hintTok; hinting = true; if (PROTO) spinB.disabled = true; const id = S.hint(); const it = items.find(e => e.dataset.id === id); if (!it) return; for (const e of document.querySelectorAll('.hintRing')) e.classList.remove('hintRing'); T.say(keep ? 'هذه هي الصورة' : 'انظر هنا'); speak(keep && PROTO ? 'هذه هي الصورة' : 'انظر هنا'); if (PROTO) it.classList.add('hintRing'); else { it.classList.toggle('hint', opt.glow); it.classList.toggle('hintA', opt.arrow); } const done = () => { if (PROTO && tok !== hintTok) return; if (finishTeacherHint === interrupt) finishTeacherHint = null; /* a newer hint (3rd wrong during the 2nd hint) owns the ring and the state */ stage.classList.remove('hintR'); document.body.classList.remove('tr'); if (PROTO && !S.spinning) spinB.disabled = false; it.classList.remove('hint', 'hintA'); if (!(PROTO && keep)) it.classList.remove('hintRing'); hinting = false; prompt(); }; let hintTimer = null; const interrupt = () => { if (hintTimer !== null) clearTimeout(hintTimer); done(); hintTok++; }; finishTeacherHint = interrupt;
    if (T.lib) { const r = it.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = s.width / (stage.offsetWidth || 1366); if ((r.left + r.width / 2 - s.left) / k > (stage.offsetWidth || 1366) / 2) { stage.classList.add('hintR'); document.body.classList.add('tr'); } const teacher = T, sp = teacher.mascot.state.speed; teacher.mascot.state.speed = 1.7; teacher.pointAtStage((r.left + r.width / 2 - s.left) / k, (r.top + r.height / 2 - s.top) / k).then(() => { if (T === teacher) { teacher.mascot.state.speed = sp; done(); } }, e => { if (T === teacher) { console.log('HINTERR', e && e.message); done(); } }); } else { /* guard: no teacher library means no pointing hand. The glowing ring alone marks the target (never a fallback teacher pointing at another picture). */ it.classList.add('hintRing'); hintTimer = setTimeout(done, 2400); } window.__lastAutoHint = id; }
  function choose(id, pointerUp) {
    const r = S.choose(id); const it = items.find(e => e.dataset.id === id);
    if (r.kind === 'locked') return r;
    if (r.kind === 'explore') { it.classList.remove('pop'); void it.offsetWidth; it.classList.add('pop'); openZoom(byId(id), pointerUp); if (PROTO && !exploreLogged && new Set(S.log.slice(S.logStart || 0).filter(l => l.res === 'explore').map(l => l.id)).size >= S.round.items.length) { exploreLogged = true; roundOpen = false; try { if (appendRow(explorationRow(S, 'completed', roundAid, 'discover'))) window.__wheelExplore++; } catch (e) { } } }
    else if (r.kind === 'ok') { hints.right(); for (const e of document.querySelectorAll('.hintRing')) e.classList.remove('hintRing'); it.classList.add('ok'); sfx.ok(); const _cel = r.done && Q.has('hintproto') && T.lib; if (_cel) T.seq(vary('cele'), 'greet'); else react('ok', 1200); T.say('ممتاز!'); speak('ممتاز'); updScore(); if (r.done) { logRound(); queueCelebration(_cel); } }
    else if (r.kind === 'wrong') { it.classList.remove('no'); void it.offsetWidth; it.classList.add('no'); sfx.soft(); react('wrong', 1500); T.say('حاول مرة أخرى، أنت تستطيع'); speak('حاول مرة أخرى'); if (PROTO) { protoWrong++; if (opt.hints && protoWrong >= 2) autoHint(protoWrong >= 3); else setTimeout(() => { if (!S.spinning) prompt(); }, 1800); } else { const shown = hints.wrong(); if (shown) S.hint(); /* shared hint fired: mark the round assisted in the engine log too */ setTimeout(() => { if (!S.spinning) prompt(); }, 1800); } }
    return r;
  }
  const answerInput = bindWheelInput(wheel, {
    cardAt: e => { const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('.item'); return items.includes(hit) ? hit : null; },
    getRound: () => S.spinning ? null : S.round,
    choose
  });
  items.forEach(it => {
    it.tabIndex = 0; it.setAttribute('role', 'button');
    it.onclick = e => answerInput.click(it, e);
    it.onkeydown = e => answerInput.keyDown(it, e);
    it.onkeyup = e => answerInput.keyUp(it, e);
    it.onblur = () => answerInput.blurCard(it);
    it.onpointerenter = () => it.classList.add('hov');
    it.onpointerleave = () => it.classList.remove('hov');
  });
  spinB.onclick = () => { if (READY) spin(); }; bSnd.onclick = () => { opt.sound = !opt.sound; sfx.on = opt.sound; if (!opt.sound) sfx.stopVoice(); bSnd.innerHTML = opt.sound ? IC.snd : IC.mute; };
  bHome.onclick = () => { location.href = 'index.html'; };
  /* inside the hub (embed=1) the hub bar owns home (back arrow), sound and settings: hide the wheel's own three buttons and take sound and the teacher panel from the hub bar (owner 2026-12-05). Standalone keeps one of each. */
  if (Q.get('embed') === '1') { for (const b of [bHome, bSet, bSnd]) b.style.display = 'none'; const hubSound = () => { try { return JSON.parse(localStorage.getItem(HUBKEY) || '{}').sound !== false; } catch (e) { return true; } }; const applySound = on => { opt.sound = on; sfx.on = on; bSnd.innerHTML = on ? IC.snd : IC.mute; if (panel.classList.contains('on')) openPanel(); if (!on) sfx.stopVoice(); }; if (!hubSound()) applySound(false); addEventListener('message', e => { if (e.source !== parent) return; const d = e.data || {}; if (d.bayt === 'sound') applySound(!!d.on); else if (d.bayt === 'panel') bSet.onclick(); }); }
  // teacher panel
  function openPanel() {
    panel.innerHTML = ''; panel.classList.add('on'); $('h2', '', panel).textContent = 'لوحة المعلم'; const row = (label, ...els) => { const r = $('div', 'row', panel); r.append(Object.assign(document.createElement('span'), { textContent: label }), ...els); return r; };
    const sel = $('select'); for (const l of Object.keys(data)) { const o = $('option', '', sel); o.value = l; o.textContent = disp(l) + ' ' + (NAMES[l] || '') + ' (' + HINDI(data[l].slots.length) + ')'; /* real picture count, never padded */ if (l === S.letter) o.selected = true; } sel.onchange = () => { if (!S.spinning) { S.setLetter(sel.value); render(); } }; row('الحرف:', sel);
    const gr = row('اختيار الحرف:'); for (const l of Object.keys(NAMES)) { const b = $('button', l === S.letter ? 'on' : '', gr); b.textContent = disp(l); const okL = !!data[l]; /* all 28 selectable (owner 2026-12-04); a letter with fewer pictures shows its real count and keeps a shorter wheel */ b.disabled = !okL; b.title = okL ? HINDI(data[l].slots.length) + ' صور' : ''; b.style.opacity = 1; b.onclick = () => { if (!S.spinning && okL) { S.setLetter(l); render(); openPanel(); } }; }
    const mr = row('وضع اللعب:'); for (const [m, n] of MODES) { const b = $('button', m === S.mode ? 'on' : '', mr); b.textContent = n; b.onclick = () => { setMode(m); openPanel(); }; }
    const tog = (label, key, fn) => { const b = $('button', opt[key] ? 'on' : ''); b.textContent = opt[key] ? 'نعم' : 'لا'; b.onclick = () => { opt[key] = !opt[key]; fn && fn(); b.className = opt[key] ? 'on' : ''; b.textContent = opt[key] ? 'نعم' : 'لا'; render(); }; row(label, b); };
    tog('إظهار الكلمات تحت الصور (في هذا الوضع)', 'words'); tog('الصوت', 'sound', () => { sfx.on = opt.sound; if (Q.get('embed') === '1') { hubStore.set('sound', opt.sound); try { parent.postMessage({ bayt: 'soundState', on: !!opt.sound }, '*'); } catch (e) { } } if (!opt.sound) sfx.stopVoice(); }); tog('وضع هادئ (تقليل الحركة)', 'calm'); tog('التلميحات (عطّلها أثناء التقييم)', 'hints', () => { syncAssess(); T.setHintsEnabled && T.setHintsEnabled(opt.hints); }); tog('توهج التلميح', 'glow'); tog('سهم التلميح', 'arrow');
    const nr = row('عدد المشتتات (التمييز):'); for (const n of [0, 1, 2, 3, 4]) { const b = $('button', opt.nd === n ? 'on' : '', nr); b.textContent = HINDI(n); b.onclick = () => { opt.nd = S.nd = n; if (S.mode === 'discriminate' && !S.spinning) { S.newRound(); render(); } openPanel(); }; }
    const tb = $('button', ''); tb.textContent = 'إخفاء/إظهار المعلم'; tb.onclick = () => { teacherShown = !teacherShown; T.show(teacherShown); }; row('المعلم:', tb);
    const ts = teacherButton = $('button', ''); ts.onclick = () => { void requestTeacher(wantedSkin === 'suit' ? 'shirt' : 'suit').catch(e => console.warn('teacher switch failed', e)); }; row('شخصية المعلم:', ts); syncTeacherButton();
    const hb = $('button'); hb.textContent = 'مساعدة'; hb.style.display = opt.hints ? '' : 'none'; hb.onclick = () => { if (!opt.hints) return; const id = S.hint(); const it = items.find(e => e.dataset.id === id); if (it) { it.classList.add('hint'); setTimeout(() => it.classList.remove('hint'), 3200); } openPanel(); }; const rb = $('button'); rb.textContent = 'إعادة السؤال'; rb.onclick = () => { prompt(true); }; const nb = $('button'); nb.textContent = 'إعادة الجولة'; nb.onclick = () => { if (!S.spinning) { S.newRound(); render(); } }; const cb = $('button'); cb.textContent = 'تغيير مجموعة الصور'; cb.onclick = () => { if (!S.spinning) { S.newRound(); render(); } }; row('أدوات:', hb, rb, nb, cb);
    const fb = $('button'); fb.textContent = 'ملء الشاشة'; fb.onclick = () => { (stage.requestFullscreen || document.documentElement.requestFullscreen).call(document.documentElement); }; row('الشاشة:', fb);
    const st = S.stats(); $('h2', '', panel).textContent = 'السجل'; if (PROTO) { const w = wheelSummary(); $('div', '', panel).textContent = `مستقل: ${HINDI(w.independent)} | صحّح بنفسه: ${HINDI(w.selfcorrected)} | بمساعدة: ${HINDI(w.assisted)} | غير مكتمل: ${HINDI(w.incomplete)}`; $('div', '', panel).textContent = `الاستكشاف (منفصل عن التقييم): صور مختلفة ${HINDI(w.exploredPictures)} في ${HINDI(w.explorations)} جولة`; } else $('div', '', panel).textContent = `صحيح مستقل: ${HINDI(st.correctIndependent)} | صحيح بمساعدة: ${HINDI(st.correctAssisted)} | خطأ: ${HINDI(st.wrong)} | مرات المساعدة: ${HINDI(st.helps)}`;
    const cl = $('button'); cl.textContent = 'إغلاق'; cl.onclick = () => panel.classList.remove('on'); panel.append(cl);
  }
  bSet.onclick = () => panel.classList.contains('on') ? panel.classList.remove('on') : openPanel();
  // clock: real time, or stepped by tests/recorder
  let last = performance.now(); const tick = dt => { if (anim) anim.step(dt); };
  const loop = now => { if (!manual) tick(now - last); last = now; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  applyTh(); render();
  // The shared adapter rotates the wheel only. Wheel input above owns answer attempts.
  wheelDrag(wheel, {
    getCenter: () => { const r = wheel.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; },
    getAngle: () => th * Math.PI / 180,
    setAngle: a => { th = a * 180 / Math.PI; applyTh(); },
    onStart: () => { if (anim) { anim = null; S.spinning = false; spinB.disabled = false; spinCut = true; } }, /* a grab stops a running spin */
    onEnd: () => { if (spinCut) { spinCut = false; prompt(true); } }, /* the spin that was cut never reached its end-prompt */
    enabled: () => { try { return !JSON.parse(localStorage.getItem(HUBKEY) || '{}').dragOff; } catch (e) { return true; } }
  });
  READY = true; if (PENDING_MODE) { const m = PENDING_MODE; PENDING_MODE = null; setMode(m); }
  window.__wheel = { S, sfx, opt, spin, choose, setMode, render, openPanel, closeZoom, zoomItem: x => { openZoom(x); return true; }, get hinting() { return hinting; }, items, get T() { return T; }, requestTeacher: k => requestTeacher(k), get teacherSkin() { return teacherSkin; }, src, get th() { return th; }, get spinning() { return S.spinning; }, set manual(v) { manual = v; }, step: dt => tick(dt), celebrate, ready: true };
  document.title = 'عجلة الحروف';
})();

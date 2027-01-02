import { normLetter } from './letter_norm.js';
// Shared foundation: data, audio (single voice channel), settings, demo store (localStorage), drag-and-drop, reinforcement, helpers.
export const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
// Display form of a letter when it is shown ALONE as a sign or card: the isolated ه looks like the digit ٥ in this font, so it is shown as «هـ» (heh + tatweel). Words, writing activities and form-discrimination keep the real glyph.
/* display only (owner 2026-12-04): alef shows with its hamza (U+0623) on cards, signs and wheels so it is never read as the digit 1; the data glyph stays U+0627 for joining/forms logic. Word-level shape: letter_position.shapeIn(word, glyph). */
export const disp = l => l.glyph === '\u0647' ? '\u0647\u0640' : (l.id === 1 || l.glyph === '\u0627') ? '\u0623' : l.glyph;
export const $ = (s, r = document) => r.querySelector(s);
export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
export const rand = (a) => a[Math.floor(Math.random() * a.length)];
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// ---- data
export const DATA = { letters: [] };
import { isBlockedAudio, isG4PlaybackHeld, loadBlockedList } from './blocked_audio.js';
import { studentMayPlay, resolveLetterAudio, makeSequencer, promptUrls } from './audio_route.js';
export { letterDef, fillLetterDef } from './letter_def.js';
export const PENDING = { list: [] };
export async function loadData() { DATA.letters = await (await fetch('assets/data/letters.json')).json(); if (await loadBlockedList()) { PENDING.list = await (await fetch('assets/data/pending_audio.json')).json(); } else PENDING.list = []; /* fail closed: if the list does not load, student playback of every recording stays blocked */ return DATA; }
export const byId = id => DATA.letters.find(l => l.id === id);
export const ZWJ = '\u200d';
// ه on its own looks like the digit ٥ in this font: wherever a game shows the isolated letter as a plain tile, show «هـ». Not for writing/colouring/assembly targets or the isolated-form drill.
export const shownGlyph = l => l.id === 26 ? '\u0647\u0640' : (l.id === 1 || l.glyph === '\u0627') ? '\u0623' : l.glyph; /* alef: hamza form wherever the standalone letter is drawn (owner 2026-12-04); data glyph unchanged */
// positional forms by joining (browser shaping): isolated / initial / medial / final
export function forms(l) { const g = l.glyph; return { isolated: g, initial: l.joinsNext ? g + ZWJ : g, medial: l.joinsNext ? ZWJ + g + ZWJ : ZWJ + g, final: ZWJ + g }; }
// ---- settings (teacher) + demo progress. DEMO DATA ONLY, localStorage, no real student data.
const KEY = 'bhl.demo.v1';
const ARCH = 'bhl.demo.archive.v1';
const defaults = { hintStreak: 3, showPending: true, calm: false, hideTarget: false, sound: true, effects: true, reduce: false, difficulty: 1, progress: {}, log: [] };
export const store = {
  s: Object.assign({}, defaults, JSON.parse(localStorage.getItem(KEY) || '{}')),
  _saved: localStorage.getItem(KEY),
  // another page (the wheel) wrote the saved state since this page last read or wrote it: merge, never overwrite. Log rows are appended (rows not already here), any other key is taken only if this page has not changed it since its last save. Unsaved in-memory state always wins.
  _merge(cur) { let o; try { o = JSON.parse(cur); } catch (e) { return; } if (!o || typeof o !== 'object') return; let base = {}; try { base = JSON.parse(this._saved || '{}') || {}; } catch (e) { } const J = JSON.stringify, rk = r => [r.t, r.game, normLetter(r.letter), r.kind, r.round, r.phase].join('|'); /* normalised letter: an old glyph row and a new id row of the same event are ONE row (no duplicate), different events stay separate (no loss) */
    for (const k of Object.keys(o)) { if (k === 'log') { if (!Array.isArray(o.log)) continue; const have = new Set((this.s.log || []).map(rk)); const add = o.log.filter(r => r && !have.has(rk(r))); if (add.length) { this.s.log = (this.s.log || []).concat(add).sort((a, b) => (a.t || 0) - (b.t || 0)); } } else if (J(this.s[k]) === J(base[k])) this.s[k] = o[k]; }
    this._saved = cur; },
  save() { try { const cur = localStorage.getItem(KEY); if (cur && cur !== this._saved) this._merge(cur); const str = JSON.stringify(this.s); localStorage.setItem(KEY, str); this._saved = str; } catch (e) {} },
  set(k, v) { this.s[k] = v; this.save(); },
  reset() { this.s = JSON.parse(JSON.stringify(defaults)); this.save(); },
  // ---- results archive. The live log (store.s.log) holds the newest rows (at most ~500 in memory, so the panel stays fast). Older rows are MOVED, never deleted, into chunked archive keys (500 rows each) with running counts in an index. If the archive cannot be written (storage full) the rows stay in the live log.
  _idx() { try { return Object.assign({ rows: 0, ind: 0, sc: 0, ass: 0, wr: 0, chunks: 0 }, JSON.parse(localStorage.getItem(ARCH + '.idx') || '{}')); } catch (e) { return { rows: 0, ind: 0, sc: 0, ass: 0, wr: 0, chunks: 0 }; } },
  _chunk(n) { try { return JSON.parse(localStorage.getItem(ARCH + '.c' + n) || '[]'); } catch (e) { return []; } },
  spill() { const moved = this.s.log.splice(0, 100); try { const ix = this._idx(); let n = Math.max(0, ix.chunks - 1), c = ix.chunks ? this._chunk(n) : []; for (const r of moved) { if (c.length >= 500) { localStorage.setItem(ARCH + '.c' + n, JSON.stringify(c)); n++; c = []; } c.push(r); if (r.kind === 'independent') ix.ind++; else if (r.kind === 'selfcorrected') ix.sc++; else if (r.kind === 'assisted') ix.ass++; else if (r.kind === 'wrong') ix.wr++; ix.rows++; if (r.phase && ['independent', 'selfcorrected', 'assisted'].includes(r.kind)) { ix.ph = ix.ph || {}; ix.ph[r.phase] = ix.ph[r.phase] || {}; ix.ph[r.phase][r.kind] = (ix.ph[r.phase][r.kind] || 0) + 1; } /* ph holds only rows that carry a phase; unclassified = total minus these, so a spill by another page (the wheel) that writes no ph can never turn into assessment */ } localStorage.setItem(ARCH + '.c' + n, JSON.stringify(c)); ix.chunks = n + 1; localStorage.setItem(ARCH + '.idx', JSON.stringify(ix)); return true; } catch (e) { this.s.log.unshift(...moved); window.__archiveFailed = (window.__archiveFailed || 0) + 1; return false; } },
  // counts over archive + live log without loading the archived rows
  totals() { const ix = this._idx(), L = this.s.log, k = x => L.filter(r => r.kind === x).length; return { rows: ix.rows + L.length, ind: ix.ind + k('independent'), sc: ix.sc + k('selfcorrected'), ass: ix.ass + k('assisted'), wr: ix.wr + k('wrong'), archived: ix.rows }; },
  // every result row, oldest first (archive chunks one at a time, then the live log)
  allRows() { const ix = this._idx(), out = []; for (let n = 0; n < ix.chunks; n++) out.push(...this._chunk(n)); out.push(...this.s.log); return out; },
  // the three separate resets. Teacher settings and student results never share a button.
  DATA_KEYS: ['progress', 'log', 'hintsGiven', 'hintLog', 'hintEvents'],
  clearResults() { for (const k of this.DATA_KEYS) delete this.s[k]; this.s.progress = {}; this.s.log = []; try { const ix = this._idx(); for (let n = 0; n < ix.chunks; n++) localStorage.removeItem(ARCH + '.c' + n); localStorage.removeItem(ARCH + '.idx'); } catch (e) {} this.save(); },
  restoreSettings() { for (const k of Object.keys(this.s)) if (!this.DATA_KEYS.includes(k)) delete this.s[k]; for (const [k, v] of Object.entries(defaults)) if (!this.DATA_KEYS.includes(k)) this.s[k] = v; this.save(); },
  // attempt log: {t, game, letter, kind, wrongs?, attempts?}. kind: 'independent' = correct on the first try; 'selfcorrected' = correct after one or more wrong tries, no hint/help; 'assisted' = correct after a hint or help (replay, pilot pointing, model mode); 'wrong' = one wrong try (a wrong try alone is NOT assistance). Old logs stay valid.
  // phase of a new row: 'assess' = teacher hintOff on, 'train' = off, 'mixed' = the mode was switched after the open activity started. Rows written before this field exist carry no phase and stay unclassified (never counted as assessment).
  phase() { const a = !!this.s.hintOff; return (this._modeAt && this._modeAt > (window.__actStart || 0) && window.__actStart) ? 'mixed' : (a ? 'assess' : 'train'); },
  // re-read what another page (the wheel) saved; the hub keeps state in memory and would otherwise overwrite it on its next save
  refresh() { try { const cur = localStorage.getItem(KEY); if (cur && cur !== this._saved) this._merge(cur); } catch (e) {} },
  // counts per phase over archive + live log. 'none' = rows without a phase (old rows)
  phaseTotals() { const o = { none: { ind: 0, sc: 0, ass: 0 }, train: { ind: 0, sc: 0, ass: 0 }, assess: { ind: 0, sc: 0, ass: 0 }, mixed: { ind: 0, sc: 0, ass: 0 } }; const add = (ph, k, n) => { const b = o[ph] || o.none; if (k === 'independent') b.ind += n; else if (k === 'selfcorrected') b.sc += n; else if (k === 'assisted') b.ass += n; }; const ix = this._idx(), ph = ix.ph || {}; let pi = 0, ps = 0, pa = 0; for (const p of Object.keys(ph)) for (const k of Object.keys(ph[p])) { add(p, k, ph[p][k]); if (k === 'independent') pi += ph[p][k]; else if (k === 'selfcorrected') ps += ph[p][k]; else pa += ph[p][k]; } add('none', 'independent', ix.ind - pi); add('none', 'selfcorrected', ix.sc - ps); add('none', 'assisted', ix.ass - pa); for (const r of this.s.log) add(r.phase || 'none', r.kind, 1); return o; },
  // Academic decisions per phase. A decision is: a round row (its result), or a non-summary independent/selfcorrected/assisted row (wheel, legacy), or a summary row ONLY when its attempt (aid + game) has no round row. Summary rows that sit next to round rows are excluded so nothing is counted twice. Wrong rows are error events inside a decision and are never a decision.
  decisionTotals() { const rows = this.allRows(), has = new Set(); for (const r of rows) if (r.kind === 'round' && r.did && r.aid) has.add(r.aid + '|' + r.game); const o = { none: { ind: 0, sc: 0, ass: 0 }, train: { ind: 0, sc: 0, ass: 0 }, assess: { ind: 0, sc: 0, ass: 0 }, mixed: { ind: 0, sc: 0, ass: 0 }, excludedSummary: 0, errorEvents: 0 }; for (const r of rows) { if (r.kind === 'wrong') { o.errorEvents++; continue; } let res = null; if (r.kind === 'round') { if (!r.did) continue; /* old round rows (no decision id) were never decisions; their summary row was */ res = r.result; } else if (r.kind === 'independent' || r.kind === 'selfcorrected' || r.kind === 'assisted') { if (r.summary && r.aid && has.has(r.aid + '|' + r.game)) { o.excludedSummary++; continue; } res = r.kind; } const k = { independent: 'ind', selfcorrected: 'sc', assisted: 'ass' }[res]; if (!k) continue; (o[r.phase] && r.phase !== 'excludedSummary' ? o[r.phase] : o.none)[k]++; } return o; },
  // exploration (friend, discovery journey, lion journey): one row per attempt and kind, never an answer. kind 'explore' is read by no academic counter, no phase and no mastery figure.
  /* an attempt that ended unfinished (sub: 'abandoned' | 'mode-switch'). Never success, never in the ratio; one row per aid|game|sub. */
  incomplete(game, letter, sub) { const key = (window.__aid || '') + '|' + game + '|inc|' + sub; this._ex = this._ex || new Set(); if (window.__aid && this._ex.has(key)) return false; this._ex.add(key); this.log(game, letter, 'incomplete', { sub }); return true; },
  explore(game, letter, extra) { const key = (window.__aid || '') + '|' + game + '|' + ((extra && extra.sub) || ''); this._ex = this._ex || new Set(); if (window.__aid && this._ex.has(key)) return false; this._ex.add(key); this.log(game, letter, 'explore', extra); return true; },
  // attempts (not rows): rows that share an aid are one attempt. completed = has a summary row (independent/selfcorrected/assisted); explored = has an explore row; incomplete = has round or wrong rows but neither. Rows without an aid (old data, wheel rows) are only counted in noAid and never become attempts.
  attemptStats() { const A = new Map(); let noAid = 0, explore = 0; for (const r of this.allRows()) { if (r.kind === 'explore' || r.kind === 'exploration') explore++; if (!r.aid) { noAid++; continue; } const a = A.get(r.aid) || { sum: false, part: false, ex: false }; if (r.kind === 'independent' || r.kind === 'selfcorrected' || r.kind === 'assisted') { if (r.of > 0 && r.step < r.of) a.part = true; else a.sum = true; } /* per-target summary rows (ninja, shoot) carry step/of: only the last target completes the attempt (Instinct 17 Dec: 1/3 counted completed) */ else if (r.kind === 'round' || r.kind === 'wrong' || r.kind === 'incomplete') a.part = true; else if (r.kind === 'explore' || r.kind === 'exploration') a.ex = true; A.set(r.aid, a); } let completed = 0, incomplete = 0, explored = 0; for (const a of A.values()) { if (a.sum) completed++; else if (a.ex) explored++; else if (a.part) incomplete++; } return { attempts: A.size, completed, incomplete, explored, exploreRows: explore, noAid }; },
  log(game, letter, kind, extra) { if ((kind === 'independent' || kind === 'selfcorrected') && window.__hinted && window.__hinted[game]) { kind = 'assisted'; delete window.__hinted[game]; } /* a correct answer right after a hint is assisted, never independent */ this.s.log.push(Object.assign({ t: Date.now(), game, letter, kind }, kind === 'wrong' || kind === 'explore' || kind === 'incomplete' ? {} : { phase: this.phase() }, window.__aid ? { aid: window.__aid } : {}, extra || {})); if (this.s.log.length > 500) this.spill(); this.save(); },
  // result kind for a finished round: helped (hint/help) beats wrongs beats clean; carries the counts
  outcome(game, letter, wrongs, helped, extra) { const kind = helped ? 'assisted' : wrongs ? 'selfcorrected' : 'independent'; this.log(game, letter, kind, Object.assign({ wrongs: wrongs || 0, attempts: (wrongs || 0) + ((extra && extra.rounds) || 1), summary: true }, extra || {})); },
  // one row per finished round of a multi-round activity: {kind:'round', game, letter, round, rounds, result, wrongs, attempts}. st = per-mount { w, h, hint } (cumulative wrongs/helps at the previous round end). The activity summary row (store.outcome) is unchanged and still carries the activity totals; 'round' rows are ignored by the old counters.
  round(st, game, letter, i, n, wrongs, helped) { const hn = !!(window.__hinted && window.__hinted[game]); if (hn) { st.hint = true; delete window.__hinted[game]; } const dw = wrongs - (st.w || 0), dh = helped - (st.h || 0); st.w = wrongs; st.h = helped; const result = dh > 0 || hn ? 'assisted' : dw > 0 ? 'selfcorrected' : 'independent'; this.log(game, letter, 'round', { round: i + 1, rounds: n, result, wrongs: dw, attempts: dw + 1, did: (window.__aid || 'noaid') + ':' + (i + 1) }); /* did: one id per decision; the summary row (outcome) carries summary:true and is not a decision */ },
  done(game, letter) { const p = this.s.progress; (p[game] = p[game] || {})[letter] = (p[game][letter] || 0) + 1; this.save(); },
  count(game, letter) { return ((this.s.progress[game] || {})[letter]) || 0; },
};
// ---- audio: one voice channel (educational audio never overlaps), separate sfx channel; webaudio beeps for reinforcement
const cache = {}; let voice = null, voiceRes = null; const tones = new Set();
const SEQ = makeSequencer(u => audio.voice(u, false, true)); /* phrase then letter: cancelled by stop() or by any other voice() */
export const audio = {
  get(url) { return cache[url] || (cache[url] = new Audio(url)); },
  voice(url, teacher, inSeq) { if (teacher && isG4PlaybackHeld(url)) return Promise.resolve(); if (!inSeq) SEQ.cancel(); if (!store.s.sound) return Promise.resolve(); if (!teacher && isBlockedAudio(url)) return Promise.resolve(); if (!teacher && !studentMayPlay(url, store.s.path, DATA.letters, window.__nameMap)) return Promise.resolve(); /* name path never falls back to an old letter sound */ const previous = voice; if (voiceRes) voiceRes(); if (previous) previous.pause(); /* Each voice owns its events; a late pause/ended/error from a cancelled voice cannot advance its replacement. */ const a = new Audio(url); voice = a; return new Promise(res => { const finish = () => { if (voiceRes === finish) voiceRes = null; if (voice === a) voice = null; a.onended = null; a.onerror = null; res(); }; voiceRes = finish; a.onended = finish; a.onerror = finish; a.play().catch(finish); }); },
  sequence(urls) { return SEQ.run(urls); },
  // instruction phrase (+ the chosen letter audio) only when the recording is listed in ui_audio_present.json; otherwise nothing plays (no fallback to an old phrase)
  promptSeq(id, l, withLetter) { return SEQ.run(promptUrls(id, l && l.sound, window.__uiAudio, withLetter)); },
  letter(l, path) { return resolveLetterAudio(l, path || store.s.path, window.__nameMap); }, /* the one lookup for letter audio per path; null = silent */
  stop() { SEQ.cancel(); const previous = voice; if (voiceRes) voiceRes(); if (previous) previous.pause(); },
  // spoken UI phrase (assets/audio/ui/<id>.mp3, ids as in data/ui_phrases.json). Same single voice channel, so it never overlaps the letter or word audio. Missing or blocked file: resolves silently.
  phrase(id) { return this.voice('assets/audio/ui/' + id + '.mp3'); },
  // same, but only when build-time list assets/data/ui_audio_present.json names the file: no file = no request and no 404 (owner 21:45: colour_more, colour_all_prompt)
  phraseIf(id) { const P = window.__uiAudio; return P && P[id] ? this.phrase(id) : Promise.resolve(); },
  // prompt-on-open phrases are OFF by default (nothing delays the first letter sound). Owner switch: ?phrases=prompt or settings flag promptPhrases.
  get PROMPT_ON() { return /[?&]phrases=prompt\b/.test(location.search) || !!(store.s && store.s.promptPhrases); },
  prompt(id) { return this.PROMPT_ON ? this.phrase(id) : Promise.resolve(); },
  ctx: null,
  // one registry of live webaudio oscillators (tones, station engines): removed when they end; stopTones() cancels all (scheduled or sounding) when the child leaves an activity
  track(o, g) { tones.add(o); o.onended = () => { tones.delete(o); try { g && g.disconnect(); } catch (e) {} }; },
  stopTones() { for (const o of [...tones]) { try { o.onended = null; o.stop(0); o.disconnect(); } catch (e) {} tones.delete(o); } },
  tonesLive() { return tones.size; },
  tone(freqs, dur = 0.12, type = 'sine', vol = 0.12) { if (!store.s.sound) return; try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); const c = this.ctx; let t = c.currentTime; for (const f of freqs) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur); this.track(o, g); t += dur * 0.8; } } catch (e) {} },
  ok() { this.tone([523, 659, 784], 0.14, 'triangle'); }, pop() { this.tone([440], 0.08, 'sine', .09); }, no() { this.tone([300, 250], 0.12, 'sine', .08); }, win() { this.tone([523, 659, 784, 1047], 0.16, 'triangle', .14); },
};
window.addEventListener('pagehide', () => { audio.stop(); audio.stopTones(); });
// ---- reinforcement: stars burst + praise text (reduced when effects off / reduce motion)
export function reinforce(root, x, y, text) {
  if (store.s.effects && !store.s.reduce) {
    for (let i = 0; i < 14; i++) { const s = el('div', 'spark', '★'); const a = (i / 14) * Math.PI * 2, d = 60 + Math.random() * 70; s.style.left = x + 'px'; s.style.top = y + 'px'; s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d + 'px'); s.style.color = rand(['#ffcf3a', '#ff7a45', '#5ad07a', '#4fb3ff']); root.appendChild(s); setTimeout(() => s.remove(), 900); }
  }
  if (text) { const t = el('div', 'praise', text); root.appendChild(t); setTimeout(() => t.remove(), 1400); }
}
// ---- drag and drop (pointer events: mouse + touch + pen). onDrop(elm, clientX, clientY) -> true to accept (stay), false to return.
export function draggable(node, { onStart, onMove, onDrop, root = document.body } = {}) {
  let sx, sy, ox, oy, id = null; node.style.touchAction = 'none'; node.style.cursor = 'grab';
  node.addEventListener('pointerdown', e => { if (id !== null || node.dataset.locked) return; id = e.pointerId; node.setPointerCapture(id); const r = node.getBoundingClientRect(); sx = e.clientX; sy = e.clientY; ox = parseFloat(node.dataset.tx || 0); oy = parseFloat(node.dataset.ty || 0); node.classList.add('dragging'); onStart && onStart(node, e); e.preventDefault(); });
  node.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const sc = scaleOf(node); const tx = ox + (e.clientX - sx) / sc, ty = oy + (e.clientY - sy) / sc; node.dataset.tx = tx; node.dataset.ty = ty; node.style.transform = `translate(${tx}px,${ty}px)`; onMove && onMove(node, e); });
  // a system-cancelled drag is never a drop: on pointercancel it always springs back, no attempt
  const end = e => { if (e.pointerId !== id) return; id = null; node.classList.remove('dragging'); const ok = e.type === 'pointercancel' ? false : (onDrop ? onDrop(node, e.clientX, e.clientY) : false); if (!ok) { node.style.transition = 'transform .25s'; node.dataset.tx = 0; node.dataset.ty = 0; node.style.transform = 'translate(0,0)'; setTimeout(() => node.style.transition = '', 260); } };
  node.addEventListener('pointerup', end); node.addEventListener('pointercancel', end);
}
export function scaleOf(node) { const w = node.closest('#stage'); return w ? (w.getBoundingClientRect().width / w.offsetWidth) : 1; }
export const hit = (a, b, pad = 0) => { const r = a.getBoundingClientRect(), s = b.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; return cx > s.left - pad && cx < s.right + pad && cy > s.top - pad && cy < s.bottom + pad; };
// word helpers: which positional form does letter at index i take inside word w
const NO_JOIN_NEXT = 'اأإآدذرزوؤءةى'; // letters that never connect to the letter after them (ئ is dual-joining, so it is not here)
export function formAt(w, i) { const pj = i > 0 && !NO_JOIN_NEXT.includes(w[i - 1]) && /[\u0621-\u064A]/.test(w[i - 1]); const nj = i < w.length - 1 && !NO_JOIN_NEXT.includes(w[i]) && w[i] !== 'ء'; return pj && nj ? 'medial' : pj ? 'final' : nj ? 'initial' : 'isolated'; }
export function formStr(l, k) { return forms(l)[k]; }
export const FORM_AR = { isolated: 'منفصل', initial: 'أول الكلمة', medial: 'وسط الكلمة', final: 'آخر الكلمة' };
export function win(wrap, root, text) { const w = root.getBoundingClientRect(); audio.win(); reinforce(wrap, 683, 330, text || 'أحسنت!'); }
export function buddy(wrap, cls, src) { const d = el('img', 'buddy ' + (cls || '')); d.src = src === undefined ? 'assets/parts/duck_happy.webp' : (src || ''); if (src === null) d.style.visibility = 'hidden'; d.alt = ''; wrap.appendChild(d); const f = c => { d.classList.remove('hop', 'oops'); void d.offsetWidth; d.classList.add(c); }; f.img = d; return f; } // src: undefined = the duck (old behaviour); a path = that picture; null = no picture yet (hidden, never a duck)
export function againBtn(wrap, ctx) { const b = el('button', 'btn big again', 'مرة أخرى'); b.onclick = () => ctx.restart(); wrap.appendChild(b); }
export function pointerPos(e, node) { const r = node.getBoundingClientRect(); const s = r.width / node.offsetWidth;
  // canvas: map through the real content box, so a canvas that CSS stretches or squeezes (or that has a border) still maps touch to the pixel under the finger
  if (node.tagName === 'CANVAS' && node.clientWidth && node.clientHeight) { const sy = r.height / node.offsetHeight; return [(e.clientX - r.left - node.clientLeft * s) / (node.clientWidth * s) * node.width, (e.clientY - r.top - node.clientTop * sy) / (node.clientHeight * sy) * node.height]; }
  return [(e.clientX - r.left) / s, (e.clientY - r.top) / s]; }
const ALIFS = ['ا', 'أ', 'إ', 'آ'];
export function startsWith(l, w) { return l.id === 1 ? ALIFS.includes(w[0]) : w[0] === l.glyph; }
export const ANIMAL = /[\u{1F400}-\u{1F43F}\u{1F980}-\u{1F9AE}\u{1F54A}\u{1F985}]/u;
export function picWords(l, animalsFirst) { const a = l.words.filter(w => w.emojiImg && startsWith(l, w.word)); if (!animalsFirst) return a; const an = a.filter(w => w.animal); return an.length >= 1 ? an.concat(a.filter(w => !w.animal)) : a; }
export function otherPics(l, n, animalsOnly) { const all = DATA.letters.filter(x => x.id !== l.id).flatMap(x => x.words.filter(w => w.emojiImg && startsWith(x, w.word) && (!animalsOnly || w.animal))); return shuffle(all).slice(0, n); }
export const pic = w => w && w.emojiImg ? `<img class="pic" src="${w.emojiImg}" alt="">` : '<span class="pic-q">؟</span>';

// calm mode / reduce motion: classes on <body> read by hub.css (plain backgrounds, no decorative animation)
let _assess = null;
// assessment mode = the teacher's hintOff switch. body.assess hides the model-replay button; on a change (also mid-activity) the 'bhl-mode' event lets running hints clear their pilot, arrow, glow and timers.
export function applyCalm() { document.body.classList.toggle('calm', !!store.s.calm); document.body.classList.toggle('reduce', !!store.s.reduce); const a = !!store.s.hintOff; document.body.classList.toggle('assess', a); if (_assess !== null && a !== _assess) { store._modeAt = Date.now(); window.dispatchEvent(new Event('bhl-mode')); } _assess = a; }

// Centre the real ink (letter body + dots) of a card in its box, using the glyph's measured bounding box (not the font's line box).
export function centerInk(node, text, font) {
  const run = () => { const c = document.createElement('canvas').getContext('2d'); c.font = font || getComputedStyle(node).font; const m = c.measureText(text);
    const sy = ((m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) - (m.fontBoundingBoxDescent - m.fontBoundingBoxAscent)) / 2; const sx = ((m.actualBoundingBoxRight - m.actualBoundingBoxLeft) - m.width) / 2;
    const sc = node.firstChild && node.firstChild.nodeType === 1 ? node.firstChild : null; const t = sc || node; if (!sc) { node.textContent = ''; const sp = document.createElement('span'); sp.textContent = text; node.appendChild(sp); sp.style.transform = `translate(${-sx}px,${-sy}px)`; sp.style.display = 'inline-block'; } };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(run);
}

// the hub page may have been left open while the wheel page saved rows: reload the saved state when the page comes back
for (const [t, o] of [['focus', window], ['pageshow', window], ['storage', window], ['visibilitychange', document]]) o.addEventListener(t, () => { if (t === 'visibilitychange' && document.hidden) return; store.refresh(); try { applyCalm(); } catch (e) {} });

export async function loadUiAudio() { try { const r = await fetch('assets/data/ui_audio_present.json'); window.__uiAudio = r.ok ? await r.json() : {}; } catch (e) { window.__uiAudio = {}; } }

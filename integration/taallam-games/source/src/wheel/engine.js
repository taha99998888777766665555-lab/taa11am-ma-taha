// Pure logic of the letter wheel: no DOM. One engine for all letters; data comes from JSON.
import { contains as containsRaw } from '../core/letter_position.js';
const _memo = new Map(); const contains = (w, l) => { const k = l + '|' + w; let v = _memo.get(k); if (v === undefined) { v = containsRaw(w, l); _memo.set(k, v); } return v; }; // same rule, cached (pools() asks it for every foreign word on every round)
export const N = 10, TARGETS = 8, DISTRACTORS = 2; // defaults; a letter with fewer words uses slots.length sectors (targets = n - 2), always 2 distractors
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function shuffle(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const HINDI = d => String(d).replace(/[0-9]/g, c => '٠١٢٣٤٥٦٧٨٩'[c]);

// letterData = {slots:[...], bank:[...], questions:[...]} ; allLetters = whole letters.json (distractors may come from other letters)
// Picture pairs that must never share a wheel (e.g. rat and mouse): this letter's own pairs plus the pairs declared by every other letter, because foreign distractors can come from anywhere.
export function allConflicts(letterData, allLetters) { const out = [...(letterData.conflicts || [])]; for (const d of Object.values(allLetters || {})) for (const c of (d.conflicts || [])) if (!out.some(o => o[0] === c[0] && o[1] === c[1])) out.push(c); return out; }
export function pools(letterData, allLetters, letter) {
  // a letter with fewer than TARGETS core words keeps its wheel to those core words: reserve (bank) targets are not used to fill it (Taha 9:42: reserve words stay out of the wheel)
  const shortLetter = letterData.slots.filter(x => x.role === 'target').length < TARGETS;
  const all = [...letterData.slots, ...(letterData.bank || []).filter(x => !(shortLetter && x.role === 'target'))];
  const targets = all.filter(x => x.role === 'target');
  let distractors = all.filter(x => x.role === 'distractor');
  for (const [l, d] of Object.entries(allLetters || {})) if (l !== letter) for (const x of [...d.slots, ...(d.bank || [])]) if (x.role === 'target' && !contains(x.word, letter)) /* owner 2026-12-04: a foreign distractor must not CONTAIN the letter in ANY position (it was first-letter only: عنب could land on the ب wheel as a wrong answer) */ distractors.push({ ...x, role: 'distractor', foreign: true });
  return { targets, distractors };
}
// Build one round: 8 targets + 2 distractors, no duplicate id/word/image, positions shuffled. prev = ids of the previous round: avoided when the pool allows.
export function buildRound(letterData, allLetters, letter, r, prev = [], nd = DISTRACTORS, hardness = 0) {
  const { targets, distractors } = pools(letterData, allLetters, letter);
  // Distractor difficulty: at low hardness foreign words are preferred (clearly different), at high
  // hardness own-letter non-target words are preferred (near misses). It only reorders a random draw
  // (stable sort over a fresh shuffle), so every conflict, duplicate and containment rule still decides.
  const pref = nd ? (x => (x.foreign ? 1 - hardness : hardness)) : null;
  const seen = new Set(prev);
  const chosen = []; const order = a => (pref ? a.sort((x, y) => pref(y) - pref(x)) : a);
  const pick = (pool, n) => { const fresh = order(shuffle(pool.filter(x => !seen.has(x.id)), r)), old = order(shuffle(pool.filter(x => seen.has(x.id)), r)); const conf = allConflicts(letterData, allLetters); const out = []; for (const x of [...fresh, ...old]) { if (out.length >= n) break; if (out.some(o => o.id === x.id || o.word === x.word || o.image === x.image)) continue; if (conf.some(([a, b]) => (x.id === a && [...chosen, ...out].some(o => o.id === b)) || (x.id === b && [...chosen, ...out].some(o => o.id === a)))) continue; out.push(x); } return out; };
  const n = Math.max(4, letterData.slots.length || N), nt = n - nd; const t = pick(targets, nt); chosen.push(...t); const d = nd ? pick(distractors, nd) : [];
  // distractors never repeat a word already used as a target
  const used = new Set(t.map(x => x.word)); const d2 = d.filter(x => !used.has(x.word)).slice(0, nd);
  const items = shuffle([...t, ...d2], r);
  return { letter, items, targetIds: t.map(x => x.id) };
}
// Spin physics: a short powered spin-up, then constant angular friction until rest, and the wheel stops
// with the pointer centred inside the chosen sector. Pure math (no DOM) so the motion can be measured.
// v(t) = vmax * sin(pi*t/(2*t1)) during the powered phase, then v(t) = vmax * (1 - (t-t1)/(dur-t1)).
// The peak is solved so the total rotation equals the planned distance exactly.
export function spinPlan({ start = 0, sectors = 10, dur = 4200, turns = 5, index = null } = {}) {
  const st = 360 / sectors;
  const k = index === null ? Math.floor(Math.random() * sectors) : (index % sectors);
  // the sectors are centred on multiples of st (the conic gradient starts half a sector back), so the
  // pointer must come to rest on a multiple of st after at least `turns` full turns
  const base = start + 360 * (turns + 1) + st * k;
  const end = base - (((base % st) + st) % st);
  const S = end - start, t1 = dur * 0.18;
  const vmax = S / ((2 * t1 / Math.PI) + (dur - t1) / 2);   // deg per ms
  return { start, end, S, dur, t1, vmax, sectors, st };
}
// angle and speed at time t (ms) for a plan; done when t >= dur
export function spinAt(plan, t) {
  const { start, S, dur, t1, vmax } = plan;
  if (t <= 0) return { angle: start, speed: 0, done: false };
  if (t >= dur) return { angle: plan.end, speed: 0, done: true };
  let a;
  if (t <= t1) a = vmax * (t1 / (Math.PI / 2)) * (1 - Math.cos(Math.PI * t / (2 * t1)));   // integral of the sine ramp
  else a = vmax * (2 * t1 / Math.PI) + vmax * ((t - t1) - (t - t1) ** 2 / (2 * (dur - t1)));
  const speed = t <= t1 ? vmax * Math.sin(Math.PI * t / (2 * t1)) : vmax * (1 - (t - t1) / (dur - t1));
  return { angle: start + a, speed, done: false };
}
// How hard the next round may be (0..1): grows with the rounds already played in this session,
// so the first wheels of a sitting stay easy and later ones ask for closer discrimination.
export const hardnessFor = roundsPlayed => Math.min(1, Math.max(0, roundsPlayed / 6));

// Understanding mode: the QUESTION decides the wheel. Pick a question, take 1 (single) or 2..3 (multi true) or 1..3 (multi any) right pictures from the letter's own words listed in answerIds,
// fill the rest of the sectors with pictures listed in rejectIds (own words first, then foreign ones). unclearIds pictures are never used. The number of wrong pictures is therefore not fixed.
// Returns null when no question fits; the caller falls back to the normal round.
export function buildQuestionRound(letterData, allLetters, letter, r, prev = [], lastId = null) {
  const { targets, distractors } = pools(letterData, allLetters, letter); const n = Math.max(4, letterData.slots.length || N); const conf = allConflicts(letterData, allLetters);
  const qs = shuffle(letterData.questions.filter(q => q.answerIds && q.id !== lastId), r); const seen = new Set(prev);
  const fresh = a => [...shuffle(a.filter(x => !seen.has(x.id)), r), ...shuffle(a.filter(x => seen.has(x.id)), r)];
  for (const q of qs) {
    const localAnswers = targets.filter(x => q.answerIds.includes(x.id));
    if (!localAnswers.length) continue;
    // Only an explicitly scoped comprehension question may promote a listed foreign answer.
    const extraAnswers = q.letters?.includes(letter) && q.extraAnswerIds?.length
      ? [...new Set(q.extraAnswerIds)].filter(id => q.answerIds.includes(id) && !localAnswers.some(x => x.id === id))
        .map(id => distractors.find(x => x.id === id && x.foreign)).filter(Boolean)
      : [];
    const A = fresh([...localAnswers, ...extraAnswers]);
    const unc = new Set(q.unclearIds || []), rej = new Set(q.rejectIds || []);
    const maxA = Math.min(3, A.length), minA = q.multi === true ? 2 : 1; if (maxA < minA) continue;
    const a = q.multi === false ? 1 : minA + Math.floor(r() * (maxA - minA + 1)); const items = []; const ok = x => !items.some(o => o.id === x.id || o.word === x.word || o.image === x.image) && !conf.some(([p1, p2]) => (x.id === p1 && items.some(o => o.id === p2)) || (x.id === p2 && items.some(o => o.id === p1)));
    for (const x of A) { if (items.length >= a) break; if (ok(x)) items.push({ ...x, role: 'target' }); }
    if (items.length < minA) continue; const ids = items.map(x => x.id);
    const bl = x => unc.has(x.id) || (x.unclearFor || []).includes(q.id); const W = [...fresh(targets.filter(x => rej.has(x.id) && !bl(x))), ...fresh(distractors.filter(x => rej.has(x.id) && !bl(x)))];
    for (const x of W) { if (items.length >= n) break; if (!q.answerIds.includes(x.id) && ok(x)) items.push({ ...x, role: 'distractor' }); }
    if (items.length < n) continue;
    const round = { letter, items: shuffle(items, r), targetIds: ids, questionId: q.id }; if (validQuestions(letterData, round).some(v => v.id === q.id)) return round;
  }
  return null;
}
// Question for mode 3: answers present in this round (>=1); single-answer questions must have exactly one match in the round.
// Answers come from the reviewed answerIds. A question is offered only if every picture on the wheel is listed (answerIds = right, rejectIds = wrong); unknown pictures block it. Single-answer questions need exactly one right picture on the wheel, multi-answer at least two. Tag-based questions (no answerIds) are supported as a fallback.
export function answersOf(q, items) { return q.answerIds ? [...new Set(q.answerIds)].filter(a => items.some(x => x.id === a)) : items.filter(x => (x.tags || []).includes(q.tag)).map(x => x.id); }
export function validQuestions(letterData, round) {
  return letterData.questions.filter(q => { const n = answersOf(q, round.items).length; if (!(q.multi === 'any' ? n >= 1 : q.multi ? n >= 2 : n === 1)) return false; if (!q.answerIds) return !!q.tag; const unc = new Set(q.unclearIds || []); if (round.items.some(x => unc.has(x.id) || (x.unclearFor || []).includes(q.id))) return false; const known = new Set([...q.answerIds, ...(q.rejectIds || [])]); return round.items.every(x => known.has(x.id)); });
}
export function pickQuestion(letterData, round, r, lastId) {
  const v = validQuestions(letterData, round); if (!v.length) return null; if (round.questionId) { const m = v.find(q => q.id === round.questionId); if (m) return m; }
  const f = v.filter(q => q.id !== lastId); const pool = f.length ? f : v; return pool[Math.floor(r() * pool.length)];
}
// Discrimination (owner 2026-12-04): every picture whose WORD CONTAINS the letter in any position is correct, plus the round's own targets. NOT used by understanding-mode questions (those keep answerIds).
export function discriminateIds(round, letter) { const c = new Set(round.targetIds); for (const x of round.items) if (contains(x.word, letter)) c.add(x.id); return c; }
// Session state machine + log. mode: discover | discriminate | understand
export class Session {
  constructor(data, letter, seed = Date.now()) { this.data = data; this.letter = letter; this.r = rng(seed); this.mode = 'discover'; this.nd = DISTRACTORS; this.spinning = false; this.log = []; this.prev = []; this.lastQ = null; this.helpLevel = 1; this.roundsPlayed = 0; this.newRound(); }
  get ld() { return this.data[this.letter]; }
  newRound() { this.round = (this.mode === 'understand' && buildQuestionRound(this.ld, this.data, this.letter, this.r, this.prev, this.lastQ)) || buildRound(this.ld, this.data, this.letter, this.r, this.prev, this.mode === 'discover' ? 0 : this.nd, hardnessFor(this.roundsPlayed)); this.roundsPlayed++; this.prev = this.round.items.map(x => x.id); this.logStart = this.log.length; this.found = new Set(); this.wrongIds = new Set(); this.helped = false; this.done = false; this.question = null; if (this.mode === 'understand') { this.question = pickQuestion(this.ld, this.round, this.r, this.lastQ); this.lastQ = this.question && this.question.id; } this.assisted = false; this.streak = 0; return this.round; }
  correctIds() { if (this.mode === 'discriminate') return discriminateIds(this.round, this.letter); /* any position, shared rule */ if (this.mode === 'understand' && this.question) return new Set(answersOf(this.question, this.round.items)); return new Set(); }
  setMode(m) { this.mode = m; this.newRound(); this.pendingNew = false; }
  setLetter(l) { this.letter = l; this.prev = []; this.newRound(); }
  // returns {kind:'locked'|'explore'|'ok'|'dup'|'wrong'|'done', done}
  choose(id) {
    if (this.spinning) return { kind: 'locked' };
    if (this.mode === 'discover') { this.log.push({ t: Date.now(), mode: this.mode, id, res: 'explore' }); return { kind: 'explore' }; }
    if (this.done) return { kind: 'done' };
    const c = this.correctIds();
    if (this.found.has(id)) return { kind: 'dup' };
    if (!c.has(id)) { this.streak = (this.streak || 0) + 1; } else this.streak = 0;
    if (c.has(id)) { this.found.add(id); this.log.push({ t: Date.now(), mode: this.mode, id, res: 'ok', assisted: this.assisted }); if ([...c].every(x => this.found.has(x))) { this.done = true; return { kind: 'ok', done: true }; } return { kind: 'ok', done: false }; }
    this.wrongIds.add(id); this.log.push({ t: Date.now(), mode: this.mode, id, res: 'wrong', assisted: this.assisted }); const auto = this.streak >= 2; if (auto) this.streak = 0; return { kind: 'wrong', autoHint: auto };
  }
  hint() { this.assisted = true; this.log.push({ t: Date.now(), mode: this.mode, res: 'help', level: this.helpLevel }); const c = [...this.correctIds()].filter(x => !this.found.has(x)); return c.length ? c[0] : null; }
  stats() { const g = this.log.filter(l => l.res === 'ok'); return { correct: g.length, correctIndependent: g.filter(l => !l.assisted).length, correctAssisted: g.filter(l => l.assisted).length, wrong: this.log.filter(l => l.res === 'wrong').length, helps: this.log.filter(l => l.res === 'help').length }; }
}

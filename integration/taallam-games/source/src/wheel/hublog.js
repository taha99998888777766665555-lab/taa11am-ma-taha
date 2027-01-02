// Writes finished wheel rounds into the hub results log (localStorage 'bhl.demo.v1' .log), same row format as core.js store.log:
// {t, game:'wheel', letter, kind: independent|selfcorrected|assisted, wrongs, attempts, rounds:1, ...extra}. Extra, additive fields (old readers ignore them):
// phase: 'train' | 'assess' | 'mixed' (mixed = the mode was switched during the round), wmode: 'discriminate' | 'understand', qid.
// Free exploration (discover mode) is never logged. Nothing is deleted: when the live log passes 500 rows the oldest 100 are MOVED to the archive (same keys and chunking as core.js store.spill).
// CANONICAL letter field = the hub's numeric letter id (assets/data/letters.json id, same as store.log(game, l.id, ...) in hub games). The wheel works with glyphs, so rows convert here. The wheel's alef is 'أ', the hub's id 1 glyph is 'ا': both map to 1. Table order = letters.json; tests/wheel_letter_id.mjs and wheel_panel_csv.js check it against the file. Pending Taha review: letter field canonical form.
export const LETTER_IDS = ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي'];
export const letterId = g => { const k = g === 'أ' || g === 'إ' || g === 'آ' ? 'ا' : g; const i = LETTER_IDS.indexOf(k); return i < 0 ? g : i + 1; };
const KEY = 'bhl.demo.v1', ARCH = 'bhl.demo.archive.v1';
export function roundRow(S, phase, mixed, aid) {
  if (!S || S.mode === 'discover') return null;
  const wrongs = S.log.slice(S.logStart || 0).filter(l => l.res === 'wrong').length;
  const kind = S.assisted ? 'assisted' : wrongs ? 'selfcorrected' : 'independent';
  const row = { t: Date.now(), game: 'wheel', letter: letterId(S.letter), kind, wrongs, attempts: wrongs + 1, rounds: 1, phase: mixed ? 'mixed' : phase, wmode: S.mode };
  if (S.question && S.question.id) row.qid = S.question.id;
  if (aid) row.aid = aid;
  return row;
}
// PROTOTYPE (flag): a round the child engaged with (a tap, a wrong or a help) and then left. kind 'incomplete' is never a success, no outcome field, ignored by phaseTotals/ratio counters (they only read independent/selfcorrected/assisted).
// sub: 'abandoned' (new spin, letter change, page left or refreshed) | 'mode-switch'. aid = attempt id of the round. Discover mode and untouched rounds write nothing.
export function incompleteRow(S, phase, mixed, sub, aid, mode) {
  if (!S || mode === 'discover') return null;
  const L = S.log.slice(S.logStart || 0), wrongs = L.filter(l => l.res === 'wrong').length, found = S.found ? S.found.size : 0;
  if (!found && !wrongs && !S.assisted) return null;
  const row = { t: Date.now(), game: 'wheel', letter: letterId(S.letter), kind: 'incomplete', sub, wrongs, attempts: wrongs + found, found, total: S.round && S.round.items ? S.round.items.length : 0, state: 'incomplete', phase: mixed ? 'mixed' : phase, wmode: mode, aid };
  if (S.assisted) row.assisted = 1;
  if (S.question && S.question.id) row.qid = S.question.id;
  return row;
}
// PROTOTYPE (flag): Discovery (free exploration) progress, kept apart from academic decisions. kind 'exploration' is never a success and carries no outcome: it is ignored by phaseTotals and the independent / self-corrected / assisted counters.
// unique = number of DIFFERENT pictures explored in the round (repeated taps on one picture are not new progress), total = pictures on the wheel, taps = all taps, state: 'completed' (every picture explored) | 'partial'. phase is 'explore', wmode 'discover', aid = attempt id.
export function explorationRow(S, sub, aid, mode) {
  if (!S || mode !== 'discover') return null;
  const L = S.log.slice(S.logStart || 0).filter(l => l.res === 'explore'), u = new Set(L.map(l => l.id)).size, total = S.round && S.round.items ? S.round.items.length : 0;
  if (!u) return null;
  return { t: Date.now(), game: 'wheel', letter: letterId(S.letter), kind: 'exploration', sub, unique: u, total, taps: L.length, state: total && u >= total ? 'completed' : 'partial', phase: 'explore', wmode: 'discover', aid };
}
// counts of this wheel's rows in the live hub log, for the teacher panel (same rows the log and CSV hold).
export function wheelSummary(ls = localStorage) {
  const o = { independent: 0, selfcorrected: 0, assisted: 0, incomplete: 0, exploredPictures: 0, explorations: 0 };
  try { const st = JSON.parse(ls.getItem(KEY) || '{}'); for (const r of st.log || []) { if (r.game !== 'wheel') continue; if (r.kind === 'exploration') { o.explorations++; o.exploredPictures += r.unique || 0; } else if (r.kind in o) o[r.kind]++; } } catch (e) { }
  return o;
}
function spill(st, ls) {
  const moved = st.log.splice(0, 100);
  try {
    let ix = { rows: 0, ind: 0, sc: 0, ass: 0, wr: 0, chunks: 0 }; try { ix = Object.assign(ix, JSON.parse(ls.getItem(ARCH + '.idx') || '{}')); } catch (e) { }
    const chunk = n => { try { return JSON.parse(ls.getItem(ARCH + '.c' + n) || '[]'); } catch (e) { return []; } };
    let n = Math.max(0, ix.chunks - 1), c = ix.chunks ? chunk(n) : [];
    for (const r of moved) { if (c.length >= 500) { ls.setItem(ARCH + '.c' + n, JSON.stringify(c)); n++; c = []; } c.push(r); if (r.kind === 'independent') ix.ind++; else if (r.kind === 'selfcorrected') ix.sc++; else if (r.kind === 'assisted') ix.ass++; else if (r.kind === 'wrong') ix.wr++; ix.rows++; }
    ls.setItem(ARCH + '.c' + n, JSON.stringify(c)); ix.chunks = n + 1; ls.setItem(ARCH + '.idx', JSON.stringify(ix)); return true;
  } catch (e) { st.log.unshift(...moved); return false; }
}
// read-modify-write so teacher settings and other keys are kept. Returns true if the row was saved.
export function appendRow(row, ls = localStorage) {
  if (!row) return false;
  try {
    let st = {}; try { st = JSON.parse(ls.getItem(KEY) || '{}') || {}; } catch (e) { st = {}; }
    if (!Array.isArray(st.log)) st.log = [];
    st.log.push(row); if (st.log.length > 500) spill(st, ls);
    ls.setItem(KEY, JSON.stringify(st)); return true;
  } catch (e) { return false; }
}

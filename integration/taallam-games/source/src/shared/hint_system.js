// General hint system shared by all games. The CORRECT element itself glows after `streak` (3, 4 or 5) wrong attempts in a row. Nothing walks or points: the teacher stays still and only says "look here" via onSay.
// - Glow is applied to the element object returned by resolveTargets() (identity), so it follows that card wherever it moves; it is never a screen position.
// - Targets already completed (isDone(el) or el.dataset.done==='1' or class 'done') and distractors (not returned by resolveTargets) are never glowed. No remaining target => no hint.
// - Off when store.s.hintOff or assessment() is true. Logs 'given' when the glow appears and 'assisted' for the next correct answer; an answer without a shown hint is independent (not logged as assisted).
// - A drag/touch move is not an attempt: call wrong()/right() only from the game's answer handler.
// Usage: const h = createHints({ game:'wheel', store, resolveTargets: () => [els of correct unanswered items], onSay: () => say('انظر هنا') });  h.wrong(); h.right(); h.destroy();
export const STREAKS = [3, 4, 5];
export function readStreak(store, dflt = 3) { const v = Number(store && store.s && store.s.hintStreak); return STREAKS.includes(v) ? v : dflt; }
export function createHints({ game = '?', store, resolveTargets, onSay, onGive, isDone, assessment, streak, glow } = {}) {
  let n = 0, cur = null, given = false, off = null;
  const done = e => (isDone ? !!isDone(e) : (e.dataset && e.dataset.done === '1') || (e.classList && e.classList.contains('done')));
  const isOff = () => !!(store.s.hintOff || (assessment && assessment()));
  const log = kind => { const L = store.s.hintLog || {}, g = L[game] || { given: 0, assisted: 0 }; g[kind]++; L[game] = g; store.set('hintLog', L); const ev = (store.s.hintEvents || []).concat([{ g: game, k: kind, t: Date.now() }]).slice(-200); store.set('hintEvents', ev); };
  const clear = () => { if (cur) { if (off) off(cur); cur = null; off = null; } };
  const on = e => { if (glow) { off = glow(e); return; } if (e.classList) e.classList.add('hint-glow'); off = x => x.classList && x.classList.remove('hint-glow'); };
  const show = () => {
    if (isOff()) return null;
    const t = (resolveTargets() || []).filter(e => e && e.isConnected !== false && !done(e))[0];
    if (!t) return null;
    if (cur !== t) { clear(); cur = t; on(t); }
    if (!given) { given = true; log('given'); if (store.set) store.set('hintsGiven', (store.s.hintsGiven || 0) + 1); }
    if (onSay) onSay(t); if (onGive) onGive(t);
    return t;
  };
  return {
    wrong() { if (isOff()) { n = 0; return null; } n++; if (n >= (streak || readStreak(store))) { n = 0; return show(); } return null; },
    right() { n = 0; clear(); if (given) { given = false; log('assisted'); return 'assisted'; } return 'independent'; },
    current: () => cur, reset() { n = 0; clear(); given = false; }, destroy() { clear(); },
  };
}

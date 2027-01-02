// The shared drag adapter owns rotation. This wheel-only gate owns answer input.
export function bindWheelInput(wheel, {
  root = window, cardAt, getRound, choose, now = () => performance.now(),
  slop = 8, wrongBurstMs = 350
}) {
  let press = null, recentWrong = null, space = null;
  function attempt(card, round, pointerUp) {
    if (!card || !round || round !== getRound()) return;
    const id = card.dataset.id, t = now();
    if (recentWrong && recentWrong.round === round && recentWrong.id === id && t - recentWrong.at < wrongBurstMs) {
      recentWrong.at = t;
      return;
    }
    const result = choose(id, pointerUp);
    recentWrong = result?.kind === 'wrong' ? { id, round, at: t } : null;
  }
  const outside = e => Math.hypot(e.clientX - press.x, e.clientY - press.y) > slop;
  wheel.addEventListener('pointerdown', e => {
    if (press || e.isPrimary === false || e.button !== 0) return;
    const round = getRound(), card = cardAt(e);
    if (!round || !card) return;
    press = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, round, card, id: card.dataset.id, moved: false };
  }, true);
  root.addEventListener('pointermove', e => {
    if (press && press.pointerId === e.pointerId && (outside(e) || e.getCoalescedEvents?.().some(outside))) press.moved = true;
  }, true);
  root.addEventListener('pointerup', e => {
    if (!press || press.pointerId !== e.pointerId) return;
    const p = press, moved = p.moved || outside(e);
    press = null;
    if (!moved && p.card === cardAt(e) && p.id === p.card.dataset.id) attempt(p.card, p.round, e);
  }, true);
  root.addEventListener('pointercancel', e => {
    if (press?.pointerId === e.pointerId) press = null;
  }, true);
  root.addEventListener('blur', () => { press = null; space = null; });
  return {
    click(card, e) {
      // Compatibility click belongs to the pointer sequence already handled above.
      // Non-pointer activation (including an explicit DOM click) stays usable.
      if (e.detail || e.pointerType || e.sourceCapabilities?.firesTouchEvents) return;
      attempt(card, getRound());
    },
    keyDown(card, e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (e.repeat) return;
      const round = getRound();
      if (e.key === 'Enter') attempt(card, round);
      else space = { card, round };
    },
    keyUp(card, e) {
      if (e.key !== ' ') return;
      e.preventDefault();
      const pending = space;
      space = null;
      if (pending?.card === card) attempt(card, pending.round);
    },
    blurCard(card) { if (space?.card === card) space = null; }
  };
}

// Some browsers retarget a tap's compatibility click to the modal that just opened on pointerup.
// Ignore only that opening pointer's click. A new press or non-pointer activation works normally.
export function protectWheelZoom(zoom, root = window) {
  let openingPointer = null;
  root.addEventListener('pointerdown', () => { openingPointer = null; }, true);
  zoom.addEventListener('click', e => {
    if (openingPointer === null || !(e.detail || e.pointerType || e.sourceCapabilities?.firesTouchEvents)) return;
    if (e.pointerId > 0 && e.pointerId !== openingPointer) return;
    openingPointer = null;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  return pointerUp => { openingPointer = pointerUp?.pointerId ?? null; };
}

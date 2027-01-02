// Touch/mouse drag layer. A drag is NEVER an attempt: onTap fires only for a press that stayed within `slop` px; once the finger moved further, only onDragStart/onDrag/onDragEnd fire,
// and the click that follows the release is swallowed. A second finger is ignored. Release stops the motion (no inertia). enabled() is checked at pointerdown (teacher flag: () => !store.s.dragOff).
export const DRAG_IS_ATTEMPT = false;
export function makeDrag(el, { slop = 8, enabled = () => true, onTap, onDragStart, onDrag, onDragEnd, center } = {}) {
  let id = null, x0 = 0, y0 = 0, dragging = false, a0 = 0, lastA = 0, swallow = false;
  const ang = (x, y) => { const c = center ? center() : { x: 0, y: 0 }; return Math.atan2(y - c.y, x - c.x); };
  const down = e => {
    if (id !== null || !enabled()) return; if (e.button > 0) return;
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dragging = false; a0 = lastA = ang(x0, y0);
    if (el.setPointerCapture) { try { el.setPointerCapture(id); } catch (_) {} }
  };
  const move = e => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (!dragging) { if (Math.hypot(dx, dy) <= slop) return; dragging = true; if (onDragStart) onDragStart({ x: x0, y: y0, angle: a0 }); }
    const a = ang(e.clientX, e.clientY); let d = a - lastA; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; lastA = a;
    if (onDrag) onDrag({ dx, dy, x: e.clientX, y: e.clientY, angle: a, dAngle: d, totalAngle: ang(e.clientX, e.clientY) - a0 });
  };
  const up = (e, cancelled) => {
    if (e.pointerId !== id) return; id = null;
    if (el.releasePointerCapture) { try { el.releasePointerCapture(e.pointerId); } catch (_) {} }
    if (dragging) { dragging = false; swallow = true; setTimeout(() => { swallow = false; }, 0); if (onDragEnd) onDragEnd({ cancelled: !!cancelled, x: e.clientX, y: e.clientY }); }
    else if (!cancelled && onTap) onTap(e);
  };
  const upE = e => up(e, false), canE = e => up(e, true), click = e => { if (swallow) { e.stopPropagation(); e.preventDefault(); } };
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', upE); el.addEventListener('pointercancel', canE); el.addEventListener('click', click, true);
  return { isDragging: () => dragging, destroy() { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', upE); el.removeEventListener('pointercancel', canE); el.removeEventListener('click', click, true); } };
}
// Wheel adapter: the wheel follows the finger (rotation = pointer angle change around the centre) and stops where the finger is released.
// getAngle()/setAngle(rad) read and write the wheel rotation; onStart() should stop any running spin; the game's attempt handler is never called from here.
export function wheelDrag(el, { getCenter, getAngle, setAngle, onStart, onEnd, enabled, slop = 8, onTap } = {}) {
  let base = 0;
  return makeDrag(el, { slop, enabled, onTap, center: getCenter,
    onDragStart() { base = getAngle(); if (onStart) onStart(); },
    onDrag(p) { setAngle(base + p.totalAngle); },
    onDragEnd(r) { if (onEnd) onEnd({ angle: getAngle(), cancelled: r.cancelled }); } });
}

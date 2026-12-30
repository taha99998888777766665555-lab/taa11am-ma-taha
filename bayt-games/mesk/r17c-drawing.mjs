'use strict';
// refusal-overlay-opt2 (ISOLATED experiment per 95533316, engineering only - no final text, art or sound).
// Option 2: TWO gentle pulses within 1 second around the relevant anchor:
//   hands-full (pickup / takeFromBag / climbPickup) -> around the HAND;
//   container full (putDown 'full') -> around the target container (its box center).
// Same merge policy as the committed bindRefusal: a cooldown window in ENGINE time merges repeated
// refusals into one signal; a generation guard keeps an older show's hide from hiding a newer one.
// Pulses are anchored to WORLD coordinates and re-projected every frame, so they stay on the
// hand/container while the camera moves. No text, no sound, no assets.
function bindRefusalOpt2(world, opts) {
  const o = opts || {};
  const cooldown = o.cooldown !== undefined ? o.cooldown : 1.0;
  const now = o.now || (() => world.scheduler.now());
  const show = o.show || (() => {});
  const hide = o.hide || (() => {});
  const anchor = o.anchor || ((e) => {
    if (e && e.reason === 'full') { const f = world.furn.get(e.id); if (f && f.box) return { x: (f.box[0] + f.box[2]) / 2, y: (f.box[1] + f.box[3]) / 2, kind: 'container' }; }
    if (world.attachPoint) { const p = world.attachPoint('hand'); return { x: p[0], y: p[1], kind: 'hand' }; }
    return { x: world.teacher.state.x, y: world.teacher.state.y, kind: 'hand' };
  });
  let lastShowAt = -Infinity, refusals = 0, shown = 0, disposed = false, gen = 0;
  const off = world.on('refusal', (e) => {
    if (disposed || (o.accept && !o.accept(e))) return;
    refusals++;
    if (now() - lastShowAt < cooldown) return;
    const point = anchor(e);
    if (!point) return;
    lastShowAt = now(); shown++; const g = ++gen;
    show({ reason: e.reason, id: e.id }, point);
    if (o.duration !== undefined && o.duration !== null) world.scheduler.after(o.duration, () => { if (!disposed && g === gen) hide(); });
  });
  return { dispose: () => { disposed = true; off(); }, stats: () => ({ refusals, shown }) };
}
// Browser factory: show renders exactly TWO ring pulses inside 1 second (ring1 at t0, ring2 at t0+0.5s),
// each expanding and fading over 0.6s, following the world anchor via toScreen(anchorWorld) on every frame.
// toScreen: (wx, wy) -> {x, y} viewport px. raf/ caf injectable for tests. Returns show/hide for bindRefusalOpt2.
function makePulseShow(document, toScreen, raf, caf, visual = 'current', clock = {}) {
  // Trial-only renderer switch. Current and hidden controls keep the exact pulse clock and anchor.
  if (!['current', 'C', 'hidden'].includes(visual)) throw new RangeError('unknown ring condition');
  /* 13:59 fix: default driver is chained setTimeout(40ms), matching the engine harness cadence; rAF never
     fires in the headless evidence environment, which froze pulses at their creation position
     (pm_R3_opt2_shirt_1358/1359 kept). Inject raf/caf to use real rAF in production. */
  // R11 candidate (timing only; ring design byte-identical): follow driver = rAF-first with a
  // 45ms watchdog. In rAF-alive environments each follow write runs in the same rendered frame,
  // after the engine's own rAF tick (registered at page load), so the ring re-projects from the
  // same frame's camera - the 40ms setTimeout chain that caused up to 9.06px on-screen lag in
  // R10 (pm_R10_xy_1651) is removed. In rAF-dead environments the watchdog keeps the documented
  // ~40ms cadence: no freeze (R3 1358/1359 lesson) and no worse than the committed driver.
  const rafAvail = typeof requestAnimationFrame === 'function' && typeof cancelAnimationFrame === 'function';
  const rafFn = raf || (rafAvail
    ? ((f) => { const h = { done: false }; h.r = requestAnimationFrame((t) => { if (h.done) return; h.done = true; clearTimeout(h.t); window.__opt2drvRaf = (window.__opt2drvRaf || 0) + 1; f(t); }); h.t = setTimeout(() => { if (h.done) return; h.done = true; cancelAnimationFrame(h.r); window.__opt2drvTo = (window.__opt2drvTo || 0) + 1; f(performance.now()); }, 45); return h; })
    : ((f) => setTimeout(f, 40)));
  const cafFn = caf || (rafAvail ? ((h) => { h.done = true; cancelAnimationFrame(h.r); clearTimeout(h.t); }) : ((h) => clearTimeout(h)));
  const defer = clock.setTimeout || ((f, delay) => setTimeout(f, delay));
  const cancel = clock.clearTimeout || (handle => clearTimeout(handle));
  let live = [];
  const clean = r => {
    if (r.dead) return;
    r.dead = true;
    r.timers.forEach(cancel);
    if (r.handle != null) cafFn(r.handle);
    r.el.remove();
    live = live.filter(v => v !== r);
  };
  const kill = () => { live.slice().forEach(clean); };
  const show = (sig, anchor) => {
    kill();
    for (let k = 0; k < 2; k++) {
      const el = document.createElement('div');
      el.className = 'opt2Pulse'; el.dataset.reason = sig.reason; el.dataset.item = sig.id || ''; el.dataset.anchor = anchor.kind;
      el.style.cssText = 'position:fixed;width:56px;height:56px;border:4px solid rgba(90,90,90,0.85);border-radius:50%;' +
        'pointer-events:none;z-index:99;opacity:0;transform:translate(-50%,-50%) scale(0.55);' +
        'transition:transform 0.6s ease-out,opacity 0.6s ease-out;';
      if (visual === 'C') {
        // Keep the outer footprint and center, as in the reference composite.
        el.style.borderColor = '#85efff';
        el.style.boxShadow = 'inset 0 0 0 4px rgba(20,21,24,0.92156862745)';
      } else if (visual === 'hidden') {
        el.style.visibility = 'hidden';
      }
      document.body.appendChild(el);
      const ring = { el, dead: false, handle: null, timers: [] };
      live.push(ring);
      ring.timers.push(defer(() => { if (ring.dead) return; el.style.opacity = '0.85'; el.style.transform = 'translate(-50%,-50%) scale(1.35)'; }, 40 + k * 500));
      ring.timers.push(defer(() => { if (ring.dead) return; el.style.opacity = '0'; }, 40 + k * 500 + 420));
      ring.timers.push(defer(() => clean(ring), 40 + k * 500 + 640));
      const follow = () => { if (ring.dead) return; const p = toScreen(anchor.x, anchor.y, anchor); if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) { kill(); return; } el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; ring.handle = rafFn(follow); };
      follow();
    }
  };
  const hide = () => kill();
  return { show, hide };
}
// Integration entry: opt-in only; listen for a genuine settled pickup rejection.
// No engine mutation, no simulated event, and no DOM work in the default path.
function installR17C({enabled = false, world, document, toScreen, resolveAnchor, raf, caf, clock} = {}) {
  let disposed = false;
  if (!enabled) return {enabled: false, dispose() {}};
  if (typeof resolveAnchor !== 'function') throw new TypeError('Trial C requires a rendered grip resolver');
  const drawing = makePulseShow(document, (_x, _y, anchor) => toScreen(anchor), raf, caf, 'C', clock);
  const bound = bindRefusalOpt2(world, {
    anchor: resolveAnchor,
    show: (sig, anchor) => drawing.show(sig, anchor),
    hide: () => drawing.hide(),
    accept: e => e?.reason === 'hands-full' && typeof e.id === 'string' && e.id.length > 0 &&
      (e.source == null || e.source === 'pickup')
  });
  // A room switch invalidates the old world anchor. The owner must invoke dispose
  // on world/view teardown, including when the opt-in mode is switched off.
  const offRoom = world.on('room', drawing.hide);
  return {
    enabled: true,
    dispose() {
      if (disposed) return;
      disposed = true;
      bound.dispose(); offRoom(); drawing.hide();
    }
  };
}
export { installR17C, makePulseShow };

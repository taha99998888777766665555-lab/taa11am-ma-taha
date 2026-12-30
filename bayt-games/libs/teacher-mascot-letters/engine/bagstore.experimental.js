// bagstore.experimental.js — EXPERIMENTAL (owner directive 2026-12-03 19:10, item 6):
// persist the mascot's backpack contents in the PRODUCT state store (src/core/core.js `store`,
// localStorage-backed) so the bag survives room navigation and teacher change.
// This module is standalone: it modifies NO frozen file and is inert until the app wires it in
// (integration point is app-side). Engine instance state (mascot._bagContents) stays the
// runtime source of truth; the store holds serializable descriptors only.
//
// Descriptor per stashed item: { item, dx, dy, scale, fit, w, h, img }.
// Elements are DOM nodes and cannot be persisted; opts.makeEl(desc) rebuilds one element
// (hidden) for a descriptor on restore. The app owns makeEl because only the app knows
// how an item element is constructed (asset, size, rotation wrapper).
//
// Usage (app-side, after creating each mascot instance):
//   import { attachBagStore } from './engine/bagstore.experimental.js';
//   const bag = attachBagStore(mascot, store, { makeEl: desc => /* build + return hidden el */ null });
//   bag.restore();   // no-op when the store has no bag or the mascot already has contents
export function attachBagStore(mascot, store, opts = {}) {
  const KEY = 'mascotBag', CKEY = 'mascotCarried';
  const read = () => { const b = store.s && store.s[KEY]; return Array.isArray(b) ? b : []; };
  const write = () => {
    if (!store.s) return;
    store.s[KEY] = (mascot._bagContents || []).map(e => {
      const el = e.el || {};
      return { item: e.item != null ? e.item : null, dx: e.dx || 0, dy: e.dy || 0, scale: e.scale != null ? e.scale : null, fit: !!e.fit,
               w: el.offsetWidth || 0, h: el.offsetHeight || 0, img: (el.style && el.style.backgroundImage) || '' };
    });
    // Same write, same update cycle: the carried item (if any) is stored next to the bag, so an item is always in exactly one place (bag XOR hand) in the saved record.
    const c = mascot._carried;
    if (c && c.el) { const el = c.el; store.s[CKEY] = { item: c.item != null ? c.item : null, dx: c.dx || 0, dy: c.dy || 0, scale: c.scale != null ? c.scale : null, fit: !!c.fit, w: el.offsetWidth || 0, h: el.offsetHeight || 0, img: (el.style && el.style.backgroundImage) || '' }; }
    else delete store.s[CKEY];
    try { store.save(); } catch (e) {}
  };
  const on = (ev, fn) => mascot.on && mascot.on(ev, fn);
  on('stashed', write);
  on('takenOut', write);
  on('carry', write);
  on('drop', write);
  on('grab', write);        // pickUp hands the item over without a 'carry' event
  on('motionend', write);   // settled state after pickUp / takeOut / stash, including aborted ones
  return {
    // Rebuild stashed elements from descriptors and put them into the (empty) bag.
    // Never overwrites a live bag; never duplicates what is already there.
    restore() {
      const live = mascot._bagContents || (mascot._bagContents = []);
      if (live.length) return { restored: 0, carried: false, skipped: 'bag not empty' };
      const descs = read(); let n = 0;
      for (const d of descs) {
        const el = opts.makeEl && opts.makeEl(d);
        if (!el) continue;
        el.style.display = 'none';
        live.push({ el, item: d.item, dx: d.dx, dy: d.dy, scale: d.scale, fit: d.fit });
        n++;
      }
      // A carried item (saved at reload time) comes back into the hand. Never when the mascot already carries something, never when the same item is already in the bag.
      let carried = false; const cd = store.s && store.s[CKEY];
      if (cd && !mascot._carried && opts.makeEl && !live.some(e => e.item != null && e.item === cd.item)) {
        const el = opts.makeEl(cd); if (el) { mascot.carry(el, { item: cd.item, dx: cd.dx, dy: cd.dy, scale: cd.scale != null ? cd.scale : undefined, fit: cd.fit }); carried = true; }
      }
      return { restored: n, carried };
    },
    flush: write,
    clear() { if (store.s) { delete store.s[KEY]; delete store.s[CKEY]; try { store.save(); } catch (e) {} } },
  };
}

// bagstore_mount.experimental.js — EXPERIMENTAL (owner directive 2026-12-03 19:10 item 6; wiring proposal 2026-12-03 PM).
// App-side mounting helper: attaches the bag store to a freshly created mascot and restores
// any persisted contents. Call it EVERY time the app creates a mascot instance:
//   - after room navigation rebuilds the stage,
//   - after a teacher change creates a new character,
//   - after a page reload.
// Production wiring passes the REAL app store (src/core/core.js `store`, localStorage key
// bhl.demo.v1). Nothing here modifies a frozen file; this module is inert until imported.
import { attachBagStore } from './bagstore.experimental.js';

// Default element factory for items that are plain CSS-background divs (the shape the
// engine persists: desc.img is the element's style.backgroundImage at stash time).
// Rooms whose items carry behaviour (handlers, state, animation) MUST supply their own
// makeEl that rebuilds the full element from desc.item; treat this default as visuals-only.
export function defaultMakeEl(stage) {
  return desc => {
    if (!desc || !desc.img) return null;
    const e = document.createElement('div');
    e.className = 'item';
    e.style.cssText = `position:absolute;left:0;top:0;width:${desc.w || 0}px;height:${desc.h || 0}px;display:none`;
    e.style.backgroundImage = desc.img;
    e.style.backgroundSize = 'contain';
    e.style.backgroundRepeat = 'no-repeat';
    e.style.backgroundPosition = 'center';
    stage.appendChild(e);
    return e;
  };
}

// mountBagStore(mascot, store, {stage, makeEl}) -> { restore(), flush(), clear(), restored }
// Restores at most once per mascot instance (attachBagStore.restore never overwrites a live bag).
export function mountBagStore(mascot, store, opts = {}) {
  const makeEl = opts.makeEl || defaultMakeEl(opts.stage || mascot.container);
  const bag = attachBagStore(mascot, store, { makeEl });
  const r = bag.restore();
  return Object.assign(bag, { restored: r.restored });
}

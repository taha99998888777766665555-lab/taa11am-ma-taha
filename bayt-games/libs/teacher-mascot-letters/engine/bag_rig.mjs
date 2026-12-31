// bag_rig.mjs — bag rig for Mesk: hinges, occlusion masks, collision, drop states,
// one-hand carry, interior slots and interaction frames — all from measured data.
//
// The numbers come from data/bag_geometry.v1.json, produced by tools/bag_measure.py,
// tools/bag_segment.py and tools/bag_rig_data.py from the delivered art only. Nothing
// here redraws the bag or the character: every frame this module names already exists
// in assets/batch01 (checked by validate()).
//
// Pure ES module: no DOM, no clock, no globals. The page or the world engine owns drawing.
//
//   import { createBagRig } from '../libs/teacher-mascot-letters/engine/bag_rig.mjs';
//   const rig = createBagRig(await (await fetch('.../bag_geometry.v1.json')).json(), { height: 260 });
//   rig.frameFor('open')                 -> 'b1_bag_open'
//   rig.mask('mouth').svgPath            -> path string for <clipPath>
//   rig.dropAt({ x, y })                 -> { state: 'over' | 'inside' | 'reject', ... }
//   rig.interaction('put_in')            -> { frames: [...], ms: [...] }

export const BAG_STATES = ['closed', 'open', 'onBack'];

// Frame the rig draws for each logical bag state. All five exist in manifest.batch01.json.
const STATE_FRAMES = {
  closed: 'b1_bag_close',
  open: 'b1_bag_open',
  openFront: 'b1_bag_open_front',
  openBack: 'b1_bag_open_back',
  onBack: 'b1_bag_on_back',
};

const inBox = (x, y, b) => b && x >= b[0] && y >= b[1] && x <= b[2] && y <= b[3];

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Row spans -> a closed staircase path. Exact to the measured pixel rows (no smoothing,
// so a mask never eats a pixel the art actually shows).
function spansToPath(spans, k = 1) {
  if (!spans || !spans.length) return '';
  const p = (x, y) => `${(x * k).toFixed(2)} ${(y * k).toFixed(2)}`;
  let d = `M ${p(spans[0][1], spans[0][0])}`;
  for (const s of spans) d += ` L ${p(s[2], s[0])}`;
  for (let i = spans.length - 1; i >= 0; i--) d += ` L ${p(spans[i][1], spans[i][0])}`;
  return d + ' Z';
}

export function createBagRig(geo, opts = {}) {
  if (!geo || geo.schema !== 'mesk_bag_geometry_v1') throw new Error('bag_rig: wrong geometry schema');
  const height = opts.height || 260;                    // teacher height in scene px
  const artH = opts.artHeight || 747;                   // frame height the manifest anchors use
  const k = opts.scale != null ? opts.scale : height / artH;

  const anchors = (geo.anchors_from_manifest) || {};
  const anchorOf = (frame) => {
    const a = geo.frames[frame] && geo.frames[frame].registeredAnchorFrame;
    return a ? { x: a[0], y: a[1] } : { x: 0, y: 0 };
  };

  const state = { bag: 'closed', items: [], carried: null };

  function frameFor(bagState) {
    return STATE_FRAMES[bagState] || STATE_FRAMES[bagState === true ? 'open' : 'closed'];
  }

  // Placement of a frame relative to the teacher's feet point (scene px).
  function place(bagState, feet = { x: 0, y: 0 }) {
    const frame = frameFor(bagState);
    const f = geo.frames[frame];
    const a = anchorOf(frame);
    return {
      frame,
      scale: k,
      left: feet.x - a.x * k,
      top: feet.y - a.y * k,
      width: f.w * k,
      height: f.h * k,
      anchor: a,
    };
  }

  // ---- hinges / pivots -------------------------------------------------------
  function hinge(name) {
    const h = (geo.hinges || {})[name];
    if (!h) return null;
    return {
      name,
      frame: h.frame,
      line: h.line,                       // [x0, y, x1, y] in frame px
      pivot: h.pivot,                     // centre of the fold line, frame px
      pivotRelFeet: h.pivotRelFeet || null, // manifest convention: x right, y up = negative
      role: h.role || '',
    };
  }

  // Where a point sits relative to the zip line: 'above' is still in the hand,
  // 'below' is inside the bag. The line is the mouth's top edge (measured).
  function zipSide(pt) {
    const z = geo.zipLine;
    if (!z) return 'unknown';
    if (!inBox(pt.x, pt.y, geo.mouth.bbox)) return 'outside';
    return pt.y >= z.line[1] ? 'inside' : 'above';
  }

  // ---- occlusion masks -------------------------------------------------------
  // 'mouth'  : the cavity polygon; clip anything that must not spill over the bag edges.
  // 'shell'  : the bag silhouette with the cavity cut out (evenodd); forces the front
  //            shell to occlude whatever is behind it even where the image alpha is soft.
  function mask(which) {
    if (which === 'mouth') {
      return {
        kind: 'mouth',
        spans: geo.mouth.rowSpans,
        polygon: geo.mouth.polygon,
        svgPath: spansToPath(geo.mouth.rowSpans),
        fillRule: 'nonzero',
        bbox: geo.mouth.bbox,
      };
    }
    const sil = geo.bagSilhouette[geo.bagSilhouette.b1_bag_open_front ? 'b1_bag_open_front' : 'b1_bag_open'];
    return {
      kind: 'shell',
      spans: sil.rowSpans,
      polygon: sil.polygon,
      svgPath: spansToPath(sil.rowSpans) + ' ' + spansToPath(geo.mouth.rowSpans),
      fillRule: 'evenodd',
      bbox: sil.bagBox,
    };
  }

  // Is this frame-px point hidden behind the bag's front shell?
  function occludes(pt) {
    const sil = geo.bagSilhouette.b1_bag_open_front || geo.bagSilhouette.b1_bag_open;
    if (!inBox(pt.x, pt.y, sil.bagBox)) return false;
    if (pointInPoly(pt.x, pt.y, geo.mouth.polygon)) return false; // visible through the mouth
    const rows = sil.rowSpans;
    const row = rows.find((s) => s[0] === Math.round(pt.y));
    if (!row) return false;
    return pt.x >= row[1] && pt.x <= row[2];
  }

  // Painting order per state: what is behind the item, what is in front of it.
  function layers(bagState) {
    if (bagState === 'closed') return ['shell:closed'];
    if (bagState === 'onBack') return ['shell:onBack'];
    return ['lining:open_back', 'items', 'shell:open_front'];
  }

  // ---- collision -------------------------------------------------------------
  function collision(bagState) {
    const c = geo.collisionMeasured || {};
    const pick = { closed: 'closed', open: 'open', onBack: 'onBack' }[bagState] || 'closed';
    return {
      body: (c[pick] || {}).box || null,
      mouth: (c.mouth || {}).box || null,
      straps: bagState === 'onBack' ? (geo.straps || {}).band || null : null,
      sweep: (c.sweep || {}).box || null,
      frame: (c[pick] || {}).frame || null,
    };
  }

  // ---- drag and drop: the three states ---------------------------------------
  // over   : the pointer is above the mouth (the bag shows its open state and accepts)
  // inside : the pointer crossed the zip line inside the mouth (the drop lands in a slot)
  // reject : anywhere else (the item returns to where the drag began)
  const HOVER_PAD = (geo.dropStates && geo.dropStates.over && geo.dropStates.over.hoverPadPx) || 24;
  const grow = (b, p) => [b[0] - p, b[1] - p, b[2] + p, b[3] + p];

  function dropAt(pt, itemsInBag = state.items.length) {
    const c = collision('open');
    const halo = grow(c.mouth, HOVER_PAD);
    if (!inBox(pt.x, pt.y, halo)) return { state: 'reject', reason: 'outside-halo' };
    if (!inBox(pt.x, pt.y, c.mouth) || !pointInPoly(pt.x, pt.y, geo.mouth.polygon) || pt.y < geo.zipLine.line[1]) {
      return { state: 'over', reason: 'over-the-bag', accepts: true };
    }
    const slots = geo.interiorSlots.slots;
    let best = null;
    slots.forEach((s, i) => {
      const cx = (s.rect[0] + s.rect[2]) / 2, cy = (s.rect[1] + s.rect[3]) / 2;
      const d = Math.hypot(pt.x - cx, pt.y - cy);
      if (!best || d < best.d) best = { i, d, slot: s.rect };
    });
    return {
      state: 'inside',
      reason: 'below-zip-line',
      slot: best ? best.slot : null,
      slotIndex: best ? best.i : -1,
      overflow: itemsInBag >= slots.length,
    };
  }

  function slots() {
    return geo.interiorSlots.slots.map((s, i) => ({ index: i, rect: s.rect, coverage: s.coverage }));
  }

  // Interior view: the same slots, magnified for a panel that shows what is inside.
  function interior({ zoom = 2, origin = { x: 0, y: 0 } } = {}) {
    const b = geo.mouth.bbox;
    const z = zoom;
    return {
      source: { frame: 'b1_bag_open_front', bbox: b },
      panel: { width: (b[2] - b[0]) * z, height: (b[3] - b[1]) * z },
      origin,
      slots: slots().map((s) => ({
        index: s.index,
        x: (s.rect[0] - b[0]) * z,
        y: (s.rect[1] - b[1]) * z,
        w: (s.rect[2] - s.rect[0]) * z,
        h: (s.rect[3] - s.rect[1]) * z,
      })),
      capacity: slots().length,
    };
  }

  // ---- one-hand carry --------------------------------------------------------
  // The delivered art has one bag-open frame and it is held with BOTH hands (one on the
  // rim, one on the body). There is no frame of "carrying an item while the bag is open
  // in front". So the rule the engine can honour with existing art:
  //   * carrying one item + bag in use  -> bag on the back (b1_bag_on_back), item in the
  //     free hand (b1_carry_idle hold anchor), which is exactly the one-hand carry state;
  //   * to reach in, the bag comes forward (b1_bag_open) and the carrying hand is empty
  //     for that moment: the interaction sequence handles the transfer.
  function oneHandCarry() {
    return {
      allowed: true,
      state: 'onBack',
      bagFrame: 'b1_bag_on_back',
      handFrame: 'b1_carry_idle',
      handAnchor: (anchors.b1_carry_idle || {}).hold || null,
      canOpenWhileCarrying: false,
      reason: 'the open frame is drawn with both hands on the bag; opening while the same hand holds an item is not drawn',
      transfer: 'reach_in -> put_in / take_out; the item leaves the hand at the mouth (zip line)',
      maxCarry: 1,
      socket: 'hand',
    };
  }

  // ---- interaction frames ----------------------------------------------------
  function interaction(name) {
    const seq = (geo.interaction || {})[name];
    if (!seq) return null;
    return {
      name,
      frames: seq.frames.slice(),
      ms: seq.ms.slice(),
      durationMs: seq.ms[seq.ms.length - 1],
      note: seq.note,
      timingsAreTestValues: !!(geo.interaction || {}).timingsAreTestValues,
    };
  }

  // ---- self-check (used by the lab test) -------------------------------------
  // Every claim this module makes about the art is checked here, so a broken
  // registration fails a test instead of shipping.
  function validate() {
    const out = [];
    const add = (id, ok, detail) => out.push({ id, ok: !!ok, detail });
    const box = (b) => b && b[2] > b[0] && b[3] > b[1];
    const avail = new Set(geo.framesAvailable || Object.keys(geo.frames || {}));

    for (const st of BAG_STATES) {
      const f = frameFor(st);
      add('frame-exists:' + st, !!geo.frames[f], f);
      add('body-box:' + st, box(collision(st).body), JSON.stringify(collision(st).body));
    }
    const h = hinge('rim');
    add('hinge-rim', !!h && box([h.line[0], h.line[1], h.line[2], h.line[3] + 1]), h && JSON.stringify(h.line));
    add('hinge-strap-tip', !!hinge('strapTip'), hinge('strapTip') && JSON.stringify(hinge('strapTip').pivot));
    add('hinge-shoulder', !!hinge('shoulder'), hinge('shoulder') && JSON.stringify(hinge('shoulder').line));

    const m = geo.mouth.bbox;
    add('mouth-inside-body', m[0] >= collision('open').body[0] && m[2] <= collision('open').body[2] &&
      m[1] >= collision('open').body[1] && m[3] <= collision('open').body[3], JSON.stringify(m));
    add('zip-line-at-mouth-top', geo.zipLine.line[1] === m[1], String(geo.zipLine.line[1]));
    add('mask-mouth-path', mask('mouth').svgPath.startsWith('M ') && mask('mouth').svgPath.endsWith('Z'), '');
    add('mask-shell-evenodd', mask('shell').fillRule === 'evenodd', '');

    const sl = slots();
    add('slots-count', sl.length >= 1, String(sl.length));
    add('slots-inside-mouth', sl.every((s) => s.rect[0] >= m[0] && s.rect[2] <= m[2] && s.rect[1] >= m[1] && s.rect[3] <= m[3]), '');

    // drop states: one point per state, taken from the measured geometry
    const cx = (m[0] + m[2]) / 2;
    add('drop-over', dropAt({ x: cx, y: m[1] - HOVER_PAD / 2 }).state === 'over', '');
    add('drop-inside', dropAt({ x: cx, y: (geo.zipLine.line[1] + m[3]) / 2 }).state === 'inside', '');
    add('drop-reject', dropAt({ x: m[0] - 3 * HOVER_PAD, y: m[1] - 3 * HOVER_PAD }).state === 'reject', '');

    const oh = oneHandCarry();
    add('one-hand-carry-frame', avail.has(oh.bagFrame) && avail.has(oh.handFrame), oh.bagFrame + '/' + oh.handFrame);
    add('one-hand-carry-anchor', !!oh.handAnchor, JSON.stringify(oh.handAnchor));

    for (const n of ['reach_in', 'put_in', 'take_out']) {
      const s = interaction(n);
      add('interaction:' + n, !!s && s.frames.every((f) => avail.has(f)), s && s.frames.join(' > '));
    }
    add('occluder-order', layers('open').join('|') === 'lining:open_back|items|shell:open_front', layers('open').join('|'));
    const sil = geo.bagSilhouette.b1_bag_open_front;
    const probeRow = sil.rowSpans.find((r) => r[0] === m[3] + 40 && r[2] - r[1] > 60);
    const shellPt = probeRow ? { x: probeRow[2] - 6, y: probeRow[0] } : null;
    add('occludes-shell', !!shellPt && occludes(shellPt) === true, JSON.stringify(shellPt));
    add('mouth-visible', occludes({ x: cx, y: (m[1] + m[3]) / 2 }) === false, '');
    return out;
  }

  return {
    geometry: geo,
    scale: k,
    state,
    setState(s) { if (!BAG_STATES.includes(s)) throw new Error('bag_rig: unknown state ' + s); state.bag = s; return state.bag; },
    frameFor,
    place,
    hinge,
    hinges: () => Object.keys(geo.hinges || {}).filter((n) => geo.hinges[n] && geo.hinges[n].pivot),
    zipSide,
    mask,
    occludes,
    layers,
    collision,
    dropAt,
    slots,
    interior,
    oneHandCarry,
    interaction,
    interactions: () => Object.keys(geo.interaction || {}).filter((n) => geo.interaction[n] && geo.interaction[n].frames),
    validate,
  };
}

export default createBagRig;

/* EXPERIMENTAL layered shirt+backpack teacher path (right-facing). Separate from engine/mascot.js (the old full-body frame system stays as fallback). Not approved, not merged to main.
   Layers (bottom to top): base (torso+pack+legs, no arms) < item < forearm < upper sleeve < hand. Two-bone rig, rigid pieces only (rotate + translate, never scaled or stretched).
   Canvas = wr3 520x724. Rig constants: shoulder S, elbow E0, grip G0 (build/rig_anchors.json, build/cw_hand_geometry.py). Hand shapes switch with a hard cut (no crossfade).
   Host API: new LayeredTeacher(stageEl, {base:'assets/layered_exp/', k:0.95, footX, footY}); m.advance(dt) (manual clock) or m.start() (rAF);
   m.pickUpFrom(itemEl, rectClient) / m.depositOn({clientX, surfaceClientY}) take HOST PAGE client coordinates and convert to scene coordinates (no fixed table coordinates). */
(function (g) {
  const S = { x: 233, y: 272 }, E0 = { x: 272, y: 330 }, G0 = { x: 310.9, y: 277.1 };
  const L1 = Math.hypot(E0.x - S.x, E0.y - S.y), L2 = Math.hypot(G0.x - E0.x, G0.y - E0.y);   // 69.9, 65.7
  const C0 = { x: 335, y: 268 };           // grip centre on the fist (canvas, rest pose); item top-left sits at C - (7,10) (grip option A, Taha review pending)
  const GRIP_OFF = { x: 7, y: 10 };
  const FARS = { x: 244, y: 270 }, FARHIDE = { x: 262, y: 300 };   // far shoulder (assumed, behind the torso) and the hidden start point of the far palm
  const VCAP = 360, MINFWD = 40;          // px/s cap for the grip centre; fist must stay at least 40 px in front of the shoulder (not through the body)
  const FOOT = { x: 287, y: 641.7 };
  const ease = p => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
  const cross0 = (() => { const a = { x: G0.x - S.x, y: G0.y - S.y }, b = { x: E0.x - S.x, y: E0.y - S.y }; return Math.sign(a.x * b.y - a.y * b.x); })();
  // two-bone IK for the grip point G (canvas). Returns {th1, th2, E, reachable, dist, maxReach}. Elbow stays on the rest-pose side of the line S-G.
  function ik(G) {
    let dx = G.x - S.x, dy = G.y - S.y, d = Math.hypot(dx, dy), maxR = L1 + L2 - 0.5, minR = Math.abs(L1 - L2) + 0.5, reachable = d <= maxR && d >= minR;
    const dd = Math.min(maxR, Math.max(minR, d)), base = Math.atan2(dy, dx), cs = (L1 * L1 + dd * dd - L2 * L2) / (2 * L1 * dd), a = Math.acos(Math.max(-1, Math.min(1, cs)));
    const mk = s => { const t = base + s * a; return { x: S.x + L1 * Math.cos(t), y: S.y + L1 * Math.sin(t) }; };
    const cand = [mk(1), mk(-1)], cr = E => { const v = { x: Math.cos(base), y: Math.sin(base) }, w = { x: E.x - S.x, y: E.y - S.y }; return Math.sign(v.x * w.y - v.y * w.x); };
    const E = cr(cand[0]) === cross0 ? cand[0] : cand[1], Gc = { x: S.x + dd * Math.cos(base), y: S.y + dd * Math.sin(base) };
    return { th1: wrap(ang(S, E) - ang(S, E0)), th2: wrap(ang(E, Gc) - ang(E0, G0)), E, reachable, dist: d, maxReach: maxR };
  }
  class LayeredTeacher {
    constructor(stage, o = {}) {
      this.stage = stage; this.dir = o.base || 'assets/layered_exp/'; this.k = o.k || 0.95; this.foot = { x: o.footX || 400, y: o.footY || 740 };
      const c = this.box = document.createElement('div'); c.style.cssText = 'position:absolute;width:520px;height:724px;transform-origin:0 0;pointer-events:none;user-select:none';
      const mk = (name, z) => { const i = document.createElement('img'); i.draggable = false; i.alt = ''; i.src = this.dir + name; i.style.cssText = `position:absolute;left:0;top:0;width:520px;height:724px;z-index:${z};transform-origin:${S.x}px ${S.y}px`; c.appendChild(i); return i; };
      this.baseEl = mk('base_closed.png', 0); this.baseOpen = mk('base_open.png', 0); this.baseOpen.style.display = 'none';
      this.fore = mk('forearm.png', 2); this.fore.style.transformOrigin = `${E0.x}px ${E0.y}px`; this.upper = mk('upper.png', 3);
      this.C0N = o.gripC0 || C0; this.C0P = o.gripPinch || this.C0N; this.smallOff = o.smallOff || null; this.carryC = o.carryC || null; this.holdKind = 'normal'; this.hN = mk(o.handNormal || 'hand_normal.png', 4); this.hO = mk(o.handOpen || 'hand_open.png', 4); this.hP = mk(o.handPinch || o.handNormal || 'hand_normal.png', 4); this.hP.style.display = 'none'; this.gripOff = o.gripOff || { x: 1.9, y: 30.1 }; this.hG = o.handGrip ? mk(o.handGrip, 4) : null; if (this.hG) this.hG.style.display = 'none';
      if (o.farArm) { const f = this.far = document.createElement('img'); f.draggable = false; f.alt = ''; f.src = this.dir + o.farArm.src; f.style.cssText = `position:absolute;z-index:-1;display:none;transform-origin:${o.farArm.palm[0]}px ${o.farArm.palm[1]}px`; c.appendChild(f); this.farCfg = o.farArm; this.farMode = 'none'; this.farPos = null; } this.hN.style.transformOrigin = this.hO.style.transformOrigin = this.hP.style.transformOrigin = `${E0.x}px ${E0.y}px`; if (this.hG) this.hG.style.transformOrigin = `${E0.x}px ${E0.y}px`; this.hO.style.display = 'none';
      this.hand = 'normal'; this.item = null; this.itemMode = 'none'; this.q = []; this.t = 0; this.log = []; this.clock = 0; this._epoch = 0; this.joint = ik(G0); this.setPosition(this.foot.x, this.foot.y); stage.appendChild(c); this._apply(this.joint); this._run = false;
    }
    setPosition(x, y) { this.foot = { x, y }; this.box.style.left = (x - FOOT.x * this.k) + 'px'; this.box.style.top = (y - FOOT.y * this.k) + 'px'; this.box.style.transform = `scale(${this.k})`; }
    // host client px -> canvas coords of this teacher
    toScene(cx, cy) { const r = this.box.getBoundingClientRect(); return { x: (cx - r.left) / this.k, y: (cy - r.top) / this.k }; }
    setHand(kind) { this.hand = kind; this.hN.style.display = kind === 'normal' ? '' : 'none'; this.hO.style.display = kind === 'open' ? '' : 'none'; this.hP.style.display = kind === 'pinch' ? '' : 'none'; if (this.hG) this.hG.style.display = kind === 'grip' ? '' : 'none'; }
    setBag(open) { this.baseEl.style.display = open ? 'none' : ''; this.baseOpen.style.display = open ? '' : 'none'; }
    _apply(j) {
      this.joint = j; this.upper.style.transform = `rotate(${j.th1}rad)`;
      const t = `translate(${j.E.x - E0.x}px,${j.E.y - E0.y}px) rotate(${j.th2}rad)`; this.fore.style.transform = t; this.hN.style.transform = t; this.hO.style.transform = t; this.hP.style.transform = t; if (this.hG) this.hG.style.transform = t;
      const Cw = this.gripCentre(j); this.C = Cw;
      if (this.item && this.itemMode === 'held') { const O = this.off(this.item.offsetWidth, this.item.offsetHeight); this.item.style.left = (Cw.x - O.x) + 'px'; this.item.style.top = (Cw.y - O.y) + 'px'; if (this.holdKind === 'two' && this.farMode === 'follow') this._farTo(Cw.x - O.x + 12, Cw.y - O.y + this.item.offsetHeight / 2); }   // far palm on the left edge middle: item between the two palms
    }
    get C0() { return this.holdKind === 'pinch' ? this.C0P : this.C0N; }
    // item top-left offset from the grip point: fist = under the fist (option A, geometric only); pinch = item centred on the thumb-index gap, along its length
    off(w, h) { if (this.holdKind === 'pinch') return { x: Math.min(14, w / 2), y: h / 2 }; if (this.holdKind === 'two') return { x: Math.max(12, w - 12), y: h / 2 };   // two-hand carry: near palm on the item's right edge, item centred between the two palms (owner directive 2026-12-02, was near the wrist)
      if (this.hG && this.holdKind === 'normal' && w <= 40 && h <= 40) return this.gripOff; if (this.smallOff && w <= 40 && h <= 40) return this.smallOff; return GRIP_OFF; }
    // far (left) arm, one rigid layer BEHIND the torso (z -1): palm centre at (x,y), angle fixed at the art angle (-39 deg)
    _farTo(x, y) { const f = this.far, c = this.farCfg; this.farPos = { x, y }; f.style.display = ''; f.style.left = (x - c.palm[0]) + 'px'; f.style.top = (y - c.palm[1]) + 'px'; }
    farDistOK(x, y) { return Math.hypot(x - FARS.x, y - FARS.y) <= L1 + 84 - 15; }
    async farIn(o = {}) { const el = this.item, t = { x: parseFloat(el.style.left) + 12, y: parseFloat(el.style.top) + el.offsetHeight / 2 }, from = FARHIDE, d = Math.hypot(t.x - from.x, t.y - from.y); this.farMode = 'moving'; await this._step(Math.max(o.dur || 0.35, d / 300), q => { const e = ease(q); this._farTo(from.x + (t.x - from.x) * e, from.y + (t.y - from.y) * e); }); this.farMode = 'follow'; }   // far palm to the left edge middle
    async farOut(o = {}) { const from = this.farPos, to = FARHIDE, d = Math.hypot(to.x - from.x, to.y - from.y); this.farMode = 'moving'; await this._step(Math.max(o.dur || 0.35, d / 300), q => { const e = ease(q); this._farTo(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e); }); this.far.style.display = 'none'; this.farMode = 'none'; }
    gripCentre(j) { const v = rot({ x: this.C0.x - E0.x, y: this.C0.y - E0.y }, j.th2); return { x: j.E.x + v.x, y: j.E.y + v.y }; }
    // item element is placed inside the teacher box (canvas px). Host gives its size via offsetWidth/offsetHeight (never scaled by the rig).
    _putItem(el, x, y) { if (el.parentNode !== this.box) this.box.appendChild(el); el.style.position = 'absolute'; el.style.zIndex = 5; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.transform = ''; }   // fp5: free/placed above the arm layers (was z1: forearm swept over and hid the item)
    // ---- clock
    advance(dt) { this.clock += dt; let left = dt; while (this.q.length && left >= 0) { const s = this.q[0]; if (s.t0 === undefined) { s.t0 = this.clock - left; s.start && s.start(); } const p = Math.min(1, (this.clock - s.t0) / s.dur); s.upd && s.upd(p); if (p >= 1) { this.q.shift(); s.end && s.end(); s.resolve && s.resolve(); left = 0; } else break; } this._rec(); }
    start() { if (this._run) return; this._run = true; let l = performance.now(); const f = n => { if (!this._run) return; this.advance(Math.min(0.05, (n - l) / 1000)); l = n; requestAnimationFrame(f); }; requestAnimationFrame(f); }
    get busy() { return this.q.length > 0; }
    _step(dur, upd, start, end) { return new Promise(res => this.q.push({ dur: Math.max(1e-3, dur), upd, start, end, resolve: res })); }
    wait(s) { return this._step(s); }
    _rec() { const j = this.joint, it = this.item; this.log.push({ t: +this.clock.toFixed(4), th1: j.th1, th2: j.th2, Ex: j.E.x, Ey: j.E.y, hand: this.hand, mode: this.itemMode, id: it ? (it._lid || (it._lid = ++LayeredTeacher._n)) : null, ix: it ? parseFloat(it.style.left) : null, iy: it ? parseFloat(it.style.top) : null, iw: it ? it.offsetWidth : null, ih: it ? it.offsetHeight : null }); }
    // ---- motions. Joint-space interpolation to the IK solution, so the elbow never flips.
    // solve joints for a grip-CENTRE target (canvas). Pure, no motion.
    solveCentre(Cx, Cy) {
      // Newton on G (numeric 2x2 Jacobian, damped): the fixed-point version diverged for grips far from the wrist (pinch lever 127 px)
      const v0 = { x: this.C0.x - E0.x, y: this.C0.y - E0.y }, LG = Math.hypot(v0.x, v0.y);
      const seeds = [{ x: Cx - (this.C0.x - G0.x), y: Cy - (this.C0.y - G0.y) }];   // seed 1 (legacy): wrist straight under the grip offset
      // seed 2 (direct): the grip is the tip of a two-bone arm (S->E = L1, E->grip = LG, the hand rides the forearm nearly colinear).
      // The legacy seed lands outside the wrist disk for low targets and Newton dies against the ik() clamp; the direct seed starts inside.
      {
        const dx = Cx - S.x, dy = Cy - S.y, d = Math.hypot(dx, dy), maxR = L1 + LG - 0.5, minR = Math.abs(L1 - LG) + 0.5;
        if (d <= maxR && d >= minR) {
          const base = Math.atan2(dy, dx), cs = (L1 * L1 + d * d - LG * LG) / (2 * L1 * d), a = Math.acos(Math.max(-1, Math.min(1, cs)));
          const mk = s => ({ x: S.x + L1 * Math.cos(base + s * a), y: S.y + L1 * Math.sin(base + s * a) });
          const c1 = mk(1), c2 = mk(-1), cr = E => { const v = { x: Math.cos(base), y: Math.sin(base) }, w = { x: E.x - S.x, y: E.y - S.y }; return Math.sign(v.x * w.y - v.y * w.x); };
          const Ed = cr(c1) === cross0 ? c1 : c2, th2d = wrap(ang(Ed, { x: Cx, y: Cy }) - ang(E0, this.C0)), ga = ang(E0, G0) + th2d;
          seeds.push({ x: Ed.x + Math.cos(ga) * L2, y: Ed.y + Math.sin(ga) * L2 });
        }
      }
      let best = { err: 1e9, j: ik(seeds[0]) };
      for (const seed of seeds) {
        let G = { ...seed }, lok = { err: 1e9, j: ik(G) };
        const f = Gp => { const jj = ik(Gp), c = this.gripCentre(jj); return { jj, ex: Cx - c.x, ey: Cy - c.y }; };
        for (let i = 0; i < 30; i++) {
          const r = f(G), err = Math.hypot(r.ex, r.ey); if (err < lok.err) lok = { err, j: r.jj, G: { ...G } }; if (err < 0.02) break;
          const h = 0.5, rx = f({ x: G.x + h, y: G.y }), ry = f({ x: G.x, y: G.y + h });
          const a11 = (rx.ex - r.ex) / h, a21 = (rx.ey - r.ey) / h, a12 = (ry.ex - r.ex) / h, a22 = (ry.ey - r.ey) / h, det = a11 * a22 - a12 * a21;
          if (Math.abs(det) < 1e-6) break;
          // r.e is target - current; d(e)/dG = A, solve A*dG = -e
          let dx = (-r.ex * a22 + r.ey * a12) / det, dy = (r.ex * a21 - r.ey * a11) / det; const m = Math.hypot(dx, dy); if (m > 20) { dx *= 20 / m; dy *= 20 / m; }
          G = { x: G.x + dx, y: G.y + dy };
        }
        if (lok.err < best.err) best = lok;
      }
      best.j.solveErr = best.err; return best.j;
    }
    _pose(from, to, q) { const th1 = from.th1 + wrap(to.th1 - from.th1) * q, th2 = from.th2 + wrap(to.th2 - from.th2) * q, E = { x: S.x + L1 * Math.cos(ang(S, E0) + th1), y: S.y + L1 * Math.sin(ang(S, E0) + th1) }; return { th1, th2, E }; }
    // duration stretched so the grip centre (and a held item) never moves faster than VCAP canvas px/s (frame-rate independent: 360 px/s = 12 px/frame at 30 fps scene px, less on screen at k<1)
    _safeDur(from, to, dur) { let v = 0, p0 = this.gripCentre(from); for (let i = 1; i <= 40; i++) { const q = i / 40, p1 = this.gripCentre(this._pose(from, to, ease(q))); v = Math.max(v, Math.hypot(p1.x - p0.x, p1.y - p0.y) * 40); p0 = p1; } return Math.max(dur, v / VCAP * 1.0); }
    reachCentre(Cx, Cy, dur = 0.5) {   // move the grip CENTRE (fist) to a canvas point
      const j = this.solveCentre(Cx, Cy), from = this.joint, to = j, res = { reachable: j.reachable && !(j.solveErr > 0.5), dist: j.dist, maxReach: j.maxReach, fistErrPx: +(j.solveErr || 0).toFixed(2) };
      const d = this._safeDur(from, to, dur), p = this._step(d, q => this._apply(this._pose(from, to, ease(q))));
      p.info = res; return p.then(() => res);
    }
    // can the fist reach these canvas points? (checked BEFORE any motion so a failed reach never leaves the arm or item half-way)
    canReach(pts) { const bad = []; pts.forEach((p, i) => { const j = this.solveCentre(p.x, p.y); if (!j.reachable || j.solveErr > 0.5 || p.x < S.x + MINFWD) bad.push({ i, dist: +j.dist.toFixed(1), maxReach: +j.maxReach.toFixed(1), fistErrPx: +(j.solveErr || 0).toFixed(1) }); }); return { ok: bad.length === 0, bad }; }
    // reachable item-centre x range (host client px) for an item w x h standing on a surface at surfaceClientY; scans the arm's real limits
    reachRange(surfaceClientY, w, h, hold) { const hk = this.holdKind; if (hold) this.holdKind = hold; try { return this._reachRange(surfaceClientY, w, h); } finally { this.holdKind = hk; } }
    _reachRange(surfaceClientY, w, h) { const O = this.off(w, h), r = this.box.getBoundingClientRect(), sy = (surfaceClientY - r.top) / this.k, out = []; for (let cx = 0; cx < 520; cx += 2) { const tlx = cx - w / 2, tly = sy - h, ok = (this.holdKind !== 'two' || this.farDistOK(cx, tly + h + 2 + 0)) && this.canReach([{ x: tlx + O.x, y: tly + O.y }, { x: tlx + O.x, y: tly + O.y - 22 }]).ok; if (ok) out.push(cx); } return out.length ? { minClientX: r.left + out[0] * this.k, maxClientX: r.left + out[out.length - 1] * this.k } : null; }
    carryPose(dur = 0.5) { const c = this.carryC || this.C0; return this.reachCentre(c.x, c.y, dur); }
    // item element + its current client rect (host page); returns promise resolving with {reachable}
    async pickUp(el, o = {}) {
      const ep = this._epoch, gone = () => ep !== this._epoch;
      this.holdKind = o.hold || 'normal'; const O = this.off(el.offsetWidth, el.offsetHeight), r = el.getBoundingClientRect(), tl = this.toScene(r.left, r.top);
      if (this.holdKind === 'two' && (!this.far || !this.farDistOK(this.C0.x - O.x + el.offsetWidth / 2, this.C0.y - O.y + el.offsetHeight / 2))) return { reachable: false, reason: 'far arm cannot support this item at the carry pose', moved: false };
      const pc = this.canReach([{ x: tl.x + O.x, y: tl.y + O.y }, { x: this.C0.x, y: this.C0.y - (o.liftY || 14) }]); if (!pc.ok) { return { reachable: false, bad: pc.bad, moved: false }; }
      this.item = el; this.itemMode = 'free'; this._putItem(el, tl.x, tl.y);   // nothing moves, item stays where the host put it
      this.setHand('open'); const a = await this.reachCentre(tl.x + O.x, tl.y + O.y, o.reachS || 0.7);
      if (gone()) return { done: false, aborted: true };
      if (!a.reachable) return a;
      await this.wait(0.15); if (gone()) return { done: false, aborted: true };
      this.setHand(this.holdKind === 'pinch' ? 'pinch' : (this.hG && this.holdKind === 'normal' && el.offsetWidth <= 40 && el.offsetHeight <= 40 ? 'grip' : 'normal')); this.itemMode = 'held'; el.style.zIndex = 1;   // hard cut, item already at the grip offset: no jump; fp5: held at z1, fingers naturally in front
      await this.wait(0.2); if (gone()) return { done: false, aborted: true };
      await this.reachCentre((this.carryC || this.C0).x, (this.carryC || this.C0).y - (o.liftY || 14), o.liftS || 0.35); if (gone()) return { done: false, aborted: true };
      await this.carryPose(o.carryS || 0.5); if (gone()) return { done: false, aborted: true };
      if (this.holdKind === 'two') await this.farIn(); if (gone()) return { done: false, aborted: true };
      return a;
    }
    // surface target in HOST client px: item centre x and the surface (table top) y. Item rests on the surface, hand opens, arm retracts.
    async depositOn(t, o = {}) {
      const ep = this._epoch, gone = () => ep !== this._epoch;
      const el = this.item, w = el.offsetWidth, h = el.offsetHeight, O = this.off(w, h), s = this.toScene(t.clientX, t.surfaceClientY), tlx = s.x - w / 2, tly = s.y - h;
      if (this.holdKind === 'two' && !this.farDistOK(tlx + 12, tly + h / 2)) return { reachable: false, reason: 'far arm cannot reach the deposit point', moved: false, itemStillHeld: true };
      const dc = this.canReach([{ x: tlx + O.x, y: tly + O.y - (o.hoverY || 22) }, { x: tlx + O.x, y: tly + O.y }]); if (!dc.ok) return { reachable: false, bad: dc.bad, moved: false, itemStillHeld: true };
      const above = await this.reachCentre(tlx + O.x, tly + O.y - (o.hoverY || 22), o.moveS || 0.7); if (gone()) return { done: false, aborted: true, itemStillHeld: true }; if (!above.reachable) return above;
      const down = await this.reachCentre(tlx + O.x, tly + O.y, o.lowerS || 0.3); if (gone()) return { done: false, aborted: true, itemStillHeld: true };
      this.setHand('open'); this.itemMode = 'placed'; this._putItem(el, tlx, tly); if (this.holdKind === 'two') { this.farMode = 'none'; }      // the open hand and the item stay put for one beat, then the arm leaves
      await this.wait(o.openS || 0.2); if (gone()) return { done: false, aborted: true, itemPlaced: true };
      if (this.holdKind === 'two') await this.farOut(); if (gone()) return { done: false, aborted: true, itemPlaced: true };
      await this.reachCentre(tlx + O.x - ((o.backX === undefined ? 56 + Math.max(0, w - 60) * 4 : o.backX)), tly + O.y - (o.liftAway === undefined ? 0 : o.liftAway), o.leaveS || 0.4); if (gone()) return { done: false, aborted: true, itemPlaced: true };
      await this.carryPose(o.restS || 0.45); if (gone()) return { done: false, aborted: true, itemPlaced: true };
      this.setHand('normal'); this.holdKind = 'normal'; this.item = null; return down;
    }
    // Real cancel (owner directive 2026-12-02): release the item claim if the grip has not happened yet (the item never moved,
    // ownership not transferred); keep the carried item if ownership already transferred (held); if the item was just placed,
    // only stop the retreat. Restore the teacher pose, clear queued motions, no duplicate / disappearance / freeze.
    cancel(o = {}) {
      this._epoch++;
      const pend = this.q.splice(0); for (const s of pend) { try { s.resolve && s.resolve(); } catch (e) {} }
      const held = this.item && this.itemMode === 'held';
      let released = false, kept = false;
      if (this.item && !held) { this.item = null; this.itemMode = 'none'; released = true; }   // claimed ('free') or already 'placed': the item stays where it lies, claim cleared in one step
      else if (held) { kept = true; }
      if (!held) { this.setHand('normal'); if (this.far && this.farMode !== 'none') { this.far.style.display = 'none'; this.farMode = 'none'; } }
      else if (this.holdKind === 'two' && this.far) { const el = this.item, OO = this.off(el.offsetWidth, el.offsetHeight), Cw = this.C; this.farMode = 'follow'; this._farTo(Cw.x - OO.x + 12, Cw.y - OO.y + el.offsetHeight / 2); }
      const c = this.carryC || this.C0, p = this.reachCentre(c.x, held ? c.y - 14 : c.y, o.restS || 0.4);
      return p.then(r => ({ cancelled: true, released, kept, itemMode: this.itemMode, hand: this.hand, reach: r }));
    }
  }
  LayeredTeacher._n = 0;
  g.LayeredTeacher = LayeredTeacher; g.LayeredTeacher.ik = ik; g.LayeredTeacher.consts = { S, E0, G0, C0, L1, L2, GRIP_OFF };
})(window);

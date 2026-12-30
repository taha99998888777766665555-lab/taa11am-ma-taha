// teacher-mascot-letters: playback engine (ES module, no dependencies, independent of the Bayt al-huruf engine).
// Usage: const m = await createMascot(containerEl, { base: '/libs/teacher-mascot-letters/' });
// See INTEGRATION.md for the full API. All times are seconds unless a name ends in Ms. All x/y are CSS px inside the container.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

// Geometry of the bag opening for stashInBackpack/takeOut. Default: the batch01 layered or single open frame (anchors mouth/rim). Hook: motions.stash.hook = { frame, point } uses ONE drawn frame (e.g. the suit back-view bk_bag_putin_v3) and one anchor point on it (b1.anchors[frame][point]); the point is the BAG TOP EDGE CENTRE, not an opening between fingers, so rim = mouth and the item fades in/out there (no back lining art). Pure function, node-testable.
export function stashGeometry(M, frames, wa) {
  const hk = M && M.hook && frames[M.hook.frame] ? M.hook : null;
  if (hk) { const e = wa(hk.frame, hk.point); return { hook: true, open: hk.frame, layered: false, mouth: { x: e.x, y: e.y }, rim: { x: e.x, y: e.y }, label: 'bag top edge centre (not the opening between fingers)' }; }
  const layered = !!(frames['b1_bag_open_front'] && frames['b1_bag_open_back']);
  return { hook: false, open: layered ? 'b1_bag_open_front' : M.open, layered, mouth: wa(M.open, 'mouth'), rim: wa(M.open, 'rim') };
}

export async function createMascot(container, opts = {}) {
  const base = opts.base || './';
  const man = opts.manifest || await (await fetch(base + 'manifest.json')).json();
  const m = new Mascot(container, man, base, opts);
  if (opts.standFirst === true) { try { await m.ready; } catch (error) { m.destroy(); throw error; } }
  else await m.ready;
  return m;
}

class Mascot {
  constructor(container, man, base, opts) {
    this.man = man; this.base = base; this.container = container;
    this.opts = Object.assign({ height: 360, x: 200, y: 400, manualClock: false, reducedMotion: false, shadow: true, autoBlink: true, strideFactor: 0.62 }, opts);
    this.state = { x: this.opts.x, y: this.opts.y, height: this.opts.height, facing: 1, speed: 1, expr: 'neutral', pose: 'idle', visible: true, calm: this.opts.reducedMotion, walking: false, speaking: false, mouth: 'closed' };
    this.t = 0; this.queue = []; this.cur = null; this.listeners = {}; this.imgs = {}; this.lastFrame = null;
    this.fx = { jump: 0, squash: 0, bob: 0, turn: 1 };
    this._build(); this.ready = this._preload();
    if (!this.opts.manualClock) { let last = performance.now(); const loop = now => { this._raf = requestAnimationFrame(loop); this.tick(Math.min(0.1, (now - last) / 1000)); last = now; }; this._raf = requestAnimationFrame(loop); }
  }
  // ---------- DOM ----------
  _build() {
    const c = this.container; if (getComputedStyle(c).position === 'static') c.style.position = 'relative';
    const r = this.root = document.createElement('div'); r.className = 'tm-root'; r.dataset.mascot = this.man.id;
    r.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;will-change:transform';
    if (this.opts.shadow) { const s = this.shadow = document.createElement('div'); s.style.cssText = 'position:absolute;left:-60px;top:-9px;width:120px;height:18px;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.38),rgba(0,0,0,0) 70%)'; r.appendChild(s); }
    const b = this.body = document.createElement('div'); b.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0';
    this.layers = [0, 1].map(() => { const i = document.createElement('img'); i.draggable = false; i.alt = ''; i.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 100%;opacity:0;user-select:none'; b.appendChild(i); return i; });
    this.faceEl = document.createElement('img'); this.faceEl.style.cssText = 'position:absolute;display:none;transform-origin:0 0'; b.appendChild(this.faceEl);
    r.appendChild(b); c.appendChild(r); this.top = 0;
  }
  async _preload() {
    const names = Object.keys(this.man.frames);
    if (this.opts.standFirst === true) {
      const idle = this.man.poses.idle.frame;
      const face = this.man.face;
      const initialFace = face && face.anchors?.[idle]?.face && face.expressions?.[this._exprName()];
      const decode = async file => {
        const img = new Image();
        img.src = this.base + file;
        await img.decode();
        if (!img.naturalWidth) throw new Error('mascot: cannot decode ' + file);
        return img;
      };
      const blink = this.opts.autoBlink;
      this.opts.autoBlink = false;
      this.motionAssetsReady = false;
      const [body] = await Promise.all([decode(this.man.frames[idle].file), ...(initialFace ? [decode(initialFace)] : [])]);
      this.imgs[idle] = body;
      this.setPose('idle', 0); this._render();
      // A real standing body is painted by the caller first. The background pass never changes pose.
      this.motionAssetsDone = new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))).then(async () => {
        if (this._disposed) return false;
        const pri = new Set(this.opts.priority || []);
        const patches = new Set([face?.blink, ...Object.values(face?.expressions || {}), ...Object.values(face?.mouths || {})]);
        patches.delete(undefined); patches.delete(null);
        if (initialFace) patches.delete(initialFace);
        const jobs = [
          ...names.filter(n => n !== idle).sort((a, b) => (pri.has(a) ? 0 : 1) - (pri.has(b) ? 0 : 1)).map(n => async () => { this.imgs[n] = await decode(this.man.frames[n].file); }), /* r3: opts.priority frames first */
          ...[...patches].map(file => () => decode(file)),
        ];
        let next = 0, complete = true;
        const worker = async () => {
          while (!this._disposed && next < jobs.length) {
            try { await jobs[next++](); } catch (_) { complete = false; }
          }
        };
        await Promise.all(Array.from({ length: 4 }, worker));
        if (this._disposed) return false;
        this.motionAssetsReady = complete;
        if (this.motionAssetsReady) this.opts.autoBlink = blink;
        return this.motionAssetsReady;
      });
      return this;
    }
    await Promise.all(names.map(n => new Promise(res => { const i = new Image(); i.onload = i.onerror = () => res(); i.src = this.base + this.man.frames[n].file; this.imgs[n] = i; })));
    this.setPose('idle', 0); this._render(); return this;
  }
  // ---------- state API ----------
  setPosition(x, y) { this.state.x = x; if (y != null) this.state.y = y; this._render(); return this; }
  setHeight(px) { this.state.height = px; this._render(); return this; }
  setScale(k) { return this.setHeight(this.man.standHeight * 0 + this.opts.height * k); }
  setFacing(dir) { this.state.facing = (dir === 'left' || dir === -1) ? -1 : 1; this._render(); return this; }
  setSpeed(k) { this.state.speed = clamp(k, 0.1, 4); return this; }
  setCalm(on) { this.state.calm = !!on; return this; }       // calm mode: no bob, jump or sway; clips still play slower
  show() { this.state.visible = true; this.root.style.display = ''; return this; }
  hide() { this.state.visible = false; this.root.style.display = 'none'; return this; }
  setExpression(name) { this.state.expr = name; this._face(); return this; }
  expressions() { const f = this.man.face; return f ? Object.keys(f.expressions).concat(Object.keys(f.aliases || {})) : []; }
  blinkNow() { this._blinkFor = 0.12; return this; }
  setPose(name, fade = 0) {
    const p = this.man.poses[name]; if (!p) throw new Error('unknown pose ' + name);
    this.state.pose = name; this._showFrame(p.frame, fade); return this;
  }
  _showFrame(fname, fade) {
    const f = this.man.frames[fname]; if (!f) throw new Error('unknown frame ' + fname);
    if (this.lastFrame === fname) return; this.lastFrame = fname; this.frameName = fname;
    const [a, b] = this.layers; const front = this._front === 1 ? b : a, back = this._front === 1 ? a : b; this._front = this._front === 1 ? 0 : 1;
    // front = layer to show now, back = the old one
    front.src = this.base + f.file; front.style.width = f.w + 'px'; front.style.height = f.h + 'px';
    front.style.left = -f.ax + 'px'; front.style.top = -f.ay + 'px'; front.dataset.frame = fname;
    front.style.transition = fade > 0 ? `opacity ${fade / this.state.speed}s linear` : 'none'; front.style.opacity = 1; front.style.zIndex = 2;
    back.style.transition = fade > 0 ? `opacity ${fade / this.state.speed}s linear` : 'none'; back.style.zIndex = 1;
    if (fade <= 0) back.style.opacity = 0; else setTimeout(() => { if (back.dataset.frame !== this.frameName) back.style.opacity = 0; }, fade * 1000 / this.state.speed + 20);
    this._face();
  }
  // ---------- face overlay (face / eyes / mouth patches cut from the approved head; only on frames that have anchors) ----------
  _patchEl(part) { const k = '_el_' + part; if (!this[k]) { const i = this[k] = document.createElement('img'); i.draggable = false; i.alt = ''; i.style.cssText = 'position:absolute;display:none;transform-origin:0 0;user-select:none'; i.style.zIndex = ({ face: 3, eyes: 4, mouth: 5 })[part]; this.body.appendChild(i); } return this[k]; }
  _place(part, file) {
    const el = this._patchEl(part), fc = this.man.face, a = fc && fc.anchors && fc.anchors[this.frameName] && fc.anchors[this.frameName][part];
    if (!file || !a) { el.style.display = 'none'; return; }
    const f = this.man.frames[this.frameName]; el.style.display = ''; if (el.dataset.k !== file) { el.dataset.k = file; el.src = this.base + file; }
    el.style.width = a.w + 'px'; el.style.left = (a.x - f.ax) + 'px'; el.style.top = (a.y - f.ay) + 'px';
  }
  _exprName() { const fc = this.man.face; let n = this.state.expr; if (fc && fc.aliases && n in fc.aliases) n = fc.aliases[n]; return n; }
  _face() {
    const fc = this.man.face; if (!fc) return; const st = this.state;
    const en = this._exprName(); const isLook = /^look/.test(en || '');
    this._place('face', en && fc.expressions[en] && !isLook ? fc.expressions[en] : null);
    this._place('eyes', this._blinkOn ? fc.blink : (isLook ? fc.expressions[en] : null));      // look-* expressions are eye-strip patches
    this._place('mouth', st.mouth !== 'closed' && fc.mouths[this._mouthName()] ? fc.mouths[this._mouthName()] : null);
  }
  _mouthName() { const m = this.state.mouth; const map = { mid: 'o', open: 'a', closed: null }; return m in map ? map[m] : m; }
  // ---------- clock ----------
  tick(dt) {
    dt *= this.state.speed; this.t += dt;
    this._run(dt); this._idle(dt); this._render(); this._placeCarried(); this._stepStash(dt);
    for (const f of (this.listeners.frame || [])) f(this);
  }
  advance(totalSec, step = 1 / 60) { for (let t = 0; t < totalSec - 1e-9; t += step) this.tick(Math.min(step, totalSec - t)); return this; }   // deterministic stepping for tests / video capture
  on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); return this; }
  _emit(ev, d) { for (const f of (this.listeners[ev] || [])) f(d); }
  // ---------- idle life ----------
  _idle(dt) {
    const calm = this.state.calm;
    // breathing: tiny vertical scale around the feet; weight shift sway
    const standing = !this.state.walking && !(this.cur && this.cur.type === 'jump');
    this.fx.breath = standing && !calm ? Math.sin(this.t * 2.1) * 0.006 : 0;
    this.fx.sway = standing && !calm ? Math.sin(this.t * 0.9) * 0.4 : 0;     // degrees
    if (this.fx.squash) this.fx.squash *= Math.pow(0.0005, dt);              // decay
    if (Math.abs(this.fx.squash) < 0.001) this.fx.squash = 0;
    // talk bob when speaking and no mouth art is available
    this.fx.talk = this.state.speaking && !this.man.face && !calm ? Math.abs(Math.sin(this.t * 9)) * 0.012 : 0;
    // blink: both-eyes-closed patch for 0.12 s every 2.6 to 5.8 s (only on frames that have face anchors)
    const fc = this.man.face;
    if (fc && this.opts.autoBlink && !calm) {
      this._blinkIn = (this._blinkIn == null ? 2.5 : this._blinkIn) - dt;
      if (this._blinkIn <= 0) { this._blinkFor = 0.12; this._blinkIn = this.opts.blinkRng ? this.opts.blinkRng() : 2.6 + Math.random() * 3.2; }
      const on = this._blinkFor > 0; if (on) this._blinkFor -= dt; if (on !== !!this._blinkOn) { this._blinkOn = on; this._face(); }
    }
  }
  // ---------- rendering ----------
  _render() {
    const s = this.state, k = this._effK();
    const side = this.man.sideFrames && this.man.sideFrames.includes(this.frameName);
    const flip = (side || this.fx.turn < 1 ? s.facing : 1) * this.fx.turn;   // front-view frames are never mirrored (the watch and backpack stay on the approved sides)
    const jy = -this.fx.jump * s.height;
    const sq = this.fx.squash, sy = 1 + this.fx.breath + sq * 0.5 + this.fx.talk, sx = 1 - sq * 0.4;
    this.root.style.transform = `translate(${s.x}px,${s.y}px)`; if (this.scene && this.scene.zFromY) this.root.style.zIndex = String((this.scene.zBase || 10) + Math.round(s.y));
    this.body.style.transform = `translate(0px,${jy + this.fx.bob * k}px) scale(${k * flip * sx},${k * sy}) rotate(${(this.fx.sway + (this.fx.lean || 0)) * s.facing}deg)`;
    if (this.shadow) { const sh = clamp(1 - this.fx.jump * 1.4, 0.35, 1); this.shadow.style.transform = `scale(${k * sh * 1.9},${k * sh * 1.9})`; this.shadow.style.opacity = sh; }
  }
  // ---------- 360 degree turn (8 approved angles: 0 front, 90 = viewer's right profile, 180 back, 270 = viewer's left profile) ----------
  setAngle(deg) { deg = ((Math.round(deg / 45) * 45) % 360 + 360) % 360; this.state.angle = deg; let fn = this.man.angles[String(deg)]; const tc = this.man.cw && this.man.cw.turnCarry; if (this._carried && this._carried.cw && tc && tc.mode === 'palm' && tc.frames && tc.frames[String(deg)] && this.man.frames[tc.frames[String(deg)]]) fn = tc.frames[String(deg)]; this._showFrame(fn, 0); return this; }   // cw.turnCarry switch (owner-gated): palm composites replace the plain angle frames while carrying
  rotateTo(deg, o = {}) { return this.sequence([Object.assign({ rotateTo: deg }, o)]); }   // shortest way round, one frame per 45 degrees
  // ---------- action queue ----------
  // action forms: {play:'wave'} {pose:'think',hold:1} {walkTo:x} {walkBy:dx} {face:'left'} {wait:s} {expr:'happy'} {enter:'left'|'right',to:x} {exit:'left'|'right'}
  //               {jump:true} {pointAt:{x,y},hold:1} {say:{...}} {speed:k} {call:fn}
  sequence(list) { return new Promise(res => { this._pending = this._pending || new Set(); const done = () => { this._pending.delete(done); res(this); }; this._pending.add(done); const acts = list.map(a => Object.assign({}, a)); acts.push({ call: done }); this.queue.push(...acts); }); }   // stop() resolves every pending sequence promise (with the mascot; check m.stoppedAt or the 'stopped' event)
  play(name, o = {}) { return this.sequence([Object.assign({ play: name }, o)]); }
  stop(inner) { if (!inner) { this._cancelStash(); this._interacting = false; this._epoch = (this._epoch || 0) + 1; this.stoppedAt = Date.now(); } if (this.cur && this._curType) this._emit('motionend', { type: this._curType, aborted: true }); this._curType = null; this.fx.lean = 0; if (this._carried) this._carried.behindBody = false; const pend = this._pending ? [...this._pending] : []; this.queue.length = 0; this.cur = null; this.state.walking = false; this.state.speaking = false; this.fx.turn = 1; this._poseIdleOrCarry(); if (!inner) { for (const f of pend) f(); this._emit('stopped', {}); } return this; }
  idle() { return this.stop(); }
  walkTo(x, o = {}) { return this.sequence([Object.assign({ walkTo: x }, o)]); }
  enter(side = 'left', toX, o = {}) { return this.sequence([Object.assign({ enter: side, to: toX }, o)]); }
  exit(side = 'right', o = {}) { return this.sequence([Object.assign({ exit: side }, o)]); }
  // ---------- hint control interface (go to a point, point, return) ----------
  // hint({x, y}, opts) -> Promise<{shown, disabled?, pose, x, y, ms, returned}>
  //   Walks to a standing place beside the target, points at stage position (x, y) with the hand, holds, and returns home. The character never chooses an answer: the caller passes the target.
  //   opts: home (px, default current x), standLeft (default 245, where he stands for targets left of centre), standRight (default 1110, right edge entry for targets right of centre),
  //         centerX (683), via 'edge' (default for right-side targets: leaves the stage and re-enters from the right edge so no body part passes behind a centre object) | 'walk',
  //         hold (seconds, default 1.8), onReach(info) and onDone(info) callbacks (the UI uses them to show an optional arrow or glow and to log the hint as ASSISTED), enabled (false = do nothing).
  //   hintsEnabled = false disables every hint (assessment mode). The call then resolves at once with {shown:false, disabled:true}.
  setHintsEnabled(v) { this.hintsEnabled = !!v; return this; }
  async hint(target, o = {}) {
    if (this.hintsEnabled === false || o.enabled === false) return { shown: false, disabled: true };
    if (this._hinting) return { shown: false, busy: true };
    this._hinting = true; let ep0; const t0 = Date.now(), st = this.state, home = o.home != null ? o.home : st.x, cx = o.centerX != null ? o.centerX : 683, hold = o.hold || 1.8;
    const via = o.via || (target.x > cx ? 'edge' : 'walk'); const info = { x: target.x, y: target.y };
    try {
      this.stop(); ep0 = this._epoch; const z = this.root.style.zIndex; if (o.zIndex != null) this.root.style.zIndex = o.zIndex;
      if (target.x > cx && via === 'edge') await this.sequence([{ exit: 'left' }, { enter: 'right', to: o.standRight || 1110 }]);
      else await this.walkTo(target.x > cx ? (o.standRight || 1110) : (o.standLeft || 245));
      if (this._epoch !== ep0) return { shown: false, aborted: true };
      info.pose = this._pointPose({ x: target.x, y: target.y }); if (o.onReach) o.onReach(info);
      await this.pointAt(target.x, target.y, hold); if (this._epoch !== ep0) return { shown: false, aborted: true };
      if (target.x > cx && via === 'edge') await this.sequence([{ exit: 'right' }, { enter: 'left', to: home }]); else await this.walkTo(home);
      if (this._epoch !== ep0) return { shown: false, aborted: true };
      this.setPose('idle', 0); if (o.zIndex != null) this.root.style.zIndex = z;
      const r = { shown: true, pose: info.pose, x: target.x, y: target.y, ms: Date.now() - t0, returned: true }; if (o.onDone) o.onDone(r); return r;
    } finally { this._hinting = false; }
  }
  // ---------- scene: depth scale, layer order, solid obstacles, walking in x and y ----------
  // setScene({ nearY, farY, nearScale (1), farScale (0.6), zFromY (true), zBase (10), obstacles:[{x,y,w,h,solid:true,id}], bounds:{minX,maxX,minY,maxY} })  (all stage px; y is the feet line)
  //   depth: scale goes linearly from farScale at farY to nearScale at nearY (clamped). Layer order: z-index = zBase + feet y, so a piece of furniture whose z-index is zBase + its own base y hides his legs when he stands behind it.
  //   obstacles are floor footprints (x,y = top-left of the footprint on the floor, w x h): solid ones cannot be walked through; walkToXY routes around them or reports {blocked:true}.
  setScene(sc) { this.scene = sc ? Object.assign({ nearScale: 1, farScale: 0.6, zFromY: true, zBase: 10, obstacles: [] }, sc) : null; this._render(); return this; }
  _effK() { const s = this.state, base = s.height / (this.man.standHeight || 1), sc = this.scene; if (!sc || sc.nearY == null || sc.farY == null || sc.nearY === sc.farY) return base; const t = clamp((s.y - sc.farY) / (sc.nearY - sc.farY), 0, 1); return base * (sc.farScale + (sc.nearScale - sc.farScale) * t); }
  depthScale() { return this._effK() / (this.state.height / (this.man.standHeight || 1)); }
  _halfW() { return 0.13 * this.state.height * this.depthScale(); }
  isBlocked(x, y) { const sc = this.scene; if (!sc) return false; const hw = this._halfW(); return (sc.obstacles || []).some(o => o.solid !== false && x + hw > o.x && x - hw < o.x + o.w && y > o.y && y < o.y + o.h) || (sc.bounds && (x < sc.bounds.minX || x > sc.bounds.maxX || y < sc.bounds.minY || y > sc.bounds.maxY)); }
  _segBlocked(x0, y0, x1, y1, skip = 0) { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.ceil(L / 6)); for (let i = 0; i <= n; i++) { const t = i / n; if (t * L < skip) continue; if (this.isBlocked(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return true; } return false; }
  // planRoute(x, y) -> array of waypoints [{x,y}] or null (no route): straight line, else one waypoint above or below the blocking obstacle (at most 2 detours)
  planRoute(x, y) {
    const sc = this.scene, st = this.state; if (!sc || !(sc.obstacles || []).length) return [{ x, y }]; if (this.isBlocked(x, y)) return null;
    let pts = [{ x: st.x, y: st.y }, { x, y }]; const hw = this._halfW();
    for (let pass = 0; pass < 3; pass++) {
      let bad = -1; for (let i = 0; i < pts.length - 1; i++) if (this._segBlocked(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, i === 0 ? 16 : 0)) { bad = i; break; }
      if (bad < 0) return pts.slice(1); if (pass === 2) return null;
      const a = pts[bad], b = pts[bad + 1]; const ob = (sc.obstacles || []).filter(o => o.solid !== false).find(o => { const n = 40; for (let k = 0; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, yy = a.y + (b.y - a.y) * k / n; if (x + hw > o.x && x - hw < o.x + o.w && yy > o.y && yy < o.y + o.h) return true; } return false; }); if (!ob) return null;
      const cands = [{ x: ob.x - hw - 12, y: ob.y - 6 }, { x: ob.x + ob.w + hw + 12, y: ob.y - 6 }, { x: ob.x - hw - 12, y: ob.y + ob.h + 6 }, { x: ob.x + ob.w + hw + 12, y: ob.y + ob.h + 6 }].filter(c => !this.isBlocked(c.x, c.y) && !this._segBlocked(a.x, a.y, c.x, c.y, bad === 0 ? 16 : 0) && !this._segBlocked(c.x, c.y, b.x, b.y));
      if (!cands.length) { const c2 = [{ x: ob.x - hw - 12, y: ob.y - 6 }, { x: ob.x + ob.w + hw + 12, y: ob.y - 6 }, { x: ob.x - hw - 12, y: ob.y + ob.h + 6 }, { x: ob.x + ob.w + hw + 12, y: ob.y + ob.h + 6 }].filter(c => !this.isBlocked(c.x, c.y)); if (!c2.length) return null; c2.sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) + Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - a.x, q.y - a.y) - Math.hypot(q.x - b.x, q.y - b.y)); pts.splice(bad + 1, 0, c2[0]); }
      else { cands.sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) + Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - a.x, q.y - a.y) - Math.hypot(q.x - b.x, q.y - b.y)); pts.splice(bad + 1, 0, cands[0]); }
    }
    return null;
  }
  // walkToXY(x, y, opts) -> Promise<{done, blocked?, route, slides}>. Walks the planned route with the side walk frames; the y part of a leg is covered while walking sideways (diagonal). There are no front/back walk frames, so a leg that is almost
  // vertical (|dx| < 0.15 |dy|) slides with the side walk frames: reported in slides (count). Never walks through a solid obstacle: {blocked:true} and he stays where he is.
  async walkToXY(x, y, o = {}) {
    const route = this.planRoute(x, y); if (!route) return { done: false, blocked: true, route: [] };
    this.stop(true); const ep0 = this._epoch || 0; let slides = 0;
    for (const w of route) { const st = this.state; if (Math.abs(w.x - st.x) < 0.15 * Math.abs(w.y - st.y)) slides++; await this.sequence([{ walkTo: w.x, toY: w.y, noTransition: true, pxPerSec: o.pxPerSec }]); if ((this._epoch || 0) !== ep0) return { done: false, aborted: true, route }; }
    return { done: true, route, slides };
  }
  // furniture: addFurniture(el, {x, y, w, h, solid, id}) registers a floor footprint (x,y = top-left on the floor) as an obstacle and puts the element's z-index on the footprint's FRONT line (y + h), so he is drawn in front of it when his feet are in front of that line and behind it when they are behind.
  // Interactions accept target.furn / item.furn (a furniture id): he walks (routing round solid furniture, never through it) to a standing line just in front of it (gapY, default 6 px), then reaches. {blocked:true} when no route exists.
  addFurniture(el, o) { const sc = this.scene || (this.setScene({}), this.scene); const id = o.id || ('furn' + (sc.obstacles.length + 1)); sc.obstacles.push({ id, x: o.x, y: o.y, w: o.w, h: o.h, solid: o.solid !== false }); if (el) { el.style.zIndex = String((sc.zBase || 10) + Math.round(o.y + o.h)); (sc.furnEls = sc.furnEls || {})[id] = el; } return id; }
  removeFurniture(id) { const sc = this.scene; if (!sc) return; sc.obstacles = sc.obstacles.filter(o => o.id !== id); if (sc.furnEls) delete sc.furnEls[id]; }
  async _approach(getX, tgt) {
    const sc = this.scene, st = this.state; if (!(sc && sc.obstacles && sc.obstacles.length)) { const x = getX(); if (Math.abs(x - st.x) > 1) await this.walkTo(x); return { ok: true }; }
    const f = tgt.furn && sc.obstacles.find(o => o.id === tgt.furn); const y = tgt.standY != null ? tgt.standY : f ? f.y + f.h + (tgt.gapY != null ? tgt.gapY : 6) : st.y;
    for (let i = 0; i < 3; i++) { const x = getX(); if (Math.abs(x - st.x) <= 1 && Math.abs(y - st.y) <= 1) break; const r = await this.walkToXY(x, y); if (!r.done) return { ok: false, blocked: !!r.blocked }; }
    return { ok: true };
  }
  // ---------- anchors, pointing at boxes, reaching, reactions ----------
  // getAnchor('tip' | 'feet' | 'head', {page:false}) -> {x, y, approx, name} in CSS px of the container (page:true = page px). 'tip' = fingertip of the current pointing frame (from manifest.tips, approximate, alpha extremes),
  // null when the current frame is not a pointing frame. 'feet' is exact (the anchor). 'head' is approximate (0.9 x height above the feet). Rotation (sway/lean, under 2 degrees) is ignored; breathing and squash are included.
  getAnchor(name = 'tip', o = {}) {
    const s = this.state, k = this._effK(); const side = this.man.sideFrames && this.man.sideFrames.includes(this.frameName); const flip = (side || this.fx.turn < 1 ? s.facing : 1) * this.fx.turn;
    const jy = -this.fx.jump * s.height + this.fx.bob * k; let rel = null, approx = false;
    if (name === 'feet') rel = { x: 0, y: 0 }; else if (name === 'head') { rel = { x: 0, y: -0.9 * (this.man.standHeight || 747) }; approx = true; }
    else if (name === 'tip') { const t = this.man.tips && this.man.tips.frames && this.man.tips.frames[this.frameName]; if (!t) return null; rel = t; approx = true; }
    else throw new Error('unknown anchor ' + name);
    const sq = this.fx.squash, sy = 1 + this.fx.breath + sq * 0.5 + this.fx.talk, sx = 1 - sq * 0.4; const out = { x: s.x + rel.x * k * flip * sx, y: s.y + jy + rel.y * k * sy, approx, name }; if (o.page) { const r = this.container.getBoundingClientRect(); out.x += r.left; out.y += r.top; } return out;
  }
  // resolvePoint(target) -> {x, y}: target is {x,y} or {box:{x,y,w,h}, edge:'left'|'right'|'top'|'bottom'|'center'|'auto'} ('auto' = the box edge nearest to him; the point is on the edge, never inside)
  _resolvePoint(t) {
    if (t.box) { const b = t.box, st = this.state, e = t.edge || 'auto'; const cx = b.x + b.w / 2, cy = b.y + b.h / 2; const edge = e === 'auto' ? (st.x < b.x ? 'left' : st.x > b.x + b.w ? 'right' : 'top') : e;
      return edge === 'left' ? { x: b.x, y: cy } : edge === 'right' ? { x: b.x + b.w, y: cy } : edge === 'top' ? { x: cx, y: b.y } : edge === 'bottom' ? { x: cx, y: b.y + b.h } : { x: cx, y: cy }; }
    return { x: t.x, y: t.y };
  }
  // pointTo(target, opts) -> Promise<{pose, standX, avoided, point, tip}>: stands where the fingertip lands near the point and the body does not cover the avoid rectangles, then points and holds.
  //   opts: standX (force), gap (px between the fingertip and the point, default 24), avoid ([{x,y,w,h}]: stage rectangles the body must not cover, e.g. the word and the pictures), hold (s, default 1.4), home (walk back afterwards).
  //   The tip estimate is approximate (manifest.tips). The body half-width used for avoiding is 0.22 x height.
  async pointTo(target, o = {}) {
    const st = this.state, pt = this._resolvePoint(target), k = st.height / (this.man.standHeight || 1); const pose = this._pointPose({ x: pt.x, y: pt.y }); const fr = this.man.poses[pose].frame; const tip = this.man.tips && this.man.tips.frames && this.man.tips.frames[fr];
    const dir = pt.x >= st.x ? 1 : -1; const gap = o.gap != null ? o.gap : 24; let standX = o.standX != null ? o.standX : (tip ? pt.x - tip.x * k + (pose === 'pointRight' ? -gap : pose === 'pointLeft' ? gap : 0) : pt.x - dir * st.height * 0.4);
    let avoided = false; const half = st.height * 0.22;
    for (let pass = 0; pass < 3; pass++) for (const r of (o.avoid || [])) { const top = st.y - st.height; if (standX + half > r.x && standX - half < r.x + r.w && st.y > r.y && top < r.y + r.h) { const L = r.x - half - 4, R = r.x + r.w + half + 4; standX = Math.abs(standX - L) <= Math.abs(standX - R) ? L : R; avoided = true; } }
    const home = o.home; if (Math.abs(standX - st.x) > 1) await this.walkTo(standX); const pose2 = this._pointPose({ x: pt.x, y: pt.y }); await this.pointAt(pt.x, pt.y, o.hold != null ? o.hold : 1.4);
    const res = { pose: pose2, standX, avoided, point: pt, tip: this.getAnchor('tip') }; if (home != null) await this.walkTo(home); return res;
  }
  // reachTo({x,y}, {hand}) wraps interact(kind 'open'). hand is accepted for the future; with the current frames the reaching arm is the one of the point pose (right pose = his right arm toward the viewer's right).
  reachTo(target, o = {}) { return this.interact({ x: target.x, y: target.y, kind: o.kind || 'open' }, o); }
  // react(name): welcome, correct, celebrate, wrong, think, bye, encourage -> a clip or pose (never a spoken line). Resolves when done; stop() resolves it too.
  react(name) {
    const M = { welcome: [{ play: 'welcome' }], correct: [{ play: 'thumbsUp' }], celebrate: [{ play: 'celebrate' }], wrong: [{ play: 'retry' }], think: [{ play: 'think' }], bye: [{ play: 'bye' }], encourage: [{ pose: 'listen', hold: 1.4 }, { pose: 'idle', hold: 0 }] };
    if (!M[name]) throw new Error('unknown reaction ' + name); return this.sequence(M[name]);
  }
  reactionNames() { return ['welcome', 'correct', 'celebrate', 'wrong', 'think', 'bye', 'encourage']; }
  // ---------- carry and put in the backpack (overlay of a host element: an item sprite or any absolutely positioned element in the same container) ----------
  // carry(el, {dx, dy}) attaches the element to his hands (approx chest height, in front of the body) and keeps it there while he walks or poses. drop({x,y}) puts it down at a stage point (or at his feet) and detaches it.
  // stash({ ms }) moves the carried element to the backpack anchor (behind the shoulder on the side away from his facing), shrinks it, hides it and emits 'stashed'. Anchors are approximate; there are no frames of him reaching to the back,
  // so the item travels while he stands in the current pose.
  carry(el, o = {}) { this._carried = { el, dx: o.dx || 0, dy: o.dy || 0, cw: o.holdPoints !== false && !!this.man.cw, scale: o.scale, fit: !!o.fit, item: o.item }; el.style.position = 'absolute'; el.style.left = '0px'; el.style.top = '0px'; el.style.display = ''; el.style.opacity = '1'; el.style.transformOrigin = '50% 50%'; el.style.zIndex = String(((this.scene && this.scene.zBase) || 10) + Math.round(this.state.y) + 1); if (this._carried.cw && this.man.cw && !this._holdFor(this._carried)) this._poseIdleOrCarry(0); this._placeCarried(); this._emit('carry', { el }); return this; } // a cw carry never leaves the item at the waist over old idle art (e.g. take-out onto a non-cw frame)
  // Hold-point system (man.cw, from build/carrywalk_prep.json): every carry-walk frame has a measured hold point (px relative to the feet anchor) = the point between the two hands where the item's centre sits, and a hand span (px). Any item size: the item keeps its own CSS size
  // times the depth scale k (scale option), and with fit:true it is scaled down so its width never exceeds the hand span. Optional per frame `front` = a same-canvas RGBA layer (fingers and near hand) drawn ABOVE the item, so the item sits between the hands; no baked item in any frame.
  _holdFor(c) { const cw = this.man.cw, e = cw && this.frameName && cw.frames[this.frameName]; return e && c.cw ? e : null; }
  // While carrying with carry-walk art (man.cw), arrivals and stops land on the carry stand of the current
  // direction instead of the old 'idle' art, so the item never drops to the waist with the arms down.
  _cwCarryStand() { const c = this._carried; if (!(c && c.cw && this.man.cw)) return null; const n = this.state.facing < 0 ? 'cwlstand' : 'cwstand'; return this.man.frames[n] ? n : null; }
  _poseIdleOrCarry(fade) { const n = this._cwCarryStand(); if (n) this._showFrame(n, fade || 0); else this.setPose('idle', fade); }
  _placeCarried() { const c = this._carried; if (!c || c.stashing || c.manual) return; const hp = this._holdFor(c); if (hp) { this._placeAtHold(c, hp); return; } this._hideFront(); const s = this.state, k = this._effK(), f = s.facing; const side = this.frameName && /^(wr|wl|t45|t90|t270|t315)/.test(this.frameName); const x = s.x + (side ? f * 0.1 : 0.0) * this.man.standHeight * k + c.dx * k, y = s.y - 0.5 * this.man.standHeight * k + c.dy * k + this.fx.bob * k; c.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${Math.max(0.4, k * 1.2)})`; c.el.style.zIndex = String(((this.scene && this.scene.zBase) || 10) + Math.round(s.y) + (c.behindBody ? -1 : 1)); }   // behindBody: natural body occlusion during the chest-mode turn transient (owner 19:10 item 1)

  _placeAtHold(c, e) { const s = this.state, k = this._effK(), el = c.el, z = ((this.scene && this.scene.zBase) || 10) + Math.round(s.y) + 1; const io = c.item && e.items && e.items[c.item]; const x = s.x + (e.hold.x + (io ? io[0] : 0)) * k + c.dx * k, y = s.y + (e.hold.y + (io ? io[1] : 0)) * k + this.fx.bob * k + c.dy * k;
    let sc = k * (c.scale != null ? c.scale : 1); if (c.fit && e.span) { const w = el.offsetWidth || el.naturalWidth || 0; if (w > 0) sc = Math.min(sc, e.span * k / w); }
    el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${sc})`; el.style.zIndex = String(z); const fr = this.man.frames[this.frameName]; const fo = e.front && this.man.frames[e.front];
    if (fo && fr) { const im = this._frontEl || (this._frontEl = (() => { const i = document.createElement('img'); i.draggable = false; i.alt = ''; i.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none'; this.container.appendChild(i); return i; })()); if (im.dataset.k !== fo.file) { im.dataset.k = fo.file; im.src = this.base + fo.file; }
      im.style.display = ''; im.style.width = fo.w + 'px'; im.style.height = fo.h + 'px'; im.style.transform = `translate(${s.x - fo.ax * k}px,${s.y - fo.ay * k + this.fx.bob * k}px) scale(${k})`; im.style.zIndex = String(z + 1); } else this._hideFront(); }
  _hideFront() { if (this._frontEl) this._frontEl.style.display = 'none'; }
  backpackAnchor() { const s = this.state, k = this._effK(), f = s.facing; const side = this.frameName && /^(wr|wl|t45|t90|t270|t315)/.test(this.frameName); return { x: s.x + (side ? -f * 0.12 : -0.16) * this.man.standHeight * k, y: s.y - 0.6 * this.man.standHeight * k, approx: true }; }
  stash(o = {}) { const c = this._carried; if (!c) return Promise.resolve({ stashed: false }); c.stashing = true;
    // Start point from the same math that places the item (one coordinate system) - never parse CSS back: when the regex missed, a0 silently fell to {0,0} and the item snapped to the stage corner (measured jumps of ~418/885 px).
    const s = this.state, k = this._effK(), hp = this._holdFor(c); let a0;
    if (hp) { const io = c.item && hp.items && hp.items[c.item]; a0 = { x: s.x + (hp.hold.x + (io ? io[0] : 0)) * k + c.dx * k, y: s.y + (hp.hold.y + (io ? io[1] : 0)) * k + this.fx.bob * k + c.dy * k }; }
    else if (!c.manual) { const side = this.frameName && /^(wr|wl|t45|t90|t270|t315)/.test(this.frameName); a0 = { x: s.x + (side ? s.facing * 0.1 : 0.0) * this.man.standHeight * k + c.dx * k, y: s.y - 0.5 * this.man.standHeight * k + c.dy * k + this.fx.bob * k }; }
    else { const r = c.el.getBoundingClientRect(), cr = this.container.getBoundingClientRect(); a0 = { x: r.left + r.width / 2 - cr.left, y: r.top + r.height / 2 - cr.top }; }
    this._stash = { t: 0, ms: (o.ms || 600) / 1000, a0 }; return new Promise(res => { this._stash.res = res; }); }
  // Cancel of the generic stash() (true cancel = stop() without argument). Before the ownership transition (the _bagPush at t>=1) the item is still HELD: the tween is dropped, the item returns to the hand with full opacity and a valid hold position, the stash promise settles { stashed:false, aborted:true }. After the transition _stash is already null and nothing is touched (the item is in the bag).
  // Read-only derived item state (no second system: it only reads _carried, _bagContents and the running motion). One state per item: IN_BAG (in _bagContents), HELD (_carried, settled), PICKING_UP / STORING (_carried while that motion runs), IN_WORLD (neither: the room owns it). Visual frames are never consulted. DRAWING is a room/game state and is not reported here.
  itemState(item) { const inBag = (this._bagContents || []).some(e => e.item === item), c = this._carried, held = !!(c && c.item === item); if (inBag && held) return 'CONFLICT'; if (inBag) return 'IN_BAG'; if (held) return (this._stash || this._op === 'stash') ? 'STORING' : this._op === 'pickUp' ? 'PICKING_UP' : 'HELD'; return 'IN_WORLD'; }
  _cancelStash() { const q = this._stash, c = this._carried; if (!q) return; this._stash = null; if (c) { c.stashing = false; if (c.el) { c.el.style.opacity = '1'; c.el.style.display = ''; } } try { q.res && q.res({ stashed: false, aborted: true }); } catch (e) {} }
  _stepStash(dt) { const q = this._stash, c = this._carried; if (!q || !c) return; q.t += dt * this.state.speed; const t = Math.min(1, q.t / q.ms), e = t * t * (3 - 2 * t), bp = this.backpackAnchor(), el = c.el;
    el.style.transform = `translate(${q.a0.x + (bp.x - q.a0.x) * e}px,${q.a0.y + (bp.y - q.a0.y) * e}px) translate(-50%,-50%) scale(${(1 - 0.8 * e) * Math.max(0.4, this._effK() * 1.2)})`; el.style.opacity = String(1 - 0.9 * e * e);
    if (t >= 1) { el.style.display = 'none'; this._bagPush(c); this._carried = null; this._hideFront(); this._stash = null; this._emit('stashed', { el }); q.res({ stashed: true }); } }
  drop(pt = {}) { const c = this._carried; if (!c) return null; const s = this.state, k = this._effK(); const x = pt.x != null ? pt.x : s.x + s.facing * 0.2 * this.man.standHeight * k, y = pt.y != null ? pt.y : s.y; c.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%) scale(${Math.max(0.4, k * 1.2)})`; this._carried = null; this._hideFront(); this._emit('drop', { x, y }); return { x, y }; }
  // ---------- batch 01 motions: open door/drawer, pick up and carry, put in the backpack (need the frames of manifest.batch01.json, man.b1) ----------
  // All three use the 3/4 frames that face the viewer's right (never mirrored): the target must be to the right of where he stands, so he walks to the left of it. Feet stay planted while the arm frames play
  // (all frames of a motion share one feet anchor). The hand frame is placed so its hand anchor (hand / hold, approximate, by eye) lands on the real handle / item position, at the current depth scale.
  // Events: motionstart/motionend (type), contact, grab, pull (progress), carry, stashed. The room moves the door/drawer in onPull(t, {x,y,dx}) and the item follows the hand only through the el passed in.
  _b1() { const b = this.man.b1; if (!b) throw new Error('batch01 frames are not in this manifest (use manifest.batch01.json)'); return b; }
  _anc(frame, key) { const a = this._b1().anchors[frame]; if (!a || !a[key]) throw new Error('no anchor ' + key + ' on ' + frame); return a[key]; }
  _wa(frame, key) { const a = this._anc(frame, key), s = this.state, k = this._effK(); return { x: s.x + a.x * k, y: s.y + a.y * k }; }
  _showB1(frame, fade = 0) { this.state.pose = frame; this.state.facing = 1; this._showFrame(frame, fade); this._render(); }
  async _tw(ms, fn, gone) { const n = Math.max(1, Math.round(ms / 1000 * 30)); for (let i = 1; i <= n; i++) { if (fn) fn(i / n); await this.wait(1 / 30); if (gone()) return false; } return true; }
  _itemAt(el, pt, sc = 1, z) { el.style.position = 'absolute'; el.style.left = '0px'; el.style.top = '0px'; el.style.display = ''; el.style.transformOrigin = '50% 50%'; el.style.transform = `translate(${pt.x}px,${pt.y}px) translate(-50%,-50%) scale(${sc})`; el.style.zIndex = String(z != null ? z : ((this.scene && this.scene.zBase) || 10) + Math.round(this.state.y) + 2); }
  async openFurniture(target, o = {}) {
    if (this._interacting) return { done: false, busy: true };
    const M0 = this._b1().motions.openFurniture, st = this.state, t0 = Date.now(), h0 = st.height; this._interacting = true;
    try {
      this.stop(true); const ep0 = this._epoch || 0, gone = () => (this._epoch || 0) !== ep0;
      // frame sets: motions.openFurniture.sets = [{id, reach, grip, pull, ...}] (one set per hand height; only 'mid' exists today). The set whose grip hand anchor is closest to the handle height is used; the others can be added with no engine change.
      const sets = M0.sets || [Object.assign({ id: 'mid' }, M0)], k0 = this._effK(); const M = Object.assign({}, M0, target.y != null ? sets.slice().sort((p, q) => Math.abs(st.y + this._anc(p.grip, 'hand').y * k0 - target.y) - Math.abs(st.y + this._anc(q.grip, 'hand').y * k0 - target.y))[0] : sets[0]);
      let g = this._anc(M.grip, 'hand'), k = this._effK(), fit = null;
      if (o.fitScale && target.y != null) { const want = (st.y - target.y) / -g.y, r = clamp(want / k, 0.85, 1.15); fit = r; this.setHeight(h0 * r); k = this._effK(); }
      let handError = target.y != null ? Math.round(st.y + g.y * k - target.y) : null, standX = target.x - g.x * k - (o.gap || 0), approx = handError != null && Math.abs(handError) > (o.tolerance != null ? o.tolerance : 0.04 * st.height);   // approx = the hand lands more than 4% of his height away from the handle: no frame set for this height
      { const ap = await this._approach(() => target.x - this._anc(M.grip, 'hand').x * this._effK() - (o.gap || 0), target); if (gone()) return { done: false, aborted: true }; if (!ap.ok) return { done: false, blocked: true }; standX = target.x - this._anc(M.grip, 'hand').x * this._effK() - (o.gap || 0); k = this._effK(); handError = target.y != null ? Math.round(st.y + g.y * k - target.y) : null; approx = handError != null && Math.abs(handError) > (o.tolerance != null ? o.tolerance : 0.04 * st.height); } if (gone()) return { done: false, aborted: true };
      this._emit('motionstart', { type: 'openFurniture' }); this._showB1(M.reach); await this.wait(M.reachMs / 1000); if (gone()) return { done: false, aborted: true };
      this._showB1(M.grip); const hp = this._wa(M.grip, 'hand'); const info = { kind: target.kind || 'door', x: hp.x, y: hp.y, handError, standX, approx, set: M.id || 'mid' };
      this._emit('contact', info); if (o.onContact) { const r = o.onContact(info); if (r && r.then) await r; } await this.wait(M.gripMs / 1000); if (gone()) return { done: false, aborted: true, contacted: true };
      const a = this._wa(M.grip, 'hand'), b = this._wa(M.pull, 'hand'), dx = b.x - a.x, dy = b.y - a.y; let sw = false;
      const ok = await this._tw(M.pullMs, p => { const e = ease(p); if (p >= 0.45 && !sw) { sw = true; this._showB1(M.pull, 0); } const pt = { x: a.x + dx * e, y: a.y + dy * e, dx: dx * e, dy: dy * e }; this._emit('pull', Object.assign({ t: p }, pt)); if (o.onPull) o.onPull(p, pt); }, gone); if (!ok) return { done: false, aborted: true, contacted: true };
      await this.wait(0.15); this._showB1(M.reach, 0); await this.wait(M.releaseMs / 1000); this.setPose('idle', 0); this.setHeight(h0); this._emit('motionend', { type: 'openFurniture', aborted: false });
      return { done: true, contacted: true, standX, handError, approx, set: M.id || 'mid', fit, pullDx: Math.round(dx), pullDy: Math.round(dy), ms: Date.now() - t0 };
    } finally { this._interacting = false; if (st.height !== h0) this.setHeight(h0); }
  }
  async pickUp(item, o = {}) {   // item {x, y (ground point), el}: walks to the left of it, bends, grabs, rises; the item follows the hand only from the grab on, then sits between the hands (carry pose)
    if (this._interacting) return { done: false, busy: true };
    const M = this._b1().motions.pickUp, st = this.state, el = item.el; this._interacting = true; this._op = 'pickUp';
    try {
      this.stop(true); const ep0 = this._epoch || 0, gone = () => (this._epoch || 0) !== ep0; const k = this._effK(), g = this._anc(M.grab, 'hand'), standX = item.x - g.x * k - (o.gap || 0);
      { const ap = await this._approach(() => item.x - this._anc(M.grab, 'hand').x * this._effK() - (o.gap || 0), item); if (gone()) return { done: false, aborted: true }; if (!ap.ok) return { done: false, blocked: true }; } if (gone()) return { done: false, aborted: true };
      this._emit('motionstart', { type: 'pickUp' }); this._showB1(M.bend); await this.wait(M.bendMs / 1000); if (gone()) return { done: false, aborted: true };
      this._showB1(M.grab); await this.wait(M.grabMs / 1000); if (gone()) return { done: false, aborted: true };
      const gp = this._wa(M.grab, 'hand'), info = { x: gp.x, y: gp.y, errX: Math.round(gp.x - item.x), errY: Math.round(gp.y - item.y) }; this._emit('contact', info); this._emit('grab', info); if (o.onGrab) o.onGrab(info);
      this._carried = { el, manual: true, dx: 0, dy: 0 }; this._itemAt(el, { x: item.x, y: item.y }, 1);   // the item stays where it lay until this moment
      const h1 = this._wa(M.rise, 'hold'); this._showB1(M.rise);
      let ok = await this._tw(M.riseMs, p => { const e = ease(p); this._itemAt(el, { x: item.x + (h1.x - item.x) * e, y: item.y + (h1.y - item.y) * e }, 1); }, gone); if (!ok) return { done: false, aborted: true, contacted: true };
      const h2 = this._wa(M.carry, 'hold'); this._showB1(M.carry);
      ok = await this._tw(250, p => { const e = ease(p); this._itemAt(el, { x: h1.x + (h2.x - h1.x) * e, y: h1.y + (h2.y - h1.y) * e }, 1); }, gone); if (!ok) return { done: false, aborted: true, contacted: true };
      if (this.man.cw && o.handOver !== false) { this._carried = { el, manual: false, b01: true, dx: o.dx || 0, dy: o.dy || 0, scale: o.scale, fit: !!o.fit, item: o.item != null ? o.item : item.item, cw: true }; this._poseIdleOrCarry(0); this._placeCarried(); }   // hand-over to the cw carry (same as takeOut's finishCarry): later walk/stop/turn/stash use the cw frames and hold points
      this._emit('carry', { el }); this._emit('motionend', { type: 'pickUp', aborted: false });
      return { done: true, grab: info, standX, handedOver: !!(this.man.cw && o.handOver !== false) };
    } finally { this._interacting = false; this._op = null; }
  }
  async stashInBackpack(o = {}) {   // bag forward, open, item in, close, back to the shoulders. TEMPORARY: the "put in" frame is not drawn yet (batch 2), the item shrinks and fades at the bag mouth.
    const c = this._carried; if (!c || (!c.manual && !c.b01)) return { done: false, reason: 'not carrying a batch01 item' };
    if (this._interacting) return { done: false, busy: true };
    const M = this._b1().motions.stash, el = c.el; this._interacting = true; this._op = 'stash'; c.manual = true;   // b01 carries (from pickUp/takeOut) are placed by _placeCarried; the manual flag keeps it off while the stash tween owns the item
    try {
      this.stop(true); const ep0 = this._epoch || 0, gone = () => (this._epoch || 0) !== ep0; this._emit('motionstart', { type: 'stash' });
      const h = this._wa(this.man.b1.motions.pickUp.carry, 'hold'), k = this._effK(), fr = this.man.frames; const G = stashGeometry(M, fr, (f, key) => this._wa(f, key)), layered = G.layered;
      this._showB1(G.open); await this.wait(M.openMs / 1000); if (gone()) return { done: false, aborted: true };
      const mouth = G.mouth, rim = G.rim, s0 = el.style.zIndex;
      // stage 1: the item travels in front of everything to just above the bag rim
      const top = { x: mouth.x, y: rim.y - 18 * k };
      let ok = await this._tw(M.putMs * 0.6, p => { const e = ease(p); this._itemAt(el, { x: h.x + (top.x - h.x) * e, y: h.y + (top.y - h.y) * e - Math.sin(Math.PI * e) * 30 * k }, 1); }, gone); if (!ok) return { done: false, aborted: true };
      if (layered) {   // stage 2: back lining layer < item < front layer (frame without the lining). The item goes down into the mouth and is hidden by the front part of the bag, no shrinking and no fading.
        const lin = this._lin || (this._lin = document.createElement('img')); const bf = fr['b1_bag_open_back']; lin.draggable = false; lin.alt = ''; lin.src = this.base + bf.file; lin.style.cssText = `position:absolute;left:${-bf.ax}px;top:${-bf.ay}px;width:${bf.w}px;height:${bf.h}px;z-index:0;user-select:none`; this.body.appendChild(lin);
        const ph = el.parentNode; this.body.appendChild(el); const put = (pt, sc) => { el.style.position = 'absolute'; el.style.left = '0px'; el.style.top = '0px'; el.style.transformOrigin = '50% 50%'; el.style.zIndex = '1'; el.style.transform = `translate(${(pt.x - this.state.x) / k}px,${(pt.y - this.state.y) / k}px) translate(-50%,-50%) scale(${sc / k})`; };
        put(top, 1); const end = { x: mouth.x, y: mouth.y + 50 * k };
        ok = await this._tw(M.putMs * 0.4, p => { const e = ease(p); put({ x: top.x, y: top.y + (end.y - top.y) * e }, 1 - 0.12 * e); }, gone); if (!ok) { lin.remove(); if (ph) ph.appendChild(el); return { done: false, aborted: true }; }
        el.style.display = 'none'; lin.remove(); if (ph) ph.appendChild(el);
      } else { ok = await this._tw(M.putMs * 0.4, p => { const e = ease(p); this._itemAt(el, { x: top.x, y: top.y + (mouth.y - top.y) * e }, 1 - 0.45 * e); el.style.opacity = String(p > 0.8 ? 1 - (p - 0.8) / 0.2 : 1); }, gone); if (!ok) return { done: false, aborted: true }; }
      el.style.display = 'none'; el.style.opacity = '1'; this._bagPush(c); this._carried = null; this._emit('stashed', { el });
      this._showB1(M.close); await this.wait(M.closeMs / 1000); if (gone()) return { done: false, aborted: true };
      this._showB1(M.back); await this.wait(M.backMs / 1000); if (gone()) return { done: false, aborted: true };
      this.setPose('idle', 0); this._emit('motionend', { type: 'stash', aborted: false }); return { done: true, temporaryPutIn: true, layered };
    } finally { this._interacting = false; this._op = null; if (c.b01 && this._carried === c) c.manual = false; }
  }
  // ---------- backpack inventory + take-out (owner directive 2026-12-03 17:08, decision c: one unified takeOut; ownership passes bag -> hand when the item crosses the bag opening; cancellable before AND after the crossing; several items kept without loss) ----------
  _bagPush(c) { (this._bagContents = this._bagContents || []).push({ el: c.el, item: c.item != null ? c.item : null, dx: c.dx || 0, dy: c.dy || 0, scale: c.scale, fit: c.fit }); }
  bagContents() { return (this._bagContents || []).map(e => ({ item: e.item })); }   // lives on this mascot instance; keeping contents across navigation / teacher change is app-side state (product files), not engine
  async takeOut(o = {}) {   // reverse of stashInBackpack: bag forward, open, the item rises out of the mouth, arcs to the hand, close, back to the carry stand
    if (this._carried || this._interacting) return { done: false, busy: true };
    const bag = this._bagContents || (this._bagContents = []);
    let idx = -1;
    if (o.item != null) { for (let i = bag.length - 1; i >= 0; i--) if (bag[i].item === o.item) { idx = i; break; } }
    else idx = bag.length - 1;
    if (idx < 0) return { done: false, reason: 'bag empty' };
    if (!this.man.b1) return { done: false, reason: 'batch01 frames are not in this manifest' };
    const M = this._b1().motions.stash, entry = bag[idx], el = entry.el, st = this.state; this._interacting = true;
    let handed = false, lin = null;
    const finishCarry = () => { if (this._carried && this._carried.manual) { this._carried.manual = false; } this._poseIdleOrCarry(0); this._placeCarried(); };
    try {
      this.stop(true); const ep0 = this._epoch || 0, gone = () => (this._epoch || 0) !== ep0; this._emit('motionstart', { type: 'takeOut' });
      const k = this._effK(), fr = this.man.frames; const G = stashGeometry(M, fr, (f, key) => this._wa(f, key)), layered = G.layered;
      this._showB1(G.open); await this.wait(M.openMs / 1000); if (gone()) return { done: false, aborted: true };
      const mouth = G.mouth, rim = G.rim;
      const top = { x: mouth.x, y: rim.y - 18 * k }, start = { x: mouth.x, y: mouth.y + 50 * k };
      const handOver = () => { if (handed) return; handed = true; bag.splice(bag.indexOf(entry), 1); this._carried = { el, manual: true, b01: true, dx: entry.dx, dy: entry.dy, scale: entry.scale, fit: entry.fit, item: entry.item, cw: !!this.man.cw }; this._emit('takenOut', { el, item: entry.item }); };
      if (layered) {   // stage 1: the item rises between the back lining (z0) and the front layer, out of the mouth (stash stage 2 reversed)
        const bf = fr['b1_bag_open_back']; lin = this._lin || (this._lin = document.createElement('img')); lin.draggable = false; lin.alt = ''; lin.src = this.base + bf.file; lin.style.cssText = `position:absolute;left:${-bf.ax}px;top:${-bf.ay}px;width:${bf.w}px;height:${bf.h}px;z-index:0;user-select:none`; this.body.appendChild(lin);
        const ph = el.parentNode; this.body.appendChild(el); el.style.opacity = '1';
        const put = (pt, sc) => { el.style.position = 'absolute'; el.style.left = '0px'; el.style.top = '0px'; el.style.display = ''; el.style.transformOrigin = '50% 50%'; el.style.zIndex = '1'; el.style.transform = `translate(${(pt.x - st.x) / k}px,${(pt.y - st.y) / k}px) translate(-50%,-50%) scale(${sc / k})`; };
        put(start, 0.88);
        const ok = await this._tw(M.putMs * 0.4, p => { const e = ease(p); const pt = { x: start.x, y: start.y + (top.y - start.y) * e }; if (pt.y <= rim.y) handOver(); put(pt, 0.88 + 0.12 * e); }, gone);
        lin.remove(); lin = null; if (ph) ph.appendChild(el);
        if (!ok) { if (!handed) { el.style.display = 'none'; return { done: false, aborted: true, remainedInBag: true }; } finishCarry(); return { done: false, aborted: true, carried: true }; }
        this._itemAt(el, top, 1);   // from here it travels in front of everything, like stash stage 1 reversed
      } else {   // no layered bag art: fade the item in at the mouth and lift it above the rim
        el.style.display = ''; el.style.opacity = '0';
        const ok = await this._tw(M.putMs * 0.4, p => { const e = ease(p); const pt = { x: start.x, y: start.y + (top.y - start.y) * e }; if (pt.y <= rim.y) handOver(); this._itemAt(el, pt, 0.55 + 0.45 * e); el.style.opacity = String(e); }, gone);
        if (!ok) { if (!handed) { el.style.display = 'none'; el.style.opacity = '1'; return { done: false, aborted: true, remainedInBag: true }; } finishCarry(); return { done: false, aborted: true, carried: true }; }
      }
      // stage 2: arc from just above the rim to the hand
      const h = this._wa(this.man.b1.motions.pickUp.carry, 'hold');
      const ok2 = await this._tw(M.putMs * 0.6, p => { const e = ease(p); this._itemAt(el, { x: top.x + (h.x - top.x) * e, y: top.y + (h.y - top.y) * e - Math.sin(Math.PI * e) * 30 * k }, 1); }, gone);
      if (!ok2) { finishCarry(); return { done: false, aborted: true, carried: true }; }
      this._showB1(M.close); await this.wait(M.closeMs / 1000); if (gone()) { finishCarry(); return { done: false, aborted: true, carried: true }; }
      this._showB1(M.back); await this.wait(M.backMs / 1000); if (gone()) { finishCarry(); return { done: false, aborted: true, carried: true }; }
      // land on the carry stand and glide the item from the batch01 hand point to the live hold so the frame change never snaps it
      this._poseIdleOrCarry(0);
      const c = this._carried, hp = c && this._holdFor(c);
      if (hp) { const io = c.item && hp.items && hp.items[c.item], ix = io ? io[0] : 0, iy = io ? io[1] : 0; const dst = { x: st.x + (hp.hold.x + ix) * k + c.dx * k, y: st.y + (hp.hold.y + iy) * k + c.dy * k };
        const ok3 = await this._tw(250, p => { const e = ease(p); this._itemAt(el, { x: h.x + (dst.x - h.x) * e, y: h.y + (dst.y - h.y) * e }, 1); }, gone); if (!ok3) { finishCarry(); return { done: false, aborted: true, carried: true }; } }
      finishCarry(); this._emit('motionend', { type: 'takeOut', aborted: false });
      return { done: true, layered, item: entry.item };
    } finally { this._interacting = false; if (lin) lin.remove(); }
  }
  // ---------- interaction mechanism (library level, no room code) ----------
  // interact({x, y, kind}, opts) -> Promise<{done, kind, x, standX, contacted, ms}>   kind: 'open' | 'press' (reach with the hand toward x,y) | 'pickup' | 'place' (stoop pose) | 'look' (think pose)
  //   Walks to a standing place beside the target (opts.standOff px, default 0.4 x height, on the side he comes from), reaches, calls opts.onContact(info) at the moment of contact
  //   (the room opens the door / lifts the item / shows the content there; it may return a Promise, waited for up to opts.maxWaitMs, default 8000), then returns to idle (or walks to opts.home).
  //   opts: standOff, reach (seconds before contact, default 0.5), after (seconds held after contact, default 0.5), home (walk back afterwards), onContact, maxWaitMs.
  //   A second call while one runs returns {busy:true}. A stop() call from outside abandons the interaction (its promise never resolves; onContact is not called). The engine only moves and poses the character; the room decides what the interaction does. No frames exist for opening or placing yet: reach uses the point poses, pickup/place the stoop pose.
  async interact(target, o = {}) {
    if (this._interacting) return { done: false, busy: true };
    const kind = target.kind || 'open'; if (!['open', 'press', 'pickup', 'place', 'look'].includes(kind)) throw new Error('unknown interaction kind ' + kind);
    this._interacting = true; let ep0; const t0 = Date.now(), st = this.state; const off = o.standOff != null ? o.standOff : st.height * 0.4; const dir = target.x >= st.x ? 1 : -1; const standX = target.x - dir * off;
    let pose0 = null, handError = null, standX2 = standX; const tf = this.man.tips && this.man.tips.frames; const k0 = this._effK();
    if ((kind === 'open' || kind === 'press') && target.y != null && tf && o.alignHandle !== false) {   // choose the pointing frame whose fingertip is nearest to the handle height, and stand so the fingertip lands on the handle x
      const cands = [['pointRight', 'pointR', dir > 0], ['pointLeft', 'pointL', dir < 0], ['pointUp', 'pointUp', dir > 0], ['pointDown', 'pointDown', dir < 0]].filter(c => c[2] && this.man.poses[c[0]] && tf[c[1]]);
      let best = null; for (const c of cands) { const e = Math.abs((st.y + tf[c[1]].y * k0) - target.y); if (!best || e < best.e) best = { pose: c[0], fr: c[1], e }; }
      if (best) { pose0 = best.pose; handError = Math.round(best.e); standX2 = target.x - tf[best.fr].x * k0 - dir * (o.gap != null ? o.gap : 10); }
    }
    const info = { kind, x: target.x, y: target.y, standX: standX2, handError }; let contacted = false;
    try {
      this.stop(true); ep0 = this._epoch || 0; const gone = () => (this._epoch || 0) !== ep0; if (Math.abs(standX2 - st.x) > 1) await this.walkTo(standX2); if (gone()) return { done: false, aborted: true }; st.facing = dir;   // the point and stoop frames are not mirrored, so facing only matters for later side frames; no squash turn here
      if (gone()) return { done: false, aborted: true };
      const handY = target.y != null ? target.y : st.y - st.height * 0.6;
      const pose = kind === 'pickup' || kind === 'place' ? 'pickup' : kind === 'look' ? 'think' : (pose0 || this._pointPose({ x: target.x, y: handY }));
      this.setPose(pose, 0); await this.wait(o.reach != null ? o.reach : 0.5); if (gone()) return { done: false, aborted: true };
      info.pose = pose; contacted = true; this._emit('interact', info); this._emit('contact', info);
      if (o.onContact) { const r = o.onContact(info); if (r && r.then) await Promise.race([r, new Promise(ok => setTimeout(ok, o.maxWaitMs || 8000))]); }
      if (gone()) return { done: false, aborted: true, contacted };
      await this.wait(o.after != null ? o.after : 0.5); if (gone()) return { done: false, aborted: true, contacted };
      if (o.home != null && Math.abs(o.home - st.x) > 1) await this.walkTo(o.home); if (gone()) return { done: false, aborted: true, contacted };
      this.setPose('idle', 0);
      const tipNow = pose0 && tf ? this.getAnchor('tip') : null; return { done: true, kind, x: target.x, standX: standX2, contacted, pose, handError, reachOk: handError == null ? null : handError <= 0.08 * st.height, ms: Date.now() - t0 };
    } finally { this._interacting = false; }
  }
  wait(sec) { return this.sequence([{ wait: sec }]); }
  pointAt(x, y, hold = 1.2) { return this.sequence([{ pointAt: { x, y }, hold }]); }
  jump(o = {}) { return this.sequence([Object.assign({ jump: true }, o)]); }
  celebrate() { return this.play('celebrate'); }
  wave() { return this.play('wave'); }
  turn(dir) { return this.sequence([{ face: dir }]); }
  get busy() { return !!this.cur || this.queue.length > 0; }
  _run(dt) {
    if (!this.cur) { const a = this.queue.shift(); if (!a) return; this.cur = this._start(a); this._curType = a.call ? null : (Object.keys(a).find(k => !['hold', 'to', 'entering', 'noTransition', 'turnSec', 'pxPerSec', 'hideAfter'].includes(k)) || null); if (this._curType) this._emit('motionstart', { type: this._curType, action: a }); }
    const c = this.cur; if (!c) return;
    if (c.step(dt)) { if (this._curType) this._emit('motionend', { type: this._curType, aborted: false }); this._curType = null; this.cur = null; if (this.queue.length) this._run(0); }
  }
  _start(a) {
    const self = this, st = this.state;
    const done = () => true;
    if (a.call) { a.call(this); return { step: done }; }
    if (a.speed != null) { this.setSpeed(a.speed); return { step: done }; }
    if (a.expr) { this.setExpression(a.expr); return { step: done }; }
    if (a.face) { const to = (a.face === 'left' ? -1 : 1); if (st.facing === to) return { step: done }; let t = 0, flipped = false; const dur = 0.28;
      const tc = this.man.cw && this.man.cw.turnCarry, tcf = (tc && tc.mode === 'palm' && this._carried && this._carried.cw && tc.frames) || null;   // owner switch (manifest cw.turnCarry): 'chest' = idle transient + item fallback, 'palm' = the t45_carry/t315_carry composites
      const tf = ang => { const n = tcf && tcf[String(ang)]; return n && this.man.frames[n] ? n : null; }; const palm45 = tf(45), palm315 = tf(315), palm = palm45 && palm315;
      const cc = this._carried;
      if (palm) this._showFrame(st.facing > 0 ? palm45 : palm315, 0); else this.setPose('idle'); // transient: no approved carry turn frames unless the switch is on
      return { step: dt => { t += dt; const p = clamp(t / dur, 0, 1); if (p >= .5 && !flipped) { st.facing = to; flipped = true; if (palm) self._showFrame(to > 0 ? palm45 : palm315, 0); } self.fx.turn = palm ? 1 : (p < .5 ? 1 - ease(p * 2) * 0.85 : 0.15 + ease((p - .5) * 2) * 0.85); if (cc) cc.behindBody = !palm && p > 0.35 && p < 0.65; if (p >= 1) { self.fx.turn = 1; if (cc) cc.behindBody = false; self._poseIdleOrCarry(0); return true; } return false; } }; } // while carrying, land back on the carry stand of the NEW direction so the item returns to the hold
    if (a.rotateTo != null) { const to = ((Math.round(a.rotateTo / 45) * 45) % 360 + 360) % 360; let cur = this.state.angle || 0; let diff = ((to - cur + 540) % 360) - 180; if (diff === -180) diff = 180; const steps = Math.abs(diff) / 45, dir = Math.sign(diff), per = a.stepSec || 0.16; let t = 0, k = 0; this.state.walking = false;
      return { step: dt => { t += dt; const want = Math.min(steps, Math.floor(t / per)); while (k < want) { k++; self.setAngle(cur + dir * 45 * k); } return t >= steps * per + 0.1 || steps === 0; } }; }
    if (a.wait != null) { let t = 0; return { step: dt => (t += dt) >= a.wait }; }
    if (a.pose) { this.setPose(a.pose); let t = 0; const hold = a.hold == null ? 1 : a.hold; return { step: dt => (t += dt) >= hold }; }
    if (a.pointAt) return this._start({ pose: this._pointPose(a.pointAt), hold: a.hold == null ? 1.2 : a.hold });
    if (a.play) return this._clip(a.play, a);
    if (a.jump) return this._jump(a);
    if (a.walkTo != null || a.walkBy != null) return this._walk(a.walkTo != null ? a.walkTo : st.x + a.walkBy, a);
    if (a.enter) { const w = this.container.clientWidth || 1000; const fromX = a.enter === 'left' ? -st.height * 0.4 : w + st.height * 0.4; st.x = fromX; this.show(); const to = a.to != null ? a.to : w / 2; return this._walk(to, Object.assign({}, a, { entering: true })); }
    if (a.exit) { const w = this.container.clientWidth || 1000; const toX = a.exit === 'left' ? -st.height * 0.5 : w + st.height * 0.5; return this._walk(toX, Object.assign({}, a, { hideAfter: true })); }
    if (a.say) { return this._say(a.say); }
    return { step: done };
  }
  _pointPose({ x, y }) {
    const dx = x - this.state.x, dy = y - (this.state.y - this.state.height * 0.65);
    if (Math.abs(dy) > Math.abs(dx) * 0.9) return dy < 0 ? 'pointUp' : 'pointDown';
    return dx >= 0 ? 'pointRight' : 'pointLeft';
  }
  _clip(name, a) {
    const c = this.man.clips[name]; if (!c) throw new Error('unknown clip ' + name);
    const self = this; let t = 0; const fps = c.fps * (this.state.calm ? 0.75 : 1); const n = c.frames.length; const total = n / fps; let last = -1; const loops = a.loops || 1;
    this.state.walking = false;
    return { step: dt => { t += dt; const idx = Math.min(n - 1, Math.floor(t * fps)); if (idx !== last) { last = idx; self._showFrame(c.frames[idx], 0); if (!self.state.calm && n > 2) self.fx.squash = idx === n - 1 ? -0.03 : 0.035; /* small anticipation/settle so a cut between poses reads as motion, no crossfade */ } if (name === 'celebrate' && !self.state.calm && (c.frames[idx] === 'jump')) self.fx.jump = Math.max(self.fx.jump, 0.0); if (t >= total * (c.loop ? loops : 1)) { return true; } return false; } };
  }
  _jump(a) {
    const self = this; let t = 0; const dur = (a.dur || 0.7), h = this.state.calm ? 0.0 : (a.h || 0.16); this.setPose('jump', 0);
    return { type: 'jump', step: dt => { t += dt; const p = clamp(t / dur, 0, 1); self.fx.jump = Math.sin(p * Math.PI) * h; if (p >= 1) { self.fx.jump = 0; self.fx.squash = 0.12; self.setPose('idle', 0); return true; } return false; } };
  }
  _walk(toX, a) {
    const self = this, st = this.state; const speed = (a.pxPerSec || st.height * 0.8);
    const dir = toX >= st.x ? 1 : -1; st.facing = dir; const cwc = this._carried && this._carried.cw && this.man.cw && this.man.cw.clips; const clip = cwc && cwc[dir < 0 ? 'walkL' : 'walk'] && cwc[dir < 0 ? 'walkL' : 'walk'].frames.every(n => this.man.frames[n]) ? cwc[dir < 0 ? 'walkL' : 'walk'] : (dir < 0 && this.man.clips.walkL) ? this.man.clips.walkL : this.man.clips.walk; const strideFull = st.height * (clip.stride || this.opts.strideFactor); const stride = Math.min(strideFull, Math.max(0.55 * strideFull, Math.abs(toX - st.x) / 0.45));
    let phase = 0; st.walking = true; this.fx.turn = 1; const x0 = st.x, y0 = st.y, ramp = Math.max(30, st.height * 0.2);
    // real in-between frames for start and stop: front view -> 3/4 -> profile (the existing t45/t90 or t315/t270 turn frames), then back. No crossfade.
    const pre = (dir > 0 ? ['t45', 't90'] : ['t315', 't270']).filter(n => this.man.frames[n]); const useT = !st.calm && !a.entering && !a.noTransition && !cwc && pre.length === 2; const per = a.turnSec || 0.1; // old-art turn frames are skipped while carrying cw art (they have no hold: the item would hang at the waist)
    let stage = useT ? 'in' : 'walk', ti = 0, tt = 0, outSeq = null;
    return { step: dt => {
      if (stage === 'in') { tt += dt * st.speed; self.fx.lean = st.calm ? 0 : 1.6 * clamp(tt / (per * pre.length), 0, 1); const k = Math.floor(tt / per); if (k >= pre.length) { stage = 'walk'; } else { self._showFrame(pre[k], 0); return false; } }
      if (stage === 'out') { tt += dt * st.speed; self.fx.lean = st.calm ? 0 : 1.6 * clamp(1 - tt / (per * 0.75 * outSeq.length), 0, 1); const k = Math.floor(tt / (per * 0.75)); if (k >= outSeq.length) { self.fx.lean = 0; st.walking = false; self._poseIdleOrCarry(0); return true; } self._showFrame(outSeq[k], 0); return false; }
      // ease in and out (slow first step, soft stop) so a short walk still shows several frames; the stride also shrinks for short walks (never below 55%)
      const vert = a.toY != null && Math.abs(toX - x0) < 0.15 * Math.abs(a.toY - y0); const dFrom = vert ? Math.abs(st.y - y0) : Math.abs(st.x - x0), dTo = vert ? Math.abs(a.toY - st.y) : Math.abs(toX - st.x); const ease = st.calm ? 1 : Math.max(0.3, Math.min(1, 0.3 + 0.7 * Math.min(dFrom, dTo) / ramp));
      if (vert) { const mv = Math.min(dTo, speed * 0.7 * ease * dt); st.y += mv * Math.sign(a.toY - y0); phase += mv / stride; const fv = Math.floor(phase * clip.frames.length) % clip.frames.length; self._showFrame(clip.frames[fv], 0); self.fx.bob = st.calm ? 0 : -Math.abs(Math.sin(phase * Math.PI * 2)) * (clip.bob || 5) * 0.5; if (Math.abs(a.toY - st.y) < 0.5) { self.fx.bob = 0; st.walking = false; self._poseIdleOrCarry(0); return true; } return false; }
      const dx = toX - st.x; const move = Math.min(Math.abs(dx), speed * ease * dt) * dir; st.x += move; phase += Math.abs(move) / stride; if (a.toY != null) { const tot = Math.abs(toX - x0); const fr = tot < 1 ? 1 : clamp(Math.abs(st.x - x0) / tot, 0, 1); st.y = y0 + (a.toY - y0) * fr; }
      self.fx.lean = 0; const f = Math.floor(phase * clip.frames.length) % clip.frames.length; self._showFrame(clip.frames[f], 0);
      self.fx.bob = st.calm ? 0 : -Math.abs(Math.sin(phase * Math.PI * 2 * 1)) * (clip.bob || 5) * 0.5;
      if (Math.abs(toX - st.x) < 0.5) {
        self.fx.bob = 0; if (!useT) self.fx.lean = 0;
        if (a.hideAfter) { self.fx.lean = 0; st.walking = false; self.hide(); return true; }
        if (useT) { stage = 'out'; tt = 0; outSeq = [pre[1], pre[0]]; return false; }
        st.walking = false; self._poseIdleOrCarry(0); return true; }
      return false; } };
  }
  // ---------- speech / lip sync ----------
  // say({ visemes:[{t:0,v:'a'},{t:.12,v:'closed'},...], duration })  or  say({ analyser })  (WebAudio AnalyserNode, mouth follows the level)
  // The engine never generates audio. Without mouth art the head bobs slightly while "speaking".
  _say(o) {
    const self = this, st = this.state; let t = 0; st.speaking = true; let i = 0; const vis = o.visemes || [];
    const buf = o.analyser ? new Uint8Array(o.analyser.fftSize) : null; const dur = o.duration || (vis.length ? vis[vis.length - 1].t + 0.2 : 1);
    const setM = v => { if (st.mouth !== v) { st.mouth = v; self._face(); self._emit('mouth', v); } };
    return { step: dt => {
      t += dt;
      if (buf) { o.analyser.getByteTimeDomainData(buf); let s = 0; for (const b of buf) s += (b - 128) * (b - 128); const rms = Math.sqrt(s / buf.length) / 128; setM(rms < 0.02 ? 'closed' : rms < 0.06 ? 'mid' : rms < 0.12 ? 'a' : 'open'); }
      else { while (i < vis.length && vis[i].t <= t) setM(vis[i++].v); }
      const end = o.untilEnded ? !!o.untilEnded() : t >= dur;
      if (end) { st.speaking = false; setM('closed'); return true; } return false; } };
  }
  say(o) { return this.sequence([{ say: o }]); }
  destroy() { if (this.opts.standFirst === true) this._disposed = true; cancelAnimationFrame(this._raf); this.root.remove(); if (this._frontEl) { this._frontEl.remove(); this._frontEl = null; } /* the front-arm overlay lives in the container, not in root */ }
}
export default createMascot;

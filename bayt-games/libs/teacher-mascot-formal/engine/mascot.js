/*!
 * TeacherMascot engine (library: teacher-mascot-formal)
 * Dependency-free canvas 2D motion engine. Works in any page (UMD global `TeacherMascot`, or ES import via default export shim at the bottom).
 * Independent of the Bayt al-huruf engine. See ../docs/INTEGRATION_GUIDE.md.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TeacherMascot = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CANVAS_W = 1280, CANVAS_H = 1760;
  var ANCHOR_X = 620, IDLE_FOOT_Y = 1691, IDLE_HEIGHT = 1477; // idle figure: head top y=216 .. feet y=1691 in canvas units
  var EASE = {
    lin: function (t) { return t; },
    io: function (t) { return 0.5 - 0.5 * Math.cos(Math.PI * t); },
    out: function (t) { return 1 - (1 - t) * (1 - t); },
    in: function (t) { return t * t; },
    launch: function (t) { return 0.5 * (1 - (1 - t) * (1 - t)) + 0.5 * (0.5 - 0.5 * Math.cos(Math.PI * t)); } /* take-off: starts with some speed from the crouch, not instantly at full speed, slows to zero at the top */
  };
  /** Per-frame durations of an 8-pose cycle: frame i is shown while the body covers half of the steps before and after it. */
  function prepC8(c8) {
    if (c8._d) return; var n8 = c8.frames.length, dl = c8.delta, sum = 0, j, w = [], tw = 0;
    for (j = 0; j < n8; j++) { sum += dl[j]; w[j] = (dl[(j + n8 - 1) % n8] + dl[j]) / 2; }
    var avgw = sum / n8; for (j = 0; j < n8; j++) { w[j] = Math.max(w[j], (c8.minShare || 0.6) * avgw); tw += w[j]; }
    c8._d = w.map(function (x) { return x / tw * n8 * c8.frameMs; }); c8._T = n8 * c8.frameMs; c8._sum = sum;
  }
  /** TRIAL: choose the stop-phase move fraction (within [lo,hi], nearest to base) so that the cycle ends on one of the allowed frames, which matches the feet at the cycle -> stop join. Distance and arrival are unchanged (only the share of the distance covered during the stop phases changes). Cycle clock at stop entry = (durNom - mvS*tS - mvE*tE) * rate. Returns base when none is reachable. */
  function stopMove(c8, allowed, durNom, rate, mvS, tS, tE, base, lo, hi) {
    if (!allowed || !allowed.length) return base; prepC8(c8);
    var T = c8._T, acc = 0, ok = [], i, m, best = base, bd = 9; for (i = 0; i < c8.frames.length; i++) { if (allowed.indexOf(c8.frames[i]) >= 0) ok.push([acc + 0.2 * c8._d[i], acc + 0.8 * c8._d[i]]); acc += c8._d[i]; }
    for (m = lo; m <= hi + 1e-9; m += 0.005) { var ph = (((durNom - mvS * tS - m * tE) * rate % T) + T) % T; for (i = 0; i < ok.length; i++) if (ph >= ok[i][0] && ph <= ok[i][1] && Math.abs(m - base) < bd) { bd = Math.abs(m - base); best = m; } }
    return best;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function loadImage(url) {
    return new Promise(function (res, rej) {
      var im = new Image(); im.decoding = 'async';
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error('mascot: cannot load ' + url)); };
      im.src = url;
    });
  }
  function fetchJSON(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error('mascot: ' + url + ' ' + r.status); return r.json(); }); }

  // ---- rough Arabic text -> viseme timeline (placeholder lip sync until the owner's recordings exist) ----
  var AR_VISEME = {
    'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'a', 'ع': 'a', 'ه': 'a', 'ح': 'a', 'خ': 'a', 'غ': 'a', 'ق': 'a',
    'و': 'o', 'ؤ': 'o', 'ُ': 'o', 'ي': 'e', 'ى': 'e', 'ئ': 'e', 'ِ': 'e', 'َ': 'a',
    'م': 'm', 'ب': 'm', 'ف': 'f', 'ث': 'th', 'ذ': 'th', 'ظ': 'th', 'س': 's', 'ص': 'e', 'ش': 'e', 'ز': 'e',
    'ت': 'e', 'د': 'e', 'ط': 'e', 'ن': 'e', 'ل': 'e', 'ر': 'e', 'ك': 'e', 'ج': 'e', 'ض': 'a'
  };
  function textToVisemes(text, durationMs) {
    var chars = Array.prototype.filter.call(String(text), function (c) { return AR_VISEME[c] || c === ' '; });
    if (!chars.length) return [{ t: 0, v: 'closed' }];
    var step = durationMs / chars.length, out = [], last = null;
    chars.forEach(function (c, i) {
      var v = c === ' ' ? 'closed' : AR_VISEME[c];
      if (v !== last) { out.push({ t: Math.round(i * step), v: v }); last = v; }
    });
    out.push({ t: durationMs, v: 'closed' });
    return out;
  }

  function Mascot(lib, opts) {
    this.lib = lib; this.opts = opts;
    this.container = opts.container;
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', opts.label || 'المعلم');
    this.canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;';
    if (getComputedStyle(this.container).position === 'static') this.container.style.position = 'relative';
    this.container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.listeners = {};
    this.speed = opts.speed || 1;
    this.reduced = !!opts.reducedMotion;
    this.autoBlink = opts.autoBlink !== false;
    this.itemOwner = opts.itemOwner || null; /* 'scene' = garden scene owns placed items (events itemplace/itempick) */
    this.height = opts.height || 420;       // display height of the standing figure, CSS px
    this.pos = { x: opts.x != null ? opts.x : 0, y: opts.y != null ? opts.y : 0 }; // feet centre / ground line, CSS px in container
    this.flip = false;                      // true = facing the viewer's left (walk frames are drawn facing right)
    this.visible = true; this.alpha = 1;
    this.expression = null; this.mouth = null; this.gaze = null;
    this.blinkT = 0; this.nextBlink = 1500 + Math.random() * 3000;
    this.cur = { frame: 'idle', prev: null, fadeT: 1, handRot: 0, tr: { dy: 0, sx: 1, sy: 1, rot: 0 } };
    this.job = null;       // running motion/sequence job
    this.speech = null;
    this.t = 0; this.last = 0; this.raf = 0; this.stats = { frames: 0 };
    this._resize = this.resize.bind(this); window.addEventListener('resize', this._resize);
    this.resize();
    this._tick = this.tick.bind(this); this.raf = requestAnimationFrame(this._tick);
    this.play('idle', { loop: true, silent: true });
  }
  var P = Mascot.prototype;

  P.on = function (ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); return this; };
  P.emit = function (ev, data) { (this.listeners[ev] || []).forEach(function (f) { try { f(data); } catch (e) { console.error(e); } }); };
  P.resize = function () {
    var r = this.container.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    this.cssW = r.width; this.cssH = r.height;
    this.canvas.width = Math.max(1, Math.round(r.width * d)); this.canvas.height = Math.max(1, Math.round(r.height * d)); this.dpr = d;
  };
  P.unit = function () { return this.height / IDLE_HEIGHT; };

  // ----- public API -----
  P.setPosition = function (x, y) { this.pos.x = x; if (y != null) this.pos.y = y; return this; };
  P.setScale = function (heightPx) { this.height = heightPx; return this; };
  /** TRIAL: carry a bag in the right (watch) hand. Loads carry/carry.json once. Returns a promise. */
  P.setCarry = function (on) {
    var self = this, L = this.lib; this.carryOn = !!on; if (!on || L.carry) return Promise.resolve(this);
    return fetchJSON(L.base + 'carry/carry.json').then(function (cj) {
      var jobs = [loadImage(L.base + 'carry/' + cj.bag.img).then(function (im) { cj.bagImg = im; })]; cj.handImgs = {};
      Object.keys(cj.frames).forEach(function (n) { jobs.push(loadImage(L.base + 'carry/hand_' + n + '.webp').then(function (im) { cj.handImgs[n] = im; })); });
      return Promise.all(jobs).then(function () { L.carry = cj; return self; });
    });
  };
  P.setSpeed = function (v) { this.speed = clamp(v, 0.25, 4); return this; };
  P.setReducedMotion = function (b) { this.reduced = !!b; return this; };
  P.setVisible = function (b) { this.visible = !!b; return this; };
  P.setFacing = function (dir) { // 'left'|'right' (viewer's left/right); front poses are symmetric enough to mirror only for walking/side frames
    this.flip = dir === 'left'; return this;
  };
  P.setExpression = function (name) {
    if (name && !this.lib.faces.faces[name]) throw new Error('mascot: unknown expression ' + name);
    this.expression = name || null; this.emit('expression', name); return this;
  };
  P.setMouth = function (v) {
    if (v === 'closed') v = 'm_closed';
    if (v && v.indexOf('m_') !== 0) v = 'm_' + v;
    if (v && !this.lib.faces.faces[v]) v = null; // 'th'/'s' fall back
    this.mouth = v || null; return this;
  };
  P.setGaze = function (dir) { this.gaze = dir ? 'look_' + { left: 'l', right: 'r', up: 'up', down: 'down' }[dir] : null; return this; };
  P.getState = function () {
    return { frame: this.cur.frame, expression: this.expression, mouth: this.mouth, x: this.pos.x, y: this.pos.y, height: this.height, flip: this.flip,
      motion: this.job ? this.job.name : null, speaking: !!this.speech, reduced: this.reduced, speed: this.speed };
  };
  /** Screen position (CSS px in container) of a named anchor of the current pose: 'tip' (fingertip), 'head', 'feet'. */
  P.getAnchor = function (name) {
    var u = this.unit(), m = this.lib.frames[this.cur.frame], s = this.flip ? -1 : 1;
    var p = name === 'tip' && m.tip ? m.tip : name === 'head' ? [ANCHOR_X, 330] : [ANCHOR_X, m.footY];
    var gy = this.groundOf(m);
    return { x: this.pos.x + s * (p[0] - ANCHOR_X) * u, y: this.pos.y + (p[1] - gy) * u };
  };
  P.groundOf = function (m) { return m.air ? IDLE_FOOT_Y : m.footY; };
  P.stop = function () { this.prop = null; if (this.job) { this.job.cancel(); this.job = null; } return this; };
  P.getItem = function () { return this.item ? { name: this.item.name, x: this.item.x, y: this.item.y } : null; };
  P.clearItem = function () { this.item = null; return this; };
  P.idle = function () { return this.play('idle', { loop: true, silent: true }); };

  /** Play a named motion from motions.json. opts: {loop, speed, expression, silent}. Returns a Promise resolved at motion end (never for loops until stopped). */
  P.play = function (name, opts) {
    opts = opts || {};
    var m = this.lib.motions[name];
    if (!m) return Promise.reject(new Error('mascot: unknown motion ' + name));
    this.stop();
    var self = this, job = { name: name, t: 0, i: -1, stepT: 0, loop: opts.loop != null ? opts.loop : !!m.loop, speed: opts.speed || 1, done: false, cancelled: false };
    job.steps = m.steps; job.hold = !!m.hold;
    if (opts.expression || m.expression) this.setExpression(opts.expression || m.expression);
    if (m.flip != null) this.flip = m.flip; // fixed facing for e.g. pointing
    if (m.flipFrom) job.flipFrom = true;
    var p = new Promise(function (res) { job.resolve = res; });
    job.cancel = function () { job.cancelled = true; job.resolve({ name: name, cancelled: true }); };
    this.job = job; this.enterStep(job, 0);
    if (!opts.silent) this.emit('motionstart', { name: name });
    job.silent = !!opts.silent;
    return p;
  };
  P.enterStep = function (job, i) {
    var s = job.steps[i]; job.i = i; job.stepT = 0;
    var c = this.cur;
    var target = this.reduced && s.rm ? s.rm : s;
    if (c.frame !== target.f) { /* per-step cross-fade: armed only when the data asks for one (s.fade), otherwise the hard switch stays */
      var fd = this.reduced ? 0 : (s.fade || 0);
      c.prev = fd > 0 ? c.frame : null; c.fadeT = fd > 0 ? 0 : 1; c.fadeMs = fd > 0 ? fd : 1; c.frame = target.f; }
    var prevPropId = (this.prop && this.prop.id) || this._sceneProp || null; /* TRIAL contact fix: id of the floor prop in view before this step, for the itempick event when the pick marker (keep:false) sits on the grip step where book is null */
    if (s.book !== undefined) { var pd = this.lib.propDefs && this.lib.propDefs[s.book]; this.prop = (s.book && !(this.itemOwner === 'scene' && s.keep === true) && this.lib.propImgs && this.lib.propImgs[s.book]) ? { id: s.book, img: this.lib.propImgs[s.book], x: this.pos.x, y: this.pos.y, at: pd.at } : null; } /* TRIAL: independent floor book, fixed in the world, switched off at the grip frame */
    if (s.book !== undefined && this.itemOwner === 'scene') { this._sceneProp = s.book || null; this.prop = null; } /* TRIAL contact fix: in scene mode the scene draws the floor item until the contact event, so the engine must not draw its own copy of it */
    if (s.keep !== undefined) { var kd = this.lib.propDefs && this.lib.propDefs[s.book]; var it0 = (s.keep && kd && this.lib.propImgs[s.book]) ? { id: s.book, name: s.book, img: this.lib.propImgs[s.book], x: this.pos.x, y: this.pos.y, at: kd.at, size: kd.size || null, unit: this.unit() } : null;
      if (it0) { this.emit('itemplace', { id: it0.id, x: it0.x, y: it0.y, at: it0.at, unit: it0.unit, img: it0.img, flip: this.flip }); } else if (s.keep === false) { this.emit('itempick', { id: s.book || prevPropId }); }
      this.item = (it0 && this.itemOwner !== 'scene') ? it0 : null; } /* TRIAL: itemOwner 'scene' = the garden scene owns the item: the engine only emits itemplace (id, x, y in container CSS px, canvas-unit top-left 'at', unit) and itempick (id) and never draws or stores it; default stays the standalone keepProp */ /* TRIAL keepProp: a placed item stays in the world (item) until a motion takes it (keep:false), clearItem() or destroy */
    job.chFrom = {}; job.chTo = {}; ['hand', 'handL', 'handR'].forEach(function (ch) { job.chFrom[ch] = c[ch + 'Rot'] || 0; job.chTo[ch] = s[ch] || 0; });
    job.from = { dy: c.tr.dy, sx: c.tr.sx, sy: c.tr.sy, rot: c.tr.rot };
    job.to = { dy: s.dy || 0, sx: s.sx || 1, sy: s.sy || 1, rot: s.rot || 0 };
    if (s.fromDy != null && !this.reduced) { job.from.dy = s.fromDy; c.tr.dy = s.fromDy; } /* snap the vertical offset at the start of a step (a pose whose feet are not at the same height as the previous one) */
    if (this.reduced) { job.to.dy = 0; job.to.rot = 0; job.to.sx = 1; job.to.sy = 1; }
    job.ease = EASE[s.ease || 'io'];
    job.stepMs = s.ms; job.step = s;
    if (s.ex) this.setExpression(s.ex === 'none' ? null : s.ex);
    if (s.facing) this.flip = s.facing === 'left';
    if (s.flipToggle) this.flip = !this.flip;
  };
  /** Run an array of motions / actions. Item forms: 'wave' | {play:'wave',speed} | {wait:ms} | {expression:'happy'} | {moveTo:x,walk:true} | {speak:[...]} | {call:fn} | {pointAt:el}. */
  P.sequence = function (items) {
    var self = this, cancelled = false;
    var chain = items.reduce(function (p, it) {
      return p.then(function () {
        if (cancelled) return;
        if (typeof it === 'string') return self.play(it);
        if (it.play) return self.play(it.play, it);
        if (it.wait != null) return new Promise(function (r) { setTimeout(r, it.wait / self.speed); });
        if (it.expression !== undefined) { self.setExpression(it.expression); return; }
        if (it.moveTo != null) return self.moveTo(it.moveTo, it);
        if (it.speak) return self.speak(it.speak, it);
        if (it.pointAt) return self.pointAt(it.pointAt, it);
        if (it.call) return it.call(self);
      });
    }, Promise.resolve());
    chain.cancel = function () { cancelled = true; self.stop(); };
    return chain;
  };

  /** Walk (or glide when reduced motion) so the feet centre reaches x (CSS px in container). Faces the travel direction, then settles to idle facing front. */
  P.moveTo = function (x, opts) {
    opts = opts || {};
    var self = this, dist = x - this.pos.x;
    if (Math.abs(dist) < 2) return Promise.resolve();
    this.stop();
    var dir = dist > 0 ? 'right' : 'left';
    var W = this.lib.walk, c8 = (!this.reduced && (dir === 'right' ? W.cycle8 : W.cycle8L)) || null, walkPx = c8 ? (c8.delta.reduce(function (a, b) { return a + b; }, 0) / c8.delta.length) * this.unit() / (c8.frameMs / 1000) : W.stepUnits * this.unit() / (2 * W.frameMs / 1000); /* ground speed matched to the stride so feet do not slide */
    var pxPerSec = (opts.pxPerSec || (this.reduced ? this.height * 1.2 : walkPx)) * this.speed * (opts.speedFactor || 1);
    var dur = Math.abs(dist) / pxPerSec * 1000;
    /* TRIAL (teacher-formal-trial21): optional start/stop frame sets from lib.walk.startL/stopL (left) and startR/stopR (right). Phases move at a fraction (move) of the walk speed; total time is extended so the distance is covered. Off when absent, reduced motion, or the walk is short. */
    var Wk = this.lib.walk, tS = 0, tE = 0, mv = 1, dur0 = dur, sc = 1, rateF = 1, mvE = 1; /* sc: start/stop phases shorten at speeds above 1 so they still fit short fast walks */
    var SS = Wk[dir === 'left' ? 'startL' : 'startR'], SE = Wk[dir === 'left' ? 'stopL' : 'stopR']; if (!this.reduced && c8 && SS && SE) { sc = Math.min(1, 1 / (this.speed * (opts.speedFactor || 1))); tS = SS.frames.length * SS.ms * sc; tE = SE.frames.length * SE.ms * sc; mv = SS.move != null ? SS.move : 0.35; if (dur > tS + tE + 500 * sc) { mvE = stopMove(c8, SE.after, dur, this.speed * (opts.speedFactor || 1), mv, tS, tE, SE.move != null ? SE.move : mv, SE.moveMin != null ? SE.moveMin : 0.05, SE.moveMax != null ? SE.moveMax : 0.6); dur = dur + (1 - mv) * tS + (1 - mvE) * tE; } else { tS = 0; tE = 0; mv = 1; mvE = 1; } }
    var cur = this.cur;
    var job = { name: 'walk', rate: this.speed * (opts.speedFactor || 1) * rateF, c8: c8, loop: false, cancelled: false, custom: true, t: 0, dur: dur, SS: SS, SE: SE, tS: tS, tE: tE, sc: sc, mv: mv, mvE: mvE, dur0: dur0, x0: this.pos.x, x1: x, speed: 1, silent: true };
    if (tS && c8) { /* TRIAL: predicted plant offset at the end of the cycle; the base path ends short by it (held offset + base = target). The walk time is chosen so that the base keeps the cycle's own ground speed (walkPx): scan the duration for the consistent value, so the stance foot does not slide in the cycle. */
      var dur0o = dur0, duro = dur, bs = pxPerSec / 1000, dirS = x > job.x0 ? 1 : -1, distA = Math.abs(x - job.x0), best = null, dc;
      prepC8(c8);
      for (dc = -700; dc <= 700; dc += 2) {
        var d0 = dur0o + dc; if (d0 < mv * tS + mvE * tE + 200) continue;
        var jtE = (d0 - mv * tS - mvE * tE) * job.rate, TT = c8._T, cy = Math.floor(jtE / TT), tcc = jtE - cy * TT, cii = 0, accc = 0, cumm = 0;
        while (cii < c8.frames.length - 1 && tcc >= accc + c8._d[cii]) { accc += c8._d[cii]; cumm += c8.delta[cii]; cii++; }
        var oP = (c8.plant == null ? 0.6 : c8.plant) * (cy * c8._sum + cumm - c8._sum / TT * jtE), err = Math.abs(d0 * bs - (distA - oP * this.unit() * dirS * dirS)) + Math.abs(oP) * this.unit() * 0.02;
        if (!best || err < best.err) best = { err: err, dc: dc, off: oP };
      }
      dur0 = dur0o + best.dc; dur = duro + best.dc; job.dur = dur; job.dur0 = dur0;
      job.x1 = x - best.off * this.unit() * dirS; job.offPred = best.off;
    }
    var p = new Promise(function (res) { job.resolve = res; });
    job.cancel = function () { job.cancelled = true; job.resolve({ name: 'walk', cancelled: true }); };
    this.flip = false; job.left = dir === 'left'; /* left uses the real left-facing frames, not a mirror */
    job.frames = this.reduced ? ['idle'] : ['a45', 'walk1', 'walk2', 'walk3', 'walk4'];
    job.stride = 0; job.walkIdx = 0; job.finish = function () { self.flip = !!opts.endFlip; };
    this.job = job; this.emit('motionstart', { name: 'walk' });
    var self2 = this;
    return p.then(function (r) { if (r.cancelled || opts.keepPose) return r; if (self2.reduced || opts.settle === false) { self2.idle(); return r; } var sn = dir === 'left' ? 'walk_settle_l' : 'walk_settle_r'; self2.flip = !!opts.endFlip; return self2.play(sn, { silent: true }).then(function (r2) { if (!r2 || !r2.cancelled) self2.idle(); return r; }); });
  };
  P.enter = function (side, opts) {
    opts = opts || {}; var w = this.cssW, margin = this.height * 0.5, target = opts.x != null ? opts.x : w * 0.5;
    this.setPosition(side === 'left' ? -margin : w + margin); this.visible = true;
    return this.moveTo(target, opts);
  };
  P.exit = function (side, opts) { var w = this.cssW, margin = this.height * 0.6; var self = this; return this.moveTo(side === 'left' ? -margin : w + margin, opts).then(function () { self.visible = false; }); };
  /** Point at a DOM element, a {x,y} CSS point in the container, or a client {clientX,clientY}. opts: {approach:true, holdMs:1400}. */
  P.pointAt = function (target, opts) {
    opts = opts || {}; var self = this, pt, rectOf = null;
    if (target && target.getBoundingClientRect) {
      var r = target.getBoundingClientRect(), cr = this.container.getBoundingClientRect();
      var rectOf = { left: r.left - cr.left, right: r.right - cr.left };
      pt = { x: r.left + r.width / 2 - cr.left, y: r.top + r.height / 2 - cr.top };
    } else if (target && target.clientX != null) { var c2 = this.container.getBoundingClientRect(); pt = { x: target.clientX - c2.left, y: target.clientY - c2.top }; }
    else pt = target;
    var head = this.getAnchor('head'), dx = pt.x - head.x, dy = pt.y - head.y;
    if (opts.avoidCover && rectOf) { pt = { x: dx >= 0 ? rectOf.left - 10 : rectOf.right + 10, y: pt.y }; } // fingertip stops at the near edge, never over the word or picture
    var name;
    if (Math.abs(dy) > Math.abs(dx) * 1.1) name = dy < 0 ? 'point_up' : 'point_down';
    else name = dx >= 0 ? 'point_right' : 'point_left';
    var go = Promise.resolve();
    if (opts.approach && (name === 'point_right' || name === 'point_left')) {
      var frame = this.lib.frames[name === 'point_right' ? 'point_r' : 'point_l'], u = this.unit();
      var tipOff = (frame.tip[0] - ANCHOR_X) * u; // signed, in screen direction (frames are authored unflipped)
      go = this.moveTo(pt.x - tipOff - (name === 'point_right' ? 12 : -12) , { keepPose: false });
    }
    return go.then(function () { return self.play(name, { holdMs: opts.holdMs }); });
  };

  /** Speech. Accepts a viseme timeline [{t:ms,v:'a'|'o'|'e'|'u'|'m'|'f'|'closed'}], a string (rough Arabic text based timing, needs opts.durationMs), or an HTMLAudioElement (amplitude driven). */
  P.speak = function (src, opts) {
    opts = opts || {}; var self = this; this.stopSpeaking();
    var sp = { t: 0, tl: null, audio: null, resolve: null, an: null };
    var p = new Promise(function (r) { sp.resolve = r; });
    if (typeof src === 'string') sp.tl = textToVisemes(src, opts.durationMs || Math.max(900, src.length * 70));
    else if (Array.isArray(src)) sp.tl = src;
    else if (src && src.play) { sp.audio = src; sp.audioOwned = false; sp.timing = Array.isArray(opts.timing) ? opts.timing : null; this._attachAnalyser(sp); }
    if (sp.tl) sp.end = sp.tl[sp.tl.length - 1].t;
    this.speech = sp; this.emit('speakstart', {});
    if (sp.audio && opts.play !== false) { try { sp.audio.play(); } catch (e) {} }
    return p;
  };
  P._attachAnalyser = function (sp) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!this.actx) this.actx = new AC();
      if (!sp.audio.__mascotSrc) { sp.audio.__mascotSrc = this.actx.createMediaElementSource(sp.audio); sp.audio.__mascotSrc.connect(this.actx.destination); } /* TRIAL: the sound path is connected once; each speak adds only a listen-only analyser that is removed on stop (no doubled sound, no leaked nodes) */
      sp.an = this.actx.createAnalyser(); sp.an.fftSize = 512; sp.audio.__mascotSrc.connect(sp.an);
      sp.buf = new Uint8Array(sp.an.fftSize);
    } catch (e) { sp.an = null; }
  };
  P.stopSpeaking = function () {
    if (this.speech) { var s = this.speech; this.speech = null; this.mouth = null;
      /* TRIAL: stop only the audio element handed to speak() (the teacher's own clip). Other sounds are never touched. */
      if (s.audio) { var ended = false; try { ended = !!s.audio.ended; if (!s.audio.paused) s.audio.pause(); if (!ended && !s.natural) s.audio.currentTime = 0; } catch (e) {} }
      if (s.an) { try { s.audio.__mascotSrc.disconnect(s.an); } catch (e) {} s.an = null; s.buf = null; }
      s.resolve({ stopped: true }); this.emit('speakend', {}); }
    return this;
  };
  P._speechTick = function (dt) {
    var sp = this.speech; if (!sp) return; sp.t += dt;
    if (sp.tl) {
      var v = 'closed'; for (var i = 0; i < sp.tl.length; i++) { if (sp.tl[i].t <= sp.t) v = sp.tl[i].v; else break; }
      this.setMouth(v); if (sp.t >= sp.end) this.stopSpeaking();
    } else if (sp.audio) {
      var win = null;
      if (sp.timing) { // per-clip timing file: target-sound windows in ms of the audio's own playback position
        var pos = sp.audio.currentTime * 1000;
        if (!sp.audio.paused && !sp.audio.ended) for (var w = 0; w < sp.timing.length; w++) if (pos >= sp.timing[w].a && pos < sp.timing[w].b) { win = sp.timing[w]; break; }
      }
      if (win) this.setMouth(win.v);
      else if (sp.timing && (sp.audio.paused || sp.audio.ended)) this.setMouth('closed');
      else if (sp.an) {
        sp.an.getByteTimeDomainData(sp.buf); var s = 0; for (var k = 0; k < sp.buf.length; k++) { var d = (sp.buf[k] - 128) / 128; s += d * d; }
        var lvl = Math.sqrt(s / sp.buf.length);
        this.setMouth(lvl < 0.02 ? 'closed' : lvl < 0.06 ? 'u' : lvl < 0.12 ? 'o' : (Math.floor(sp.t / 110) % 2 ? 'a' : 'e'));
      } else this.setMouth(Math.floor(sp.t / 130) % 2 ? 'a' : 'closed');
      if (sp.audio.ended) { sp.natural = true; this.stopSpeaking(); }
    }
  };

  // ----- frame loop -----
  P.tick = function (now) {
    this.raf = requestAnimationFrame(this._tick);
    var dt = this.last ? Math.min(100, now - this.last) : 16; this.last = now; this.t += dt;
    this.update(dt * this.speed); this._speechTick(dt); this.draw();
  };
  P.update = function (dt) {
    var c = this.cur, job = this.job;
    if (this.carryOn && this.lib.carry) { var cmU = this.lib.carry.frames[c.frame]; this.carryAng = (this.carryAng || 0) + (((cmU && cmU.swing) || 0) - (this.carryAng || 0)) * Math.min(1, dt / 140); } /* TRIAL carry layer: limited pendulum lag, eased so the bag does not flip between frames */
    if (c.fadeT < 1) c.fadeT = Math.min(1, c.fadeT + dt / Math.max(1, c.fadeMs || 120)); else c.prev = null;
    if (this.autoBlink && !this.reduced) {
      this.nextBlink -= dt; if (this.nextBlink <= 0 && !this.blinkT) { this.blinkT = 140; this.nextBlink = 2200 + Math.random() * 3500; }
      if (this.blinkT > 0) { this.blinkT -= dt; if (this.blinkT < 0) this.blinkT = 0; }
    }
    if (!job) return;
    if (job.custom) { // walk
      job.t += dt;
      var k = clamp(job.t / job.dur, 0, 1), e = this.reduced ? k : k;
      if (job.tS && !this.reduced) { var te = job.t < job.tS ? job.mv * job.t : (job.t < job.dur - job.tE ? job.mv * job.tS + (job.t - job.tS) : job.mv * job.tS + (job.dur - job.tE - job.tS) + job.mvE * (job.t - (job.dur - job.tE))); k = clamp(te / job.dur0, 0, 1); this.pos.x = job.x0 + (job.x1 - job.x0) * k; } else
      this.pos.x = this.reduced ? lerp(job.x0, job.x1, EASE.io(k)) : job.x0 + (job.x1 - job.x0) * clamp(k, 0, 1); /* constant speed while walking (no easing, so the stance foot stays put) */
      if (!this.reduced) {
        var jt = (job.tS ? Math.max(0, job.t - job.tS) : job.t) * (job.rate || 1), cyc = jt / this.lib.walk.frameMs; /* stride clock runs at the same rate as the body speed */ // one walk frame per frameMs, matched to the ground speed
        var c8 = job.c8;
        if (c8) { // 8-pose cycle: body offset follows the planted foot (plant 0 = uniform speed, 1 = body steps with the sprites)
          var n8 = c8.frames.length, dl = c8.delta, sum = 0, j;
          prepC8(c8);
          sum = c8._sum; var T = c8._T, cyc8 = Math.floor(jt / T), tc = jt - cyc8 * T, ci = 0, acc = 0, cum = 0;
          while (ci < n8 - 1 && tc >= acc + c8._d[ci]) { acc += c8._d[ci]; cum += dl[ci]; ci++; }
          var step = cyc8 * sum + cum, lin = sum / T * jt, off = (c8.plant == null ? 0.6 : c8.plant) * (step - lin) * clamp(Math.min(job.t, job.dur - job.t) / 300, 0, 1);
          if (job.tS && job.t >= job.dur - job.tE) { if (job.offE == null) job.offE = job.offLast || 0; off = job.offE + (job.offPred != null ? (job.offPred - job.offE) * clamp((job.t - (job.dur - job.tE)) / job.tE, 0, 1) : 0); /* TRIAL: the held offset eases from the last measured value to the predicted one (the target shift was computed from the prediction), so the arrival error is about 0; hold the plant offset through the stop frames (no catch-up slide); the walk target was shifted by the predicted offset at start so the body still ends on the target */ } else if (job.tS) job.offLast = off; /* TRIAL: in the stop phases the body keeps the plant offset it had at the last cycle tick and eases it to 0 (no step jump when the stop starts) */
          if (!job.tS || job.t > job.tS) this.pos.x += off * this.unit() * (job.x1 > job.x0 ? 1 : -1);
          var fr8 = c8.frames[ci], tl = job.dur - job.t;
          if (job.tS) { var SSj = job.SS, SEj = job.SE; if (job.t < job.tS) fr8 = SSj.frames[Math.min(SSj.frames.length - 1, Math.floor(job.t / (SSj.ms * job.sc)))]; else if (tl < job.tE) fr8 = SEj.frames[Math.min(SEj.frames.length - 1, Math.floor((job.tE - tl) / (SEj.ms * job.sc)))]; } else {
          if (job.t < 100) fr8 = job.left ? 'a315' : (job.t < 50 ? 'a22' : 'a45'); else if (job.t < 190) fr8 = job.left ? 'wstartl' : 'wstartr';
          if (tl < 70) fr8 = job.left ? 'a315' : 'a45'; else if (tl < 160) fr8 = job.left ? 'wstartl' : 'wstartr';
          }
          if (c.frame !== fr8) c.frame = fr8;
          c.tr.dy = 0; c.tr.rot = 0; c.tr.sx = 1; c.tr.sy = 1;
        } else {
        var idx = Math.floor(cyc) % 4; var pre = job.left ? 'walkl' : 'walk', turn = job.left ? 'a315' : 'a45'; var ws = job.left ? 'wstartl' : 'wstartr', fr = pre + (idx + 1), tleft = job.dur - job.t;
        if (job.t < 100) fr = turn; else if (job.t < 190) fr = ws; // start: turn, first step, then the cycle
        if (tleft < 70) fr = turn; else if (tleft < 160) fr = ws; // stop: first-step frame in reverse, then the turn frame
        if (c.frame !== fr) { c.frame = fr; }
        var ph = (cyc % 1); c.tr.dy = -Math.abs(Math.sin(((idx % 2) + ph) * Math.PI)) * 14; c.tr.rot = 0; c.tr.sx = 1; c.tr.sy = 1;
        }
      } else if (c.frame !== 'idle') { c.frame = 'idle'; }
      if (k >= 1 && !job.done) { job.done = true; this.job = null; job.finish && job.finish(); c.tr.dy = 0; this.emit('motionend', { name: 'walk' }); job.resolve({ name: 'walk' }); }
      return;
    }
    job.stepT += dt;
    var t = clamp(job.stepT / Math.max(1, job.stepMs), 0, 1), e2 = job.ease(t);
    c.tr.dy = lerp(job.from.dy, job.to.dy, e2); c.tr.sx = lerp(job.from.sx, job.to.sx, e2);
    c.tr.sy = lerp(job.from.sy, job.to.sy, e2); c.tr.rot = lerp(job.from.rot, job.to.rot, e2);
    for (var ch in job.chFrom) c[ch + 'Rot'] = lerp(job.chFrom[ch], job.chTo[ch], e2);
    if (job.stepT >= job.stepMs) {
      var n = job.i + 1;
      if (n >= job.steps.length) {
        if (job.loop) n = 0;
        else {
          if (!job.done) { job.done = true; if (!job.silent) this.emit('motionend', { name: job.name }); job.resolve({ name: job.name }); }
          if (this.job === job) { this.job = null; if (job.name !== 'idle' && !job.hold) { this.play('idle', { loop: true, silent: true }); } }
          return;
        }
      }
      this.enterStep(job, n);
    }
  };
  P.draw = function () {
    var ctx = this.ctx, d = this.dpr; this.stats.frames++;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.visible || this.alpha <= 0) return;
    var c = this.cur, br = this.reduced ? 0 : Math.sin(this.t / 1000 * 2 * Math.PI / 3.6) * 0.5 + 0.5; // breathing 3.6 s
    var u = this.unit() * d, s = this.flip ? -1 : 1;
    var roomU = (this.pos.y - this.height) / this.unit() - 110, jf = clamp(roomU / 320, 0.15, 1); /* upward jumps are scaled to the free space above the head so the head is not cut off at the top of the canvas */
    var gCur = this.groundOf(this.lib.frames[c.frame]);
    var gShared = (c.prev && c.fadeT < 1) ? lerp(this.groundOf(this.lib.frames[c.prev]), gCur, EASE.io(c.fadeT)) : gCur; // both layers of a cross-fade use ONE ground shift, so the heads coincide (no double head)
    var pr0 = this.prop || this.item; if (pr0) { var pr = pr0; ctx.save(); ctx.globalAlpha = this.alpha; ctx.translate(pr.x * d, pr.y * d); ctx.scale(u, u); ctx.translate(-ANCHOR_X, -IDLE_FOOT_Y); ctx.drawImage(pr.img, pr.at[0], pr.at[1]); ctx.restore(); }
    var drawLayer = function (self, name, alpha) {
      var m = self.lib.frames[name], img = self.imgFor(name); if (!img) return;
      var g = (c.prev && c.fadeT < 1) ? self.groundOf(self.lib.frames[name]) : gShared; /* cross-fade: each layer keeps its OWN ground, so the two figures do not slide vertically against each other */
      ctx.save(); ctx.globalAlpha = alpha * self.alpha;
      ctx.translate(self.pos.x * d, self.pos.y * d);
      ctx.scale(s * u, u);
      var sy = c.tr.sy * (1 + br * 0.006), sx = c.tr.sx * (1 - br * 0.002);
      ctx.translate(0, c.tr.dy < 0 ? c.tr.dy * jf : c.tr.dy); ctx.rotate(c.tr.rot * Math.PI / 180); ctx.scale(sx, sy);
      ctx.translate(-(ANCHOR_X - (m.dx || 0)), -g); /* m.dx: per-frame sideways correction (sprite units) that keeps the feet over the same spot between turn frames */
      self.blit(ctx, img, name);
      var lys = self.lib.layers[name]; // separately animated layers (e.g. the waving hand), rotated about their pivot
      if (lys) Object.keys(lys).forEach(function (ln) { var ly = lys[ln], li = self.lib.layerImgs[ln]; if (!li) return; ctx.save(); ctx.translate(ly.pivot[0], ly.pivot[1]); ctx.rotate((c[ly.channel + 'Rot'] || 0) * Math.PI / 180); ctx.translate(-ly.pivot[0], -ly.pivot[1]); ctx.drawImage(li, 0, 0); ctx.restore(); });
      if (self.carryOn && self.lib.carry && self.lib.carry.bagImg) { /* TRIAL carry layer (placeholder bag, hand overlay cropped from the same frame): the bag hangs from the right (watch) hand; the hand pixels are redrawn over the handle so the fingers are in front */
        var cm = self.lib.carry.frames[name], ci = self.lib.carry;
        if (cm) { ctx.save(); ctx.translate(cm.cx, cm.cy); ctx.rotate((self.carryAng || 0) * Math.PI / 180); ctx.drawImage(ci.bagImg, -ci.bag.handle[0], -ci.bag.handle[1]); ctx.restore(); var hi = ci.handImgs[name]; if (hi) ctx.drawImage(hi, cm.hand[0], cm.hand[1]); }
      }
      if (m.faceOverlay && !self.reduced || (m.faceOverlay && self.reduced)) self.drawFace(ctx, name, alpha);
      ctx.restore();
    };
    if (c.prev && c.fadeT < 1) { var ft = EASE.io(c.fadeT); drawLayer(this, c.prev, 1 - ft); drawLayer(this, c.frame, ft); } /* true cross-dissolve: the outgoing and incoming layers' alphas sum to 1 through the fade, so no double exposure */
    else drawLayer(this, c.frame, 1);
  };
  P.blit = function (ctx, img, name) {
    if (img.atlas) { var r = this.lib.atlas.frames[name], cr = this.lib.atlas.crop, S = this.lib.atlas.scale; ctx.drawImage(img.atlas, r[0], r[1], r[2], r[3], cr[0], cr[1], cr[2], cr[3]); }
    else ctx.drawImage(img, 0, 0);
  };
  P.imgFor = function (name) {
    var L = this.lib; if (L.atlas && this.opts.quality === 'sd') return { atlas: L.atlasImg };
    var i = L.imgs[name]; return i || null;
  };
  P.drawFace = function (ctx, frame, alpha) {
    var L = this.lib, F = L.faces.faces, list = [];
    if (this.expression) list.push(this.expression);
    if (this.gaze && !this.expression) list.push(this.gaze);
    if (this.blinkT > 0 && !this.reduced) list.push('blink');
    if (this.mouth) list.push(this.mouth);
    for (var i = 0; i < list.length; i++) { var n = list[i], im = L.faceImgs[n], m = F[n]; if (im) ctx.drawImage(im, m.x, m.y); }
  };
  P.destroy = function () { if (this.opts.standFirst === true) this._disposed = true; cancelAnimationFrame(this.raf); window.removeEventListener('resize', this._resize); this.stop(); this.stopSpeaking(); if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas); };

  /** Create a mascot. opts: {container, basePath ('../' relative to the page, the library root), quality:'hd'|'sd', height, x, y, speed, reducedMotion, autoBlink} */
  function create(opts) {
    var base = (opts.basePath || '.').replace(/\/$/, '') + '/';
    return Promise.all([fetchJSON(base + 'frames/frames.json'), fetchJSON(base + 'faces/faces.json'), fetchJSON(base + 'engine/motions.json'), fetchJSON(base + 'atlas/frames_sd.json'), fetchJSON(base + 'parts/layers.json').catch(function () { return {}; })]).then(function (r) {
      var lib = { frames: r[0], faces: r[1], motions: r[2].motions, walk: r[2].walk || { stepUnits: 520, frameMs: 200 }, atlas: r[3], layers: r[4] || {}, layerImgs: {}, imgs: {}, faceImgs: {}, base: base, propDefs: r[2].props || {}, propImgs: {} };
      Object.keys(lib.frames).forEach(function (k) { if (['jump'].indexOf(k) >= 0) lib.frames[k].air = true; });
      if (opts.standFirst === true && opts.quality !== 'sd') {
        // The initial pose has no expression, blink, speaking overlay, prop or carry item.
        // Decode the complete base and every separately painted standing layer before constructing the canvas.
        var jobsForIdle = [], background = [];
        var register = function (critical, path, dest, name) {
          var job = function () { return loadImage(base + path).then(function (im) {
            return im.decode().then(function () { if (!im.naturalWidth) throw new Error('mascot: cannot decode ' + path); dest[name] = im; });
          }); };
          if (critical) jobsForIdle.push(job); else background.push({ job: job, pri: prio(path) });
        };
        // r3 (owner 18 Dec): frames/parts the caller names in opts.priority load first, so its reactions can play long before the whole set is decoded.
        var pset = new Set(opts.priority || []);
        var prio = function (path) { var n = path.replace(/^.*\//, '').replace(/\.webp$/, ''); return pset.has(n) ? 0 : 1; };
        Object.keys(lib.frames).forEach(function (k) { register(k === 'idle', 'frames/' + k + '.webp', lib.imgs, k); });
        Object.keys(lib.layers).forEach(function (fr) { Object.keys(lib.layers[fr]).forEach(function (ln) {
          var img = lib.layers[fr][ln].img; register(fr === 'idle', 'parts/' + img, lib.layerImgs, ln);
        }); });
        Object.keys(lib.propDefs).forEach(function (k) { register(false, 'frames/' + lib.propDefs[k].img, lib.propImgs, k); });
        Object.keys(lib.faces.faces).forEach(function (k) { register(false, 'faces/' + k + '.webp', lib.faceImgs, k); });
        if (!lib.frames.idle) throw new Error('mascot: no complete idle definition');
        background = background.map(function (b, i) { b.i = i; return b; }).sort(function (a, b) { return a.pri - b.pri || a.i - b.i; }).map(function (b) { return b.job; });
        return Promise.all(jobsForIdle.map(function (job) { return job(); })).then(function () {
          var m = new Mascot(lib, Object.assign({}, opts, { autoBlink: false }));
          if (opts.y == null) m.pos.y = m.cssH * 0.96; if (opts.x == null) m.pos.x = m.cssW / 2;
          m.motionAssetsReady = false;
          m.motionAssetsDone = new Promise(function (resolve) { requestAnimationFrame(function () { requestAnimationFrame(resolve); }); }).then(function () {
            if (m._disposed) return false;
            var cursor = 0, complete = true;
            var worker = async function () {
              while (!m._disposed && cursor < background.length) {
                try { await background[cursor++](); } catch (_) { complete = false; }
              }
            };
            return Promise.all(Array.from({ length: 4 }, worker)).then(function () {
              if (m._disposed) return false;
              m.motionAssetsReady = complete;
              if (complete) m.autoBlink = opts.autoBlink !== false;
              return complete;
            });
          });
          return m;
        });
      }
      var jobs = [];
      if (opts.quality === 'sd') jobs.push(loadImage(base + 'atlas/' + lib.atlas.image).then(function (im) { lib.atlasImg = im; }));
      else Object.keys(lib.frames).forEach(function (k) { jobs.push(loadImage(base + 'frames/' + k + '.webp').then(function (im) { lib.imgs[k] = im; })); });
      Object.keys(lib.layers).forEach(function (fr) { Object.keys(lib.layers[fr]).forEach(function (ln) { jobs.push(loadImage(base + 'parts/' + lib.layers[fr][ln].img).then(function (im) { lib.layerImgs[ln] = im; })); }); });
      Object.keys(lib.propDefs).forEach(function (k) { jobs.push(loadImage(base + 'frames/' + lib.propDefs[k].img).then(function (im) { lib.propImgs[k] = im; })); });
      Object.keys(lib.faces.faces).forEach(function (k) { jobs.push(loadImage(base + 'faces/' + k + '.webp').then(function (im) { lib.faceImgs[k] = im; })); });
      return Promise.all(jobs).then(function () {
        var o = Object.assign({}, opts); var m = new Mascot(lib, o);
        if (opts.y == null) m.pos.y = m.cssH * 0.96; if (opts.x == null) m.pos.x = m.cssW / 2;
        return m;
      });
    });
  }
  return { create: create, textToVisemes: textToVisemes, version: '0.1.0', CANVAS: [CANVAS_W, CANVAS_H] };
});

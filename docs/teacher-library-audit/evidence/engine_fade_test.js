#!/usr/bin/env node
/* Headless test of the engine's pose-switch behaviour: does a step's `fade` arm a cross-fade,
   and does a motion with hold:true stay on its last pose?
   Usage: node engine_fade_test.js <libraryDir>   (prints JSON; no browser, no pixels) */
const fs = require('fs'), path = require('path');
const LIB = path.resolve(process.argv[2] || '.');
const noop = () => {};
const fakeCtx = new Proxy({}, { get: () => () => {} });
const fakeCanvas = () => ({ setAttribute: noop, style: {}, width: 0, height: 0, getContext: () => fakeCtx, appendChild: noop, parentNode: null });
global.window = { addEventListener: noop, removeEventListener: noop, devicePixelRatio: 1 };
global.document = { createElement: fakeCanvas };
global.getComputedStyle = () => ({ position: 'relative' });
global.requestAnimationFrame = () => 0;
global.cancelAnimationFrame = noop;
global.Image = class { set src(v) { this._src = v; this.naturalWidth = 1280; this.naturalHeight = 1760; if (this.onload) setTimeout(() => this.onload(), 0); } get src() { return this._src; } decode() { return Promise.resolve(); } };
global.fetch = (url) => {
  const p = path.isAbsolute(url) ? url : path.join(LIB, url);
  return Promise.resolve({ ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(p, 'utf8'))) });
};
const TM = require(path.join(LIB, 'engine/mascot.js'));
const container = { style: {}, appendChild: noop, getBoundingClientRect: () => ({ width: 800, height: 600 }) };

function drive(mm, name, ms, dt) {
  const switches = [];
  let lastFrame = mm.cur.frame, last = null;
  mm.play(name, { silent: true });
  for (let t = 0; t < ms; t += dt) {
    mm.update(dt);
    if (mm.cur.frame !== lastFrame) {
      last = { t, from: lastFrame, to: mm.cur.frame, prev: mm.cur.prev, fadeMs: mm.cur.fadeMs || 0, intermediate: 0 };
      switches.push(last); lastFrame = mm.cur.frame;
    } else if (last && mm.cur.prev && mm.cur.fadeT > 0 && mm.cur.fadeT < 1) {
      last.intermediate++;
    }
  }
  return { motion: name, endFrame: mm.cur.frame, jobOpen: !!mm.job, switches };
}

(async () => {
  const mm = await TM.create({ container, basePath: LIB, height: 420, standFirst: false, autoBlink: false });
  const out = [];
  const skipped = [];
  for (const name of ['wave', 'goodbye', 'jump', 'read', 'bow_deep', 'turn_around_and_back', 'turn_around_left_and_back', 'welcome', 'walk_in_place', 'turn_around', 'turn_side']) {
    if (!mm.lib.motions[name]) { skipped.push(name); continue; }
    const r = drive(mm, name, 4200, 16);
    r.armedSwitches = r.switches.filter(s => s.prev && s.fadeMs > 1).length;
    r.switchesWithIntermediateFrames = r.switches.filter(s => s.intermediate > 0).length;
    r.hardSwitches = r.switches.filter(s => !s.prev).length;
    out.push(r);
    mm.stop(); mm.cur = { frame: 'idle', prev: null, fadeT: 1, handRot: 0, tr: { dy: 0, sx: 1, sy: 1, rot: 0 } };
  }
  const summary = {
    library: LIB, skippedMotions: skipped,
    motionsTested: out.length,
    armedSwitches: out.reduce((a, r) => a + r.armedSwitches, 0),
    switchesWithIntermediateFrames: out.reduce((a, r) => a + r.switchesWithIntermediateFrames, 0),
    hardSwitches: out.reduce((a, r) => a + r.hardSwitches, 0),
    holdMotionsStayingOnLastPose: out.filter(r => ['turn_around', 'turn_side'].includes(r.motion) && r.endFrame !== 'idle' && !r.jobOpen).map(r => r.motion + ':' + r.endFrame),
    motionsEndingOnIdle: out.filter(r => r.endFrame === 'idle').map(r => r.motion)
  };
  console.log(JSON.stringify({ summary, detail: out }, null, 1));
})().catch(e => { console.error('FAILED', e && e.stack || e); process.exit(1); });

#!/usr/bin/env node
/* Headless test of the engine's pose-switch behaviour: does a step's `fade` arm a cross-fade,
   and does a motion with hold:true stay on its last pose?
   Usage: node engine_fade_test.js <libraryDir>   (prints JSON; no browser, no pixels) */
const fs = require('fs'), path = require('path');
const LIB = path.resolve(process.argv[2] || '.');
const noop = () => {};
function makeCtx() { const rec = []; const ctx = { globalAlpha: 1, save() {}, restore() {}, setTransform() {}, clearRect() {}, translate() {}, scale() {}, rotate() {}, drawImage(img) { rec.push({ a: Number(this.globalAlpha.toFixed(3)), src: (img && (img._src || img.src)) || '' }); } }; return { ctx, rec }; }
let CURRENT_CTX = makeCtx();
const fakeCtx = { get globalAlpha() { return CURRENT_CTX.ctx.globalAlpha; }, set globalAlpha(v) { CURRENT_CTX.ctx.globalAlpha = v; }, save() { return CURRENT_CTX.ctx.save(); }, restore() { return CURRENT_CTX.ctx.restore(); }, setTransform() {}, clearRect() {}, translate() {}, scale() {}, rotate() {}, drawImage() { CURRENT_CTX.ctx.drawImage.apply(CURRENT_CTX.ctx, arguments); } };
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

function fadeAlphaProbe(mm, name, targetFadeT, dt) {
  CURRENT_CTX = makeCtx();
  mm.stop();
  mm.cur = { frame: 'idle', prev: null, fadeT: 1, handRot: 0, tr: { dy: 0, sx: 1, sy: 1, rot: 0 } };
  mm.play(name, { silent: true });
  for (let t = 0; t < 4000; t += dt) {
    mm.update(dt);
    if (mm.cur.prev && mm.cur.fadeT >= targetFadeT && mm.cur.fadeT < 1) break;
  }
  CURRENT_CTX.rec.length = 0;
  mm.draw();
  const bySrc = {};  /* one entry per drawn layer: frame image -> its globalAlpha */
  for (const r of CURRENT_CTX.rec) { if (r.src && r.src.indexOf('/frames/') >= 0 && !(r.src in bySrc)) bySrc[r.src] = r.a; }
  const layerAlphas = Object.keys(bySrc).map(k => bySrc[k]);
  return { motion: name, fadeT: Number(mm.cur.fadeT.toFixed(2)), layers: Object.keys(bySrc).length, layerAlphas, alphaSum: Number(layerAlphas.reduce((a, b) => a + b, 0).toFixed(3)) };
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
  const alphaChecks = ['wave', 'jump', 'bow_deep'].filter(n => mm.lib.motions[n]).map(n => fadeAlphaProbe(mm, n, 0.45, 8));
  const summary = {
    fadeAlphaAtMid: alphaChecks,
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

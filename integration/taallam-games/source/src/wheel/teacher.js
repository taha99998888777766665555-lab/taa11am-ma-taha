// The existing shirt-and-backpack drawings are the fallback for the shirt teacher only.
const SHIRT_DRAWINGS = ['greet', 'think', 'read', 'agree', 'cheer', 'point', 'wave'];
export class Teacher {
  static async load(root, base, bubble) {
    const ready = new Map();
    const first = await Promise.any(SHIRT_DRAWINGS.map(async pose => {
      const img = new Image();
      img.src = `${base}${pose}.webp`;
      await img.decode();
      if (!img.naturalWidth || !img.naturalHeight) throw new Error(`shirt fallback: no decoded ${pose}`);
      img.dataset.pose = pose;
      img.style.height = pose === 'greet' ? '540px' : '470px';
      ready.set(pose, img);
      return pose;
    })); // Never hold the first complete drawing for unrelated or failed poses.
    return new Teacher(root, bubble, ready, first);
  }
  constructor(root, bubble, ready, first) {
    this.root = root; this.bubble = bubble; this.readyPoses = ready;
    this.img = ready.get('greet') || ready.get(first);
    this.pose = this.img.dataset.pose; this.timer = null;
    root.append(this.img);
  }
  set(p) {
    const next = this.readyPoses.get(p) || this.readyPoses.get('greet');
    // Pending or failed pose: keep a complete drawing of this same teacher.
    if (!next || next === this.img || !next.naturalWidth || !next.naturalHeight) return;
    this.img.replaceWith(next);
    this.img = next; this.pose = next.dataset.pose;
  }
  show(v) { this.root.style.display = v ? '' : 'none'; }
  say(html) { this.bubble.innerHTML = html; }
  seq(list, idle = 'greet') { clearTimeout(this.timer); let i = 0; const next = () => { if (i < list.length) { const [p, ms] = list[i++]; this.set(p); this.timer = setTimeout(next, ms); } else this.set(idle); }; next(); }
  dispose() { clearTimeout(this.timer); this.img.remove(); }
  moveTo(x) { this.root.style.transition = 'left .8s ease'; this.root.style.left = x + 'px'; }
}

// Own the adapter's timers independently of the Wheel round and its audio.
function motionLifetime() {
  const timers = new Set(); let dead = false;
  return { get dead() { return dead; }, later(f, ms) { if (dead) return; const id = setTimeout(() => { timers.delete(id); if (!dead) f(); }, ms); timers.add(id); }, stop() { dead = true; for (const id of timers) clearTimeout(id); timers.clear(); } };
}

// Adapter to the teacher-mascot-letters library (libs/teacher-mascot-letters, branch teacher-letters). Used when its frames have a transparent background (manifest.alpha === true) or when forced with ?mascot=lib for API tests.
const MAP = { greet: 'idle', wave: 'wave', agree: 'thumb', think: 'think', point: 'pointRight', read: 'book', cheer: 'cheer', clap: 'clap', jump: 'jump', bow: 'bow', calm: 'calm', encourage: 'listen' };
export async function createLibTeacher(stage, root, libBase, force, standFirst = false) {
  let man; try { man = await (await fetch(libBase + 'manifest.json')).json(); } catch (e) { return null; }
  if (man.alpha === false && !force) return null;
  let createMascot; try { ({ createMascot } = await import(/* @vite-ignore */ new URL(libBase + 'engine/mascot.js', document.baseURI).href)); } catch (e) { console.warn('mascot library failed', e); return null; }
  // r3 (owner 18 Dec): the reaction poses, then the walk and point frames, decode before the rest; each motion plays as soon as ITS frames are decoded.
  const fr = n => man.poses && man.poses[n] && man.poses[n].frame;
  const PRI_S = [...new Set([...Object.values(MAP).map(fr), ...['pointRight', 'pointLeft', 'pointUp', 'pointDown'].map(fr), ...['walk', 'walkL'].flatMap(c => (man.clips && man.clips[c] && man.clips[c].frames) || [])].filter(Boolean))];
  const m = await createMascot(stage, { base: libBase, height: 470, x: 150, y: 765, standFirst, priority: PRI_S });
  const has = f => !standFirst || m.motionAssetsReady === true || !!(m.imgs && m.imgs[f] && m.imgs[f].naturalWidth);
  const poseOK = p => { const f = fr(MAP[p] || 'idle'); return !f || has(f); };
  const walkOK = () => ['walk', 'walkL'].every(c => ((man.clips && man.clips[c] && man.clips[c].frames) || []).every(has));
  const pointOK = () => ['pointRight', 'pointLeft', 'pointUp', 'pointDown'].every(n => !fr(n) || has(fr(n)));
  const life = motionLifetime();
  const bubble = document.createElement('div'); bubble.id = 'bubble'; root.append(bubble); root.querySelector('img') && root.querySelector('img').remove();
  const T = { lib: true, mascot: m, pose: 'greet', bubble, ready: p => poseOK(p), set(p) { if (life.dead) return; this.pose = p; if (this.lock || !poseOK(p)) return; m.setPose(MAP[p] || 'idle', 0); }, show(v) { v ? m.show() : m.hide(); }, say(h) { bubble.innerHTML = h; }, seq(list, idle = 'greet') { const sid = T.__sid = (T.__sid || 0) + 1; let i = 0; const next = () => { if (window.__hintProto && sid !== T.__sid) return; /* hintproto: a newer sequence cancels the older one (its late timers used to overwrite the celebration with idle poses) */ if (i < list.length) { const [p, ms] = list[i++]; T.set(p); life.later(next, ms); } else T.set(idle); }; next(); }, moveTo(x) { return walkOK() ? m.walkTo(x) : Promise.resolve(); },
    // hint: walk toward the wheel and point at a screen position given in stage px, then walk back
    async pointAtStage(x, y, home = 150) { if (!(walkOK() && pointOK())) return; this.lock = true; const G = (window.__stageGeo && window.__stageGeo()) || {}; if (G.home != null) home = G.home; const _pp = m._pointPose; if (G.noUp && _pp && !m.__ppw) { m.__ppw = 1; m._pointPose = function (t) { const r = _pp.call(this, t); return r === 'pointUp' && this.state.x > 512 ? (t.x >= this.state.x ? 'pointRight' : 'pointLeft') : r; }; } try { m.root.style.zIndex = 6; if (G.stay) await m.pointAt(x, y, 1.8); else if (m.hint) await m.hint({ x, y }, { home, standLeft: G.standLeft || 245, standRight: G.standRight || 1110, centerX: G.centerX || 683, hold: 1.8, zIndex: 6 }); else await this._point(x, y, home); } finally { this.lock = false; if (!life.dead) m.setPose('idle', 0); } },
    dispose() { life.stop(); m.stop(); m.destroy(); },
    setHintsEnabled(v) { if (m.setHintsEnabled) m.setHintsEnabled(v); },
    async _point(x, y, home = 150) { const right = x > 683, z = v => { m.root.style.zIndex = v; }; z(6);
      /* left target: step to the left edge of the wheel. Right target: leave the stage on the left and come in from the right edge (no body part ever vanishes behind the wheel); the side panel and spin button fade while he stands there */
      if (right) { await m.sequence([{ exit: 'left' }, { enter: 'right', to: 1110 }]); if (life.dead) return; await m.pointAt(x, y, 1.8); if (life.dead) return; await m.sequence([{ exit: 'right' }, { enter: 'left', to: home }]); } else { await m.walkTo(245); if (life.dead) return; await m.pointAt(x, y, 1.8); if (life.dead) return; await m.walkTo(home); } if (!life.dead) m.setPose('idle', 0); } };
  return T;
}

// Adapter to the teacher-mascot-formal library (suit teacher, libs/teacher-mascot-formal, branch teacher-formal). Optional: ?teacher=suit or the teacher-panel switch (kept in localStorage). The library measures its container in screen px, so every stage coordinate is multiplied by the current stage scale.
const SMAP = { greet: 'idle', wave: 'wave', agree: 'thumbs_up', think: 'think', point: 'point_right', read: 'read', cheer: 'cheer', clap: 'clap', jump: 'jump', bow: 'bow', calm: 'gentle_retry', encourage: 'encourage' };
export async function createSuitTeacher(stage, root, libBase, geometry, standFirst = false, quality = 'hd') {
  try { if (!window.TeacherMascot) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = libBase + 'engine/mascot.js'; sc.onload = ok; sc.onerror = no; document.head.append(sc); }); } catch (e) { console.warn('suit teacher library failed', e); return null; }
  const box = document.createElement('div'); box.id = 'suitbox'; box.style.cssText = 'position:absolute;inset:0;z-index:5;pointer-events:none'; stage.append(box);
  const sc = () => stage.getBoundingClientRect().width / (stage.offsetWidth || 1366); const G0 = () => (geometry && geometry()) || (window.__stageGeo && window.__stageGeo()) || { home: 150, h: 470, standLeft: 245, standRight: 1110, centerX: 683 }; let HOME = G0().home, H = G0().h; const GR = () => G0().ground || 765;
  // r3: reaction motions, then point and walk frames, decode first (by name); each motion plays as soon as its own frames and painted parts are decoded.
  let MO = null; try { MO = await (await fetch(libBase + 'engine/motions.json')).json(); } catch (_) { }
  const WALKF = /^(wcyc|walk|wstart|a\d+$)/, POINTF = /^(point_|tpoint)/;
  const PRI_F = MO ? [...new Set([...Object.values(SMAP).flatMap(n => ((MO.motions[n] && MO.motions[n].steps) || []).map(st => st.f)), 'point_r', 'point_l', 'point_up', 'point_down', 'tpointA', 'tpointB'])] : [];
  let m; try { m = await window.TeacherMascot.create({ container: box, basePath: libBase, quality, height: H * sc(), x: HOME * sc(), y: GR() * sc(), standFirst, priority: PRI_F.concat(['wcyc1', 'wcyc2', 'wcyc3', 'wcyc4', 'wcyc5', 'wcyc6', 'wcyc7', 'wcyc8', 'wcycL1', 'wcycL2', 'wcycL3', 'wcycL4', 'wcycL5', 'wcycL6', 'wcycL7', 'wcycL8', 'wstartr', 'wstartl', 'a22', 'a45', 'a315', 'walk1', 'walk2', 'walk3', 'walk4', 'walkl1', 'walkl2', 'walkl3', 'walkl4']) }); } catch (e) { console.warn('suit teacher failed', e); box.remove(); return null; }
  const Lb = m.lib || {}; const hasF = f => !standFirst || m.motionAssetsReady === true || !!(Lb.imgs && Lb.imgs[f] && (!Lb.layers || !Lb.layers[f] || Object.keys(Lb.layers[f]).every(ln => Lb.layerImgs && Lb.layerImgs[ln])));
  const moOK = mo => { const d = Lb.motions && Lb.motions[mo]; return !d || (d.steps || []).every(st => hasF(st.f)); };
  const groupOK = re => Object.keys(Lb.frames || {}).filter(f => re.test(f)).every(hasF);
  const life = motionLifetime();
  const fit = () => { m.setScale(H * sc()); }; const relayout = () => { const g = G0(); HOME = g.home; H = g.h; life.later(() => { fit(); m.setPosition(HOME * sc(), GR() * sc()); }, 60); }; window.addEventListener('resize', relayout);
  if (!m.state) Object.defineProperty(m, 'state', { value: { get speed() { return m.speed; }, set speed(v) { m.setSpeed(v); } } }); /* same speed hook the shirt library exposes */
  m.idle();
  const bubble = document.createElement('div'); bubble.id = 'bubble'; root.append(bubble); root.querySelector('img') && root.querySelector('img').remove();
  const T = { lib: true, suit: true, relayout, mascot: m, pose: 'greet', bubble, ready: p => moOK(SMAP[p] || 'idle'), set(p) { if (life.dead) return; this.pose = p; const mo = SMAP[p] || 'idle'; if (this.lock || !moOK(mo)) return; if (mo === 'idle') m.idle(); else m.play(mo).catch(() => { }); }, show(v) { m.setVisible(v); }, say(h) { bubble.innerHTML = h; },
    seq(list, idle = 'greet') { const sid = T.__sid = (T.__sid || 0) + 1; let i = 0; const next = () => { if (window.__hintProto && sid !== T.__sid) return; /* hintproto: a newer sequence cancels the older one (its late timers used to overwrite the celebration with idle poses) */ if (i < list.length) { const [p, ms] = list[i++]; T.set(p); life.later(next, ms); } else T.set(idle); }; next(); },
    dispose() {
      life.stop(); window.removeEventListener('resize', relayout);
      // The Wheel owns this media element, not the outgoing portrait. Release only the lip-sync tap.
      const speech = m.speech;
      if (speech?.audio) { try { if (speech.an) speech.audio.__mascotSrc?.disconnect(speech.an); } catch (_) {} speech.an = null; speech.audio = null; }
      m.destroy(); box.remove();
    },
    moveTo(x) { return groupOK(WALKF) ? m.moveTo(x * sc()) : Promise.resolve(); },
    async pointAtStage(x, y, home = HOME) { if (!(groupOK(WALKF) && groupOK(POINTF))) return; const G = G0(); home = G.home; const _pp = m._pointPose; if (G.noUp && _pp && !m.__ppw) { m.__ppw = 1; m._pointPose = function (t) { const r = _pp.call(this, t); return r === 'pointUp' && this.state.x > 512 ? (t.x >= this.state.x ? 'pointRight' : 'pointLeft') : r; }; } this.lock = true; const z = v => { box.style.zIndex = v; }; z(6); const k = sc(); try {
      /* same safe paths as the shirt teacher: right-side targets via the stage edge, never behind the wheel */
      if (G.stay) { await m.pointAt({ x: x * k, y: y * k }, { holdMs: 1800 }); } else if (x > G.centerX) { await m.exit('left'); if (life.dead) return; await m.enter('right', { x: G.standRight * k }); if (life.dead) return; await m.pointAt({ x: x * k, y: y * k }, { holdMs: 1800 }); if (life.dead) return; await m.exit('right'); if (life.dead) return; await m.enter('left', { x: home * k }); } else { await m.moveTo(G.standLeft * k); if (life.dead) return; await m.pointAt({ x: x * k, y: y * k }, { holdMs: 1800 }); if (life.dead) return; await m.moveTo(home * k); }
    } finally { if (!life.dead) { m.idle(); z(5); } this.lock = false; } } };
  return T;
}

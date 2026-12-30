/* TRIAL scene adapter for the suit teacher (teacher-mascot-formal). Lets a scene that runs its own clock drive the real walk/stop engine and own the items.
   Usage (3 lines in the scene driver, see docs/SCENE_ADAPTER.md):
     const ad = TeacherSceneAdapter.attach(mm, { onItemPlace: e => scene.placeItem(e.id, e.x, e.y), onItemPick: e => scene.takeItem(e.id) });   // mm = TeacherMascot instance
     driver.walk = (x, y) => ad.walkTo(x, y);  driver.step = (dt) => ad.step(dt);                                                         // dt in SECONDS (same as __tick)
     driver.play = (name) => ad.play(name);                                                                                                // 'pick_up_book' | 'put_down_book' | 'pick_up_carry_place' | other motions
   The scene owns items: the adapter sets itemOwner='scene', so the engine only emits itemplace {id,x,y,at,unit,img,flip} and itempick {id} and never draws a placed item.
   Not covered (needs new art): walking while carrying a book. Status: TRIAL, not approved. */
(function (root) {
  function attach(mm, cb) {
    cb = cb || {};
    var a = { mm: mm, items: {}, busy: null };
    mm.itemOwner = 'scene';
    if (mm.raf) { cancelAnimationFrame(mm.raf); mm.raf = 0; } mm._tick = function () {}; /* the scene owns the clock */
    a.contactMs = { pick_up_book: 970, put_down_book: 1130 }; /* docs/CONTACT_TIMES.md: ownership changes at these times (the adapter's itempick/itemplace events), not at the end of the motion */
    a.run = null; /* {name, contact:boolean} for the motion now playing */
    mm.on('itemplace', function (e) { if (a.run) a.run.contact = true; a.items[e.id] = e; cb.onItemPlace && cb.onItemPlace(e); });
    mm.on('itempick', function (e) { if (a.run) a.run.contact = true; delete a.items[e.id]; cb.onItemPick && cb.onItemPick(e); });
    a.step = function (dtSec) { var ms = dtSec * 1000; mm.update(ms); if (mm._speechTick) mm._speechTick(ms); mm.draw(); };
    a.setPosition = function (x, y) { mm.setPosition(x, y); return a; };
    a.walkTo = function (x, y) { if (y != null) mm.pos.y = y; return mm.moveTo(x); };   /* promise, resolves on arrival; the foot stays planted, arrival error 0 px in the measured cases */
    a.play = function (name, opts) { var run = a.run = { name: name, contact: false }; var p = mm.play(name, opts); p.then(function () { if (a.run === run) a.run = null; }); return p; };
    /* World cue names (clip names from the world's settings.clips) -> suit motions. The world calls driver.play(clip) for BOTH the 'bend' and 'pickup' cues of one pickup, so a motion that is already running is not restarted. Cues without suit art (carry, putBag, open/close...) return null and do nothing: documented gap, no art for them. The world owns ownership; this only plays the picture. */
    a.cueMap = { pickup: 'pick_up_book', bend: 'pick_up_book', putDown: 'put_down_book' };
    a.playCue = function (cue, opts) { var m = a.cueMap[cue]; if (!m) return null; if (a.run && a.run.name === m) return null; return a.play(m, opts); };
    /* Cancel the running motion. Ownership is decided by the contact event only: before contact nothing was emitted (item unchanged); after contact the event was already emitted once (item moved). No event is emitted by the cancel itself and none can fire later. Returns {name, contact, ownership:'unchanged'|'moved'} or null when nothing runs. */
    a.cancel = function () { var r = a.run; mm.stop(); a.run = null; return r ? { name: r.name, contact: r.contact, ownership: r.contact ? 'moved' : 'unchanged' } : null; };
    /* TRIAL: bag carried in the right (watch) hand (placeholder art), drawn by the engine on every frame; never hidden while walking. Returns a promise. The world owns the bag state: call this from its bag/carried change. */
    a.carryBag = function (on) { return mm.setCarry(!!on); };
    a.stop = function () { mm.stop(); a.run = null; return a; };
    a.itemState = function () { return JSON.parse(JSON.stringify(Object.keys(a.items))); };
    return a;
  }
  root.TeacherSceneAdapter = { attach: attach, version: '0.1-trial' };
})(typeof window !== 'undefined' ? window : this);

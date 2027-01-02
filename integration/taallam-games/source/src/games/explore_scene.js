// Explore scene (activity 2, discrimination among several). PROTOTYPE, existing assets only (station sprites, station plates, pilot walk frames).
// A shared scene holds about four animals/items and the pilot the child moves. The child hears/reads an instruction «اذهب إلى الأسد», taps the pilot's destination
// (an animal/item, or open ground), the pilot walks there (cannot pass through bodies or water) and the item is selected on arrival.
// Correct: reinforcement + a small reaction. Wrong: gentle feedback, the child keeps trying; after the teacher streak (hintStreak 3|4|5) the target pulses.
// Water zone / land zone in one scene. NO new frames: swimming is a glide with ripples and diving is a slide below the water line (CSS), both labelled as approximations in GAPS.
import { el, audio, store, win, againBtn, reinforce, DATA } from '../core/core.js';
import { STATIONS, ACT_H, OBJ, stationWord } from './station.js';
import { createRoam, frameUrl } from './roam.js';

const PW = 'assets/parts/', WORLD = { w: 1429, h: 804 };
// scene = { plate, walk:{minX,maxX,minY,maxY}, water:[rects], start:[x,y], items:[{ id (letter id of the station), x, y (foot), kind:'land'|'water'|'obj', k (extra scale), lift }] }
export const SCENES = {
  land: { title: 'الأرض', plate: 'assets/stations/lion/plate.webp', walk: { minX: 60, maxX: 1370, minY: 540, maxY: 770 }, water: [], start: [700, 740],
    items: [{ id: 1, x: 330, y: 640, kind: 'land' }, { id: 4, x: 640, y: 600, kind: 'land' }, { id: 5, x: 1010, y: 650, kind: 'land' }, { id: 6, x: 1240, y: 600, kind: 'land' }] },
  water: { title: 'الماء والأرض', plate: 'assets/stations/b/plate_v2.webp', walk: { minX: 60, maxX: 1370, minY: 396, maxY: 770 }, water: [{ x1: 600, x2: 1230, y1: 300, y2: 388 }], start: [420, 700],
    items: [{ id: 2, x: 760, y: 372, kind: 'water', k: .95 }, { id: 3, x: 1020, y: 362, kind: 'water', k: .95 }, { id: 4, x: 250, y: 725, kind: 'land' }, { id: 1, x: 1180, y: 745, kind: 'land' }] },
  // ONE existing background with a NEARER pond (assets/stations/croc/plate.webp: pond across the middle, front grass band below y~650). Zones are an eye-read of the plate (verify in the next slot, no thresholds tuned):
  // pond rect ~x130-1150, y330-640; front grass y>=652, so the pilot walks only the grass strip and selects water animals from the shore.
  water_near: { title: 'الماء والأرض', plate: 'assets/stations/croc/plate.webp', walk: { minX: 60, maxX: 1370, minY: 652, maxY: 770 }, water: [{ x1: 130, x2: 1150, y1: 330, y2: 640 }], start: [330, 720],
    items: [{ id: 2, x: 520, y: 520, kind: 'water', k: .95 }, { id: 3, x: 880, y: 560, kind: 'water', k: .95 }, { id: 4, x: 800, y: 735, kind: 'land' }, { id: 1, x: 1130, y: 745, kind: 'land' }] },
  items: { title: 'الأشياء', plate: 'assets/stations/ghassala/plate.webp', walk: { minX: 60, maxX: 1370, minY: 520, maxY: 770 }, water: [], start: [760, 740],
    items: [{ id: 19, x: 300, y: 640, kind: 'obj', k: .8 }, { id: 20, x: 620, y: 600, kind: 'obj', k: .8 }, { id: 22, x: 960, y: 650, kind: 'obj', k: .8 }, { id: 24, x: 1220, y: 600, kind: 'obj', k: .8 }] },
};
// what is NOT possible with the existing frames (shown to the owner before any new frame is made)
export const GAPS = ['crocodile swim / dive / surface / exit frames', 'duck swim frames (only walk)', 'rider-seated frames for lion / camel / crocodile', 'bird perched-on-shoulder pilot pose', 'spoken command line «اذهب إلى ...» (the existing word audio is played)', 'object interaction motions beyond CSS (lantern glow, washing machine spin)'];

const ST = id => STATIONS[id];
const REACT_FRAME = { duck: 'sit', wolf: 'howl' }; /* wolf has no _rise frame (404 in the generated wild scene); its existing _howl is the reaction */
const firstFrame = (C, cands) => new Promise(res => { const go = i => { if (i >= cands.length) return res(null); const u = frameUrl(C, cands[i][0], cands[i][1]); const t = new Image(); const to = setTimeout(() => { t.onload = t.onerror = null; go(i + 1); }, 900); t.onload = () => { clearTimeout(to); res(u); }; t.onerror = () => { clearTimeout(to); go(i + 1); }; t.src = u; }; go(0); });
const hStreak = () => ([3, 4, 5].includes(Number(store.s.hintStreak)) ? Number(store.s.hintStreak) : 3);
const sh = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const withAl = w => (/^ال/.test(w) ? w : 'ال' + w);

// DATA-ONLY generalisation of the three scene types: 'gen:<wild|near|things>:<letter ids, comma>' builds a scene from a base plate/walk/water and the letter list, using fixed slots.
// wild = land animals on the land plate; near = water animals (duck, croc, frog) in the pond + land animals on the front grass; things = inanimate stations. Kinds come from the station actor, never from the caller.
const WATER_ACTORS = new Set(['duck', 'croc', 'frog']);
const SLOTS = { wild: [[330, 640], [640, 600], [1010, 650], [1240, 600]], things: [[300, 640], [620, 600], [960, 650], [1220, 600]], water: [[520, 520], [880, 560]], shore: [[800, 735], [1130, 745]] };
export function genScene(type, ids) {
  const base = { wild: SCENES.land, near: SCENES.water_near, things: SCENES.items }[type]; if (!base) throw new Error('explore: unknown scene type ' + type);
  const kind = id => { const st = STATIONS[id]; if (!st) throw new Error('explore: letter ' + id + ' has no station'); return OBJ[st.actor] ? 'obj' : WATER_ACTORS.has(st.actor) ? 'water' : 'land'; };
  const ks = ids.map(id => [id, kind(id)]); const items = [];
  if (type === 'wild') ks.forEach(([id, k], i) => { if (k !== 'land') throw new Error('explore: letter ' + id + ' is not a land animal'); items.push({ id, x: SLOTS.wild[i][0], y: SLOTS.wild[i][1], kind: 'land' }); });
  else if (type === 'things') ks.forEach(([id, k], i) => { if (k !== 'obj') throw new Error('explore: letter ' + id + ' is not an item'); items.push({ id, x: SLOTS.things[i][0], y: SLOTS.things[i][1], kind: 'obj', k: .8 }); });
  else { const w = ks.filter(x => x[1] === 'water'), l = ks.filter(x => x[1] === 'land'); if (ks.some(x => x[1] === 'obj') || w.length > 2 || l.length > 2) throw new Error('explore: near scene takes up to 2 water + 2 land animals');
    w.forEach(([id], i) => items.push({ id, x: SLOTS.water[i][0], y: SLOTS.water[i][1], kind: 'water', k: .95 })); l.forEach(([id], i) => items.push({ id, x: SLOTS.shore[i][0], y: SLOTS.shore[i][1], kind: 'land' })); }
  if (items.length < 2 || items.length > 4) throw new Error('explore: a scene needs 2 to 4 items'); return { ...base, items };
}
const sceneFor = name => { const m = /^gen:(wild|near|things):([\d,]+)$/.exec(name); return m ? genScene(m[1], m[2].split(',').map(Number)) : SCENES[name]; };
export function exploreScene(name, opts) {
  const S = sceneFor(name);
  return {
    id: 'explore_scene_' + name, title: 'عالم الاستكشاف',
    mount(root, ctx) {
      const wrap = el('div', 'g-xs'); root.appendChild(wrap);
      const say = el('div', 'xs-say', ''); wrap.appendChild(say);
      const scene = el('div', 'xs-scene'); wrap.appendChild(scene); const world = el('div', 'xs-world'); scene.appendChild(world);
      const plate = new Image(); plate.src = S.plate; plate.className = 'xs-plate'; plate.draggable = false; world.appendChild(plate);
      let alive = true, busy = false, round = 0, wrongs = 0, streak = 0;
      const fit = () => { const kk = Math.max(scene.offsetWidth / WORLD.w, scene.offsetHeight / WORLD.h); world.style.transform = `scale(${kk})`; world.style.left = (scene.offsetWidth - WORLD.w * kk) / 2 + 'px'; world.style.top = (scene.offsetHeight - WORLD.h * kk) / 2 + 'px'; world.__k = kk; }; fit(); const ro = new ResizeObserver(fit); ro.observe(scene);
      // water zone (labelled approximation: ripples)
      S.water.forEach((z, i) => { const d = el('div', 'xs-water'); d.style.cssText = `left:${z.x1}px;top:${z.y1}px;width:${z.x2 - z.x1}px;height:${z.y2 - z.y1}px`; world.appendChild(d); });
      const persp = y => Math.max(.4, Math.min(1.15, y / 640));
      // ---- items
      const items = S.items.map(it => {
        const C = ST(it.id), l = DATA.letters.find(x => x.id === it.id), W = stationWord(l, l.words.find(w => w.emojiImg) || l.words[0]); const obj = !!OBJ[C.actor]; const H0 = (ACT_H[C.actor] || 240) * (it.k || 1);
        const box = el('div', 'xs-it'); const shadow = el('div', 'xs-shadow'); const im = new Image(); im.draggable = false; im.src = frameUrl(C, 'stand'); box.appendChild(im); world.appendChild(shadow); world.appendChild(box);
        const o = { it, C, l, W, obj, im, box, shadow, H0, x: it.x, y: it.y, flip: false, roam: null, water: it.kind === 'water', nat: 1, busy: false };
        im.onload = () => { o.nat = im.naturalWidth / im.naturalHeight; o.natMax = Math.max(o.natMax || 0, o.nat); /* collision width uses the widest frame seen (rise/roar frames are wider than stand: the pilot overlapped the lion at rest after a correct answer) */ draw(o); };
        if (!obj && it.kind === 'land') o.roam = createRoam({ actor: C.actor, x: it.x, minX: it.x - 90, maxX: it.x + 90, speed: 30 });
        return o;
      });
      const hh = o => o.H0 * persp(o.y), ww = o => hh(o) * Math.max(o.nat, o.natMax || 0);
      const wl = o => o.C.actor === 'croc' ? 34 : 12; /* waterline: the croc sits lower (legs hidden = swimming, not standing); the duck keeps its small clip */
      /* Tap target (18 Dec, owner: touch overlap at 1920x1080): an animal whose DRAWN box (h*nat, as in draw()) holds the point wins first, front-most among them; only if none does, the wider
         tolerance box (ww = widest frame, +10 px under the feet) is used as before. Before, the front animal's wider box could take a tap on a visible part of the animal behind it. */
      const inBox = (o, x, y, w, below) => x > o.x - w / 2 && x < o.x + w / 2 && y > o.y - hh(o) && y < o.y + below && !(o.clipPct > 60);
      const pickAt = (x, y) => { const front = (a, b) => b.y - a.y; return items.filter(o => inBox(o, x, y, hh(o) * o.nat, 0)).sort(front)[0] || diveAt(x, y, o => hh(o) * o.nat, 0) || items.filter(o => inBox(o, x, y, ww(o), 10)).sort(front)[0] || diveAt(x, y, ww, 10); };
      /* DIVE v2 (owner 18 Dec: keep the crocodile's dive, never let the touched animal stay hidden): a touch on the water where a diving or submerged crocodile is chooses it (same order as visible animals: its drawn box before any other animal's wider tolerance box, its own tolerance box last) like any animal and makes it rise at once (same rise as its cycle). Any crocodile, target or not, so the touch gives nothing away; a wrong one is still a wrong attempt. */
      const diveAt = (x, y, wf, below) => { const c = items.filter(o => o.water && o.C && o.C.actor === 'croc' && (o.__dv || 0) > 0 && x > o.x - wf(o) / 2 && x < o.x + wf(o) / 2 && y > o.y - hh(o) && y < o.y + below).sort((a, b) => b.y - a.y)[0]; if (c) { if (c.__dv === 1 || c.__dv === 2) c.__dv = 3; (window.__xsDive = window.__xsDive || []).push(['touchRise', c.it.id, Math.round(c.clipPct || 0)]); } return c || null; };
      function draw(o, extra = '') { const h = hh(o), w = h * o.nat; o.box.style.cssText = `left:${o.x - w / 2}px;top:${o.y - h}px;width:${w}px;height:${h}px;z-index:${Math.round(o.y)};${o.water ? `clip-path:inset(0 0 ${o.clipPct === undefined ? wl(o) : o.clipPct}% 0);` : ''}`; o.im.style.transform = `scaleX(${o.flip ? -1 : 1}) ${extra}`; o.shadow.style.cssText = `left:${o.x - w * .38}px;top:${o.y - h * .045}px;width:${w * .76}px;height:${h * .09}px;z-index:${Math.round(o.y) - 1}${o.water ? ';display:none' : ''}`; if (o.water) o.box.classList.add('xs-water-it'); }
      items.forEach(o => draw(o));
      // ---- pilot
      const pil = new Image(); pil.className = 'xs-pilot'; pil.draggable = false; pil.src = PW + 'pp0.webp'; world.appendChild(pil); const psh = el('div', 'xs-shadow'); world.appendChild(psh);
      const P = { x: S.start[0], y: S.start[1], face: -1, fr: 0, ft: 0, path: null };
      const pH = () => P.y * .27;
      /* BIRD ON SHOULDER (trial, behind a flag: store.s.xsBird or window.__xsBird). Overlay of the existing usfur_stand scaled to BIRD_K of the pilot height, anchored on the pilot's near shoulder.
         The anchor fractions are an EYE ESTIMATE from pp0 (90x167): shoulder behind the neck (on the scarf) at ~38% of the width, ~41% of the height (mirrored when the pilot faces left); chosen from an offline PIL composite of pp0 + usfur_stand, the first guess (.7,.33) landed on the face. Check and adjust in the browser; no new frame. */
      const BIRD_K = .2, BIRD_AX = .38, BIRD_AY = .41; let birdEl = null;
      const drawBird = h => { const on = !!((store.s && store.s.xsBird) || window.__xsBird); if (!on) { if (birdEl) birdEl.style.display = 'none'; return; } if (!birdEl) { birdEl = new Image(); birdEl.className = 'xs-bird'; birdEl.draggable = false; birdEl.src = 'assets/stations/usfur/usfur_stand.webp'; world.appendChild(birdEl); }
        const w = h * 90 / 167, left = P.x - h * .345, top = P.y - h, mir = P.face < 0, ax = left + w * (mir ? 1 - BIRD_AX : BIRD_AX), ay = top + h * BIRD_AY, bh = h * BIRD_K, bw = bh * 495 / 640;
        birdEl.style.cssText = `position:absolute;pointer-events:none;display:block;height:${bh}px;width:${bw}px;left:${ax - bw / 2}px;top:${ay - bh * .93}px;z-index:${Math.round(P.y) + 1};transform:${mir ? 'scaleX(-1)' : 'none'}`; };
      const drawP = (img) => { const h = pH(); pil.style.cssText = `left:${P.x - h * .345}px;top:${P.y - h}px;height:${h}px;z-index:${Math.round(P.y)};transform:${img === 'pp0' && P.face < 0 ? 'scaleX(-1)' : 'none'}`; psh.style.cssText = `left:${P.x - h * .3}px;top:${P.y - h * .05}px;width:${h * .6}px;height:${h * .1}px;z-index:${Math.round(P.y) - 1}`; if (img) pil.src = PW + img + '.webp'; drawBird(h); };
      drawP();
      // ---- collision: pilot box vs animal feet boxes and water rects
      const STALL_EPS = (window.__xsEps != null ? window.__xsEps : 0.5); /* test hook: window.__xsEps=0 restores the old exact-equality behaviour (negative control) */
      const hitBodies = (x, y) => { const pw = pH() * .3; for (const o of items) { if (o.water) continue; if (Math.abs(x - o.x) < ww(o) * .38 + pw && Math.abs(y - o.y) < 8 + 20 * persp(o.y)) return o; } for (const z of S.water) if (x > z.x1 - 10 && x < z.x2 + 10 && y < z.y2 + 8 && y > z.y1) return 'water'; return null; };
      const inWalk = (x, y) => x >= S.walk.minX && x <= S.walk.maxX && y >= S.walk.minY && y <= S.walk.maxY;
      // where the pilot stands to select an item: beside it, 12 px clear of its body, on the side nearer to the pilot (the other side when out of bounds)
      const standFor = (o, keepSide) => { const pw = pH() * .345, half = ww(o) * .38; const L = o.x - half - pw - 12, R = o.x + half + pw + 12; const sd = keepSide || (P.x >= o.x ? 1 : -1); o.__stSide = sd; /* side fixed at the tap: a roaming target must not flip the stand to its far side */ const near = sd > 0 ? [R, L] : [L, R];
        if (o.water) return [Math.max(S.walk.minX + 20, Math.min(S.walk.maxX - 20, o.x)), S.walk.minY + 2];
        /* FALLBACK ROWS: if neither side of the animal at its own row is free (a neighbour's box covers it: the walk to such an animal always stalled, seen 6 of 6 from the start point), stand a little lower, in front of it */
        for (const dy of [34, 70, 104]) { const yy = Math.min(S.walk.maxY, o.y + dy); const ok = near.find(x => inWalk(x, yy) && !hitBodies(x, yy)); if (ok !== undefined) return [ok, yy]; }
        const yy = Math.min(S.walk.maxY, o.y + 34); const ok2 = near.find(x => inWalk(x, yy)); return [ok2 === undefined ? near[0] : ok2, yy]; };
      let sel = null; // item being walked to
      /* APPROACH: the straight walk to a stand point can clip the corner of the target's own collision box (seen: P at 101 px from the body centre while the box reaches 151). If the straight segment enters the box, first walk along the pilot's current row to the stand's x (outside the box), then to the stand. */
      const goStand = (sx, sy) => { P.det = 0; P.pathNext = null; P.q = null; P.path = { x: sx, y: sy }; const o = sel; if (o && !o.water && !o.roam) { const r = intoGoal(P.x, P.y, P.path); P.path = r[0]; P.pathNext = r[1] || null; P.q = r.slice(2); return; } if (!o || o.water || !o.roam) return; const hx = ww(o) * .38 + pH() * .3, hy = 8 + 20 * persp(o.y); let enters = false; for (let t = 0; t <= 1; t += .05) { const x = P.x + (sx - P.x) * t, y = P.y + (sy - P.y) * t; if (Math.abs(x - o.x) < hx && Math.abs(y - o.y) < hy) { enters = true; break; } } let rowFree = inWalk(sx, P.y); for (let t = 0; rowFree && t <= 1; t += .05) if (hitBodies(P.x + (sx - P.x) * t, P.y)) rowFree = false; /* the row leg must itself be free of bodies, else keep the straight walk */ if (enters && rowFree) { P.path = { x: sx, y: P.y }; P.pathNext = { x: sx, y: sy }; } };
      /* DETOUR: when a body blocks the walk and sliding along it fails (pilot in the front strip, animal wide), step sideways past the body's end (same row) and then continue; at most 3 per tap, never into water */
      /* ROUTE DETOUR (ChatGPT-approved local fix, 15 Dec): the old step below refused whenever a second leg existed (every two-leg approach) and checked only its end point, so the pilot gave up behind wide bodies (~5% of item pairs). First search a whole route around the blocking body: out of its row (above or below), past its end, then the goal; every segment is sampled against the walk area and the bodies (never through a body, never out of the walk area / into water). Drag is untouched. */
      const hitAt = (x, y) => { const py = P.y; P.y = y; const h = hitBodies(x, y); P.y = py; return h; }; /* the pilot's size (pH) follows its row, so a body's reach is measured with the pilot AT the sampled row (a route checked from the current row only was blocked mid-way) */
      const segClear = (x0, y0, x1, y1) => { const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6)); for (let i = 1; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; if (!inWalk(x, y)) return false; const h = hitAt(x, y); if (h && h !== sel) return false; } return true; };
      /* INTO THE GOAL (17 Dec, measured: items/24 from the left; after a detour around a neighbour the last leg ran straight through the TARGET's own body for ~0.5 s, because the target never blocks the walk): the last leg to a stand point goes under/over the target's body when the straight leg would cross it; every leg is checked against the walk area, the other bodies and the target. Roaming targets keep their own approach (goStand). */
      const inSel = (x, y) => { if (!sel || sel.water) return false; const py = P.y; P.y = y; const r = Math.abs(x - sel.x) < ww(sel) * .38 + pH() * .3 && Math.abs(y - sel.y) < 8 + 20 * persp(sel.y); P.y = py; return r; };
      const legClear = (x0, y0, x1, y1) => { if (!segClear(x0, y0, x1, y1)) return false; const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6)); for (let i = 1; i <= n; i++) { const t = i / n; if (inSel(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false; } return true; };
      const intoGoal = (px, py, goal) => { if (!sel || sel.water || sel.roam || !goal) return [goal]; let cross = false; const n = Math.max(2, Math.ceil(Math.hypot(goal.x - px, goal.y - py) / 6)); for (let i = 1; i < n && !cross; i++) { const t = i / n; cross = inSel(px + (goal.x - px) * t, py + (goal.y - py) * t); } if (!cross) return [goal];
        const band = 8 + 20 * persp(sel.y) + pH() * .05 + 10; for (const yy of [sel.y + band, sel.y - band, sel.y + 2 * band].filter(v => v >= S.walk.minY && v <= S.walk.maxY)) { const a = { x: px, y: yy }, c = { x: goal.x, y: yy }; if (legClear(px, py, a.x, a.y) && legClear(a.x, a.y, c.x, c.y) && legClear(c.x, c.y, goal.x, goal.y)) return [a, c, goal].filter((q, k, arr) => Math.hypot(q.x - (k ? arr[k - 1].x : px), q.y - (k ? arr[k - 1].y : py)) > 1); } return [goal]; };
      const expandLast = r => { if (!Array.isArray(r) || !r.length) return r; const prev = r.length > 1 ? r[r.length - 2] : P; return [...r.slice(0, -1), ...intoGoal(prev.x, prev.y, r[r.length - 1])]; };
      const routeTo = (b, goal, strict) => { const legOk = (x0, y0, x1, y1, last) => last || !strict ? segClear(x0, y0, x1, y1) : legClear(x0, y0, x1, y1); /* TARGET BODY (19 Dec, Instinct 23.7 px witness): a detour leg that is not the last one must not run through the target's own box (segClear lets the target through); the last leg goes to the stand point and intoGoal (expandLast) shapes it. strict first; the old rule only when no strict route exists, so no new stop. */ const band = 8 + 20 * persp(b.y) + 8, dir = goal.x >= b.x ? 1 : -1, away = P.x >= b.x ? 1 : -1; /* FALLBACK CUT (19 Dec, Instinct 7862043610: with no strict route the old rule re-entered the target box by 3.19-30.37 in a narrow synthetic witness): in the fallback (strict false) the route ends at the last point before it would enter the TARGET's box; the path end calls arrive(), so the lion still reacts (no new stop) and the anchor never enters its box. The strict route is unchanged. */ const cutAt = (x0, y0, x1, y1) => { if (strict) return null; const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6)); for (let i = 1; i <= n; i++) { const t = i / n; if (inSel(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) { const u = (i - 1) / n; return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u }; } } return null; }; const cut = (w, k, px, py, c) => { const r = w.slice(0, k); if (Math.hypot(c.x - px, c.y - py) > 1) r.push(c); return r.length ? r : [{ x: px, y: py }]; };
        const pastEnd = (yy, sgn) => { let x = b.x; for (let k = 0; k < 80 && (hitAt(x, b.y) === b || hitAt(x, yy) === b); k++) x += sgn * 8; return x + sgn * 12; }; /* first x beyond the body's reach for a pilot on that row */
        const rows = [b.y - band, b.y + band, b.y - 2 * band, b.y + 2 * band].filter(yy => yy >= S.walk.minY && yy <= S.walk.maxY).sort((u, v) => Math.abs(u - goal.y) - Math.abs(v - goal.y));
        for (const yy of rows) for (const sx of [P.x, P.x + away * 30, P.x + away * 60]) for (const sg of [dir, -dir]) { const fx = pastEnd(yy, sg); if (sx < S.walk.minX || sx > S.walk.maxX || fx < S.walk.minX || fx > S.walk.maxX) continue;
          const w = [{ x: sx, y: P.y }, { x: sx, y: yy }, { x: fx, y: yy }, { x: goal.x, y: goal.y }].filter((q, k, a) => k === 0 ? Math.abs(q.x - P.x) > 1 : Math.hypot(q.x - a[k - 1].x, q.y - a[k - 1].y) > 1); let ok = true, px = P.x, py = P.y; for (let k = 0; k < w.length; k++) { const q = w[k]; if (!legOk(px, py, q.x, q.y, k === w.length - 1)) { ok = false; break; } const c = cutAt(px, py, q.x, q.y); if (c) return cut(w, k, px, py, c); px = q.x; py = q.y; } if (ok && w.length) return w; }
        /* SECOND PASS, only when the pass above found nothing (16 Dec, measured: pilot at the bottom edge of the walk band right below a roaming land animal, goal above it (a swimmer's stand point): every row above was outside the walk area, so the pilot gave up on ~1 in 30 taps, sometimes twice in a row): the pilot's own row and rows clamped into the walk area, sideways past the body's end, up/down at that end, then the goal. */
        for (const yy of [...new Set([P.y, Math.min(S.walk.maxY, b.y + band), Math.max(S.walk.minY, b.y - band)])]) for (const sg of [dir, -dir]) { const fx = pastEnd(yy, sg); if (fx < S.walk.minX || fx > S.walk.maxX) continue;
          const w = [{ x: P.x, y: yy }, { x: fx, y: yy }, { x: fx, y: goal.y }, { x: goal.x, y: goal.y }].filter((q, k, a) => Math.hypot(q.x - (k ? a[k - 1].x : P.x), q.y - (k ? a[k - 1].y : P.y)) > 1); let ok = true, px = P.x, py = P.y; for (let k = 0; k < w.length; k++) { const q = w[k]; if (!legOk(px, py, q.x, q.y, k === w.length - 1)) { ok = false; break; } const c = cutAt(px, py, q.x, q.y); if (c) return cut(w, k, px, py, c); px = q.x; py = q.y; } if (ok && w.length) return w; }
        return null; };
      /* the stand point itself can sit in a gap no pilot fits through (water_near: fox and lion 40 px apart); then the same friend is approached from its other side */
      const routeAround = b => { const goal = (P.q && P.q.length) ? P.q[P.q.length - 1] : (P.pathNext || P.path); if (!goal) return null; const r = routeTo(b, goal, true) || routeTo(b, goal); if (r || !sel || !sel.roam && !sel.it) return r; const keep = sel.__stSide || 1; const alt = standFor(sel, -keep); const r2 = routeTo(b, { x: alt[0], y: alt[1] }); if (!r2) sel.__stSide = keep; return r2; };
      const tryDetour = b => { if (!b || !b.it) return null; if ((P.det = (P.det || 0) + 1) <= 6) { const r = routeAround(b); const dl = (window.__xsDet = window.__xsDet || []); if (dl.length >= 20) dl.shift(); dl.push({ P: [Math.round(P.x), Math.round(P.y)], body: b.it.id, det: P.det, goal: (() => { const g = (P.q && P.q.length) ? P.q[P.q.length - 1] : (P.pathNext || P.path); return g ? [Math.round(g.x), Math.round(g.y)] : null; })(), route: r && r.map(w => [Math.round(w.x), Math.round(w.y)]) }); if (r) return r; } if (P.det > 3 || P.pathNext || (P.q && P.q.length)) return null; const band = 8 + 20 * persp(b.y) + 6, fy = P.path ? P.path.y : P.y; for (const yy of [b.y - band, b.y + band].sort((u, v) => Math.abs(u - fy) - Math.abs(v - fy))) { if (inWalk(P.x, yy) && !hitBodies(P.x, yy)) return { x: P.x, y: yy }; } /* first choice: step out of the body's row (above or below it), then lateral */ const reach = ww(b) * .38 + pH() * .3 + 12; for (const side of [P.x >= b.x ? 1 : -1, P.x >= b.x ? -1 : 1]) { const sx = b.x + side * reach; if (sx >= S.walk.minX && sx <= S.walk.maxX && !hitBodies(sx, P.y)) return { x: sx, y: P.y }; } return null; };
      let drag = null; window.__xsDrag = { starts: 0, moves: 0, blocked: 0, selects: 0 };
      const toWorld = e => { const r = world.getBoundingClientRect(); return [(e.clientX - r.left) / (r.width / WORLD.w), (e.clientY - r.top) / (r.height / WORLD.h)]; };
      scene.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id || busy || !alive) return; const [x, y] = toWorld(e); let nx = Math.max(S.walk.minX, Math.min(S.walk.maxX, x + drag.ox)), ny = Math.max(S.walk.minY, Math.min(S.walk.maxY, y + drag.oy));
        if (hitBodies(nx, ny)) { window.__xsDrag.blocked++; if (!hitBodies(nx, P.y)) ny = P.y; else if (!hitBodies(P.x, ny)) nx = P.x; else { nx = P.x; ny = P.y; } }
        const mv = Math.hypot(nx - P.x, ny - P.y); if (mv < .5) return; if (Math.abs(nx - P.x) > .1) P.face = nx < P.x ? -1 : 1; drag.moved += mv; P.x = nx; P.y = ny; P.ft += mv / 300; window.__xsDrag.moves++; drawP((P.face < 0 ? 'pwl' : 'pw') + (Math.floor(drag.moved / 24) % 8)); });
      const relGap = o => window.__xsSel === 'center' ? Math.abs(P.x - o.x) : Math.max(0, Math.abs(P.x - o.x) - ww(o) * .38) + Math.abs(P.x - o.x) * .001; /* centre distance only breaks ties */
      const endDrag = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; drawP('pp0'); if (busy || !alive) return; if (d.moved < 6) { if (d.under) { sel = d.under; const [sx, sy] = standFor(d.under); goStand(sx, sy); } return; }
        const pw = pH() * .345; const near = items.filter(o => !(o.clipPct > 60)).filter(o => o.water ? P.y <= S.walk.minY + 40 && Math.abs(P.x - o.x) < ww(o) * .5 + 70 : Math.abs(P.x - o.x) < ww(o) * .38 + pw + 50 && Math.abs(P.y - (o.y + 34)) < 50).sort((a, b) => relGap(a) - relGap(b))[0]; /* generic: rank by distance to the body EDGE, not the centre, so a narrow neighbour with a nearer centre cannot beat the wide animal the pilot actually stands beside. window.__xsSel='center' restores centre ranking (negative control) */
        window.__xsPick = { P: [Math.round(P.x), Math.round(P.y)], picked: near ? near.it.id : null, mode: window.__xsSel || 'edge', cands: items.map(o => ({ id: o.it.id, x: Math.round(o.x), y: Math.round(o.y), gap: Math.round(relGap(o)) })) }; /* diagnostic: last release */
        if (near) { sel = near; window.__xsDrag.selects++; arrive(); } };
      scene.addEventListener('pointerup', endDrag); scene.addEventListener('pointercancel', endDrag);
      scene.addEventListener('pointerdown', e => {
        if (busy || !alive) return; const r = world.getBoundingClientRect(); const x = (e.clientX - r.left) / (r.width / WORLD.w), y = (e.clientY - r.top) / (r.height / WORLD.h);
        { /* DIRECT CONTROL (core): grab the pilot and drag it; bodies and water block it (it slides along them); release next to an animal/item = that is the choice */
          const ph = pH(); if (Math.abs(x - P.x) < ph * .4 && y > P.y - ph - 8 && y < P.y + 12) { /* TAP-THROUGH: remember the animal under the finger; a press that never moves is a tap on it (the grab zone must not swallow taps on an animal standing behind or beside the pilot) */ const under = pickAt(x, y); drag = { id: e.pointerId, ox: P.x - x, oy: P.y - y, moved: 0, under }; P.path = null; P.q = null; sel = null; try { scene.setPointerCapture(e.pointerId); } catch (er) { } window.__xsDrag.starts++; return; } }
        const hit = pickAt(x, y);
        if (hit) { sel = hit; const [sx, sy] = standFor(hit); goStand(sx, sy); } else { sel = null; const nx = Math.max(S.walk.minX, Math.min(S.walk.maxX, x)), ny = Math.max(S.walk.minY, Math.min(S.walk.maxY, y)); P.det = 0; P.pathNext = null; P.q = null; P.path = { x: nx, y: ny }; }
      });
      // ---- rounds
      const order = sh(items); let target = null; { /* opened from a letter (friends adventure): that letter's friend is the first target */ const li = ctx && ctx.letter ? order.findIndex(o => o.it.id === ctx.letter.id) : -1; if (li > 0) order.unshift(order.splice(li, 1)[0]); }
      const ask = () => { target = order[round % order.length]; target.__askT = performance.now(); if (target.__dv === 1 || target.__dv === 2) { target.__dv = 3; (window.__xsDive = window.__xsDive || []).push(['askRise', target.it.id]); } /* DIVE v2: the asked animal comes up (normal rise) instead of keeping the child waiting */ say.textContent = 'اذهب إلى ' + withAl(target.W.word); window.__xsTarget = target.it.id; if (store.s.sound) { const T = target; audio.phraseIf('go_to').then(() => { if (alive && T === target) audio.voice(T.W.audio); }); } /* «اِذْهَبْ إِلَى» then the word; no go_to.mp3 = the word alone, as before */ };
      const react = async (o, good) => {
        busy = true;
        if (good) { audio.ok(); { const wr = wrap.getBoundingClientRect(), r = world.getBoundingClientRect(), k = world.__k || 1, sc = wr.width / (wrap.offsetWidth || 1); reinforce(wrap, (r.left - wr.left + o.x * k * sc) / sc, (r.top - wr.top + (o.y - hh(o) * .6) * k * sc) / sc, 'أحسنت'); } o.busy = true; if (o.water) { o.clipPct = wl(o); o.__dv = 0; o.__dp = 8 + Math.random() * 6; } const rf = o.obj ? null : frameUrl(o.C, REACT_FRAME[o.C.actor] || 'rise'); /* explicit known frame per actor (was a probe that 404ed): lion/croc/fox/camel/horse have _rise, the duck only has _sit */ if (rf) o.im.src = rf; o.box.animate([{ translate: '0 0' }, { translate: '0 -18px' }, { translate: '0 0' }], { duration: 700, iterations: 2 }); pil.classList.add('xs-hop'); await new Promise(r => setTimeout(r, 1500)); if (!alive) return; pil.classList.remove('xs-hop'); o.im.src = frameUrl(o.C, 'stand'); o.__f = o.im.src; o.busy = false; streak = 0; }
        else { audio.no(); wrongs++; streak++; store.log && store.log('explore_scene', o.l.id, 'wrong'); o.box.animate([{ rotate: '0deg' }, { rotate: '6deg' }, { rotate: '-5deg' }, { rotate: '0deg' }], { duration: 450 }); await new Promise(r => setTimeout(r, 600)); if (!alive) return; if (streak >= hStreak() && !store.s.hintOff) { streak = 0; target.box.animate([{ filter: 'drop-shadow(0 0 0 #ffd23f)' }, { filter: 'drop-shadow(0 0 22px #ffd23f) brightness(1.2)' }, { filter: 'drop-shadow(0 0 0 #ffd23f)' }], { duration: 1000, iterations: 3 }); } if (target && store.s.sound) audio.voice(target.W.audio); }
        busy = false;
      };
      /* Win record (supervisory decision 17 Dec): the friends adventure is the letter-page activity «مغامرة الأصدقاء» (game id 'journey', the badge it already has), so a win is recorded for the letter the child came from, like the station path: done(journey, letter) + one explore row (sub 'adventure', once per attempt via store.explore). The win runs once per attempt (alive=false), so taps and the reinforcement add nothing. Without opts.award (scene opened outside a letter page) or without a letter id nothing is recorded: was done('explore_scene', 0), i.e. letter 0, never read by any badge. Old saves are not touched. */
      /* SAVE GUARD (night directive 18-19 Dec, section 3; isolated): one win per attempt identity, also across a same-tab reload (the hub re-uses the attempt id aid on reload, but the
         in-memory guard store._ex starts empty, so a second completion after a reload added a second row and a second journey credit). The entry letter and the aid are the ones this
         scene was opened with. Before recording: the newest stored state is read (store.refresh), and live AND archived rows are searched for this attempt's adventure row; the sub is
         matched as 'adventure' (written by this build) or 'friends-adventure' (written by e38d835), for this game, letter and aid only. If found: no row, no credit. Else the row is
         written first (sub 'adventure', unchanged) and the journey credit is given only when the row is really in storage. Old rows are not changed or migrated; the store, the
         exploration world and the gallery are not touched. Not covered: two tabs at once, or a stop between the two writes. */
      const L0 = ctx && ctx.letter, AID0 = window.__aid || null, ADV_SUB = ['adventure', 'friends-adventure'];
      const isMine = (r, G) => !!r && r.kind === 'explore' && r.game === G && ADV_SUB.includes(r.sub) && r.aid === AID0 && String(r.letter) === String(L0.id);
      const stored = G => { try { const o = JSON.parse(localStorage.getItem('bhl.demo.v1') || '{}'); if ((o.log || []).some(r => isMine(r, G))) return true; } catch (e) { } return store.allRows().some(r => isMine(r, G) && !store.s.log.includes(r)); /* archive chunks are read from storage by allRows */ };
      const award = () => { const L = L0; if (!(opts && opts.award) || !L || !(L.id > 0)) return; const G = opts.award;
        if (!AID0) { store.done(G, L.id); store.explore(G, L.id, { sub: 'adventure' }); return; } /* no attempt id: unchanged behaviour */
        try { store.refresh(); } catch (e) { }
        if (store.allRows().some(r => isMine(r, G))) { window.__advGuard = 'already-recorded'; return; }
        const cur = window.__aid; window.__aid = AID0; let wrote = false, row = null; try { wrote = store.explore(G, L.id, { sub: 'adventure' }); row = wrote ? store.s.log[store.s.log.length - 1] : null; } finally { window.__aid = cur; }
        if (!wrote || !stored(G)) { const i = row && isMine(row, G) ? store.s.log.indexOf(row) : -1; if (i >= 0) store.s.log.splice(i, 1); /* the row that could not be stored is not kept half-written: no credit, no orphan row; the attempt can still be recorded later */ if (store._ex) store._ex.delete(AID0 + '|' + G + '|adventure'); window.__advGuard = 'row-not-stored'; return; }
        store.done(G, L.id); window.__advGuard = 'recorded'; };
      const arrive = async () => { const o = sel; sel = null; if (!o) return; P.face = o.x < P.x ? -1 : 1; drawP('pp0'); if (o === target) { await react(o, true); if (!alive) return; round++; if (round >= 3) { win(wrap, root); say.textContent = ''; award(); againBtn(wrap, ctx); alive = false; return; } ask(); } else await react(o, false); };
      // Test the full segment against the same open target box as inSel; the pilot's half-width is linear in y.
      const targetLegEnters = (x, y) => {
        const half = ww(sel) * .38, band = 8 + 20 * persp(sel.y);
        const margins = (px, py) => { const w = half + py * .27 * .3, dx = px - sel.x, dy = py - sel.y; return [w + dx, w - dx, band + dy, band - dy]; };
        const from = margins(P.x, P.y), to = margins(x, y);
        let lo = 0, hi = 1;
        for (let i = 0; i < from.length; i++) {
          const a = from[i], d = to[i] - a;
          if (d > 0) lo = Math.max(lo, -a / d);
          else if (d < 0) hi = Math.min(hi, -a / d);
          else if (a <= 0) return false;
          if (lo >= hi) return false;
        }
        return true;
      };
      // ---- frame loop
      let last = performance.now(), raf = 0;
      const frame = t => { if (!alive) return; const dt = Math.min(.05, (t - last) / 1000); last = t;
        // animals wander (land only), stop before the pilot
        items.forEach(o => { if (!o.roam || o.busy || (sel === o && P.path)) return; /* an animal the child is walking to waits for the pilot (it was dodging away: slow, jittery arrival in the front strip) */ const s = o.roam.step(dt, nx => Math.abs(nx - P.x) < ww(o) * .38 + pH() * .3 + 16 && Math.abs(o.y - P.y) < 30); o.x = s.x; o.flip = s.flip; const fu = frameUrl(o.C, s.frame, s.i); if (o.__f !== fu) { o.__f = fu; o.im.src = fu; } draw(o, `translateY(${s.bob}px) rotate(${s.tilt}deg)`); });
        // water animals glide (approximation of swimming)
        items.forEach(o => { if (!o.water || o.busy) return; o.__t = (o.__t || Math.random() * 6) + dt; o.x = o.it.x + Math.sin(o.__t * .5) * 60; o.flip = Math.cos(o.__t * .5) > 0;
          if (o.C.actor === 'duck' && !(store.s.reduce || store.s.calm)) { const fu = frameUrl(o.C, 'swim' + (Math.floor(o.__t * 2.6) % 2)); if (o.__f !== fu) { o.__f = fu; o.im.src = fu; } } /* existing duck_swim0/1 (Friends pond uses them), no new asset */
          if (o.C.actor === 'croc' && (o.__dv || 0) === 0) { const fu = frameUrl(o.C, 'tail' + (Math.floor(o.__t * 1.6) % 2)); if (o.__f !== fu) { o.__f = fu; o.im.src = fu; } } /* existing croc_tail0/1 = tail sweep while it floats */
          if (o.C.actor === 'croc') { o.__dp = (o.__dp === undefined ? 6 + Math.random() * 6 : o.__dp) - dt; o.__dv = o.__dv || 0;
            const hold = sel === o || o.busy || (o === target && performance.now() - (o.__askT || 0) < 3000); /* DIVE v2: interaction hold (walked to, reacting, just asked) */
            if (hold && (o.__dv === 1 || o.__dv === 2)) o.__dv = 3;
            if (o.__dv === 0 && o.__dp <= 0) { if (hold) o.__dp = 0.5; else o.__dv = 1; } /* the dive resumes on its own cycle once the hold ends */
            if (o.__dv === 1) { o.clipPct = Math.min(100, (o.clipPct === undefined ? wl(o) : o.clipPct) + dt * 90); if (o.clipPct >= 100) { o.__dv = 2; o.__dp = 1.4; } }
            else if (o.__dv === 2) { if (o.__dp <= 0) o.__dv = 3; }
            else if (o.__dv === 3) { o.clipPct = Math.max(wl(o), o.clipPct - dt * 90); if (o.clipPct <= wl(o)) { o.__dv = 0; o.__dp = 8 + Math.random() * 8; } } }
          draw(o, `translateY(${Math.sin(o.__t * 2) * 3}px)`); });
        // pilot walk
        if (sel && P.path && sel.roam && !P.pathNext && !(P.q && P.q.length)) { P.__rt = (P.__rt || 0) + dt; if (P.__rt > .3) { P.__rt = 0; const [sx2, sy2] = standFor(sel, sel.__stSide); /* Keep the current accepted waypoint if the roaming refresh would cut through the target. */ if (Math.hypot(sx2 - P.path.x, sy2 - P.path.y) > 24 && !targetLegEnters(sx2, sy2)) P.path = { x: sx2, y: sy2 }; } }
        if (P.path) { const dx = P.path.x - P.x, dy = P.path.y - P.y, d = Math.hypot(dx, dy), step = 300 * persp(P.y) * dt; if (d < Math.max(4, step)) { P.x = P.path.x; P.y = P.path.y; P.path = P.pathNext || (P.q && P.q.length ? P.q.shift() : null); P.pathNext = null; if (!P.path) { drawP('pp0'); arrive(); } } else { let nx = P.x + dx / d * step, ny = P.y + dy / d * step; let b = hitAt(nx, ny); if (b && b !== sel) { if (!hitAt(nx, P.y)) ny = P.y; else if (!hitAt(P.x, ny)) nx = P.x; else { nx = P.x; ny = P.y; } /* ROW FIX (night directive 18-19 Dec, section 4; isolated): the pilot's width follows its row (pH = P.y*.27); the route planner (segClear/routeTo) measures every sample with the pilot AT that row (hitAt), but this walk step measured the candidate point with the width of the CURRENT row, so a route the planner found clear could be refused here and the pilot stopped. The candidate and both slide candidates are now measured at their own row, with the same body and water formula (hitBodies, unchanged). Taps, drag and choosing an animal are not touched. */ const still = Math.hypot(nx - P.x, ny - P.y) < STALL_EPS; /* sub-pixel creep along a blocked axis counts as no move */ if (still && (P.dv = tryDetour(b))) { window.__xsStall = (window.__xsStall || 0) + 1; if (Array.isArray(P.dv)) { window.__xsRoute = (window.__xsRoute || 0) + 1; P.dv = expandLast(P.dv); P.path = P.dv[0]; P.pathNext = P.dv[1] || null; P.q = P.dv.slice(2); } else { P.pathNext = P.path; P.path = P.dv; } } else if (still) { P.path = null; P.pathNext = null; P.q = null; sel = null; drawP('pp0'); pil.animate([{ translate: '0 0' }, { translate: '5px 0' }, { translate: '-5px 0' }, { translate: '0 0' }], { duration: 280 }); } } if (P.path || (nx !== P.x || ny !== P.y)) { if (Math.abs(nx - P.x) > .1) P.face = nx < P.x ? -1 : 1; P.x = nx; P.y = Math.max(S.walk.minY, Math.min(S.walk.maxY, ny)); P.ft += dt; const f = Math.floor(P.ft / .09) % 8; drawP((P.face < 0 ? 'pwl' : 'pw') + f); } } }
        raf = requestAnimationFrame(frame); };
      raf = requestAnimationFrame(frame); ask();
      window.__xs = { items, P, S, get busy() { return busy; }, get selId() { return sel ? sel.it.id : null; }, get target() { return target; }, get round() { return round; }, get wrongs() { return wrongs; }, fit, toPage: (x, y) => { const r = world.getBoundingClientRect(); return [r.left + x * r.width / WORLD.w, r.top + y * r.height / WORLD.h]; }, tap: (id) => { const o = items.find(q => q.it.id === id); sel = o; const [sx, sy] = standFor(o); goStand(sx, sy); }, hitBodies };
      return { destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); audio.stop(); } };
    }
  };
}
export const protoGame = name => exploreScene(name);
// FRIENDS ADVENTURE (owner 13-14 Dec 2026): the letter page opens the EXISTING scene that already holds the letter's friend among 3-4 others; no new distribution is invented here. Riding is not offered: the rider frames (pilot_ride, lion_carry) do not exist yet (docs/field/riding_dev).
// Owner 14 Dec (section 12): complete the group scenes for the remaining letters with the EXISTING data-only generator and EXISTING station frames (stand/walk/sit per actor); no new art. The fixed three keep priority (first match wins), so letters already served keep their scene.
// Groupings and slot order chosen by measurement (adventurereach.js: every ordered pair, tap-to-walk arrival): wild 0/16, near 0/9, things 0/16, 1/16, 0/16 failed pairs (the fixed water_near 2/16 and items 1/16 for comparison). The wide peacock left the narrow shore strip; a failed tap-walk is recoverable by dragging the pilot.
export const ADVENTURE_SCENES = ['land', 'water_near', 'items', 'gen:wild:7,8,16,17', 'gen:near:15,2,9', 'gen:things:10,11,12,13', 'gen:things:14,21,23,18', 'gen:things:25,27,28,26'];
export const adventureSceneOf = id => ADVENTURE_SCENES.find(n => sceneFor(n).items.some(it => it.id === id)) || null;
export const adventure = { id: 'adventure', title: 'اذهب إلى الصديق', icon: '٥', playable: l => !!adventureSceneOf(l.id), mount(root, ctx) { return exploreScene(adventureSceneOf(ctx.letter.id), { award: 'journey' }).mount(root, ctx); } };

// styles (own, scoped to the prototype)
const css = document.createElement('style'); css.textContent = `
.g-xs{position:absolute;inset:0}.xs-say{position:absolute;left:50%;top:6px;transform:translateX(-50%);z-index:5;background:#fff7e0e6;border:4px solid #e8a21c;border-radius:20px;padding:4px 26px;font:600 36px "Readex Pro";color:#3a1d08}
.xs-scene{position:absolute;left:40px;right:40px;top:70px;bottom:14px;border-radius:26px;overflow:hidden;background:#8bd36a;box-shadow:0 8px 24px #0005;touch-action:none}
.xs-world{position:absolute;left:0;top:0;width:1429px;height:804px;transform-origin:0 0}.xs-plate{position:absolute;left:0;top:0;width:1429px;height:804px;pointer-events:none}
.xs-it{position:absolute;pointer-events:none}.xs-it img{width:100%;height:100%;display:block;-webkit-user-drag:none;user-select:none}
.xs-shadow{position:absolute;border-radius:50%;background:radial-gradient(#0006,#0000 70%);pointer-events:none}
.xs-pilot{position:absolute;pointer-events:none;-webkit-user-drag:none}.xs-pilot.xs-hop{animation:xs-hop .35s ease-in-out 3}@keyframes xs-hop{50%{translate:0 -22px}}
.xs-water{position:absolute;pointer-events:none;border-radius:40%;background:radial-gradient(ellipse at 50% 50%,#ffffff22 0,#ffffff00 60%);box-shadow:inset 0 0 0 2px #ffffff30;animation:xs-rip 3s ease-in-out infinite}@keyframes xs-rip{50%{opacity:.5}}
.xs-water-it::after{content:'';position:absolute;left:-8%;right:-8%;bottom:4%;height:14%;border-radius:50%;border:2px solid #ffffffaa;animation:xs-rip 2s ease-in-out infinite}
`; document.head.appendChild(css);

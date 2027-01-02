// Explore: the station animal wanders on its own ground line with its own walk frames (the same art and gait table as the Friends drag).
// Pure state machine (no DOM): step(dt, blocked) returns { x, flip, frame, bob, tilt }. `blocked(x)` says whether the animal at x would touch the pilot, the plane or the sign; the animal then stops and turns.
import { MOTION } from './motion.js';
export function frameUrl(C, name, i = 0) {
  if (C.actor === 'duck') return name === 'walk' ? `assets/parts/duck_walk${i % 6}.webp` : `assets/parts/duck_${name === 'stand' ? 'happy' : name}.webp`;
  return `${C.dir}${C.actor}_${name === 'walk' ? 'walk' + (i % 2) : name}.webp`;
}
export function createRoam({ actor, x, minX, maxX, speed = 36, rand = Math.random }) {
  const M = MOTION[actor] || MOTION.def; let mode = 'idle', t = 1 + rand() * 2, dir = 1, target = x, tick = 0, acc = 0, blink = 3 + rand() * 2, bt = 0, flip = false;
  return {
    get x() { return x; },
    step(dt, blocked) {
      let frame = 'stand', bob = 0, tilt = 0;
      if (mode === 'idle' || mode === 'sit') {
        t -= dt; if (mode === 'sit') frame = 'sit'; else { blink -= dt; if (blink < 0) { bt = .18; blink = 3 + rand() * 2.5; } if (bt > 0) { bt -= dt; frame = 'blink'; } }
        if (t <= 0) {
          if (mode === 'sit') { mode = 'idle'; t = 1 + rand() * 1.5; }
          else if (rand() < .22) { mode = 'sit'; t = 2 + rand() * 1.5; }
          else { dir = rand() < .5 ? -1 : 1; const d = 70 + rand() * 200; target = Math.min(maxX, Math.max(minX, x + dir * d)); if (Math.abs(target - x) < 40) { dir = -dir; target = Math.min(maxX, Math.max(minX, x + dir * 120)); } if (Math.abs(target - x) < 20) { t = 1; } else { dir = target > x ? 1 : -1; mode = 'walk'; flip = dir < 0; } }
        }
      } else {
        const nx = x + dir * speed * dt;
        if ((dir > 0 && nx >= target) || (dir < 0 && nx <= target) || nx < minX || nx > maxX) { x = Math.min(maxX, Math.max(minX, target)); mode = 'idle'; t = 1.2 + rand() * 1.5; }
        else if (blocked && blocked(nx)) { mode = 'idle'; t = 1.5 + rand() * 1.5; }
        else { x = nx; acc += dt; if (acc > M.every * .055) { acc = 0; tick++; } frame = 'walk'; bob = tick % 2 ? -M.bob * .5 : 0; tilt = tick % 2 ? M.tilt : -M.tilt; }
      }
      return { x, flip, frame, i: tick, bob, tilt, mode };
    }
  };
}

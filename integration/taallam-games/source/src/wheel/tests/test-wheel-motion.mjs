// Wheel motion + round difficulty: pure-logic checks (no DOM, no browser).
// Run: node tests/test-wheel-motion.mjs [path-to-data-dir]
import { spinPlan, spinAt, buildRound, hardnessFor, Session, rng, DISTRACTORS } from '../engine.js';
import { readFileSync } from 'node:fs';

const DATA = process.argv[2] || '/workspace/audio-map/bayt-games/data/wheel';
const letters = JSON.parse(readFileSync(DATA + '/letters.json', 'utf8'));
const itemsFile = JSON.parse(readFileSync(DATA + '/items.json', 'utf8'));
const questions = JSON.parse(readFileSync(DATA + '/questions.json', 'utf8'));
const byId = {}; for (const it of (itemsFile.items || itemsFile)) byId[it.id] = it;
const mk = (id, role) => ({ ...byId[id], role });   // same shape wheel.js builds from the same files
let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; } else { fail++; console.log('FAIL ' + name + (extra ? ' :: ' + extra : '')); } };
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

// ---- 1. spin plan lands the pointer centred inside a sector, for every sector and start angle
for (const sectors of [10, 8, 6, 4]) {
  const st = 360 / sectors;
  for (const start of [0, 7.3, 123.4, -58, 359.9, 720]) {
    for (let index = 0; index < sectors; index++) {
      const p = spinPlan({ start, sectors, dur: 4200, turns: 5, index });
      const end = spinAt(p, 4200);
      const abs = ((end.angle % st) + st) % st;            // sector centres sit on multiples of st
      const off = Math.min(abs, st - abs);
      const within = ((end.angle - start) % 360 + 360) % 360;
      ok(near(end.angle, p.end), `end angle matches plan s=${sectors} start=${start} i=${index}`);
      ok(off < 1e-6, `rests centred on a sector s=${sectors} start=${start} i=${index}`, `end=${end.angle} off=${off} within=${within}`);
      ok(end.done && end.speed === 0, `rest at the end s=${sectors} i=${index}`);
      ok((end.angle - start) >= 5 * 360, `at least five turns s=${sectors} start=${start} i=${index}`);
    }
  }
}
// ---- 2. the profile accelerates fast, then decelerates for the rest of the time (friction, not an ease curve)
{
  const p = spinPlan({ start: 0, sectors: 10, dur: 4200, turns: 5, index: 3 });
  const samples = []; for (let t = 0; t <= 4200; t += 10) samples.push(spinAt(p, t));
  let mono = true; for (let i = 1; i < samples.length; i++) if (samples[i].angle < samples[i - 1].angle - 1e-9) mono = false;
  ok(mono, 'angle never goes backwards');
  const peak = Math.max(...samples.map(s => s.speed));
  ok(peak > 0, 'has a peak speed');
  const tPeak = samples.findIndex(s => s.speed === peak) * 10;
  ok(tPeak <= 4200 * 0.2 + 10, 'peak speed reached inside the first 20% (powered phase)', `tPeak=${tPeak}`);
  const decel = samples.filter(s => s.speed > 0 && s.speed < peak * 0.999);
  ok(decel.length * 10 > 4200 * 0.7, 'more than 70% of the spin is deceleration', `${decel.length * 10}ms`);
  const last = spinAt(p, 4199), end = spinAt(p, 4200);
  ok(last.speed > 0 && end.speed === 0, 'comes to rest exactly at the end');
  ok(spinAt(p, 0).angle === 0 && spinAt(p, -5).angle === 0, 'nothing moves before the start');
  const fast = spinPlan({ start: 0, sectors: 10, dur: 700, turns: 5, index: 3 });
  ok(fast.vmax > p.vmax, 'the fast setting spins harder, not just shorter');
}

// ---- 3. round difficulty: hardness grows with rounds played and is capped
ok(hardnessFor(0) === 0 && near(hardnessFor(3), 0.5) && hardnessFor(6) === 1 && hardnessFor(99) === 1, 'hardnessFor ramps 0..1 and caps');

// ---- 4. buildRound under real data: counts, no duplicates, conflicts, and the distractor mix by hardness
{
  const all = {}; for (const [L, l] of Object.entries(letters)) all[L] = { slots: l.slots.map(s => mk(s.item, s.role)), bank: [...(l.bank_targets || []).map(i => mk(i, 'target')), ...(l.bank_distractors || []).map(i => mk(i, 'distractor'))], conflicts: l.conflicts || [] };
  const conflictPairs = L => { const out = []; for (const d of Object.values(all)) for (const c of (d.conflicts || [])) if (!out.some(o => o[0] === c[0] && o[1] === c[1])) out.push(c); return out; };
  let localFirstAtHigh = 0, foreignFirstAtLow = 0, rounds = 0, lowRounds = 0, highRounds = 0;
  for (const letter of Object.keys(all)) {
    for (const hardness of [0, 0.5, 1]) {
      const r = rng(letter.charCodeAt(0) * 7919 + Math.round(hardness * 100));
      for (let k = 0; k < 3; k++) {
        const rd = buildRound(all[letter], all, letter, r, [], DISTRACTORS, hardness);
        rounds++;
        const words = rd.items.map(x => x.word), ids = rd.items.map(x => x.id), imgs = rd.items.map(x => x.image);
        ok(rd.items.length === Math.max(4, all[letter].slots.length), `round size ${letter} h=${hardness}`);
        ok(new Set(words).size === words.length, `no duplicate words ${letter} h=${hardness}`);
        ok(new Set(ids).size === ids.length, `no duplicate ids ${letter} h=${hardness}`);
        ok(new Set(imgs).size === imgs.length, `no duplicate images ${letter} h=${hardness}`);
        ok(rd.targetIds.length === rd.items.length - DISTRACTORS, `target count ${letter} h=${hardness}`);
        const conf = conflictPairs(letter);
        const bad = conf.find(([a, b]) => ids.includes(a) && ids.includes(b));
        ok(!bad, `no conflicting pair ${letter} h=${hardness}`, bad && bad.join('+'));
        const d = rd.items.filter(x => !rd.targetIds.includes(x.id));
        ok(d.length === DISTRACTORS, `two distractors ${letter} h=${hardness}`);
        ok(d.every(x => !rd.items.some(t => rd.targetIds.includes(t.id) && t.word === x.word)), `distractor word never a target word ${letter}`);
        if (hardness === 0) { lowRounds++; if (d[0] && d[0].foreign) foreignFirstAtLow++; }
        if (hardness === 1) { highRounds++; if (d[0] && !d[0].foreign) localFirstAtHigh++; }
      }
    }
  }
  ok(rounds === 252, 'ran every letter at three hardness levels', String(rounds));
  ok(foreignFirstAtLow === lowRounds, 'low hardness always leads with a foreign (clearly different) picture', `${foreignFirstAtLow}/${lowRounds}`);
  ok(localFirstAtHigh >= highRounds - 4, 'high hardness leads with an own-letter non-target picture', `${localFirstAtHigh}/${highRounds}`);
}

// ---- 5. session: rounds played drives hardness, discover mode stays at zero distractors
{
  const data = {}; for (const [L, l] of Object.entries(letters)) data[L] = { slots: l.slots.map(s => mk(s.item, s.role)), bank: [...(l.bank_targets || []).map(i => mk(i, 'target')), ...(l.bank_distractors || []).map(i => mk(i, 'distractor'))], conflicts: l.conflicts || [], complete: l.complete !== false, questions: (questions.questions || []).filter(q => !q.letters || q.letters.includes(L)) };
  const s = new Session(data, 'ب', 12345);
  ok(s.roundsPlayed === 1, 'first round counted');
  s.mode = 'discriminate';
  for (let i = 0; i < 7; i++) s.newRound();
  ok(s.roundsPlayed === 8, 'rounds counted across newRound');
  ok(hardnessFor(s.roundsPlayed) === 1, 'a long sitting reaches full hardness');
  const disc = new Session(data, 'ب', 999); disc.mode = 'discriminate'; disc.newRound();
  ok(disc.round.items.length - disc.round.targetIds.length === DISTRACTORS, 'discriminate round keeps two distractors');
  const dz = new Session(data, 'ب', 999); dz.mode = 'discover'; dz.newRound();
  ok(dz.round.items.every(x => dz.round.targetIds.includes(x.id)), 'discover round has no distractors');
}
console.log(`\n${pass}/${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);

#!/usr/bin/env python3
"""Audit of the shirt teacher library (teacher-mascot-letters) — the teacher the published app uses by default.
Its engine plays clips frame by frame (no crossfade), so what matters per clip is:
  - how many of its frames are repeats (a still, not motion)
  - the pose jump between consecutive DISTINCT frames, measured as head height above the declared ground line
    (ay - bbox top): the engine places every frame by ay, so this is what the viewer sees move
  - the declared-anchor error (ay vs the image's bottom row) — reported, and read together with the frame's
    role: an airborne frame (jump) is expected to sit above its anchor line
Usage: python3 letters_clip_audit.py <letters-lib> <out.json>"""
import json, os, sys
from PIL import Image
lib, out = sys.argv[1], sys.argv[2]
M = json.load(open(os.path.join(lib, 'manifest.json')))
JUMP_PCT = 2.0
geo = {}
for f, d in M['frames'].items():
    im = Image.open(os.path.join(lib, d['file'])).convert('RGBA')
    a = im.split()[3].point(lambda v: 255 if v > 16 else 0); b = a.getbbox()
    geo[f] = {'top': b[1], 'bottom': b[3], 'h': b[3] - b[1], 'w': b[2] - b[0], 'ay': float(d['ay']), 'ax': float(d['ax'])}
IDLE_H = geo['idle']['h']
def above(f): return geo[f]['ay'] - geo[f]['top']   # head height above the ground line the engine uses
rows = []
for name, c in M['clips'].items():
    fr = c['frames']; fps = c['fps']
    repeats = sum(1 for i in range(1, len(fr)) if fr[i] == fr[i-1])
    jumps = []
    for i in range(1, len(fr)):
        a, b = fr[i-1], fr[i]
        if a == b: continue
        d = above(b) - above(a)
        if abs(d) / IDLE_H * 100 > JUMP_PCT: jumps.append((round(d), f'{a}->{b}'))
    rows.append({'clip': name, 'frames': len(fr), 'unique': len(dict.fromkeys(fr)), 'repeats': repeats,
                 'duration_s': round(len(fr) / fps, 2), 'fps': fps, 'loop': bool(c.get('loop')),
                 'switches': len(fr) - 1 - repeats, 'pops': len(jumps),
                 'pop_max_px': (max(jumps, key=lambda j: abs(j[0]))[0] if jumps else 0),
                 'pop_at': (max(jumps, key=lambda j: abs(j[0]))[1] if jumps else ''),
                 'still': repeats >= len(fr) - 3})
anchor_err = [(f, round(geo[f]['bottom'] - geo[f]['ay'], 1)) for f in geo if abs(geo[f]['bottom'] - geo[f]['ay']) > 2]
json.dump({'clips': rows, 'anchor_err_over_2px': anchor_err,
           'frame_geometry': {f: {'h': geo[f]['h'], 'w': geo[f]['w'], 'ay': geo[f]['ay'], 'head_above_ground': round(above(f))} for f in geo}},
          open(out, 'w'), ensure_ascii=False, indent=1)
print('clips:', len(rows), '| frames:', len(geo), '| idle height:', IDLE_H)
print(f"{'clip':12s} {'frames':>6s} {'uniq':>5s} {'repeats':>7s} {'dur s':>6s} {'switches':>8s} {'pops':>5s} {'max pop px':>10s}  {'at':22s} still")
for r in sorted(rows, key=lambda r: -abs(r['pop_max_px'])):
    print(f"{r['clip']:12s} {r['frames']:6d} {r['unique']:5d} {r['repeats']:7d} {r['duration_s']:6.2f} {r['switches']:8d} {r['pops']:5d} {r['pop_max_px']:10d}  {r['pop_at']:22s} {'YES' if r['still'] else ''}")
print()
print('frames whose declared anchor is more than 2 px off the image bottom:', anchor_err)

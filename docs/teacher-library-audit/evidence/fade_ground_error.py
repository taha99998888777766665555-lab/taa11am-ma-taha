#!/usr/bin/env python3
"""Ground error during every cross-fade step of the named motions.
Before = shared ground (gShared): each layer is drawn with the other layer's ground lerped in.
After  = per-layer ground: each layer keeps its own footY.
Usage: python3 fade_ground_error.py <libDir> [motion ...]"""
import json, sys, os
lib = sys.argv[1]; names = sys.argv[2:] or ['welcome','goodbye','jump','celebrate','bow','bow_deep']
FR = json.load(open(os.path.join(lib, 'frames/frames.json')))
MO = json.load(open(os.path.join(lib, 'engine/motions.json')))
def io(t): return t*t*(3-2*t)
IDLE_FOOT = 1691
rows = []
for name in names:
    st = MO['motions'][name]['steps']; prev = 'idle'  # the pose on screen when a motion starts */
    for i, s in enumerate(st, 1):
        cur = s['f']
        if prev and prev != cur and s.get('fade'):
            fp, fc = FR[prev]['footY'], FR[cur]['footY']
            d = fc - fp
            # shared ground: worst absolute error of each layer, and the constant relative offset
            rows.append({'motion': name, 'step': i, 'from': prev, 'to': cur,
                         'fadeMs': s['fade'], 'stepMs': s['ms'],
                         'dFootY': d, 'dPct': round(100.0*d/IDLE_FOOT, 2),
                         'before_rel_offset_px': abs(d), 'before_layer_slide_px': abs(d),
                         'after_rel_offset_px': 0, 'after_layer_slide_px': 0})
        prev = cur
print(f"{'motion':11s} {'step':>4s} {'transition':32s} {'fade':>4s} {'ms':>4s} {'dFootY':>7s} {'d%':>6s} {'before':>7s} {'after':>5s}")
for r in rows:
    print(f"{r['motion']:11s} {r['step']:4d} {r['from']+'->'+r['to']:32s} {r['fadeMs']:4d} {r['stepMs']:4d} {r['dFootY']:7d} {r['dPct']:6.2f} {r['before_rel_offset_px']:7d} {r['after_rel_offset_px']:5d}")
worst = max(rows, key=lambda r: abs(r['dFootY'])) if rows else None
print(f"\nsteps with a fade: {len(rows)} | worst: {worst['motion']} {worst['from']}->{worst['to']} {worst['dFootY']} px ({worst['dPct']}%)" if worst else "none")
tot_before = sum(r['before_rel_offset_px'] for r in rows)
print(f"sum of |relative foot offset| across all fade steps: before {tot_before} px, after 0 px")
json.dump(rows, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fade-ground-error.json'), 'w'), ensure_ascii=False, indent=1)

#!/usr/bin/env python3
"""Measure the teacher library from its own pixels. Read-only.
Outputs: frame-metrics.csv, motion-transitions.csv, walk-footlock.csv, summary.json
No file in the repo is modified."""
import json, os, sys, csv
from PIL import Image
import numpy as np

LIB = sys.argv[1] if len(sys.argv) > 1 else '/workspace/repo/bayt-games/libs/teacher-mascot-formal'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/workspace/audit/out'
os.makedirs(OUT, exist_ok=True)
FR = json.load(open(os.path.join(LIB, 'frames/frames.json')))
MO = json.load(open(os.path.join(LIB, 'engine/motions.json')))
IDLE_FOOT_Y, IDLE_HEIGHT, ANCHOR_X = 1691, 1477, 620
ALPHA = 8

def clusters(xs, gap=12):
    """group sorted x indices into contiguous clusters"""
    if len(xs) == 0: return []
    xs = np.sort(np.asarray(xs))
    groups, cur = [], [xs[0]]
    for x in xs[1:]:
        if x - cur[-1] > gap: groups.append(cur); cur = [x]
        else: cur.append(x)
    groups.append(cur)
    return groups

def measure(path):
    im = Image.open(path).convert('RGBA')
    a = np.array(im)[:, :, 3]
    H, W = a.shape
    mask = a >= ALPHA
    ys, xs = np.nonzero(mask)
    d = {'w': W, 'h': H}
    if len(ys) == 0:
        d.update(empty=True); return d
    d.update(empty=False, top=int(ys.min()), bottom=int(ys.max()), left=int(xs.min()), right=int(xs.max()))
    d['height'] = d['bottom'] - d['top']
    d['width'] = d['right'] - d['left']
    # edge clipping
    d['clip'] = ''.join(k for k, v in (('T', d['top'] == 0), ('B', d['bottom'] == H - 1),
                                      ('L', d['left'] == 0), ('R', d['right'] == W - 1)) if v)
    # head top: topmost alpha inside the central band (head is centred on ANCHOR_X)
    band = mask[:, max(0, ANCHOR_X - 80):min(W, ANCHOR_X + 80)]
    bys = np.nonzero(band.any(axis=1))[0]
    d['head_top'] = int(bys.min()) if len(bys) else None
    # foot band: bottom 30 rows of the figure
    band_y0 = max(0, d['bottom'] - 30)
    fb = mask[band_y0:d['bottom'] + 1, :]
    fys, fxs = np.nonzero(fb)
    if len(fxs):
        cl = clusters(fxs)
        cl = [c for c in cl if len(c) > 40] or cl
        feet = []
        for c in cl:
            sel = np.isin(fxs, c)
            cy = band_y0 + fys[sel]
            feet.append({'x0': int(min(c)), 'x1': int(max(c)), 'cx': float(np.mean(fxs[sel])),
                         'bottom': int(cy.max()), 'n': int(sel.sum())})
        feet.sort(key=lambda f: f['cx'])
        d['feet'] = feet
        d['foot_cx'] = float(np.mean(fxs))
        d['foot_span'] = int(max(fxs) - min(fxs))
    return d

# ---------- per frame ----------
rows, M = [], {}
for name in sorted(FR):
    p = os.path.join(LIB, 'frames', name + '.webp')
    if not os.path.exists(p):
        rows.append({'frame': name, 'missing': True}); continue
    m = measure(p); m['frame'] = name; M[name] = m
    dec = FR[name]
    feet = m.get('feet', [])
    r = {
        'frame': name,
        'decl_footY': dec.get('footY'), 'meas_bottom': m.get('bottom'),
        'd_footY': (dec.get('footY') - m['bottom']) if m.get('bottom') is not None else None,
        'decl_bbox': '|'.join(str(v) for v in dec.get('bbox', [])),
        'meas_bbox': '|'.join(str(m.get(k)) for k in ('left', 'top', 'right', 'bottom')),
        'd_left': m.get('left', 0) - dec['bbox'][0], 'd_top': m.get('top', 0) - dec['bbox'][1],
        'd_right': m.get('right', 0) - dec['bbox'][2], 'd_bottom': m.get('bottom', 0) - dec['bbox'][3],
        'meas_h': m.get('height'), 'meas_w': m.get('width'),
        'h_vs_idle': (m['height'] - IDLE_HEIGHT) if m.get('height') is not None else None,
        'decl_scale': dec.get('scale'), 'head_top': m.get('head_top'),
        'clip': m.get('clip', ''), 'mode': dec.get('mode'), 'match': dec.get('match'),
        'feet_n': len(feet),
        'foot_cx': round(m['foot_cx'], 1) if 'foot_cx' in m else None,
        'foot_span': m.get('foot_span'),
        'shoe_dy': (abs(feet[0]['bottom'] - feet[1]['bottom']) if len(feet) >= 2 else None),
    }
    rows.append(r)
with open(os.path.join(OUT, 'frame-metrics.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); [w.writerow(r) for r in rows]

# ---------- motions ----------
def h_of(fr): return M.get(fr, {}).get('height')
def bot_of(fr): return M.get(fr, {}).get('bottom')
def head_of(fr): return M.get(fr, {}).get('head_top')

mrows = []
for name, mo in MO['motions'].items():
    steps = mo.get('steps', [])
    for i, s in enumerate(steps):
        prev = steps[i - 1] if i else None
        cur_f, prev_f = s.get('f'), (prev.get('f') if prev else None)
        r = {'motion': name, 'step': i + 1, 'frame': cur_f, 'ms': s.get('ms'),
             'fade': s.get('fade', 0), 'dy': s.get('dy', 0), 'rot': s.get('rot', 0),
             'same_as_prev': (cur_f == prev_f), 'prev': prev_f,
             'h': h_of(cur_f), 'footY': FR.get(cur_f, {}).get('footY'),
             'meas_bottom': bot_of(cur_f)}
        if prev and cur_f != prev_f:
            r['d_h'] = (h_of(cur_f) - h_of(prev_f)) if None not in (h_of(cur_f), h_of(prev_f)) else None
            r['d_footY'] = FR[cur_f].get('footY') - FR[prev_f].get('footY')
            r['d_ground_err'] = ((FR[cur_f]['footY'] - bot_of(cur_f)) - (FR[prev_f]['footY'] - bot_of(prev_f)))
            r['d_head_top'] = (head_of(cur_f) - head_of(prev_f)) if None not in (head_of(cur_f), head_of(prev_f)) else None
        if i == 0 and cur_f != 'idle':
            r['entry_vs_idle_h'] = (h_of(cur_f) - h_of('idle')) if h_of(cur_f) else None
            r['entry_vs_idle_head'] = (head_of(cur_f) - head_of('idle')) if head_of(cur_f) else None
            r['entry_has_transition'] = any(st.get('f', '').startswith('t') for st in steps[:2])
        mrows.append(r)
with open(os.path.join(OUT, 'motion-transitions.csv'), 'w', newline='') as f:
    keys = []
    for r in mrows:
        for k in r:
            if k not in keys: keys.append(k)
    w = csv.DictWriter(f, fieldnames=keys); w.writeheader(); [w.writerow(r) for r in mrows]

# ---------- walk cycles: foot lock ----------
walk = MO.get('walk', {})
wrows, wsum = [], {}
def stance_track(frames, declared=None, tag=''):
    """per frame: planted foot cluster (lowest bottom, then largest) cx and bottom; displacement between frames"""
    out = []
    for fr in frames:
        m = M.get(fr, {})
        feet = m.get('feet', [])
        if not feet:
            out.append({'frame': fr, 'plant_cx': None}); continue
        planted = sorted(feet, key=lambda f: (-f['bottom'], -f['n']))[0]
        out.append({'frame': fr, 'plant_cx': planted['cx'], 'plant_bottom': planted['bottom'],
                    'other_cx': (feet[1]['cx'] if len(feet) > 1 else None),
                    'footY': FR[fr]['footY'], 'meas_bottom': m['bottom'],
                    'ground_err': FR[fr]['footY'] - m['bottom']})
    ds = []
    for i in range(1, len(out)):
        a, b = out[i - 1], out[i]
        d = (a['plant_cx'] - b['plant_cx']) if None not in (a['plant_cx'], b['plant_cx']) else None
        ds.append(d)
    # loop closure last->first
    dc = None
    if out and None not in (out[-1].get('plant_cx'), out[0].get('plant_cx')):
        dc = out[-1]['plant_cx'] - out[0]['plant_cx']
    return out, ds, dc

for key in ('cycle8', 'cycle8L'):
    c = walk.get(key, {})
    if not c: continue
    out, ds, dc = stance_track(c['frames'], c.get('delta'), key)
    decl = c.get('delta')
    mean_d = float(np.mean(ds)) if ds else None
    for i, (o, d) in enumerate(zip(out[1:], ds), start=1):
        wrows.append({'cycle': key, 'from': out[i - 1]['frame'], 'to': o['frame'],
                      'meas_shift': round(d, 1) if d is not None else None,
                      'decl_shift': decl[i - 1] if decl and i - 1 < len(decl) else None,
                      'd_vs_decl': (round(d - decl[i - 1], 1) if d is not None and decl else None),
                      'slide_vs_mean': round(d - mean_d, 1) if d is not None else None,
                      'plant_bottom': o['plant_bottom'], 'ground_err': o['ground_err'],
                      'frameMs': c.get('frameMs')})
    wsum[key] = {'meas_shift': [round(x, 1) for x in ds if x is not None],
                 'declared': decl, 'mean_meas': round(mean_d, 1) if mean_d else None,
                 'loop_closure': round(dc, 1) if dc is not None else None,
                 'max_slide_vs_mean': round(max(abs(x - mean_d) for x in ds), 1) if ds else None,
                 'ground_err_range': round(max(o['ground_err'] for o in out) - min(o['ground_err'] for o in out), 1),
                 'bottom_range': max(o['meas_bottom'] for o in out) - min(o['meas_bottom'] for o in out)}
# walk1..4 in place cycle
out, ds, dc = stance_track(['walk1', 'walk2', 'walk3', 'walk4'])
for i, (o, d) in enumerate(zip(out[1:], ds), start=1):
    wrows.append({'cycle': 'walk_in_place', 'from': out[i - 1]['frame'], 'to': o['frame'],
                  'meas_shift': round(d, 1) if d is not None else None, 'decl_shift': None,
                  'd_vs_decl': None, 'slide_vs_mean': None,
                  'plant_bottom': o['plant_bottom'], 'ground_err': o['ground_err'], 'frameMs': None})
wsum['walk_in_place'] = {'meas_shift': [round(x, 1) for x in ds if x is not None],
                         'loop_closure': round(dc, 1) if dc is not None else None,
                         'bottom_range': max(o['meas_bottom'] for o in out) - min(o['meas_bottom'] for o in out),
                         'ground_err_range': round(max(o['ground_err'] for o in out) - min(o['ground_err'] for o in out), 1)}
with open(os.path.join(OUT, 'walk-footlock.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(wrows[0].keys())); w.writeheader(); [w.writerow(r) for r in wrows]

# ---------- summary ----------
heights = {k: v.get('height') for k, v in M.items() if v.get('height')}
footy_err = {k: FR[k]['footY'] - v['bottom'] for k, v in M.items() if v.get('bottom') is not None}
heads = {k: v.get('head_top') for k, v in M.items() if v.get('head_top') is not None}
summary = {
    'frames_measured': len(M), 'frames_declared': len(FR),
    'idle': {'height': heights.get('idle'), 'footY_decl': FR['idle']['footY'], 'bottom': M['idle']['bottom'], 'head_top': M['idle']['head_top']},
    'height_min': min(heights.values()), 'height_max': max(heights.values()),
    'height_range_pct': round(100.0 * (max(heights.values()) - min(heights.values())) / IDLE_HEIGHT, 2),
    'footy_err_min': min(footy_err.values()), 'footy_err_max': max(footy_err.values()),
    'footy_err_abs_max': max(abs(v) for v in footy_err.values()),
    'frames_off_ground_gt2': sorted([(k, v) for k, v in footy_err.items() if abs(v) > 2], key=lambda t: -abs(t[1])),
    'head_top_min': min(heads.values()), 'head_top_max': max(heads.values()),
    'head_top_range': max(heads.values()) - min(heads.values()),
    'clipped': {k: v['clip'] for k, v in M.items() if v.get('clip')},
    'shoe_dy_max': max([(abs(v['feet'][0]['bottom'] - v['feet'][1]['bottom']), k) for k, v in M.items() if len(v.get('feet', [])) >= 2] or [(0,'none')]),
    'walk': wsum,
}
json.dump(summary, open(os.path.join(OUT, 'summary.json'), 'w'), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in summary.items() if k not in ('walk',)}, ensure_ascii=False, indent=1)[:3000])
print('WALK', json.dumps(wsum, ensure_ascii=False))

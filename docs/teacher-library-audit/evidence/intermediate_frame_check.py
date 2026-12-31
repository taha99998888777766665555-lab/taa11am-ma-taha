#!/usr/bin/env python3
"""Gate for any intermediate motion frame produced internally (or by the factory).

The owner's standard, as a runnable test. A candidate frame is accepted only if:
  1. PROVENANCE a record says which approved frame it derives from and by what method (no generation).
                Pixel identity checks are NOT used as a gate: measured on the approved set itself, the head-region
                difference between neighbouring approved poses ranges 11-102 (median 49), so any threshold that
                accepts the approved set also accepts a distorted head. The MAD is printed for a human to read,
                it does not pass or fail the frame. See TEACHER-LIBRARY-INVENTORY-AR.md §2-ب.
  2. GROUND     the image bottom sits on the motion's ground line (footY) within GROUND_PX
  3. BETWEEN    its head height above the ground lies between the two poses it is inserted between
  4. USABLE     RGBA, non-empty, not touching the canvas edge
and a whole motion passes only if every switch is <= STEP_PX of head travel (a dense sequence) or is declared
a hard cut — never a blurred middle.

Usage:
  python3 intermediate_frame_check.py --lib <lib> --frame <name> --between <prev> <next> [--json]
  python3 intermediate_frame_check.py --lib <lib> --motion <name> [--json]
  python3 intermediate_frame_check.py --lib <lib> --calibrate        (prints the approved-set MAD range)
"""
import argparse, json, os, sys
import numpy as np
from PIL import Image

GROUND_PX, STEP_PX, HEAD_BAND = 3, 35, 0.18

def load(lib, name):
    return Image.open(os.path.join(lib, 'frames', name + '.webp')).convert('RGBA')

def parts(im):
    a = np.array(im)[:, :, 3]
    m = a >= 16
    ys, xs = np.nonzero(m)
    if not len(ys): return None
    top, bot, left, right = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
    return {'top': top, 'bottom': bot, 'left': left, 'right': right,
            'touches_edge': (left <= 1 or top <= 1 or right >= im.width - 1 or bot >= im.height - 1)}

def head_region(im, g):
    """the top HEAD_BAND of the figure, as an RGB array + mask, anchored on the figure's own box"""
    h = g['bottom'] - g['top']
    band = max(40, int(h * HEAD_BAND))
    box = (max(0, g['left'] - 10), g['top'], min(im.width, g['right'] + 10), min(im.height, g['top'] + band))
    crop = im.crop(box)
    a = np.array(crop)
    return a[:, :, :3].astype(np.int16), a[:, :, 3] >= 16

def head_mad(im1, im2):
    g1, g2 = parts(im1), parts(im2)
    if not g1 or not g2: return None
    r1, m1 = head_region(im1, g1); r2, m2 = head_region(im2, g2)
    hh, ww = min(r1.shape[0], r2.shape[0]), min(r1.shape[1], r2.shape[1])
    r1, m1, r2, m2 = r1[:hh, :ww], m1[:hh, :ww], r2[:hh, :ww], m2[:hh, :ww]
    both = m1 & m2
    if both.sum() < 500: return None
    d = np.abs(r1 - r2).mean(axis=2)
    return float(d[both].mean())

def calibrate(lib):
    mo = json.load(open(os.path.join(lib, 'engine/motions.json')))['motions']
    vals = []
    for name, m in mo.items():
        st = [s['f'] for s in m['steps']]
        for i in range(1, len(st)):
            if st[i] == st[i-1]: continue
            try:
                a, b = load(lib, st[i-1]), load(lib, st[i])
                v = head_mad(a, b)
                if v is not None: vals.append(round(v, 2))
            except Exception: pass
    vals.sort()
    p95 = vals[int(len(vals) * 0.95)] if vals else None
    return {'n': len(vals), 'min': vals[0] if vals else None, 'median': vals[len(vals)//2] if vals else None,
            'p95': p95, 'max': vals[-1] if vals else None, 'threshold': round(p95 * 1.5, 2) if p95 else None}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--lib', required=True)
    ap.add_argument('--frame'); ap.add_argument('--between', nargs=2)
    ap.add_argument('--motion'); ap.add_argument('--calibrate', action='store_true'); ap.add_argument('--json', action='store_true')
    ap.add_argument('--source', help='approved frame this candidate derives from (provenance)')
    ap.add_argument('--method', help='how it was produced (e.g. translate, scale, no redraw)')
    a = ap.parse_args()
    here = os.path.dirname(os.path.abspath(__file__))
    fr = json.load(open(os.path.join(a.lib, 'frames/frames.json')))
    met = {}
    for line in open(os.path.join(here, 'frame-metrics.csv')).read().splitlines()[1:]:
        c = line.split(','); met[c[0]] = {'bottom': int(c[2]), 'head_top': int(c[11]) if len(c) > 11 and c[11] else None}
    if a.calibrate:
        print(json.dumps(calibrate(a.lib), ensure_ascii=False, indent=1)); return
    thr = calibrate(a.lib)['threshold']
    out = {'threshold_mad': thr, 'checks': [], 'pass': True}
    def head_above(name):
        g = parts(load(a.lib, name)); return g['top'] - g['bottom']
    if a.frame:
        im = load(a.lib, a.frame); g = parts(im)
        ground = fr.get(a.frame, {}).get('footY', 1691)
        out['checks'].append(('ground', 'PASS' if abs(g['bottom'] - ground) <= GROUND_PX else 'FAIL', 'bottom %d vs ground %d' % (g['bottom'], ground)))
        out['checks'].append(('unclipped', 'FAIL' if g['touches_edge'] else 'PASS', 'touches canvas edge' if g['touches_edge'] else 'clear'))
        if a.between:
            mads = [(n, head_mad(im, load(a.lib, n))) for n in a.between]
            mads = [(n, v) for n, v in mads if v is not None]
            best = min(mads, key=lambda t: t[1]) if mads else None
            out['checks'].append(('head region vs neighbour (info)', 'INFO', 'closest neighbour %s MAD %.2f (approved set 11-102, median 49)' % (best[0], best[1]) if best else 'no comparable neighbour'))
            prov_ok = bool(a.source and a.method)
            out['checks'].append(('provenance', 'PASS' if prov_ok else 'FAIL', ('derived from %s by %s' % (a.source, a.method)) if prov_ok else 'no source/method given: an intermediate frame must be derived from an approved frame, never generated'))
            ha = head_above(a.frame); nb = sorted(head_above(n) for n in a.between)
            inside = nb[0] - 1 <= ha <= nb[1] + 1
            out['checks'].append(('between neighbours', 'PASS' if inside else 'FAIL', 'head above ground %d, neighbours %d..%d' % (ha, nb[0], nb[1])))
        out['pass'] = all(c[1] != 'FAIL' for c in out['checks'])
    if a.motion:
        mo = json.load(open(os.path.join(a.lib, 'engine/motions.json')))['motions'][a.motion]
        prev = None
        for i, s in enumerate(mo['steps'], 1):
            ha = head_above(s['f'])
            if prev is not None:
                d = abs(ha - prev); cut = not s.get('fade')
                ok = d <= STEP_PX or cut
                out['checks'].append(('step %d %s' % (i, s['f']), 'PASS' if ok else 'FAIL', '%.0f px %s' % (d, 'hard cut' if cut else 'faded')))
                if not ok: out['pass'] = False
            prev = ha
    if a.json: print(json.dumps(out, ensure_ascii=False, indent=1))
    else:
        for c in out['checks']: print('%-30s %s  %s' % (c[0], c[1], c[2]))
        print('RESULT:', 'PASS' if out['pass'] else 'FAIL')
    sys.exit(0 if out['pass'] else 1)

if __name__ == '__main__': main()

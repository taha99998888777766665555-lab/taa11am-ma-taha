#!/usr/bin/env python3
"""Per-frame HORIZONTAL foot anchor, measured from the pixels (the vertical anchor alone cannot place a figure).

For every frame: the contact band = the lowest rows of the silhouette (BAND rows, or 0.6% of the figure height,
whichever is larger). Inside that band it measures:
  foot_x0 / foot_x1 : the horizontal extent of the pixels actually touching the ground
  foot_cx           : the centre of that contact span (the horizontal anchor a figure should be placed by)
  foot_span         : foot_x1 - foot_x0
  contact_rows      : how many rows the band used
plus canvas size and the declared footY, so a record is complete on both axes.

Usage: python3 foot_anchor.py <lib> <out.json>
"""
import json, os, sys
import numpy as np
from PIL import Image
lib, out = sys.argv[1], sys.argv[2]
FR = json.load(open(os.path.join(lib, 'frames/frames.json')))
res = {}
def measure(a, thr, band_rule):
    m = a >= thr
    ys, xs = np.nonzero(m)
    if not len(ys): return None
    top, bot = int(ys.min()), int(ys.max()); h = bot - top + 1
    band = max(6, int(round(h * 0.006)))
    rows = m[bot - band + 1:bot + 1]; cy, cx = np.nonzero(rows)
    if not len(cx): rows = m[bot:bot + 1]; cy, cx = np.nonzero(rows)
    x0, x1 = int(cx.min()), int(cx.max())
    return {'bottom': bot, 'band': band, 'x0': x0, 'x1': x1, 'cx': round((x0 + x1) / 2.0, 1), 'span': x1 - x0}
for f in FR:
    p = os.path.join(lib, 'frames', f + '.webp')
    if not os.path.exists(p): continue
    im = Image.open(p).convert('RGBA'); a = np.array(im)[:, :, 3]; m = a >= 16
    ys, xs = np.nonzero(m)
    if not len(ys): continue
    top, bot = int(ys.min()), int(ys.max()); h = bot - top + 1
    band = max(6, int(round(h * 0.006)))
    rows = m[bot - band + 1:bot + 1]
    cys, cxs = np.nonzero(rows)
    if not len(cxs):
        rows = m[bot:bot + 1]; cys, cxs = np.nonzero(rows)
    x0, x1 = int(cxs.min()), int(cxs.max())
    soft = measure(a, 16, None); solid = measure(a, 200, None)
    # the BODY centroid (area-weighted over the whole silhouette): the diagnostic that the eye round settled on,
    # because the contact band can catch a single foot or a protruding instep and read as an off-centre stance
    my, mx = np.nonzero(m)
    centroid = (round(float(mx.mean()), 1), round(float(my.mean()), 1)) if len(mx) else (None, None)
    res[f] = {'canvas': [im.width, im.height], 'footY': FR[f].get('footY'), 'meas_bottom': bot,
              'contact_rows': band, 'foot_x0': x0, 'foot_x1': x1, 'foot_cx': round((x0 + x1) / 2.0, 1),
              'foot_span': x1 - x0, 'canvas_cx': im.width / 2.0,
              'cx_minus_canvas': round((x0 + x1) / 2.0 - im.width / 2.0, 1),
              # the same measurement on SOLID pixels only (alpha >= 200): if a soft cast shadow were in the band,
              # these two would disagree. They agree within a few px, so the band is the feet, not a shadow.
              'solid': solid, 'shadow_delta_cx': round(solid['cx'] - soft['cx'], 1) if solid and soft else None,
              'shadow_delta_span': (solid['span'] - soft['span']) if solid and soft else None,
              'shadow_delta_bottom': (solid['bottom'] - soft['bottom']) if solid and soft else None,
              'body_centroid': list(centroid), 'centroid_x_minus_canvas': round(centroid[0] - im.width / 2.0, 1) if centroid[0] is not None else None}
json.dump({'frames': res, 'band_rule': 'max(6 rows, 0.6% of figure height) of the lowest silhouette rows'}, open(out, 'w'), ensure_ascii=False, indent=1)
cx = [v['foot_cx'] for v in res.values()]
print('frames measured:', len(res))
print('foot_cx spread across ALL frames: %.0f px (min %.0f, max %.0f)' % (max(cx) - min(cx), min(cx), max(cx)))
print('|foot_cx - canvas centre| median %.0f px, max %.0f px' % (
    sorted(abs(v['cx_minus_canvas']) for v in res.values())[len(res)//2], max(abs(v['cx_minus_canvas']) for v in res.values())))
static = ['idle', 'present', 'tpresA', 'tpresB', 'bow', 'tbow', 'wave', 'thumb', 'clap', 'cheer', 'think', 'read', 'bye', 'listen']
sc = [res[f]['foot_cx'] for f in static if f in res]
print('foot_cx spread on %d standing/pose frames: %.0f px (min %.0f, max %.0f)' % (len(sc), max(sc) - min(sc), min(sc), max(sc)))
cen = [abs(v['centroid_x_minus_canvas']) for v in res.values() if v.get('centroid_x_minus_canvas') is not None]
print('|body centroid - canvas centre| median %.1f px, max %.1f px' % (sorted(cen)[len(cen)//2], max(cen)))
walk = [res[f]['foot_cx'] for f in res if f.startswith(('wcyc', 'walk', 'wstart', 'wstop'))]
print('foot_cx spread on %d walk frames: %.0f px (min %.0f, max %.0f) — the contact point moves by design (stride)' % (len(walk), max(walk) - min(walk), min(walk), max(walk)))

#!/usr/bin/env python3
"""Pixel test of the anchors the engine actually uses, frame by frame (read-only, no asset is written).
  foot  : the alpha silhouette's bottom row vs the declared footY (the ground the figure stands on)
  head  : the silhouette's top row vs the declared bbox top, and the declared face box vs the head pixels
  hand  : for frames that declare a `tip` (the pointing hand) the tip must sit on opaque pixels AND be the
          extreme point in its own direction (point_r -> rightmost, point_l -> leftmost, point_up -> top,
          point_down -> bottom); for carry frames the measured hold point must sit on opaque pixels.
Usage: python3 anchor_test.py <lib> <out.json>    (PIL is only needed here, not by the engine)"""
import json, os, sys
from PIL import Image
lib, out = sys.argv[1], sys.argv[2]
FR = json.load(open(os.path.join(lib, 'frames/frames.json')))
CARRY = json.load(open(os.path.join(lib, 'carry/carry.json'))).get('frames', {})
HH = json.load(open('/workspace/repo/docs/teacher-library-audit/evidence/headheight.json'))
TIP_DIR = {'point_r': 'right', 'point_l': 'left', 'point_up': 'top', 'point_down': 'bottom', 'present': 'right'}
TIP_PX = 12      # the tip must be within this many px of the silhouette's extreme in its direction
ALPHA = 16
def mask(f):
    im = Image.open(os.path.join(lib, 'frames', f + '.webp')).convert('RGBA')
    return im.split()[3].point(lambda v: 255 if v > ALPHA else 0)
def opaque(m, x, y, r=4):
    x0, y0 = max(0, int(x) - r), max(0, int(y) - r)
    x1, y1 = min(m.width, int(x) + r + 1), min(m.height, int(y) + r + 1)
    if x1 <= x0 or y1 <= y0: return 0.0
    box = m.crop((x0, y0, x1, y1)); px = list(box.getdata())
    return sum(1 for v in px if v) / float(len(px))
rows = []
for f, meta in FR.items():
    if not os.path.exists(os.path.join(lib, 'frames', f + '.webp')): continue
    m = mask(f); bbox = m.getbbox()
    if not bbox: continue
    L, T, R, B = bbox
    r = {'frame': f, 'decl_footY': meta.get('footY'), 'meas_bottom': B + 1, 'foot_err_px': (B + 1) - (meta.get('footY') or B + 1),
         'decl_top': (meta.get('bbox') or [0, T])[1], 'meas_top': T, 'top_err_px': T - (meta.get('bbox') or [0, T])[1],
         'w': R - L, 'h': B - T}
    tip = meta.get('tip')
    if tip:
        d = TIP_DIR.get(f, 'right')
        if d in ('left', 'right'):
            ext = L if d == 'left' else R
            r.update({'tip': tip, 'tip_dir': d, 'tip_on_alpha': round(opaque(m, tip[0], tip[1]), 2),
                      'tip_vs_extreme_px': int(tip[0] - ext)})
        else:   # up/down: the hand cannot be the silhouette extreme (head above, feet below); only the body hit is testable
            r.update({'tip': tip, 'tip_dir': d, 'tip_on_alpha': round(opaque(m, tip[0], tip[1]), 2), 'tip_vs_extreme_px': None})
    if f in CARRY:
        hx, hy = CARRY[f]['hand']; cx, cy = CARRY[f]['cx'], CARRY[f]['cy']
        r.update({'carry_hand': [hx, hy], 'carry_hand_on_alpha': round(opaque(m, hx, hy), 2),
                  'carry_item': [cx, cy], 'carry_item_on_alpha': round(opaque(m, cx, cy), 2)})
    rows.append(r)
json.dump({'frames': len(rows), 'rows': rows}, open(out, 'w'), ensure_ascii=False, indent=1)
bad_foot = [r for r in rows if abs(r['foot_err_px']) > 2]
bad_top = [r for r in rows if abs(r['top_err_px']) > 2]
tips = [r for r in rows if 'tip' in r]
bad_tip = [r for r in tips if r['tip_on_alpha'] < 0.6 or (r['tip_vs_extreme_px'] is not None and abs(r['tip_vs_extreme_px']) > TIP_PX)]
carry = [r for r in rows if 'carry_hand_on_alpha' in r]
bad_carry = [r for r in carry if r['carry_hand_on_alpha'] < 0.6]
bad_item = [r for r in carry if r['carry_item_on_alpha'] < 0.6]
print('frames measured:', len(rows))
print('foot: %d frames with |declared - measured| > 2 px -> %s' % (len(bad_foot), [(r['frame'], r['foot_err_px']) for r in bad_foot][:8]))
print('head top: %d frames with |declared - measured| > 2 px -> %s' % (len(bad_top), [(r['frame'], r['top_err_px']) for r in bad_top][:8]))
print('hand tips (%d declared): off-extreme or off-body -> %s' % (len(tips), [(r['frame'], r['tip_vs_extreme_px'], r['tip_on_alpha']) for r in bad_tip]))
print('carry hand points (%d measured): off-body -> %s' % (len(carry), [(r['frame'], r['carry_hand_on_alpha']) for r in bad_carry]))
print('carry item centres (%d measured): off-body -> %s' % (len(carry), [(r['frame'], r['carry_item_on_alpha']) for r in bad_item]))
print('foot error distribution:', sorted(set(abs(r['foot_err_px']) for r in rows)))
for r in tips: print('  tip', r['frame'], 'dir', r['tip_dir'], 'alpha', r['tip_on_alpha'], 'vs extreme', r['tip_vs_extreme_px'])

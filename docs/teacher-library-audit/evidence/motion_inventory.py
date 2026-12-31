#!/usr/bin/env python3
"""Measured inventory + classification of every motion in the teacher library (no pixels touched).

Inputs : <lib>/frames/frames.json, <lib>/engine/motions.json, <lib>/carry/carry.json,
         the measured frame-metrics.csv and headheight.json (per-frame head length).
Usage  : python3 motion_inventory.py <lib> <metrics.csv> <headheight.json> <out-dir>

Axes (all measured, nothing asserted by hand):
  transitions : pose change between consecutive distinct frames with no fade (a pop), as % of idle height
  foot anchor : |declared footY - measured bottom| per frame  (the ground the engine places the figure on)
  head anchor : |face-overlay residual| on frames that carry a face overlay (head LENGTH is reported but NOT used:
                neck detection fails on turned/bent heads in 60 of 98 frames, so it cannot decide anything)
  hand anchor : carry hold-point travel between consecutive frames, plus silhouette-edge travel (informational)
Criteria (fixed in advance, not tuned to the result):
  JUMP_PCT 2.0 | FOOT_PX 3 | FACE_PX 8 | CARRY_HAND_PX 40 (informational) | head length: informational only
Owner-approved hard cuts (FIXES-AR 13-14, 31 Dec, closed at 2c8e0471) are marked, not counted as defects.
"""
import json, csv, sys, os
lib, met_path, head_path, outdir = sys.argv[1:5]
FR = json.load(open(os.path.join(lib, 'frames/frames.json')))
MO = json.load(open(os.path.join(lib, 'engine/motions.json')))
CARRY = json.load(open(os.path.join(lib, 'carry/carry.json'))).get('frames', {})
met = {r['frame']: r for r in csv.DictReader(open(met_path))}
HH = json.load(open(head_path))
IDLE_H = int(met['idle']['meas_h']); IDLE_HEAD = int(met['idle']['head_top']); IDLE_HEADLEN = HH['idle']['head_h']
JUMP_PCT, FOOT_PX, FACE_PX, HEAD_LEN_PCT, CARRY_HAND_PX = 2.0, 3, 8, 2.0, 40
APPROVED_CUTS = {  # FIXES-AR 13-14: pairs the owner ordered to hard-cut (data only)
 ('welcome','tpresB','present'), ('welcome','present','tpresB'),
 ('bow_deep','bow','tbow'), ('bow_deep','tbow','bow'), ('bow_deep','idle','bow'), ('bow_deep','bow','idle'),
 ('jump','tjump','jump'), ('jump','jump','tjump'), ('jump','idle','tcrouch'), ('jump','tcrouch','idle'),
 ('bow','idle','bow'), ('bow','bow','idle'),
 ('goodbye','bow','idle'),
 ('celebrate','cheer','jump'), ('celebrate','jump','cheer')}
def H(f): return int(met[f]['meas_h']) if f in met and met[f].get('meas_h') else IDLE_H
def bb(f):
    m = met.get(f, {}).get('meas_bbox') or ''
    return [int(x) for x in m.split('|')] if m.count('|') == 3 else None
def num(x, d=0):
    try: return float(x)
    except Exception: return d
rows = []
used = set()
pop_detail = []
for name, mo in MO['motions'].items():
    steps = mo['steps']; frames = [s['f'] for s in steps]; used.update(frames)
    pops, cuts = [], []
    for i in range(1, len(steps)):
        a, b = steps[i-1]['f'], steps[i]['f']
        if a == b or a not in met or b not in met: continue
        pct = abs(H(b) - H(a)) / IDLE_H * 100
        if pct > JUMP_PCT and not steps[i].get('fade', 0):
            (cuts if (name, a, b) in APPROVED_CUTS else pops).append((round(pct, 2), f"{a}->{b}"))
    for pct, pair in pops:
        a, b = pair.split('->')
        if a in met and b in met:
            ba, bbv = bb(a), bb(b)
            pop_detail.append({'motion': name, 'pair': pair, 'pop_pct': pct,
                'd_foot_px': int(float(met[b]['meas_bottom']) - float(met[a]['meas_bottom'])),
                'd_head_px': int(int(met[b]['head_top']) - int(met[a]['head_top'])),
                'd_w_px': (int(bbv[2]-bbv[0]) - int(ba[2]-ba[0])) if ba and bbv else None,
                'd_h_px': int(H(b) - H(a))})
    entry = steps[0]
    entry_pop = round(abs(H(entry['f']) - IDLE_H) / IDLE_H * 100, 2) if entry['f'] != 'idle' and not entry.get('fade', 0) else 0.0
    entry_cut = entry['f'] != 'idle' and not entry.get('fade', 0) and (name, 'idle', entry['f']) in APPROVED_CUTS
    foot = max(((abs(num(met[f].get('d_footY'))), f) for f in dict.fromkeys(frames) if f in met), default=(0, ''))
    face = 0; face_at = ''
    ex_frames = {s['f'] for s in steps if s.get('ex') and s.get('ex') != 'none'}
    for f in dict.fromkeys(frames):
        if FR.get(f, {}).get('faceOverlay') and f in ex_frames:
            r = (int(met[f]['head_top']) - IDLE_HEAD - (FR[f].get('faceDy') or 0)) if f in met and met[f].get('head_top') else 0
            if abs(r) > abs(face): face, face_at = r, f
    hl = max(((abs(HH[f]['head_h'] - IDLE_HEADLEN) / IDLE_HEADLEN * 100, f) for f in dict.fromkeys(frames) if f in HH), default=(0, ''))
    hand = 0; hand_at = ''
    for i in range(1, len(steps)):
        a, b = steps[i-1]['f'], steps[i]['f']
        if a in CARRY and b in CARRY:
            d = max(abs(CARRY[b]['hand'][0]-CARRY[a]['hand'][0]), abs(CARRY[b]['hand'][1]-CARRY[a]['hand'][1]))
            if d > hand: hand, hand_at = d, f"{a}->{b}"
    edge = 0; edge_at = ''
    for i in range(1, len(steps)):
        a, b = steps[i-1]['f'], steps[i]['f']
        ba, bbv = bb(a), bb(b)
        if a != b and ba and bbv:
            d = max(abs(bbv[0]-ba[0]), abs(bbv[2]-ba[2]))
            if d > edge: edge, edge_at = d, f"{a}->{b}"
    clipped = [f for f in dict.fromkeys(frames) if met.get(f, {}).get('clip')]
    reasons = []
    if pops: reasons.append('pop %.2f%% at %s' % max(pops))
    if foot[0] > FOOT_PX: reasons.append('foot anchor %d px at %s' % (round(foot[0]), foot[1]))
    if abs(face) > FACE_PX: reasons.append('face overlay off %d px at %s' % (face, face_at))
    if clipped: reasons.append('clipped %s' % ','.join(clipped[:2]))
    cls = 'معيبة' if reasons else 'صالحة'
    rows.append(dict(motion=name, steps=len(steps), frames=len(dict.fromkeys(frames)), duration_ms=sum(s['ms'] for s in steps),
        fades=sum(1 for s in steps if s.get('fade')), loop=bool(mo.get('loop')), entry_frame=entry['f'], entry_pop_pct=entry_pop,
        entry_is_cut=bool(entry_cut), pops=len(pops), pop_max_pct=(max(pops)[0] if pops else 0.0), pop_at=(max(pops)[1] if pops else ''),
        approved_cuts=len(cuts), foot_err_px=round(foot[0]), foot_err_at=foot[1], face_res_px=face, face_res_at=face_at,
        head_len_dev_pct=round(hl[0], 2), head_len_at=hl[1], carry_hand_jump_px=hand, carry_hand_at=hand_at,
        edge_travel_px=edge, edge_travel_at=edge_at, end_frame=steps[-1]['f'], class_ar=cls, reasons='; '.join(reasons)))
# ---- unused declared frames, and whether any existing frame can bridge a cut (same pose family) ----
unused = sorted(set(FR) - used)
def sim(f, g):
    """pose-family similarity: relative height and width difference between two frames"""
    bf, bg = bb(f), bb(g)
    if not bf or not bg: return None
    dh = abs(H(f) - H(g)) / IDLE_H * 100
    dw = abs((bf[2]-bf[0]) - (bg[2]-bg[0])) / max(1, bg[2]-bg[0]) * 100
    return round(dh, 1), round(dw, 1)
bridges = []
for r in rows:
    if not r['pop_at']: continue
    a, b = r['pop_at'].split('->')
    for u in unused:
        s = sim(u, a) or (99, 99); t = sim(u, b) or (99, 99)
        if s[0] <= 5 and s[1] <= 10 or t[0] <= 5 and t[1] <= 10:
            bridges.append((r['motion'], r['pop_at'], u, s, t))
os.makedirs(outdir, exist_ok=True)
with open(os.path.join(outdir, 'motions-inventory.csv'), 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); [w.writerow(r) for r in rows]
from collections import Counter
cnt = Counter(r['class_ar'] for r in rows)
json.dump({'motions': len(rows), 'classes': dict(cnt), 'rows': rows, 'pop_detail': pop_detail, 'unused_frames': unused,
           'bridge_candidates_same_pose_family': bridges,
           'criteria': {'JUMP_PCT': JUMP_PCT, 'FOOT_PX': FOOT_PX, 'FACE_PX': FACE_PX, 'HEAD_LEN_PCT': HEAD_LEN_PCT, 'CARRY_HAND_PX': CARRY_HAND_PX}},
          open(os.path.join(outdir, 'motions-inventory.json'), 'w'), ensure_ascii=False, indent=1)
print('motions:', len(rows), '| classes:', dict(cnt))
print('unused declared frames:', len(unused), '->', ', '.join(unused[:12]), '...' if len(unused) > 12 else '')
print('bridge candidates in the same pose family:', len(bridges), bridges[:6])
print()
print()
print('POP PAIRS (unapproved): motion | pair | pop% | dFeet | dHeadTop | dWidth | dHeight')
for d in sorted(pop_detail, key=lambda d: -d['pop_pct']):
    print('%-24s %-28s %6.2f %7d %8d %7s %7d' % (d['motion'], d['pair'], d['pop_pct'], d['d_foot_px'], d['d_head_px'], d['d_w_px'], d['d_h_px']))
print()
print('%-26s %-24s %5s %5s %6s %8s %8s %6s %6s %s' % ('motion', 'class', 'steps', 'fades', 'cuts', 'popMax%', 'footPx', 'facePx', 'hlDev%', 'reason'))
for r in sorted(rows, key=lambda r: (r['class_ar'] != 'معيبة', -r['pop_max_pct'])):
    print()
print('POP PAIRS (unapproved): motion | pair | pop% | dFeet | dHeadTop | dWidth | dHeight')
for d in sorted(pop_detail, key=lambda d: -d['pop_pct']):
    print('%-24s %-28s %6.2f %7d %8d %7s %7d' % (d['motion'], d['pair'], d['pop_pct'], d['d_foot_px'], d['d_head_px'], d['d_w_px'], d['d_h_px']))
print()
print('%-26s %-24s %5d %5d %6d %8.2f %8d %6d %6.2f %s' % (r['motion'], r['class_ar'], r['steps'], r['fades'], r['approved_cuts'],
          r['pop_max_pct'], r['foot_err_px'], r['face_res_px'], r['head_len_dev_pct'], (r['pop_at'] + ' ' + r['reasons'])[:60]))

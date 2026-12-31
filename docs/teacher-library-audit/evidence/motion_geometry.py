#!/usr/bin/env python3
"""Export the GEOMETRY of every motion as one machine-readable register (no art is read or written).

Per motion: steps with their transforms (dy, rot, sy/sx, ease, fromDy, fade), duration, loop flag, end pose.
Per frame used: the ground the engine places it on (footY), the measured bottom, the head height above that ground,
and the hand tip where one is declared. Per switch: the head travel and whether it is a fade or a hard cut.

This is the layer the engine, the tools and the factory all need in the same shape, and the input the
intermediate-frame gate (intermediate_frame_check.py) checks candidates against.

Usage: python3 motion_geometry.py <lib> <out.json> <frame-metrics.csv> [foot-anchor.json]
       (foot-anchor.json comes from foot_anchor.py: the measured horizontal contact anchor per frame)
"""
import json, csv, hashlib, os, sys
lib, out, met_path = sys.argv[1:4]
foot_path = sys.argv[4] if len(sys.argv) > 4 else None
FA = json.load(open(foot_path))['frames'] if foot_path and os.path.exists(foot_path) else {}
def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()
FR = json.load(open(os.path.join(lib, 'frames/frames.json')))
MO = json.load(open(os.path.join(lib, 'engine/motions.json')))
met = {r['frame']: r for r in csv.DictReader(open(met_path))}
def frame_geo(f):
    m = met.get(f, {})
    fr = FR.get(f, {})
    bottom = int(float(m['meas_bottom'])) if m.get('meas_bottom') else fr.get('footY')
    top = int(float(m['head_top'])) if m.get('head_top') else None
    fa = FA.get(f, {})
    return {'footY': fr.get('footY'), 'meas_bottom': bottom,
            'canvas': fa.get('canvas'), 'foot_x0': fa.get('foot_x0'), 'foot_x1': fa.get('foot_x1'),
            'foot_cx': fa.get('foot_cx'), 'foot_cx_role': 'diagnostic only — not an anchor (see anchor_rule)',
            'foot_span': fa.get('foot_span'), 'cx_minus_canvas': fa.get('cx_minus_canvas'),
            'body_centroid': fa.get('body_centroid'), 'centroid_x_minus_canvas': fa.get('centroid_x_minus_canvas'),
            'head_above_ground': (top - bottom) if top is not None else None,
            'tip': fr.get('tip'), 'faceOverlay': bool(fr.get('faceOverlay')), 'mode': fr.get('mode')}
reg = {'source': {'motions.json': sha(os.path.join(lib, 'engine/motions.json')),
                  'frames.json': sha(os.path.join(lib, 'frames/frames.json')),
                  'metrics': sha(met_path),
                  **({'foot_anchor': sha(foot_path)} if FA else {})},
       'anchor_rule': {
           'horizontal_anchor': 'canvas centre — ax = 0.5 for every frame (all frames share one 1280x1760 canvas)',
           'vertical_anchor': 'ay = footY / 1760 (the declared footY matches the measured image bottom within 1-4 px on 97/97 frames)',
           'foot_cx': 'DIAGNOSTIC ONLY — not a horizontal anchor. Do not place a record by it: measured, it jumps 351.5 px '
                      '(the pickup bend), 194.5 px (welcome) and 141.0 px (clap, a certified motion) between consecutive frames.',
           'body_centroid': 'DIAGNOSTIC — the separating indicator (median 26.3 px from the canvas centre vs 53 px for foot_cx). '
                            'It tells a genuinely off-centre stance from a measurement artefact; it is not an anchor either.',
           'why': 'the contact band can catch a single foot or a protruding instep, so foot_cx measures which foot is planted, not where the body is',
           'evidence': 'docs/teacher-library-audit/TEACHER-TRANSITIONS-AR.md sections 7-8',
           'motion_count': 'motions = 43 entries, of which 2 are helper keys and NOT motions (is_motion: false): '
                           'idle (a looping rest state) and walk_settle_l (a single fade-to-idle step). Motions = 41.'},
       'motions': {}}
for name, mo in MO['motions'].items():
    steps = mo['steps']; prev = None; geo_steps = []
    for s in steps:
        g = frame_geo(s['f'])
        d = None
        if prev is not None and prev.get('head_above_ground') is not None and g['head_above_ground'] is not None:
            d = g['head_above_ground'] - prev['head_above_ground']
        geo_steps.append({'frame': s['f'], 'ms': s['ms'],
                          'dy': s.get('dy', 0), 'rot': s.get('rot', 0), 'sy': s.get('sy', 1), 'sx': s.get('sx', 1),
                          'ease': s.get('ease'), 'fromDy': s.get('fromDy'), 'fade': s.get('fade', 0),
                          'ex': s.get('ex'), 'head_travel_from_prev_px': d,
                          'switch': ('hard cut' if not s.get('fade') else 'fade %d ms' % s['fade']) if d is not None else None,
                          **{k: g[k] for k in ('footY', 'meas_bottom', 'head_above_ground', 'tip', 'faceOverlay', 'canvas', 'foot_x0', 'foot_x1', 'foot_cx', 'foot_cx_role', 'foot_span', 'cx_minus_canvas', 'body_centroid', 'centroid_x_minus_canvas')}})
        prev = g
    HELPER = {'idle': 'helper key, not a motion: a looping rest state (two idle steps, loop: true)',
              'walk_settle_l': 'helper key, not a motion: a single step {f: idle, ms: 220, fade: 140} — a fade to rest'}
    reg['motions'][name] = {'is_motion': name not in HELPER, **({'role': HELPER[name]} if name in HELPER else {}),
                            'loop': bool(mo.get('loop')), 'duration_ms': sum(s['ms'] for s in steps),
                            'steps': len(steps), 'end_frame': steps[-1]['f'],
                            'max_head_travel_px': max([abs(s['head_travel_from_prev_px']) for s in geo_steps if s['head_travel_from_prev_px'] is not None] or [0]),
                            'fades': sum(1 for s in steps if s.get('fade')), 'steps_geo': geo_steps}
json.dump(reg, open(out, 'w'), ensure_ascii=False, indent=1)
print('motions exported:', len(reg['motions']), '| file:', out, os.path.getsize(out), 'bytes')
print('source hashes:', {k: v[:12] for k, v in reg['source'].items()})
big = sorted(((m['max_head_travel_px'], n) for n, m in reg['motions'].items()), reverse=True)[:5]
print('largest switch per motion (top 5):', big)

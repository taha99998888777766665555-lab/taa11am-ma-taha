#!/usr/bin/env python3
"""Before/after audit of motion data (no pixels touched). Reads frames.json, motions.json
and the measured frame-metrics.csv; reports entry pops, hard jumps, end poses and the
face-overlay residual per motion. Usage: python3 timeline_audit.py <lib> <metrics.csv> [out.json]"""
import json, csv, sys, os
lib = sys.argv[1]; met_path = sys.argv[2]; out = sys.argv[3] if len(sys.argv) > 3 else None
IDLE_H, IDLE_HEAD = 1477, 215
FR = json.load(open(os.path.join(lib, 'frames/frames.json')))
MO = json.load(open(os.path.join(lib, 'engine/motions.json')))
met = {r['frame']: r for r in csv.DictReader(open(met_path))}
H = {k: int(v['meas_h']) for k, v in met.items() if v.get('meas_h')}
HEAD = {k: int(v['head_top']) for k, v in met.items() if v.get('head_top')}
def pct(h): return round(100.0 * (h - IDLE_H) / IDLE_H, 2)
rows = []
for name, mo in MO['motions'].items():
    steps = mo['steps']; frames = [s['f'] for s in steps]
    f0 = steps[0]
    entry = {'frame': f0['f'], 'fade': f0.get('fade', 0), 'dH_pct': pct(H.get(f0['f'], IDLE_H)) if f0['f'] in H else 0.0}
    # biggest jump between consecutive distinct frames that is NOT faded (hard)
    hard = 0.0; hard_at = None
    for i in range(1, len(steps)):
        a, b = steps[i - 1]['f'], steps[i]['f']
        if a == b or a not in H or b not in H: continue
        if steps[i].get('fade', 0): continue
        d = abs(H[b] - H[a]) / IDLE_H * 100
        if d > hard: hard, hard_at = round(d, 2), f"{a}->{b}"
    last = steps[-1]['f']
    face = 0; face_at = None
    for f in dict.fromkeys(frames):
        if FR.get(f, {}).get('faceOverlay') and f in HEAD:
            res = HEAD[f] - IDLE_HEAD - (FR[f].get('faceDy') or 0)
            if abs(res) > abs(face): face, face_at = res, f
    rows.append({'motion': name, 'loop': bool(mo.get('loop')), 'entry_frame': entry['frame'],
                 'entry_fade_ms': entry['fade'], 'entry_dH_pct': entry['dH_pct'],
                 'entry_is_cut': entry['fade'] == 0 and entry['frame'] != 'idle',
                 'max_hard_jump_pct': hard, 'max_hard_jump_at': hard_at,
                 'end_frame': last, 'end_dH_pct': pct(H[last]) if last in H else 0.0,
                 'face_residual_px': face, 'face_residual_at': face_at})
summary = {
    'motions': len(rows),
    'hard_cut_entries_with_pop_gt2pct': sorted([r['motion'] for r in rows if r['entry_is_cut'] and abs(r['entry_dH_pct']) > 2]),
    'hard_jumps_gt2pct': sorted([(r['motion'], r['max_hard_jump_pct'], r['max_hard_jump_at']) for r in rows if r['max_hard_jump_pct'] > 2], key=lambda t: -t[1]),
    'ends_off_idle': sorted([(r['motion'], r['end_frame'], r['end_dH_pct']) for r in rows if r['end_frame'] != 'idle']),
    'face_residual_over_8px': sorted([(r['face_residual_at'], r['face_residual_px']) for r in rows if abs(r['face_residual_px']) > 8], key=lambda t: -abs(t[1])),
}
if out:
    json.dump({'summary': summary, 'rows': rows}, open(out, 'w'), ensure_ascii=False, indent=1)
print(json.dumps(summary, ensure_ascii=False, indent=1))

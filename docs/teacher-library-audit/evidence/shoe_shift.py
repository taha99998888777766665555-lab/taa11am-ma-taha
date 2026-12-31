#!/usr/bin/env python3
"""Measure shoe-region horizontal shift between consecutive walk frames by 1D profile
cross-correlation of the bottom band (the shoes are the only content there). Read-only."""
import json, numpy as np, csv
from PIL import Image
LIB='/workspace/repo/bayt-games/libs/teacher-mascot-formal'
MO=json.load(open(LIB+'/engine/motions.json'))
def band(name, rows=60):
    a=np.array(Image.open(f'{LIB}/frames/{name}.webp').convert('RGBA'))[:,:,3]
    m=(a>=8); ys,_=np.nonzero(m)
    b=ys.max(); p=m[max(0,b-rows):b+1,:].sum(axis=0).astype(float)
    return p, int(b)
def best_shift(p1,p2,rng=500):
    """shift s such that p2(x) ~= p1(x+s)  (positive s = pattern moved left in local coords)"""
    n=len(p1); best=(None,-2)
    for s in range(-rng,rng+1):
        if s>=0: a=p1[s:]; b=p2[:n-s]
        else: a=p1[:n+s]; b=p2[-s:]
        if len(a)<50: continue
        a=a-a.mean(); b=b-b.mean()
        d=(np.linalg.norm(a)*np.linalg.norm(b))
        if d==0: continue
        c=float(a@b/d)
        if c>best[1]: best=(s,c)
    return best
out=[]; summary={}
walk=MO['walk']
for key in ('cycle8','cycle8L','walk_in_place','startR','stopR'):
    c=walk.get(key)
    if key=='walk_in_place': frames=['walk1','walk2','walk3','walk4']; decl=None
    elif c: frames=c['frames']; decl=c.get('delta')
    else: continue
    profs=[band(f) for f in frames]
    shifts=[]
    for i in range(1,len(frames)):
        s,corr=best_shift(profs[i-1][0],profs[i][0])
        shifts.append((s,round(corr,3)))
    loop=None
    if key in ('cycle8','cycle8L','walk_in_place'):
        s,corr=best_shift(profs[-1][0],profs[0][0]); loop=(s,round(corr,3))
    vals=[s for s,_ in shifts]
    mean=float(np.mean(vals))
    summary[key]={'frames':frames,'measured_shift_px':vals,'corr':[c for _,c in shifts],
        'declared_delta':decl,'mean_measured':round(mean,1),
        'dev_from_mean':[round(v-mean,1) for v in vals],
        'max_abs_dev':round(max(abs(v-mean) for v in vals),1),
        'loop_step':loop,
        'bottom_y':[b for _,b in profs]}
    for i,(s,corr) in enumerate(shifts,start=1):
        out.append({'cycle':key,'from':frames[i-1],'to':frames[i],'shift_px':s,'corr':round(corr,3),
                    'declared':(decl[i-1] if decl and i-1<len(decl) else '')})
with open('/workspace/audit/out/shoe-shift.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(out[0].keys())); w.writeheader(); [w.writerow(r) for r in out]
json.dump(summary,open('/workspace/audit/out/shoe-shift.json','w'),ensure_ascii=False,indent=1)
print(json.dumps(summary,ensure_ascii=False,indent=1))

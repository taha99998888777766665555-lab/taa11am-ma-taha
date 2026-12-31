#!/usr/bin/env python3
"""Track the stance foot across a walk cycle by cluster continuity + contact, and measure
per-frame stance travel in sprite units. Read-only."""
import json, os, csv, sys
from PIL import Image
import numpy as np
LIB='/workspace/repo/bayt-games/libs/teacher-mascot-formal'
FR=json.load(open(LIB+'/frames/frames.json')); MO=json.load(open(LIB+'/engine/motions.json'))
def feet_of(name):
    a=np.array(Image.open(f'{LIB}/frames/{name}.webp').convert('RGBA'))[:,:,3]
    mask=a>=8; ys,xs=np.nonzero(mask)
    if not len(ys): return []
    bottom=ys.max(); band0=max(0,bottom-30)
    fb=mask[band0:bottom+1,:]; fys,fxs=np.nonzero(fb)
    if not len(fxs): return []
    order=np.argsort(fxs); fxs=fxs[order]; fys=fys[order]
    groups=[]; cur=[0]
    for i in range(1,len(fxs)):
        if fxs[i]-fxs[i-1]>12: groups.append(cur); cur=[i]
        else: cur.append(i)
    groups.append(cur)
    out=[]
    for g in groups:
        if len(g)<40: continue
        gx=fxs[g]; gy=band0+fys[g]
        out.append({'cx':float(gx.mean()),'x0':int(gx.min()),'x1':int(gx.max()),'bottom':int(gy.max()),'n':int(len(g))})
    out.sort(key=lambda f:f['cx'])
    return out

def track(frames, label):
    F=[feet_of(f) for f in frames]
    rows=[]; shifts=[]
    prev=None
    for i,f in enumerate(frames):
        fs=F[i]
        if not fs: continue
        bmax=max(x['bottom'] for x in fs)
        contact=[x for x in fs if x['bottom']>=bmax-4]
        if prev is None:
            st=max(fs,key=lambda x:(x['bottom'],x['n']))
        else:
            cands=[x for x in contact] or fs
            st=min(cands,key=lambda x:abs(x['cx']-prev['cx']))
        row={'cycle':label,'i':i,'frame':f,'stance_cx':round(st['cx'],1),'stance_bottom':st['bottom'],
             'n_feet':len(fs),'feet':';'.join(f"{x['cx']:.0f}/{x['bottom']}" for x in fs),
             'contact_n':len(contact)}
        if prev is not None:
            d=prev['cx']-st['cx']; row['shift']=round(d,1); shifts.append(d)
        rows.append(row); prev=st
    return rows, shifts

walk=MO['walk']; allrows=[]; summary={}
for key in ('cycle8','cycle8L'):
    c=walk[key]; fr=c['frames']
    rows,sh=track(fr,key)
    # loop closure: last->first
    close=rows[-1]['stance_cx']-rows[0]['stance_cx']
    decl=c['delta']; mean=float(np.mean(sh)) if sh else None
    summary[key]={'declared_delta':decl,'measured_shift':[round(x,1) for x in sh],
        'mean_measured':round(mean,1) if mean else None,
        'declared_mean':round(float(np.mean(decl)),1),
        'dev_from_mean':[round(x-mean,1) for x in sh] if sh else None,
        'max_abs_dev':round(max(abs(x-mean) for x in sh),1) if sh else None,
        'loop_closure_local':round(close,1),'frameMs':c['frameMs']}
    allrows+=rows
rows,sh=track(['walk1','walk2','walk3','walk4'],'walk_in_place')
summary['walk_in_place']={'measured_shift':[round(x,1) for x in sh],'loop_closure_local':round(rows[-1]['stance_cx']-rows[0]['stance_cx'],1)}
allrows+=rows
for key in ('startR','startL','stopR','stopL'):
    c=walk.get(key)
    if c: 
        rows,sh=track(c['frames'],key); allrows+=rows
        summary[key]={'frames':c['frames'],'measured_shift':[round(x,1) for x in sh]}
with open('/workspace/audit/out/footlock-tracking.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=['cycle','i','frame','stance_cx','stance_bottom','n_feet','contact_n','feet','shift']); w.writeheader()
    for r in allrows: w.writerow({k:r.get(k) for k in w.fieldnames})
json.dump(summary,open('/workspace/audit/out/footlock-summary.json','w'),ensure_ascii=False,indent=1)
print(json.dumps(summary,ensure_ascii=False,indent=1))

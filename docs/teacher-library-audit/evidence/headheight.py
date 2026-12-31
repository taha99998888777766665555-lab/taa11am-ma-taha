import json, numpy as np
from PIL import Image
LIB='/workspace/repo/bayt-games/libs/teacher-mascot-formal'
FR=json.load(open(LIB+'/frames/frames.json'))
def runs(row):
    xs=np.nonzero(row)[0]
    if not len(xs): return []
    g=[];cur=[xs[0]]
    for x in xs[1:]:
        if x-cur[-1]>3: g.append((cur[0],cur[-1]));cur=[x]
        else: cur.append(x)
    g.append((cur[0],cur[-1])); return g
def head(name):
    a=np.array(Image.open(f'{LIB}/frames/{name}.webp').convert('RGBA'))[:,:,3]; m=a>=8
    ys,_=np.nonzero(m); top=int(ys.min()); bot=int(ys.max())
    c=m[:,540:700]; cys=np.nonzero(c.any(axis=1))[0]; ht=int(cys.min())
    # narrowest row in [ht+120, 560] measured on the central run only (x 480..760)
    best=None
    for y in range(ht+120, 570, 2):
        r=[g for g in runs(m[y]) if g[0]>=470 and g[1]<=790]
        if not r: continue
        w=sum(g[1]-g[0] for g in r)
        if best is None or w<best[0]: best=(w,y)
    return dict(H=bot-top, head_top=ht, neck_y=best[1] if best else None, neck_w=best[0] if best else None,
                head_h=(best[1]-ht) if best else None)
rows={}
for k in ['idle','present','tpresA','tpresB','point_r','point_l','point_up','point_down','bye','wave','thumb','think','read','listen','shrug','clap','cheer','explain_nohands','tread','bow','tpointA','tpointB','tthumb','tthink','tclap','tcheer','tshrug','tbye','walk1','wcyc1','a90','a180']:
    rows[k]=head(k)
base=rows['idle']
print(f"{'frame':16s} {'H':>5s} {'H/Hidle':>7s} {'head_h':>6s} {'head/Hidle':>10s} {'neck_y':>6s}")
for k,v in rows.items():
    print(f"{k:16s} {v['H']:5d} {v['H']/base['H']:7.3f} {str(v['head_h']):>6s} {(v['head_h']/base['head_h'] if v['head_h'] else 0):10.3f} {str(v['neck_y']):>6s}")
json.dump({k:{kk:int(vv) if vv is not None else None for kk,vv in v.items()} for k,v in rows.items()},open('/workspace/audit/out/headheight.json','w'),ensure_ascii=False,indent=1)

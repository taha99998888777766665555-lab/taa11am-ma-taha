import numpy as np,soundfile as sf,json,librosa,warnings
warnings.filterwarnings("ignore")
SR=44100; SEG='/downloads/ivc_segments'
idx=json.load(open('/downloads/ivc_composites/index.json'))
D={n:len(sf.read(f'{SEG}/{n}.wav')[0]) for n in set(p for v in idx.values() for p in v['parts'])}
def rms(a): return float(np.sqrt(np.mean(a**2))+1e-9)
res={}
for key,info in idx.items():
    y,_=sf.read(info['file']); y=y.astype(np.float32)
    parts=info['parts']; gaps=info.get('gaps',[info.get('gap',0)]*(len(parts)-1))
    pos=0; edges=[]
    for i,p in enumerate(parts):
        pos+=D[p]
        if i<len(parts)-1:
            g=int(gaps[i]/1000*SR); edges.append((pos,pos+g,gaps[i])); pos+=g
    d=np.abs(np.diff(y)); base=float(np.percentile(d,99.9))
    clicks=[round(float(max(d[max(0,e[0]-3):e[0]+3].max(), d[max(0,e[1]-3):e[1]+3].max())/base),2) for e in edges]
    steps=[]; fjs=[]
    for a,b,g in edges:
        ra=rms(y[max(0,a-int(0.04*SR)):a]); rb=rms(y[b:b+int(0.04*SR)])
        steps.append(round(20*np.log10(rb/ra),1))
        if g<=90:
            w=y[max(0,a-int(0.12*SR)):b+int(0.12*SR)]
            f,_,_=librosa.pyin(w.astype(np.float32),fmin=70,fmax=500,sr=SR,frame_length=1024,hop_length=160)
            k=int((a-max(0,a-int(0.12*SR)))/160)
            lo=f[max(0,k-6):k]; hi=f[k:k+6]
            lo=lo[~np.isnan(lo)]; hi=hi[~np.isnan(hi)]
            if len(lo)>2 and len(hi)>2: fjs.append(round(float(abs(12*np.log2(np.median(hi)/np.median(lo)))),2))
    res[str(key)]=dict(dur=round(len(y)/SR,2),joints=len(edges),gap_ms=[round(g,0) for _,_,g in edges],click=clicks,rms_step_db=steps,f0_step_st=fjs)
json.dump(res,open('/tmp/join3.json','w'),indent=1)
cl=[x for v in res.values() for x in v['click']]; st=[abs(x) for v in res.values() for x in v['rms_step_db']]
fj=[x for v in res.values() for x in v['f0_step_st']]
print("files",len(res))
print(f"splice click ratio: med={np.median(cl):.2f} max={max(cl):.2f} (<=1.5 means edge is within the natural sample-to-sample range)")
print(f"rms step across pause dB: med={np.median(st):.1f} p90={np.percentile(st,90):.1f} max={max(st):.1f}")
print(f"f0 step across short joins st: n={len(fj)} med={np.median(fj):.2f} p90={np.percentile(fj,90):.2f} max={max(fj):.2f}")
for k in ['21','35','47','99','prob_add_q','prob_sub_full','prob3_full']:
    print(k,json.dumps(res[k],ensure_ascii=False))

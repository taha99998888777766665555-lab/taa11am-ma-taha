import numpy as np,soundfile as sf,json,librosa,warnings
warnings.filterwarnings("ignore")
SR=44100; SEG='/downloads/ivc_segments'
idx=json.load(open('/downloads/ivc_composites/index.json'))
def dur(n): return len(sf.read(f'{SEG}/{n}.wav')[0])
def f0_at(y):
    f,_,_=librosa.pyin(y.astype(np.float32),fmin=70,fmax=500,sr=SR,frame_length=1024,hop_length=160)
    return f
res={}
for key,info in idx.items():
    y,sr=sf.read(info['file']); y=y.astype(np.float32)
    parts=info['parts']; gaps=info.get('gaps',[info.get('gap',0)]*(len(parts)-1))
    pos=0; joints=[]
    for i,p in enumerate(parts):
        pos+=dur(p)
        if i<len(parts)-1:
            g=gaps[i] if i<len(gaps) else gaps[-1]
            pos+=int(g/1000*SR); joints.append(pos)
    d=np.abs(np.diff(y)); base=np.percentile(d,99.9)
    jd=[float(np.max(d[max(0,j-220):j+220])) for j in joints]
    # rms continuity around each join
    rr=[]
    for j in joints:
        a=y[max(0,j-int(0.03*SR)):j]; b=y[j:j+int(0.03*SR)]
        ra=np.sqrt(np.mean(a**2))+1e-9; rb=np.sqrt(np.mean(b**2))+1e-9
        rr.append(round(float(20*np.log10(rb/ra)),1))
    f=f0_at(y); v=f[~np.isnan(f)]
    # f0 jump across joins (frames 10ms)
    fj=[]
    for j in joints:
        k=int(j/160)
        lo=f[max(0,k-8):k]; hi=f[k:k+8]
        lo=lo[~np.isnan(lo)]; hi=hi[~np.isnan(hi)]
        if len(lo)>2 and len(hi)>2:
            fj.append(round(float(abs(12*np.log2(np.median(hi)/np.median(lo)))),2))
    res[str(key)]=dict(dur=round(len(y)/SR,2),joints=len(joints),
        click_ratio=round(float(max(jd)/base),2) if jd else None,
        rms_step_db=rr, f0_step_st=fj,
        f0=round(float(np.median(v))) if len(v) else 0)
ks=list(res)[:3]
print("sample:",json.dumps({k:res[k] for k in ['21','35','prob_add_q']},ensure_ascii=False))
cr=[v['click_ratio'] for v in res.values() if v['click_ratio']]
steps=[abs(x) for v in res.values() for x in v['rms_step_db']]
fjs=[x for v in res.values() for x in v['f0_step_st']]
print(f"click_ratio: med={np.median(cr):.2f} max={max(cr):.2f} (1.0 = no discontinuity beyond natural)")
print(f"rms step dB: med={np.median(np.abs(steps)):.1f} p90={np.percentile(np.abs(steps),90):.1f} max={max(np.abs(steps)):.1f}")
print(f"f0 step st: med={np.median(fjs):.2f} p90={np.percentile(fjs,90):.2f} max={max(fjs):.2f}")
json.dump(res,open('/tmp/join_metrics.json','w'),indent=1)

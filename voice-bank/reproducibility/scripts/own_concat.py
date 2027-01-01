import glob, json, numpy as np, soundfile as sf, librosa, warnings
warnings.filterwarnings("ignore")
sr=24000
def cat(prefix):
    fs=sorted(glob.glob(f'/tmp/{prefix}_*.wav'))
    xs=[sf.read(f)[0] for f in fs]
    n=240  # 10ms crossfade
    out=xs[0].copy()
    for x in xs[1:]:
        f=min(n,len(out),len(x))
        a=np.linspace(0,1,f)
        out[-f:]=out[-f:]*(1-a)+x[:f]*a
        out=np.concatenate([out,x[f:]])
    sf.write(f'/tmp/own_{prefix}_full.wav',out,sr); return f'/tmp/own_{prefix}_full.wav'
def f0(x,s):
    f,_,_=librosa.pyin(x.astype(np.float32),fmin=60,fmax=450,sr=s,frame_length=1024,hop_length=320); return f
def env(x,s):
    fl=int(0.02*s); r=np.array([np.sqrt(np.mean(x[i:i+fl]**2)) for i in range(0,len(x)-fl,fl)]); return r
def span(x,s,db=25):
    fl=int(0.02*s); r=np.array([np.sqrt(np.mean(x[i:i+fl]**2)) for i in range(0,len(x)-fl,fl)])
    d=20*np.log10(r+1e-9); th=d.max()-db; m=d>th
    idx=np.where(m)[0]; return (idx[0]*fl/s, (idx[-1]+1)*fl/s, m.mean()) if len(idx) else (0,0,0)
res={}
xs,sr=sf.read('/tmp/own_24k.wav')
base_f=f0(xs,sr); base_e=env(xs,sr); b0,b1,bv=span(xs,sr)
res['src']=dict(dur=len(xs)/sr,f0med=float(np.nanmedian(base_f)),f0p10=float(np.nanpercentile(base_f,10)),f0p90=float(np.nanpercentile(base_f,90)),
                voiced=float(np.mean(~np.isnan(base_f))),span=[round(b0,2),round(b1,2)],speech_ratio=float(bv),rms=float(np.sqrt(np.mean(xs**2))))
print("src",{k:(round(v,3) if isinstance(v,float) else v) for k,v in res['src'].items()})
for p in ['faisal','maryam','noor','walad']:
    f=cat(p); x,s=sf.read(f)
    ff=f0(x,s); e=env(x,s)
    n=min(len(base_e),len(e))
    a,b=base_e[:n],e[:n]
    m=np.isfinite(a)&np.isfinite(b)
    cc=float(np.corrcoef(a[m],b[m])[0,1]) if m.sum()>10 else float('nan')
    bm=~np.isnan(base_f); fm=~np.isnan(ff); k=min(bm.sum(),fm.sum())
    r=float(np.corrcoef(np.log(base_f[bm][:k]),np.log(ff[fm][:k]))[0,1]) if k>20 else float('nan')
    s0,s1,sv=span(x,s)
    res[p]=dict(dur=len(x)/s,f0med=float(np.nanmedian(ff)),f0p10=float(np.nanpercentile(ff,10)),f0p90=float(np.nanpercentile(ff,90)),
                voiced=float(np.mean(~np.isnan(ff))),span=[round(s0,2),round(s1,2)],speech_ratio=float(sv),r_f0=r,env_corr=cc,
                dur_dev=float((len(x)/s)/res['src']['dur']-1),rms=float(np.sqrt(np.mean(x**2))))
    print(p,{k:(round(v,3) if isinstance(v,float) else v) for k,v in res[p].items()})
json.dump(res,open('/tmp/own_ac.json','w'),indent=1)

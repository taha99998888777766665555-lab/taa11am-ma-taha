import json, glob, numpy as np, soundfile as sf, librosa, warnings
warnings.filterwarnings("ignore")
sr=24000
x,_=sf.read('/tmp/own_24k.wav')
fl=int(0.02*sr); rms=np.array([np.sqrt(np.mean(x[i:i+fl]**2)) for i in range(0,len(x)-fl,fl)])
edges=[0]; target=int(14*sr); last=0
while last+target < len(x):
    a=last+int(9*sr); b=min(last+int(19*sr),len(x))
    j=(a//fl)+int(np.argmin(rms[(a//fl):(b//fl)])); cut=j*fl; edges.append(cut); last=cut
edges.append(len(x))
def f0(y,s):
    f,_,_=librosa.pyin(y.astype(np.float32),fmin=60,fmax=450,sr=s,frame_length=1024,hop_length=320); return f
def env(y,s):
    n=int(0.02*s); return np.array([np.sqrt(np.mean(y[i:i+n]**2)) for i in range(0,len(y)-n,n)])
out={}
for p in ['faisal','maryam','noor','walad']:
    rows=[]
    for k in range(len(edges)-1):
        a,b=edges[k],edges[k+1]; src=x[a:b]
        f=f'/tmp/{p}_{k:02d}.wav'
        if not glob.glob(f): continue
        c,s=sf.read(f)
        fs,fc=f0(src,sr),f0(c,s)
        m=~np.isnan(fs); mc=~np.isnan(fc); n=min(m.sum(),mc.sum())
        r=float(np.corrcoef(np.log(fs[m][:n]),np.log(fc[mc][:n]))[0,1]) if n>20 else float('nan')
        es,ec=env(src,sr),env(c,s); nn=min(len(es),len(ec))
        e=float(np.corrcoef(es[:nn],ec[:nn])[0,1]) if nn>10 else float('nan')
        rows.append(dict(k=k,src_dur=round((b-a)/sr,2),out_dur=round(len(c)/s,2),dr=round((len(c)/s)/((b-a)/sr)-1,3),
                         r_f0=round(r,3),env=round(e,3),f0s=round(float(np.median(fs[m])),0) if m.sum() else 0,f0c=round(float(np.median(fc[mc])),0) if mc.sum() else 0))
    rv=[r['r_f0'] for r in rows if r['r_f0']==r['r_f0']]; ev=[r['env'] for r in rows if r['env']==r['env']]
    dr=[r['dr'] for r in rows]
    print(f"== {p}: r_f0 median={np.median(rv):.2f} min={min(rv):.2f} | env median={np.median(ev):.2f} min={min(ev):.2f} | dur dev mean={np.mean(dr)*100:+.1f}% max|{max(dr,key=abs)*100:+.1f}%|")
    for r in rows: print("   ",r)
    out[p]=dict(rows=rows,r_f0_med=float(np.median(rv)),env_med=float(np.median(ev)),dur_dev_mean=float(np.mean(dr)))
json.dump(out,open('/tmp/own_chunk.json','w'),indent=1)

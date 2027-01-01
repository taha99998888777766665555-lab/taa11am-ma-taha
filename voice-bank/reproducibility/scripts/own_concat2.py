import glob, json, numpy as np, soundfile as sf, librosa, warnings
warnings.filterwarnings("ignore")
SR=24000
def cat(prefix):
    fs=sorted(glob.glob(f'/tmp/{prefix}_*.wav'))
    xs=[]
    for f in fs:
        y,s=sf.read(f)
        if s!=SR: y=librosa.resample(y.astype(np.float32),orig_sr=s,target_sr=SR)
        xs.append(y)
    n=240; out=xs[0].copy()
    for x in xs[1:]:
        f=min(n,len(out),len(x)); a=np.linspace(0,1,f)
        out[-f:]=out[-f:]*(1-a)+x[:f]*a; out=np.concatenate([out,x[f:]])
    sf.write(f'/tmp/own_{prefix}_full.wav',out,SR); return out
def f0(y):
    f,_,_=librosa.pyin(y.astype(np.float32),fmin=60,fmax=500,sr=SR,frame_length=1024,hop_length=320); return f
def smooth(f,k):
    v=f.copy(); m=np.isnan(v)
    if m.any(): v[m]=np.interp(np.where(m)[0],np.where(~m)[0],v[~m]) if (~m).sum()>2 else v
    return librosa.util.normalize(np.ones(1)) if len(v)<k else np.convolve(v,np.ones(k)/k,mode='same')
x,_=sf.read('/tmp/own_24k.wav'); fs0=f0(x)
res={'src':dict(dur=len(x)/SR,f0=float(np.nanmedian(fs0)),p10=float(np.nanpercentile(fs0,10)),p90=float(np.nanpercentile(fs0,90)))}
print("src dur=%.2f f0=%.0f p10=%.0f p90=%.0f"%(res['src']['dur'],res['src']['f0'],res['src']['p10'],res['src']['p90']))
for p in ['faisal','maryam','noor','walad']:
    y=cat(p); f=f0(y)
    for k,lab in ((5,'r100ms'),(25,'r500ms')):
        a=smooth(fs0,k); b=smooth(f,k); n=min(len(a),len(b))
        r=float(np.corrcoef(np.log(a[:n]),np.log(b[:n]))[0,1])
        res.setdefault(p,{})[lab]=round(r,3)
    # pitch ratio stability
    n=min(len(fs0),len(f)); m=~np.isnan(fs0[:n])&~np.isnan(f[:n])
    ratio=float(np.median(np.log2(f[:n][m]/fs0[:n][m])))
    res[p].update(dict(dur=round(len(y)/SR,2),f0=round(float(np.nanmedian(f)),0),p10=round(float(np.nanpercentile(f,10)),0),
        p90=round(float(np.nanpercentile(f,90)),0),shift_st=round(ratio*12,2),
        spread_src=round(float(np.std(12*np.log2(fs0[m]/np.median(fs0[m])))),2),
        spread_out=round(float(np.std(12*np.log2(f[:n][m]/np.median(f[:n][m])))),2)))
    print(p,res[p])
json.dump(res,open('/tmp/own_ac2.json','w'),indent=1)

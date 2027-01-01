import re, difflib, numpy as np, soundfile as sf, librosa, torch
from scipy.signal import medfilt
from faster_whisper import WhisperModel
from speechbrain.inference.speaker import EncoderClassifier
S2=("اِنْظُرْ إِلَى النَّجْمَةِ الصَّغِيرَةِ فِي السَّمَاءِ، إِنَّهَا تَلْمَعُ مِثْلَ الْمَاسِ. سَنَعُودُ إِلَى الْبَيْتِ قَبْلَ أَنْ يَشْتَدَّ الْمَطَرُ.")
S3=("هَلْ رَأَيْتَ الطَّائِرَ الْأَزْرَقَ عَلَى الشَّجَرَةِ؟ إِنَّهُ يَبْنِي عُشًّا صَغِيرًا بِجُهْدٍ كَبِيرٍ.")
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h)
    d=sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal'); return d/max(len(r),1)
def f0s(x,sr,hop=0.02,win=0.04):
    fl=int(win*sr); hp=int(hop*sr); o=[]
    for i in range(0,len(x)-fl,hp):
        fr=x[i:i+fl]
        if np.sqrt(np.mean(fr**2))<0.015: o.append(np.nan); continue
        fr=fr-fr.mean(); ac=np.correlate(fr,fr,'full')[fl-1:]
        lo,hi=int(sr/400),int(sr/60)
        if hi>=len(ac): o.append(np.nan); continue
        seg=ac[lo:hi]
        if seg.max()<=0.2*ac[0]: o.append(np.nan); continue
        o.append(sr/(lo+int(np.argmax(seg))))
    return np.array(o)
def sm(f):
    v=~np.isnan(f); idx=np.arange(len(f))
    if v.sum()<10: return f
    return medfilt(np.interp(idx,idx[v],f[v]),5)
def cc(a,b):
    n=min(len(a),len(b)); a,b=sm(a[:n]),sm(b[:n]); m=~np.isnan(a)&~np.isnan(b)
    return float(np.corrcoef(np.log(a[m]),np.log(b[m]))[0,1]) if m.sum()>20 else float('nan')
def cos(a,b): return float(np.dot(a,b)/(np.linalg.norm(a)*np.linalg.norm(b)+1e-9))
asr=WhisperModel("tiny",device="cpu",compute_type="int8")
clf=EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb", run_opts={"device":"cpu"})
def emb(p):
    x,sr=sf.read(p)
    if x.ndim>1: x=x.mean(1)
    if sr!=16000: x=librosa.resample(x,orig_sr=sr,target_sr=16000)
    e=clf.encode_batch(torch.from_numpy(x).float().unsqueeze(0)).squeeze().detach().cpu().numpy()
    return e/(np.linalg.norm(e)+1e-9)
for tag,TEXT in (("p2",S2),("p3",S3)):
    src=f'/tmp/m2c_{tag}_src.wav'; tgt=f'/tmp/m2c_{tag}_tgt.wav'; conv=f'/tmp/m2c_{tag}_conv.wav'
    E={k:emb(v) for k,v in (("src",src),("tgt",tgt),("conv",conv))}
    x0,s0=sf.read(src); f0a=f0s(x0,s0)
    out={}
    for k,p in (("src",src),("conv",conv)):
        x,sr=sf.read(p); segs,_=asr.transcribe(p,language="ar",beam_size=1); h=" ".join(t.text for t in segs)
        out[k]=(cer(TEXT,h)*100, np.nanmedian(f0s(x,sr)), cc(f0a,f0s(x,sr)))
    xt,st=sf.read(tgt); f0t=np.nanmedian(f0s(xt,st))
    print(f"{tag}: src CER={out['src'][0]:.1f}% F0={out['src'][1]:.0f} | conv CER={out['conv'][0]:.1f}% F0={out['conv'][1]:.0f} rF0={out['conv'][2]:.2f} | cos_src={cos(E['conv'],E['src']):.3f} cos_tgt={cos(E['conv'],E['tgt']):.3f} | src~tgt={cos(E['src'],E['tgt']):.3f} tgtF0={f0t:.0f}")

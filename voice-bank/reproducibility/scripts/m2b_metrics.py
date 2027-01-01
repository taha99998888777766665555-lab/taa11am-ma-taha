import re, difflib, numpy as np, soundfile as sf, librosa, torch
from scipy.signal import medfilt
from faster_whisper import WhisperModel
from speechbrain.inference.speaker import EncoderClassifier
TEXT=("مَرْحَبًا يَا أَصْدِقَاءُ! أَنَا فَارِس، وَأُحِبُّ الْمُغَامَرَاتِ كَثِيرًا. "
      "هَلْ تُرِيدُونَ أَنْ نَبْحَثَ عَنْ كَنْزٍ فِي الْحَدِيقَةِ بَعْدَ الْمَدْرَسَةِ؟")
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h)
    d=sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal'); return d/max(len(r),1)
def f0_series(x,sr,hop=0.02,win=0.04):
    fl=int(win*sr); hp=int(hop*sr); out=[]
    for i in range(0,len(x)-fl,hp):
        fr=x[i:i+fl]
        if np.sqrt(np.mean(fr**2))<0.015: out.append(np.nan); continue
        fr=fr-fr.mean(); ac=np.correlate(fr,fr,'full')[fl-1:]
        lo,hi=int(sr/400),int(sr/60)
        if hi>=len(ac): out.append(np.nan); continue
        seg=ac[lo:hi]
        if seg.max()<=0.2*ac[0]: out.append(np.nan); continue
        out.append(sr/(lo+int(np.argmax(seg))))
    return np.array(out)
def smooth(f):
    v=~np.isnan(f); idx=np.arange(len(f))
    if v.sum()<10: return f
    fi=np.interp(idx, idx[v], f[v])
    return medfilt(fi, 5)
def contour_corr(a,b):
    n=min(len(a),len(b)); a,b=smooth(a[:n]),smooth(b[:n])
    m=~np.isnan(a)&~np.isnan(b)
    if m.sum()<20: return float('nan')
    return float(np.corrcoef(np.log(a[m]),np.log(b[m]))[0,1])
def cos(a,b): return float(np.dot(a,b)/(np.linalg.norm(a)*np.linalg.norm(b)+1e-9))
asr=WhisperModel("tiny",device="cpu",compute_type="int8")
clf=EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb", run_opts={"device":"cpu"})
def emb(path):
    x,sr=sf.read(path)
    if x.ndim>1: x=x.mean(1)
    if sr!=16000: x=librosa.resample(x, orig_sr=sr, target_sr=16000)
    e=clf.encode_batch(torch.from_numpy(x).float().unsqueeze(0)).squeeze().detach().cpu().numpy()
    return e/(np.linalg.norm(e)+1e-9)
files={"source":"/tmp/m2_source.wav","target_clean":"/tmp/m2b_target.wav",
       "conv_tau0.1":"/tmp/m2b_conv_tau0.1.wav","conv_tau0.3":"/tmp/m2b_conv_tau0.3.wav","conv_tau0.6":"/tmp/m2b_conv_tau0.6.wav"}
E={k:emb(v) for k,v in files.items()}
x0,s0=sf.read(files["source"]); f0src=f0_series(x0,s0)
print(f"{'file':12s} {'CER':>6s} {'F0':>5s} {'r_F0':>5s} {'cos_src':>8s} {'cos_tgt':>8s}")
for k,p in files.items():
    x,sr=sf.read(p)
    segs,_=asr.transcribe(p,language="ar",beam_size=1); h=" ".join(t.text for t in segs)
    f0=f0_series(x,sr)
    print(f"{k:12s} {cer(TEXT,h)*100:5.1f}% {np.nanmedian(f0):5.0f} {contour_corr(f0src,f0):5.2f} {cos(E[k],E['source']):8.3f} {cos(E[k],E['target_clean']):8.3f}")
print("baseline src~tgt:", round(cos(E['source'],E['target_clean']),3))

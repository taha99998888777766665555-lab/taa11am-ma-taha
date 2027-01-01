import re, difflib, numpy as np, soundfile as sf, librosa, torch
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
def contour_corr(a,b):
    n=min(len(a),len(b)); a,b=a[:n],b[:n]
    m=~np.isnan(a)&~np.isnan(b)
    if m.sum()<20: return float('nan'), int(m.sum())
    return float(np.corrcoef(a[m],b[m])[0,1]), int(m.sum())
def cos(a,b): return float(np.dot(a,b)/(np.linalg.norm(a)*np.linalg.norm(b)+1e-9))
asr=WhisperModel("tiny",device="cpu",compute_type="int8")
clf=EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb", run_opts={"device":"cpu"})
def emb(path):
    x,sr=sf.read(path)
    if x.ndim>1: x=x.mean(1)
    if sr!=16000: x=librosa.resample(x, orig_sr=sr, target_sr=16000)
    e=clf.encode_batch(torch.from_numpy(x).float().unsqueeze(0)).squeeze().detach().cpu().numpy()
    return e/(np.linalg.norm(e)+1e-9)
files={"source":"/tmp/m2_source.wav","target_boy":"/tmp/m2_target_boy.wav",
       "conv_tau0.1":"/tmp/m2_conv_tau0.1.wav","conv_tau0.3":"/tmp/m2_conv_tau0.3.wav","conv_tau0.6":"/tmp/m2_conv_tau0.6.wav"}
E={k:emb(v) for k,v in files.items()}
x0,s0=sf.read(files["source"]); f0src=f0_series(x0,s0)
print(f"{'file':14s} {'CER':>6s} {'dur':>6s} {'F0med':>6s} {'r_F0':>6s} {'cos_src':>8s} {'cos_tgt':>8s}")
for k,p in files.items():
    x,sr=sf.read(p)
    segs,_=asr.transcribe(p,language="ar",beam_size=1); h=" ".join(t.text for t in segs)
    c=cer(TEXT,h)
    f0=f0_series(x,sr); med=float(np.nanmedian(f0))
    r,n=contour_corr(f0src,f0)
    print(f"{k:14s} {c*100:5.1f}% {len(x)/sr:5.2f}s {med:6.0f} {r:6.2f} {cos(E[k],E['source']):8.3f} {cos(E[k],E['target_boy']):8.3f}")
print("\nbaseline src~tgt:", round(cos(E['source'],E['target_boy']),3))

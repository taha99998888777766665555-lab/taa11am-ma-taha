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
def f0s(x,sr,hop=0.02,win=0.04,ceil=800.0):
    fl=int(win*sr); hp=int(hop*sr); o=[]
    for i in range(0,len(x)-fl,hp):
        fr=x[i:i+fl]
        if np.sqrt(np.mean(fr**2))<0.015: o.append(np.nan); continue
        fr=fr-fr.mean(); ac=np.correlate(fr,fr,'full')[fl-1:]; lo,hi=int(sr/ceil),int(sr/60)
        if hi>=len(ac): o.append(np.nan); continue
        seg=ac[lo:hi]
        if seg.max()<=0.2*ac[0]: o.append(np.nan); continue
        o.append(sr/(lo+int(np.argmax(seg))))
    return np.array(o)
def sm(f):
    v=~np.isnan(f); idx=np.arange(len(f))
    return medfilt(np.interp(idx,idx[v],f[v]),5) if v.sum()>=10 else f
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
files={"src_am6":"/tmp/m3_src_am6.wav","boy_U1":"/downloads/V1-U1-f45f48b6.wav","boy_U4":"/downloads/V1-U4-15b613d0.wav",
       "conv_U1_t0.3":"/tmp/m4_conv_U1_tau0.3.wav","conv_U1_t0.6":"/tmp/m4_conv_U1_tau0.6.wav",
       "conv_U4_t0.3":"/tmp/m4_conv_U4_tau0.3.wav","conv_U4_t0.6":"/tmp/m4_conv_U4_tau0.6.wav"}
E={k:emb(v) for k,v in files.items()}
x0,s0=sf.read(files["src_am6"]); f0a=f0s(x0,s0)
print(f"{'file':13s} {'CER':>6s} {'F0':>5s} {'rF0':>5s} {'cos_src':>8s} {'cos_U1':>7s} {'cos_U4':>7s}")
for k,p in files.items():
    x,sr=sf.read(p); f0=f0s(x,sr)
    segs,_=asr.transcribe(p,language="ar",beam_size=1); h=" ".join(t.text for t in segs)
    c = cer(TEXT,h) if k.startswith(("src","conv")) else float('nan')
    print(f"{k:13s} {c*100:5.1f}% {np.nanmedian(f0):5.0f} {cc(f0a,f0):5.2f} {cos(E[k],E['src_am6']):8.3f} {cos(E[k],E['boy_U1']):7.3f} {cos(E[k],E['boy_U4']):7.3f}")

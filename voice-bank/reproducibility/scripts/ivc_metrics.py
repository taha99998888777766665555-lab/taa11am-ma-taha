import re, difflib, numpy as np, soundfile as sf, librosa, torch, warnings
warnings.filterwarnings("ignore")
from scipy.signal import medfilt
from faster_whisper import WhisperModel
from speechbrain.inference.speaker import EncoderClassifier
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h)
    d=sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal'); return d/max(len(r),1)
def f0(x,sr):
    f,_,_=librosa.pyin(x.astype(np.float32), fmin=60, fmax=450, sr=sr, frame_length=1024, hop_length=320)
    return f
def cc(a,b):
    n=min(len(a),len(b)); a,b=a[:n],b[:n]; m=~np.isnan(a)&~np.isnan(b)
    if m.sum()<20: return float('nan')
    return float(np.corrcoef(np.log(a[m]),np.log(b[m]))[0,1])
def cos(a,b): return float(np.dot(a,b)/(np.linalg.norm(a)*np.linalg.norm(b)+1e-9))
asr=WhisperModel("tiny",device="cpu",compute_type="int8")
clf=EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb", run_opts={"device":"cpu"})
def emb(p):
    x,sr=sf.read(p)
    if x.ndim>1: x=x.mean(1)
    if sr!=16000: x=librosa.resample(x,orig_sr=sr,target_sr=16000)
    e=clf.encode_batch(torch.from_numpy(x).float().unsqueeze(0)).squeeze().detach().cpu().numpy()
    return e/(np.linalg.norm(e)+1e-9)
def tr(p):
    segs,_=asr.transcribe(p,language="ar",beam_size=1); return " ".join(t.text for t in segs).strip()
src='/tmp/ivc_24k.wav'; tgt='/tmp/m2b_target.wav'
src_text=tr(src)
print("نص المصدر (ASR):", norm(src_text)[:90])
E={k:emb(v) for k,v in {"src":src,"tgt":tgt,"c1":"/tmp/ivc_conv_tau0.1.wav","c3":"/tmp/ivc_conv_tau0.3.wav","c6":"/tmp/ivc_conv_tau0.6.wav"}.items()}
x0,s0=sf.read(src); f0s=f0(x0,s0)
xt,st=sf.read(tgt)
print(f"src F0med={np.nanmedian(f0s):.0f} | tgt F0med={np.nanmedian(f0(xt,st)):.0f}")
for k,p in (("c1","/tmp/ivc_conv_tau0.1.wav"),("c3","/tmp/ivc_conv_tau0.3.wav"),("c6","/tmp/ivc_conv_tau0.6.wav")):
    x,sr=sf.read(p); h=tr(p); f=f0(x,sr)
    print(f"{k}: CER={cer(src_text,h)*100:5.1f}% F0={np.nanmedian(f):4.0f} rF0={cc(f0s,f):4.2f} cos_src={cos(E[k],E['src']):.3f} cos_tgt={cos(E[k],E['tgt']):.3f}")
print("baseline src~tgt:", round(cos(E['src'],E['tgt']),3))

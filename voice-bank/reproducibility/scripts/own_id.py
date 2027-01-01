import re,difflib,json,numpy as np,soundfile as sf,librosa,torch,warnings
warnings.filterwarnings("ignore")
from faster_whisper import WhisperModel
from speechbrain.inference.speaker import EncoderClassifier
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h)
    d=sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal'); return d/max(len(r),1)
asr=WhisperModel("tiny",device="cpu",compute_type="int8")
def tr(p):
    segs,_=asr.transcribe(p,language="ar",beam_size=1); return " ".join(s.text for s in segs).strip()
clf=EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb",run_opts={"device":"cpu"})
def emb(p):
    x,sr=sf.read(p)
    if x.ndim>1: x=x.mean(1)
    if sr!=16000: x=librosa.resample(x.astype(np.float32),orig_sr=sr,target_sr=16000)
    e=clf.encode_batch(torch.from_numpy(x).float().unsqueeze(0)).squeeze().detach().cpu().numpy()
    return e/(np.linalg.norm(e)+1e-9)
def cos(a,b): return float(np.dot(a,b)/(np.linalg.norm(a)*np.linalg.norm(b)+1e-9))
src='/tmp/own_24k.wav'; st=tr(src); open('/tmp/own_text2.txt','w').write(st)
refs={'faisal':'/tmp/id_boy_older_sm3.wav','maryam':'/tmp/id_girl_older_a000.wav','noor':'/tmp/id_girl_small_sf1_p2.wav','walad':'/tmp/id_boy_small_sm3_p3.wav'}
E={'src':emb(src)}
for k,v in refs.items(): E['t_'+k]=emb(v)
out={}
print("src words=%d chars=%d"%(len(norm(st).split()),len(norm(st).replace(' ',''))),flush=True)
for k in refs:
    p=f'/tmp/own_{k}_full.wav'; h=tr(p); E['c_'+k]=emb(p)
    out[k]=dict(cer=round(cer(st,h)*100,1),cos_src=round(cos(E['c_'+k],E['src']),3),cos_tgt=round(cos(E['c_'+k],E['t_'+k]),3),
                cos_src_tgt=round(cos(E['src'],E['t_'+k]),3),words=len(norm(h).split()))
    print(f"{k:7s} CER={out[k]['cer']:5.1f}% cos_src={out[k]['cos_src']:.3f} cos_tgt={out[k]['cos_tgt']:.3f} baseline={out[k]['cos_src_tgt']:.3f}",flush=True)
json.dump(out,open('/tmp/own_id.json','w'),indent=1)

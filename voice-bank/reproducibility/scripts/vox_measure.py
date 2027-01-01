import sys,re,difflib,json,numpy as np,soundfile as sf,librosa,warnings
warnings.filterwarnings("ignore")
from faster_whisper import WhisperModel
TEXT="أَحْسَنْتَ يَا بَطَلُ، هَيَّا نَتَعَلَّمُ مَعًا"
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h,autojunk=False)
    return sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal')/max(len(r),1)
asr=WhisperModel("base",device="cpu",compute_type="int8")
out={}
for p in sys.argv[1:]:
    x,sr=sf.read(p)
    if x.ndim>1: x=x.mean(1)
    f,_,_=librosa.pyin(x.astype(np.float32),fmin=80,fmax=600,sr=sr,frame_length=1024,hop_length=320)
    v=f[~np.isnan(f)]; st=12*np.log2(v/np.median(v))
    fl=int(0.02*sr); r=np.array([np.sqrt(np.mean(x[i:i+fl]**2)) for i in range(0,len(x)-fl,fl)])
    db=20*np.log10(r+1e-9); speech=float(np.mean(db>db.max()-25))
    segs,_=asr.transcribe(p,language="ar",beam_size=5,condition_on_previous_text=False)
    h=" ".join(s.text for s in segs).strip()
    d=dict(file=p.split('/')[-1],dur=round(len(x)/sr,2),f0=round(float(np.median(v))),p10=round(float(np.percentile(v,10))),p90=round(float(np.percentile(v,90))),
        spread=round(float(np.std(st)),2),jitter=round(float(np.median(np.abs(np.diff(st)))),3),voiced=round(float(np.mean(~np.isnan(f))),2),
        speech_ratio=round(speech,2),cer=round(cer(TEXT,h)*100,1),asr=norm(h))
    out[p]=d; print(json.dumps(d,ensure_ascii=False),flush=True)
json.dump(out,open('/tmp/vox_meas.json','w'),ensure_ascii=False,indent=1)

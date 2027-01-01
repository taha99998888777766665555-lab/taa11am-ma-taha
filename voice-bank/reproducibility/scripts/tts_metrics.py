import re,difflib,json,numpy as np,soundfile as sf,librosa,warnings
warnings.filterwarnings("ignore")
from faster_whisper import WhisperModel
TEXT=("هَيَّا نَتَعَلَّمُ حَرْفَ الْبَاءِ مَعًا. الْبَاءُ فِي بَيْتٍ وَبَابٍ وَبَطَّةٍ. أَحْسَنْتَ! اِخْتَرِ الصُّورَةَ الصَّحِيحَةَ.")
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h,autojunk=False)
    return sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal')/max(len(r),1)
def wer(r,h):
    r,h=norm(r).split(),norm(h).split(); sm=difflib.SequenceMatcher(None,r,h,autojunk=False)
    return sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal')/max(len(r),1)
asr=WhisperModel("base",device="cpu",compute_type="int8")
def tr(p):
    segs,_=asr.transcribe(p,language="ar",beam_size=5,condition_on_previous_text=False); return " ".join(s.text for s in segs).strip()
out={}
print("REF:",norm(TEXT),flush=True)
for n in ['faisal_sm3','faisal_am6','noor_sf1','noor_pf4']:
    p=f'/tmp/tts_{n}.wav'; x,sr=sf.read(p)
    f,_,_=librosa.pyin(x.astype(np.float32),fmin=60,fmax=500,sr=sr,frame_length=1024,hop_length=320)
    v=f[~np.isnan(f)]
    st=12*np.log2(v/np.median(v))
    fl=int(0.02*sr); r=np.array([np.sqrt(np.mean(x[i:i+fl]**2)) for i in range(0,len(x)-fl,fl)])
    db=20*np.log10(r+1e-9); speech=float(np.mean(db>db.max()-25))
    sil=0; run=0
    for b in (db>db.max()-25):
        if not b: run+=1
        else:
            if run*fl/sr>0.2: sil+=1
            run=0
    h=tr(p)
    out[n]=dict(f0=round(float(np.median(v))),p10=round(float(np.percentile(v,10))),p90=round(float(np.percentile(v,90))),
        spread_st=round(float(np.std(st)),2),jitter=round(float(np.median(np.abs(np.diff(st)))),3),
        voiced=round(float(np.mean(~np.isnan(f))),2),speech_ratio=round(speech,2),pauses=sil,
        wpm=round(len(norm(h).split())/(len(x)/sr)*60),cer=round(cer(TEXT,h)*100,1),wer=round(wer(TEXT,h)*100,1),asr=norm(h)[:80])
    print(n,{k:v for k,v in out[n].items()},flush=True)
json.dump(out,open('/tmp/tts_metrics.json','w'),indent=1)

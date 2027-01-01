import re,difflib,json
from faster_whisper import WhisperModel
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def dist(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h,autojunk=False)
    return sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal')
def wer(r,h):
    r,h=norm(r).split(),norm(h).split(); sm=difflib.SequenceMatcher(None,r,h,autojunk=False)
    return sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal')/max(len(r),1)
asr=WhisperModel("base",device="cpu",compute_type="int8")
def tr(p):
    segs,_=asr.transcribe(p,language="ar",beam_size=5,condition_on_previous_text=False); return " ".join(s.text for s in segs).strip()
st=tr('/tmp/own_24k.wav'); open('/tmp/own_text_final.txt','w').write(st)
R=norm(st); print("ref chars=%d words=%d"%(len(R.replace(' ','')),len(R.split())),flush=True)
out={}
for k in ['faisal','maryam','noor','walad']:
    h=tr(f'/tmp/own_{k}_full.wav'); H=norm(h)
    out[k]=dict(cer=round(dist(st,h)/max(len(R.replace(' ','')),1)*100,1),wer=round(wer(st,h)*100,1),hyp_words=len(H.split()))
    print(f"{k:7s} CER={out[k]['cer']:5.1f}% WER={out[k]['wer']:5.1f}% hyp_words={out[k]['hyp_words']}",flush=True)
json.dump(out,open('/tmp/own_cer5.json','w'),indent=1)

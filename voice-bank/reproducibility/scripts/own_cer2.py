import re,difflib,json,sys
from faster_whisper import WhisperModel
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h)
    d=sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal'); return d/max(len(r),1)
def ov(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h)
    return sum(i2-i1 for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag=='equal')/max(len(r),1)
m=sys.argv[1]; files=sys.argv[2:]
asr=WhisperModel(m,device="cpu",compute_type="int8")
for p in files:
    segs,_=asr.transcribe(p,language="ar",beam_size=1); t=" ".join(s.text for s in segs).strip()
    print(f"[{m}] {p.split('/')[-1]}: {norm(t)[:110]}",flush=True)

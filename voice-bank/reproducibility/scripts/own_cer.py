import re,difflib,json,sys
from faster_whisper import WhisperModel
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h)
    d=sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal'); return d/max(len(r),1)
asr=WhisperModel("tiny",device="cpu",compute_type="int8")
def tr(p):
    segs,_=asr.transcribe(p,language="ar",beam_size=1); return " ".join(s.text for s in segs).strip()
st=tr('/tmp/own_24k.wav'); open('/tmp/own_text2.txt','w').write(st)
out={}
print("src words=%d chars=%d"%(len(norm(st).split()),len(norm(st).replace(' ',''))),flush=True)
for k in ['faisal','maryam','noor','walad']:
    h=tr(f'/tmp/own_{k}_full.wav')
    out[k]=dict(cer=round(cer(st,h)*100,1),words=len(norm(h).split()))
    print(f"{k:7s} CER={out[k]['cer']:5.1f}% words_src={len(norm(st).split())} words_out={out[k]['words']}",flush=True)
json.dump(out,open('/tmp/own_cer.json','w'),indent=1)

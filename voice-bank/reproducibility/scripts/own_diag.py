import re,difflib,json,numpy as np,soundfile as sf
from faster_whisper import WhisperModel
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
x,sr=sf.read('/tmp/own_24k.wav'); sf.write('/tmp/seg_src.wav',x[:int(30*sr)],sr)
st=tr('/tmp/seg_src.wav'); print("SRC30:",norm(st),flush=True)
full=tr('/tmp/own_24k.wav'); print("FULL src chars=%d words=%d"%(len(norm(full).replace(' ','')),len(norm(full).split())),flush=True)
out={}
for k in ['faisal','maryam','noor','walad']:
    y,_=sf.read(f'/tmp/own_{k}_full.wav'); sf.write(f'/tmp/seg_{k}.wav',y[:int(30*sr)],sr)
    h=tr(f'/tmp/seg_{k}.wav')
    out[k]=dict(cer30=round(cer(st,h)*100,1),wer30=round(wer(st,h)*100,1))
    print(f"{k:7s} CER30={out[k]['cer30']:5.1f}% WER30={out[k]['wer30']:5.1f}% | {norm(h)[:95]}",flush=True)
json.dump(out,open('/tmp/own_diag.json','w'),indent=1)

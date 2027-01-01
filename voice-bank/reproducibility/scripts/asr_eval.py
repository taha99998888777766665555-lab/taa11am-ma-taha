import re, sys
from faster_whisper import WhisperModel
REF="مَرْحَبًا يَا أَصْدِقَاءُ! أَنَا فَارِس، وَأُحِبُّ الْمُغَامَرَاتِ كَثِيرًا."
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t)   # diacritics + tatweel
    t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'ى','ي',t); t=re.sub(r'ة','ه',t)
    return re.sub(r'\s+',' ',t).strip()
def cer(ref,hyp):
    r,h=norm(ref),norm(hyp)
    import difflib
    sm=difflib.SequenceMatcher(None,r,h)
    d=sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal')
    return d/max(len(r),1), r, h
m=WhisperModel("tiny", device="cpu", compute_type="int8")
files=["/tmp/ar/clartts_tashkeel.wav","/tmp/ov_F1_tau0.3.wav","/tmp/ov_M1_tau0.3.wav","/tmp/ov_emirati_tau0.3.wav"]
for f in files:
    segs,_=m.transcribe(f, language="ar", beam_size=1)
    hyp=" ".join(s.text for s in segs).strip()
    c,r,h=cer(REF,hyp)
    print(f"{f.split('/')[-1]:28s} CER={c*100:5.1f}%  hyp={h[:70]}")

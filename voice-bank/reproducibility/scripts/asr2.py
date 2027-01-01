import re, difflib
from faster_whisper import WhisperModel
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t)
    t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'ى','ي',t); t=re.sub(r'ة','ه',t)
    return re.sub(r'\s+',' ',t).strip()
def cer(ref,hyp):
    r,h=norm(ref),norm(hyp); sm=difflib.SequenceMatcher(None,r,h)
    d=sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal')
    return d/max(len(r),1)
REF="مَرْحَبًا يَا أَصْدِقَاءُ! أَنَا فَارِس، وَأُحِبُّ الْمُغَامَرَاتِ كَثِيرًا."
m=WhisperModel("tiny", device="cpu", compute_type="int8")
def tr(f):
    segs,_=m.transcribe(f, language="ar", beam_size=1); return " ".join(s.text for s in segs).strip()
for f in ["/tmp/nabra_tashkeel.wav","/tmp/nabra_plain.wav"]:
    h=tr(f); print(f"{f.split('/')[-1]:22s} CER={cer(REF,h)*100:5.1f}%  {norm(h)[:60]}")
print("--- minimal pairs (whisper tiny) ---")
for name in ["pair_kataba","pair_kutub","pair_madrasa","pair_mudarrisa"]:
    print(f"{name:16s} -> {norm(tr('/tmp/nabra_'+name+'.wav'))}")

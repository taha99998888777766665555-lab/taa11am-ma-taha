import re,difflib,json
from faster_whisper import WhisperModel
TEXT="هَيَّا نَتَعَلَّمُ حَرْفَ الْبَاءِ مَعًا. الْبَاءُ فِي بَيْتٍ وَبَابٍ وَبَطَّةٍ."
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h,autojunk=False)
    return sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal')/max(len(r),1)
asr=WhisperModel("base",device="cpu",compute_type="int8")
print("REF:",norm(TEXT))
for sp in (0,2,3):
    segs,_=asr.transcribe(f'/tmp/nip_s{sp}.wav',language="ar",beam_size=5,condition_on_previous_text=False)
    h=" ".join(s.text for s in segs).strip()
    print(f"speaker {sp}: CER={cer(TEXT,h)*100:.1f}% | {norm(h)[:80]}")

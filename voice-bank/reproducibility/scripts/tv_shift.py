import sys,re,difflib,json,numpy as np,soundfile as sf,librosa,warnings,time
warnings.filterwarnings("ignore")
sys.path.insert(0,'/tmp/tv')
import onnxruntime as ort
from tiny_voca import text as tvtext
sess=ort.InferenceSession('/tmp/tv/onnx/model.onnx', providers=['CPUExecutionProvider'])
TEXT=("هَيَّا نَتَعَلَّمُ حَرْفَ الْبَاءِ مَعًا. "
      "الْبَاءُ فِي بَيْتٍ وَبَابٍ وَبَطَّةٍ. "
      "أَحْسَنْتَ! اِخْتَرِ الصُّورَةَ الصَّحِيحَةَ.")
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h,autojunk=False)
    return sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal')/max(len(r),1)
from faster_whisper import WhisperModel
asr=WhisperModel("base",device="cpu",compute_type="int8")
def tr(p):
    segs,_=asr.transcribe(p,language="ar",beam_size=5,condition_on_previous_text=False); return " ".join(s.text for s in segs).strip()
def synth(voice,ps,pr=1.0):
    ph=tvtext.phonemize(TEXT)
    a,_=sess.run(None,{"tokens":np.array([ph.ids],dtype=np.int64),"stress":np.array([ph.stress],dtype=np.int64),
        "voice":np.array([voice],dtype=np.int64),"speed":np.array([1.0],dtype=np.float32),
        "pitch_shift":np.array([ps],dtype=np.float32),"pitch_range":np.array([pr],dtype=np.float32)})
    return a.squeeze().astype(np.float32)
for name,v,ps in [("faisal_sm3_p2",5,2.0),("faisal_sm3_p3",5,3.0),("noor_sf1_p2",4,2.0),("noor_sf1_p3",4,3.0)]:
    a=synth(v,ps); a=a/(np.max(np.abs(a))+1e-9)*0.9
    p=f'/tmp/tts_{name}.wav'; sf.write(p,a,24000)
    f,_,_=librosa.pyin(a,fmin=60,fmax=600,sr=24000,frame_length=1024,hop_length=320); vv=f[~np.isnan(f)]
    h=tr(p)
    print(f"{name}: dur={len(a)/24000:.2f}s F0={np.median(vv):.0f} p10={np.percentile(vv,10):.0f} p90={np.percentile(vv,90):.0f} spread={np.std(12*np.log2(vv/np.median(vv))):.2f} CER={cer(TEXT,h)*100:.1f}% | {norm(h)[:70]}",flush=True)

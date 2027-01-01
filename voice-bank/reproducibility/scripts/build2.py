import numpy as np,soundfile as sf,json,hashlib,re,difflib,warnings
warnings.filterwarnings("ignore")
SR=44100; SEG='/downloads/ivc_segments'; OUT='/downloads/numbers_out'
import os; os.makedirs(OUT,exist_ok=True)
TARGET=-20.0; MAXG=5.0; PEAK=-1.5
def L(n):
    x,_=sf.read(f'{SEG}/{n}.wav'); x=x.astype(np.float32)
    r=20*np.log10(np.sqrt(np.mean(x**2))+1e-9)
    g=float(np.clip(TARGET-r,-MAXG,MAXG)); x=x*(10**(g/20))
    pk=20*np.log10(np.max(np.abs(x))+1e-9)
    if pk>PEAK: x=x*(10**((PEAK-pk)/20))
    return x
def sil(ms): return np.zeros(int(ms/1000*SR),dtype=np.float32)
def join(parts,gaps):
    o=[parts[0]]
    for g,p in zip(gaps,parts[1:]): o+= [sil(g),p]
    return np.concatenate(o)
UNIT={1:'n_01',2:'n_02',3:'n_03',4:'n_04',5:'n_05',6:'n_06',7:'n_07',8:'n_08',9:'n_09'}
TEN={2:'d_20',3:'d_30',4:'d_40',5:'d_50',6:'d_60',7:'d_70',8:'d_80',9:'d_90'}
W={1:'واحد',2:'اثنان',3:'ثلاثة',4:'أربعة',5:'خمسة',6:'ستة',7:'سبعة',8:'ثمانية',9:'تسعة'}
TW={2:'عشرون',3:'ثلاثون',4:'أربعون',5:'خمسون',6:'ستون',7:'سبعون',8:'ثمانون',9:'تسعون'}
def text(n):
    if n%10==0: return TW[n//10]
    return f"{W[n%10]} و{TW[n//10]}"
idx={}
G=45
for n in range(21,100):
    if n%10==0: continue
    y=join([L(UNIT[n%10]),L(TEN[n//10])],[G])
    p=f'{OUT}/num_{n:03d}.wav'; sf.write(p,y,SR); idx[str(n)]=dict(text=text(n),file=p,parts=[UNIT[n%10],TEN[n//10]],gaps=[G])
def prob(name,seq,gaps,txt):
    y=join([L(s) for s in seq],gaps); p=f'{OUT}/{name}.wav'; sf.write(p,y,SR)
    idx[name]=dict(text=txt,file=p,parts=seq,gaps=gaps)
prob('prob_add_q',['n_05','op_zayed','n_01','op_yesawi','v_ma_alamad'],[150,150,190,230],'خمسة زائد واحد يساوي ما العدد')
prob('prob_add_full',['n_05','op_zayed','n_01','op_yesawi','n_06'],[150,150,190,150],'خمسة زائد واحد يساوي ستة')
prob('prob_sub_q',['n_07','op_naqes','n_06','op_yesawi','v_ma_alamad'],[150,150,190,230],'سبعة ناقص ستة يساوي ما العدد')
prob('prob_sub_full',['n_07','op_naqes','n_06','op_yesawi','n_01'],[150,150,190,150],'سبعة ناقص ستة يساوي واحد')
prob('prob3_q',['n_03','op_zayed','n_04','op_yesawi','v_ma_alamad'],[150,150,190,230],'ثلاثة زائد أربعة يساوي ما العدد')
prob('prob3_full',['n_03','op_zayed','n_04','op_yesawi','n_07'],[150,150,190,150],'ثلاثة زائد أربعة يساوي سبعة')
json.dump(idx,open(f'{OUT}/index.json','w'),ensure_ascii=False,indent=1)
print("built",len(idx))
# CER
from faster_whisper import WhisperModel
asr=WhisperModel("base",device="cpu",compute_type="int8")
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h,autojunk=False)
    return sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal')/max(len(r),1)
tests=[str(k) for k in (21,35,47,99,22,56,73,88,90,11,17)]+['prob_add_q','prob_add_full','prob_sub_q','prob_sub_full','prob3_q','prob3_full']
cerres={}
for k in tests:
    if k not in idx: continue
    segs,_=asr.transcribe(idx[k]['file'],language="ar",beam_size=5,condition_on_previous_text=False)
    h=" ".join(s.text for s in segs).strip()
    cerres[k]=dict(cer=round(cer(idx[k]['text'],h)*100,1),asr=norm(h),expect=idx[k]['text'])
    print(f"{k:12s} CER={cerres[k]['cer']:5.1f}%  expect={idx[k]['expect']:35s} heard={cerres[k]['asr']}")
json.dump(cerres,open('/tmp/cer_numbers.json','w'),ensure_ascii=False,indent=1)

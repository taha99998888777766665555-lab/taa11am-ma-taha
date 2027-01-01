import glob,json,os,re,difflib,numpy as np,soundfile as sf,warnings
warnings.filterwarnings("ignore")
from faster_whisper import WhisperModel
idx=json.load(open('/downloads/numbers_out/index.json'))
SEG='/downloads/ivc_segments'
D={n:len(sf.read(f'{SEG}/{n}.wav')[0]) for n in set(p for v in idx.values() for p in v['parts'])}
asr=WhisperModel("base",device="cpu",compute_type="int8")
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t)
    t=t.replace('ة','').replace('ه','')   # neutralize the known ta-marbuta artifact
    return re.sub(r'\s+',' ',t).strip()
def cer(r,h):
    r,h=norm(r),norm(h); sm=difflib.SequenceMatcher(None,r,h,autojunk=False)
    return sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal')/max(len(r),1)
rows=[]
for n in range(21,100):
    if n%10==0: continue
    k=str(n); info=idx[k]; p=info['file']
    y,sr=sf.read(p); y=y.astype(np.float32)
    rms=20*np.log10(np.sqrt(np.mean(y**2))+1e-9); pk=20*np.log10(np.max(np.abs(y))+1e-9)
    clip=int(np.sum(np.abs(y)>=0.999))
    # seam position & click
    pos=D[info['parts'][0]]+int(info['gaps'][0]/1000*sr)
    d=np.abs(np.diff(y)); base=float(np.percentile(d,99.9))
    click=float(max(d[max(0,pos-3):pos+3].max(), d[max(0,pos+info['gaps'][0]*44-3):pos+info['gaps'][0]*44+3].max())/base)
    segs,_=asr.transcribe(p,language="ar",beam_size=5,condition_on_previous_text=False)
    h=" ".join(s.text for s in segs).strip()
    rows.append(dict(n=n,dur=round(len(y)/sr,2),rms=round(float(rms),1),peak=round(float(pk),1),clip=clip,click=round(click,2),
                     cer=round(cer(info['text'],h)*100,1),expect=info['text'],heard=norm(h)))
json.dump(rows,open('/tmp/inspect72.json','w'),ensure_ascii=False,indent=1)
bad=[r for r in rows if r['cer']>10 or r['peak']<-6 or r['clip']>0 or r['click']>1.5 or r['dur']<1.4]
print("total",len(rows),"flagged",len(bad))
print("durations: min %.2f med %.2f max %.2f"%(min(r['dur'] for r in rows),np.median([r['dur'] for r in rows]),max(r['dur'] for r in rows)))
print("CER: med %.1f%% ; >10%%: %d ; >20%%: %d"%(np.median([r['cer'] for r in rows]),sum(1 for r in rows if r['cer']>10),sum(1 for r in rows if r['cer']>20)))
print("clicks>1.5:",[r['n'] for r in rows if r['click']>1.5],"| clips:",[r['n'] for r in rows if r['clip']>0],"| peak<-6:",[r['n'] for r in rows if r['peak']<-6])
print("--- flagged")
for r in bad: print(f"{r['n']:3d} cer={r['cer']:5.1f}% dur={r['dur']:4.2f} peak={r['peak']:5.1f} click={r['click']:.2f} | {r['expect']} -> {r['heard']}")

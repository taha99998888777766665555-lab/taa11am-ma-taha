import json,numpy as np,soundfile as sf,librosa,warnings,re,difflib
warnings.filterwarnings("ignore")
from faster_whisper import WhisperModel
SR=44100; SEG='/downloads/ivc_segments'; BUILD='/downloads/numbers_build_v2'
idx=json.load(open(f'{BUILD}/index.json'))
D={n:len(sf.read(f'{SEG}/{n}.wav')[0]) for n in set(p for v in idx.values() for p in v['parts'])}
base=WhisperModel("base",device="cpu",compute_type="int8"); small=WhisperModel("small",device="cpu",compute_type="int8")
def asr(m,p):
    segs,info=m.transcribe(p,language="ar",beam_size=5,condition_on_previous_text=False)
    segs=list(segs); txt=" ".join(s.text for s in segs).strip()
    lp=float(np.mean([s.avg_logprob for s in segs])) if segs else -99
    ns=float(np.mean([s.no_speech_prob for s in segs])) if segs else 1
    return txt,lp,ns
def spec(y):
    S=np.abs(librosa.stft(y.astype(np.float32),n_fft=1024,hop_length=256))
    f=librosa.fft_frequencies(sr=SR,n_fft=1024)
    hi=S[(f>2000)&(f<8000)].mean(); lo=S[(f<2000)].mean()
    return float(hi/(lo+1e-9)), S
targets=[55,66,69,76,92,95,96,97]
res={}
for n in targets:
    k=str(n); info=idx[k]; p=f'{BUILD}/num_{n:03d}.wav'
    y,sr=sf.read(p); y=y.astype(np.float32)
    a=D[info['parts'][0]]; g=int(info['gaps'][0]/1000*sr)
    p1=y[:a]; p2=y[a+g:a+g+D[info['parts'][1]]]
    r1=20*np.log10(np.sqrt(np.mean(p1**2))+1e-9); r2=20*np.log10(np.sqrt(np.mean(p2**2))+1e-9)
    # tail energy of part2 (is the final consonant there?) and onset energy
    tail=20*np.log10(np.sqrt(np.mean(p2[-int(0.05*sr):]**2))+1e-9)
    hf1,S=spec(p1); hf2,_=spec(p2)
    tb,lpb,nsb=asr(base,p); ts,lps,nss=asr(small,p)
    res[n]=dict(dur=round(len(y)/sr,2),r1=round(r1,1),r2=round(r2,1),tail=round(tail,1),hf1=round(hf1,3),hf2=round(hf2,3),
        base=(tb,lpb,nsb),small=(ts,lps,nss),parts=info['parts'])
    print(f"{n}: dur={res[n]['dur']:.2f} p1={r1:.1f} p2={r2:.1f} tail={tail:.1f} hf1={hf1:.3f} hf2={hf2:.3f}")
    print(f"    base lp={lpb:+.2f} ns={nsb:.2f} -> {tb}")
    print(f"    small lp={lps:+.2f} ns={nss:.2f} -> {ts}",flush=True)
json.dump(res,open('/tmp/verify8.json','w'),ensure_ascii=False,indent=1)

import sys, time, numpy as np, soundfile as sf, torch, re, resource
sys.path.insert(0,'/tmp/OpenVoice')
from openvoice.api import ToneColorConverter
ck='/tmp/OpenVoice/ckpt/converter'
tcc=ToneColorConverter(f'{ck}/config.json', device='cpu'); tcc.watermark_model=None
tcc.load_ckpt(f'{ck}/checkpoint.pth')

def f0(x,sr):
    fl=int(0.04*sr); hop=int(0.02*sr); vals=[]
    for i in range(0,len(x)-fl,hop):
        fr=x[i:i+fl]
        if np.sqrt(np.mean(fr**2))<0.02: continue
        fr=fr-fr.mean(); ac=np.correlate(fr,fr,'full')[fl-1:]
        lo,hi=int(sr/400),int(sr/60)
        if hi>=len(ac): continue
        seg=ac[lo:hi]
        if seg.max()<=0: continue
        vals.append(sr/(lo+int(np.argmax(seg))))
    return float(np.median(vals)) if vals else 0.0

src='/tmp/ar/clartts_tashkeel.wav'
targets={'F1':'/tmp/ar/st_F1_tashkeel.wav','M1':'/tmp/ar/st_M1_tashkeel.wav','emirati':'/tmp/ar/emirati_tashkeel.wav'}
x,sr=sf.read(src); print(f"source clartts: {len(x)/sr:.2f}s F0={f0(x,sr):.0f}Hz")
for name,p in targets.items():
    y,s2=sf.read(p); print(f"target {name}: {len(y)/s2:.2f}s F0={f0(y,s2):.0f}Hz")
for name,p in targets.items():
    src_se=tcc.extract_se([src]); tgt_se=tcc.extract_se([p])
    for tau in (0.1,0.3,0.6):
        out=f'/tmp/ov_{name}_tau{tau}.wav'
        t0=time.time(); tcc.convert(src, src_se, tgt_se, output_path=out, tau=tau); dt=time.time()-t0
        z,sr3=sf.read(out)
        print(f"  {name} tau={tau}: gen={dt:.2f}s dur={len(z)/sr3:.2f}s F0={f0(z,sr3):.0f}Hz RTF={dt/(len(z)/sr3):.2f}")
print("peak RSS MB", resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024)

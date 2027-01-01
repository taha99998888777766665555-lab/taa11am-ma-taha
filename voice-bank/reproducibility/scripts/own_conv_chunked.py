import sys, os, time, numpy as np, soundfile as sf
sys.path.insert(0,'/tmp/OpenVoice')
from openvoice.api import ToneColorConverter
tgt=sys.argv[1]; prefix=sys.argv[2]; tau=float(sys.argv[3]); lo=int(sys.argv[4]); hi=int(sys.argv[5])
src='/tmp/own_24k.wav'; sr=24000
x,_=sf.read(src)
# chunk boundaries at low-energy points, ~14s target
fl=int(0.02*sr); rms=np.array([np.sqrt(np.mean(x[i:i+fl]**2)) for i in range(0,len(x)-fl,fl)])
edges=[0]; target=int(14*sr); last=0
while last+target < len(x):
    a=last+int(9*sr); b=min(last+int(19*sr),len(x))
    i0=a//fl; i1=b//fl
    j=i0+int(np.argmin(rms[i0:i1]))
    cut=j*fl; edges.append(cut); last=cut
edges.append(len(x))
chunks=[(edges[i],edges[i+1]) for i in range(len(edges)-1)]
print(f"chunks={len(chunks)} durs={[round((b-a)/sr,1) for a,b in chunks]}")
ck='/tmp/OpenVoice/ckpt/converter'
tcc=ToneColorConverter(f'{ck}/config.json', device='cpu'); tcc.watermark_model=None
tcc.load_ckpt(f'{ck}/checkpoint.pth')
se_t=tcc.extract_se([tgt])
sel=chunks[lo:hi]
se_s=tcc.extract_se(['/tmp/chunkref.wav'] if os.path.exists('/tmp/chunkref.wav') else [src])
for k,(a,b) in enumerate(sel, start=lo):
    tmp=f'/tmp/_c{k}.wav'; sf.write(tmp, x[a:b], sr)
    o=f'/tmp/{prefix}_{k:02d}.wav'
    t0=time.time(); tcc.convert(tmp, se_s, se_t, output_path=o, tau=tau); dt=time.time()-t0
    print(f"chunk{k} {a/sr:.1f}-{b/sr:.1f}s gen={dt:.1f}s RTF={dt/((b-a)/sr):.2f}", flush=True)
    os.remove(tmp)

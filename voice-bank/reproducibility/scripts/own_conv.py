import sys, time, numpy as np, soundfile as sf
sys.path.insert(0,'/tmp/OpenVoice')
from openvoice.api import ToneColorConverter
tgt,out=sys.argv[1],sys.argv[2]; tau=float(sys.argv[3]) if len(sys.argv)>3 else 0.3
src='/tmp/own_24k.wav'
ck='/tmp/OpenVoice/ckpt/converter'
tcc=ToneColorConverter(f'{ck}/config.json', device='cpu'); tcc.watermark_model=None
tcc.load_ckpt(f'{ck}/checkpoint.pth')
se_s=tcc.extract_se([src]); se_t=tcc.extract_se([tgt])
t0=time.time(); tcc.convert(src, se_s, se_t, output_path=out, tau=tau); dt=time.time()-t0
x,sr=sf.read(out); y,s2=sf.read(src)
print(f"{out} tgt={tgt.split('/')[-1]} tau={tau} src={len(y)/s2:.2f}s out={len(x)/sr:.2f}s gen={dt:.1f}s RTF={dt/(len(y)/s2):.2f}")

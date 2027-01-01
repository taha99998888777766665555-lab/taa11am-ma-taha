import sys, time, numpy as np, soundfile as sf
sys.path.insert(0,'/tmp/OpenVoice')
from openvoice.api import ToneColorConverter
ck='/tmp/OpenVoice/ckpt/converter'
tcc=ToneColorConverter(f'{ck}/config.json', device='cpu'); tcc.watermark_model=None
tcc.load_ckpt(f'{ck}/checkpoint.pth')
src='/tmp/m2_source.wav'; tgt='/tmp/m2_target_boy.wav'
src_se=tcc.extract_se([src]); tgt_se=tcc.extract_se([tgt])
for tau in (0.1,0.3,0.6):
    out=f'/tmp/m2_conv_tau{tau}.wav'
    t0=time.time(); tcc.convert(src, src_se, tgt_se, output_path=out, tau=tau); dt=time.time()-t0
    y,sr=sf.read(out); x,s0=sf.read(src)
    print(f"tau={tau}: gen={dt:.2f}s dur_src={len(x)/s0:.2f}s dur_out={len(y)/sr:.2f}s dev={abs(len(y)/sr-len(x)/s0)/(len(x)/s0)*100:.2f}%")

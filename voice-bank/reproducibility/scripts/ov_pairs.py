import sys, time, numpy as np, soundfile as sf
sys.path.insert(0,'/tmp/OpenVoice')
from openvoice.api import ToneColorConverter
ck='/tmp/OpenVoice/ckpt/converter'
tcc=ToneColorConverter(f'{ck}/config.json', device='cpu'); tcc.watermark_model=None
tcc.load_ckpt(f'{ck}/checkpoint.pth')
tgt_se=tcc.extract_se(['/tmp/ar/st_F1_tashkeel.wav'])
for name in ['madrasa','mudarrisa']:
    src=f'/tmp/nabra_pair_{name}.wav'
    src_se=tcc.extract_se([src])
    out=f'/tmp/ov_pair_{name}.wav'
    t0=time.time(); tcc.convert(src, src_se, tgt_se, output_path=out, tau=0.3); dt=time.time()-t0
    x,sr=sf.read(out); y,s2=sf.read(src)
    print(f"{name:11s} src={len(y)/s2:.2f}s -> out={len(x)/sr:.2f}s gen={dt:.2f}s")

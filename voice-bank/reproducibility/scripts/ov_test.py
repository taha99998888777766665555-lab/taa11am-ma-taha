import sys, time, numpy as np, soundfile as sf, torch
sys.path.insert(0,'/tmp/OpenVoice')
t0=time.time()
from openvoice.api import ToneColorConverter
print("import ok", round(time.time()-t0,1), flush=True)
ck='/tmp/OpenVoice/ckpt/converter'
tcc=ToneColorConverter(f'{ck}/config.json', device='cpu')
tcc.watermark_model=None
tcc.load_ckpt(f'{ck}/checkpoint.pth')
print("model loaded", round(time.time()-t0,1), flush=True)
src='/tmp/ar/clartts_tashkeel.wav'; tgt='/tmp/ar/st_F1_tashkeel.wav'
t1=time.time(); src_se=tcc.extract_se([src]); tgt_se=tcc.extract_se([tgt]); print("se ok", round(time.time()-t1,1), flush=True)
t2=time.time()
tcc.convert(src, src_se, tgt_se, output_path='/tmp/ov_clartts_to_F1.wav', tau=0.3)
print("convert", round(time.time()-t2,1), "s", flush=True)
for f in ['/tmp/ar/clartts_tashkeel.wav','/tmp/ov_clartts_to_F1.wav']:
    x,sr=sf.read(f); print(f, f"{len(x)/sr:.2f}s @ {sr}")
print("peak RSS MB", __import__('resource').getrusage(__import__('resource').RUSAGE_SELF).ru_maxrss/1024)

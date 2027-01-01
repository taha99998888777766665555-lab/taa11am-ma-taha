import sys, os, time, resource
sys.path.insert(0,'/tmp/MeanVC2/runtime')
import torch, numpy as np
import run_rt as R
from resemblyzer import VoiceEncoder, preprocess_wav
enc = VoiceEncoder("cpu")
def fake_init(path, device, wavlm_config=None): return None
def emb_from_wav(model, wav, device="cpu"):
    w = preprocess_wav(wav)
    e = enc.embed_utterance(w)          # 256-dim, MIT (resemblyzer)
    return torch.from_numpy(e).float().unsqueeze(0)
R.init_speaker_model = fake_init
R.extract_embedding = emb_from_wav
t0=time.time()
vc = R.VCRunner(target_wav='/tmp/ar/st_F1_tashkeel.wav', device='cpu', model='120ms')
print(f"[Init] {time.time()-t0:.1f}s peakRSS={resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024:.0f}MB", flush=True)
for src,out in [('/tmp/ar/clartts_tashkeel.wav','/tmp/mvr_short.wav'),('/tmp/ar/clartts_long.wav','/tmp/mvr_long.wav')]:
    t1=time.time(); vc.process_file(src,out,seed=42); dt=time.time()-t1
    import soundfile as sf; y,sr=sf.read(out)
    print(f"[Run] {os.path.basename(src)} gen={dt:.2f}s dur={len(y)/sr:.2f}s RTF={dt/(len(y)/sr):.2f}", flush=True)

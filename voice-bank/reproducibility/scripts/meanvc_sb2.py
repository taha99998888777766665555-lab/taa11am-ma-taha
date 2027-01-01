import sys, os, time, resource
sys.path.insert(0,'/tmp/MeanVC2/runtime')
import torch, numpy as np, soundfile as sf, librosa
import run_rt as R
from speechbrain.inference.speaker import EncoderClassifier
clf = EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb", run_opts={"device":"cpu"})
def fake_init(path, device, wavlm_config=None): return None
def emb(model, wav, device="cpu"):
    x, sr = sf.read(wav)
    if x.ndim > 1: x = x.mean(1)
    if sr != 16000: x = librosa.resample(x, orig_sr=sr, target_sr=16000)
    e = clf.encode_batch(torch.from_numpy(x).float().unsqueeze(0)).squeeze().detach().cpu().float()
    e = e / (e.norm() + 1e-9)
    v = torch.zeros(256); v[:192] = e * 10.0     # unit-norm scaled, zero-padded
    return v.unsqueeze(0)
R.init_speaker_model = fake_init
R.extract_embedding = emb
t0=time.time(); vc = R.VCRunner(target_wav='/tmp/ar/st_F1_tashkeel.wav', device='cpu', model='120ms')
print(f"[Init] {time.time()-t0:.1f}s rss={resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024:.0f}MB", flush=True)
for src,out in [('/tmp/ar/clartts_tashkeel.wav','/tmp/mvsb_short.wav'),('/tmp/ar/clartts_long.wav','/tmp/mvsb_long.wav')]:
    t1=time.time(); vc.process_file(src,out,seed=42); dt=time.time()-t1
    y,sr=sf.read(out); print(f"[Run] {os.path.basename(src)} gen={dt:.2f}s dur={len(y)/sr:.2f}s RTF={dt/(len(y)/sr):.2f}", flush=True)

import sys, os, time, resource
sys.path.insert(0, '/tmp/MeanVC2/runtime')
import torch, numpy as np
import run_rt as R

# Speaker encoder unavailable (1.3GB Drive-only ECAPA + 1.2GB WavLM-Large whose
# upstream URL 404s). Substitute a deterministic 256-d vector so the ASR->DiT->Vocos
# core can be timed on CPU. Identity is NOT evaluated in this run.
def fake_init(path, device, wavlm_config=None):
    print("[patch] speaker model skipped"); return None
def fake_emb(model, wav, device="cpu"):
    g = torch.Generator().manual_seed(7)
    return torch.randn(1, 256, generator=g)
R.init_speaker_model = fake_init
R.extract_embedding = fake_emb

t0 = time.time()
vc = R.VCRunner(target_wav='/tmp/ar/st_F1_tashkeel.wav', device='cpu', model='120ms')
print(f"[Init] total load {time.time()-t0:.1f}s  peakRSS={resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024:.0f}MB", flush=True)
for src, out in [('/tmp/ar/clartts_tashkeel.wav','/tmp/mv_short.wav'), ('/tmp/ar/clartts_long.wav','/tmp/mv_long.wav')]:
    t1=time.time(); vc.process_file(src, out, seed=42); dt=time.time()-t1
    import soundfile as sf
    y,sr=sf.read(out); print(f"[Run] {os.path.basename(src)}: gen={dt:.2f}s out={len(y)/sr:.2f}s RTF={dt/(len(y)/sr):.2f}", flush=True)
print("peak RSS MB", resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024)

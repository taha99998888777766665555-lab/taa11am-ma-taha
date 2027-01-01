import time, numpy as np, torch, soundfile as sf, sys, resource
sys.path.insert(0,'/tmp')
from huggingface_hub import hf_hub_download, list_repo_files
from arabic_g2p import ArabicG2P, EXTRA_SYMBOLS, clean_phonemes, normalize_text
from kokoro import KModel, KPipeline
from kokoro import pipeline as kpipeline_mod
REPO_ID="oddadmix/Nabra-82M-v0.1"
files=list_repo_files(REPO_ID)
model_file=next(f for f in files if f.endswith(".pth")); voice_file=next(f for f in files if f.endswith(".pt"))
config=hf_hub_download(REPO_ID,"config.json"); model_path=hf_hub_download(REPO_ID,model_file); voice_path=hf_hub_download(REPO_ID,voice_file)
t0=time.time()
kmodel=KModel(repo_id=REPO_ID, config=config, model=model_path, disable_complex=True).eval()
kmodel.vocab.update(EXTRA_SYMBOLS)
kpipeline_mod.LANG_CODES.setdefault("ar","ar")
pipeline=KPipeline(lang_code="ar", repo_id=REPO_ID, model=kmodel)
_orig=pipeline.g2p
pipeline.g2p=lambda t:(clean_phonemes(_orig(t)[0]), _orig(t)[1])
voice=torch.load(voice_path, map_location="cpu", weights_only=True)
print(f"loaded in {time.time()-t0:.1f}s", flush=True)
g2p=ArabicG2P(diacritize=False)
cases={
 "tashkeel":"مَرْحَبًا يَا أَصْدِقَاءُ! أَنَا فَارِس، وَأُحِبُّ الْمُغَامَرَاتِ كَثِيرًا.",
 "plain":"مرحبا يا أصدقاء! أنا فارس، وأحب المغامرات كثيرا.",
 "pair_kataba":"كَتَبَ",
 "pair_kutub":"كُتُب",
 "pair_madrasa":"مَدْرَسَة",
 "pair_mudarrisa":"مُدَرِّسَة",
}
for name,txt in cases.items():
    t1=time.time()
    tn,_=normalize_text(txt)
    audios=[a for _,_,a in pipeline(tn, voice=voice, speed=1.0)]
    wav=np.concatenate([a.detach().cpu().numpy() for a in audios]).astype(np.float32)
    dt=time.time()-t1
    out=f"/tmp/nabra_{name}.wav"; sf.write(out, wav, 24000)
    print(f"{name:14s} audio={len(wav)/24000:5.2f}s gen={dt:5.2f}s RTF={dt/(len(wav)/24000):5.2f}", flush=True)
print("peak RSS MB", resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024)

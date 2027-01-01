import sys, time, json, numpy as np, soundfile as sf
sys.path.insert(0,'/tmp/tv')
import onnxruntime as ort
from tiny_voca import text as tvtext
t0=time.time()
ph = tvtext.phonemize("مَرْحَبًا يَا أَصْدِقَاءُ! أَنَا فَارِس، وَأُحِبُّ الْمُغَامَرَاتِ كَثِيرًا.")
print("phonemize", round(time.time()-t0,1),"s  n_tokens", len(ph.ids), flush=True)
print("symbols:", " ".join(ph.symbols)[:160], flush=True)
meta=json.load(open('/tmp/tv/onnx/model.json'))
sess=ort.InferenceSession('/tmp/tv/onnx/model.onnx', providers=['CPUExecutionProvider'])
def synth(text, voice, speed=1.0, pitch_shift=0.0, pitch_range=1.0):
    ph=tvtext.phonemize(text)
    tokens=np.array([ph.ids], dtype=np.int64)
    stress=np.array([ph.stress], dtype=np.float32)
    outs=sess.run(None, {
      "tokens": tokens, "stress": stress,
      "voice": np.array([voice], dtype=np.int64),
      "speed": np.array([speed], dtype=np.float32),
      "pitch_shift": np.array([pitch_shift], dtype=np.float32),
      "pitch_range": np.array([pitch_range], dtype=np.float32)})
    return outs
t1=time.time(); outs=synth("مَرْحَبًا يَا أَصْدِقَاءُ! أَنَا فَارِس، وَأُحِبُّ الْمُغَامَرَاتِ كَثِيرًا.", 0); dt=time.time()-t1
print("onnx outputs:", [ (o.shape, o.dtype) for o in outs ], "gen", round(dt,2), flush=True)
audio=outs[0].squeeze()
print("audio len", audio.shape, "sr 24000 ->", len(audio)/24000, "s RTF", round(dt/(len(audio)/24000),3), flush=True)
sf.write('/tmp/tv_sf1_test.wav', audio.astype(np.float32), 24000)

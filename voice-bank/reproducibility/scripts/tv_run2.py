import sys, json, time, numpy as np, soundfile as sf
sys.path.insert(0,'/tmp/tv')
import onnxruntime as ort
from tiny_voca import text as tvtext
sess=ort.InferenceSession('/tmp/tv/onnx/model.onnx', providers=['CPUExecutionProvider'])
meta=json.load(open('/tmp/tv/onnx/model.json'))
def synth(text, voice=0, speed=1.0, pshift=0.0, prange=1.0):
    ph=tvtext.phonemize(text)
    t=time.time()
    a,d=sess.run(None,{"tokens":np.array([ph.ids],dtype=np.int64),
                       "stress":np.array([ph.stress],dtype=np.int64),
                       "voice":np.array([voice],dtype=np.int64),
                       "speed":np.array([speed],dtype=np.float32),
                       "pitch_shift":np.array([pshift],dtype=np.float32),
                       "pitch_range":np.array([prange],dtype=np.float32)})
    return a.squeeze(), time.time()-t
SENT="مَرْحَبًا يَا أَصْدِقَاءُ! أَنَا فَارِس، وَأُحِبُّ الْمُغَامَرَاتِ كَثِيرًا."
for v,name in [(0,'a000'),(4,'sf1'),(5,'sm3')]:
    a,dt=synth(SENT,v)
    dur=len(a)/24000
    print(f"{name}: audio={dur:.2f}s gen={dt:.3f}s RTF={dt/dur:.3f}", flush=True)
    sf.write(f'/tmp/tv_{name}.wav', a.astype(np.float32), 24000)
# pitch control test on the story female voice
for ps in (-4.0, 0.0, 4.0):
    a,dt=synth(SENT,4,pshift=ps)
    sf.write(f'/tmp/tv_sf1_pitch{int(ps)}.wav', a.astype(np.float32), 24000)
    print(f"sf1 pitch_shift={ps}: dur={len(a)/24000:.2f}s gen={dt:.3f}s", flush=True)

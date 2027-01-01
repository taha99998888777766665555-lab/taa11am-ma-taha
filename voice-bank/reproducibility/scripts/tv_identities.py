import sys, json, time, numpy as np, soundfile as sf
sys.path.insert(0,'/tmp/tv')
import onnxruntime as ort
from tiny_voca import text as tvtext
sess=ort.InferenceSession('/tmp/tv/onnx/model.onnx', providers=['CPUExecutionProvider'])
def synth(text, voice, speed=1.0, pshift=0.0, prange=1.0):
    ph=tvtext.phonemize(text)
    a,d=sess.run(None,{"tokens":np.array([ph.ids],dtype=np.int64),
                       "stress":np.array([ph.stress],dtype=np.int64),
                       "voice":np.array([voice],dtype=np.int64),
                       "speed":np.array([speed],dtype=np.float32),
                       "pitch_shift":np.array([pshift],dtype=np.float32),
                       "pitch_range":np.array([prange],dtype=np.float32)})
    return a.squeeze()
LINE="مَرْحَبًا! أَنَا صَدِيقُكَ الْجَدِيدُ، هَلْ نَلْعَبُ مَعًا فِي الْحَدِيقَةِ بَعْدَ الْمَدْرَسَةِ؟"
jobs=[("girl_small_sf1_p2",4,2.0),("girl_older_a000",0,0.0),("boy_small_sm3_p3",5,3.0),("boy_older_sm3",5,0.0)]
for name,v,ps in jobs:
    t=time.time(); a=synth(LINE,v,pshift=ps); dt=time.time()-t
    sf.write(f"/tmp/id_{name}.wav", a.astype(np.float32), 24000)
    print(f"{name}: dur={len(a)/24000:.2f}s gen={dt:.3f}s", flush=True)

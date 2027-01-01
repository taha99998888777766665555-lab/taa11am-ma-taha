import sys, json, time, numpy as np, soundfile as sf
sys.path.insert(0,'/tmp/tv')
import onnxruntime as ort
from tiny_voca import text as tvtext
sess=ort.InferenceSession('/tmp/tv/onnx/model.onnx', providers=['CPUExecutionProvider'])
V=["a000","am6","nf2","nm2","sf1","sm3","pf4","pm2"]
LINE="هَيَّا بِنَا نَلْعَبُ! اِنْظُرْ إِلَى الطَّائِرَةِ فِي السَّمَاءِ."
def f0(x,sr):
    fl=int(0.04*sr); hop=int(0.02*sr); v=[]
    for i in range(0,len(x)-fl,hop):
        fr=x[i:i+fl]
        if np.sqrt(np.mean(fr**2))<0.02: continue
        fr=fr-fr.mean(); ac=np.correlate(fr,fr,'full')[fl-1:]; lo,hi=int(sr/400),int(sr/60)
        if hi>=len(ac): continue
        seg=ac[lo:hi]
        if seg.max()<=0: continue
        v.append(sr/(lo+int(np.argmax(seg))))
    return float(np.median(v)) if v else 0
def synth(text, voice, speed=1.0, ps=0.0):
    ph=tvtext.phonemize(text)
    a,_=sess.run(None,{"tokens":np.array([ph.ids],dtype=np.int64),"stress":np.array([ph.stress],dtype=np.int64),
        "voice":np.array([voice],dtype=np.int64),"speed":np.array([speed],dtype=np.float32),
        "pitch_shift":np.array([ps],dtype=np.float32),"pitch_range":np.array([1.0],dtype=np.float32)})
    return a.squeeze()
for i,v in enumerate(V):
    t=time.time(); a=synth(LINE,i); dt=time.time()-t
    print(f"{v}: dur={len(a)/24000:.2f}s gen={dt:.3f}s RTF={dt/(len(a)/24000):.3f} F0={f0(a,24000):.0f}Hz")
# speed control on story female
for sp in (0.8,1.0,1.2):
    a=synth(LINE,4,speed=sp); print(f"sf1 speed={sp}: dur={len(a)/24000:.2f}s F0={f0(a,24000):.0f}Hz")

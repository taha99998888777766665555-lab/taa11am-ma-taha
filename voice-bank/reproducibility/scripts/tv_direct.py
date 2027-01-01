import sys, time, json, numpy as np, soundfile as sf
sys.path.insert(0,'/tmp/tv')
import onnxruntime as ort
from tiny_voca import text as tvtext
sess=ort.InferenceSession('/tmp/tv/onnx/model.onnx', providers=['CPUExecutionProvider'])
V=["a000","am6","nf2","nm2","sf1","sm3","pf4","pm2"]
TEXT=("هَيَّا نَتَعَلَّمُ حَرْفَ الْبَاءِ مَعًا. "
      "الْبَاءُ فِي بَيْتٍ وَبَابٍ وَبَطَّةٍ. "
      "أَحْسَنْتَ! اِخْتَرِ الصُّورَةَ الصَّحِيحَةَ.")
def synth(text, voice, speed=1.0, pshift=0.0, prange=1.0):
    ph=tvtext.phonemize(text)
    a,_=sess.run(None,{"tokens":np.array([ph.ids],dtype=np.int64),"stress":np.array([ph.stress],dtype=np.int64),
        "voice":np.array([voice],dtype=np.int64),"speed":np.array([speed],dtype=np.float32),
        "pitch_shift":np.array([pshift],dtype=np.float32),"pitch_range":np.array([prange],dtype=np.float32)})
    return a.squeeze().astype(np.float32)
jobs=[("faisal_sm3",5,1.0,0.0,1.0),("faisal_am6",1,1.0,0.0,1.0),("noor_sf1",4,1.0,0.0,1.0),("noor_pf4",6,1.0,0.0,1.0)]
info={}
for name,v,sp,ps,pr in jobs:
    t=time.time(); a=synth(TEXT,v,speed=sp,pshift=ps,prange=pr); dt=time.time()-t
    pk=float(np.max(np.abs(a))); a=a/ (pk+1e-9) *0.9
    sf.write(f'/tmp/tts_{name}.wav',a,24000)
    info[name]=dict(voice=V[v],dur=round(len(a)/24000,2),gen=round(dt,2),rtf=round(dt/(len(a)/24000),3),peak_raw=round(pk,3))
    print(name,V[v],"dur=%.2fs gen=%.2fs RTF=%.3f peak=%.3f"%(len(a)/24000,dt,dt/(len(a)/24000),pk),flush=True)
json.dump(info,open('/tmp/tts_info.json','w'),indent=1)

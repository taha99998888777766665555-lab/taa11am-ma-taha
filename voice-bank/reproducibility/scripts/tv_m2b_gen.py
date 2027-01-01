import sys, numpy as np, soundfile as sf
sys.path.insert(0,'/tmp/tv')
import onnxruntime as ort
from tiny_voca import text as tvtext
sess=ort.InferenceSession('/tmp/tv/onnx/model.onnx', providers=['CPUExecutionProvider'])
def synth(text, voice, ps=0.0):
    ph=tvtext.phonemize(text)
    a,_=sess.run(None,{"tokens":np.array([ph.ids],dtype=np.int64),"stress":np.array([ph.stress],dtype=np.int64),
        "voice":np.array([voice],dtype=np.int64),"speed":np.array([1.0],dtype=np.float32),
        "pitch_shift":np.array([ps],dtype=np.float32),"pitch_range":np.array([1.0],dtype=np.float32)})
    return a.squeeze()
TGT=("كُنْتُ أَظُنُّ أَنَّ الرِّحْلَةَ طَوِيلَةٌ، لَكِنَّهَا كَانَتْ مُمْتِعَةً جِدًّا. "
     "سَنَلْعَبُ غَدًا فِي الْمَلْعَبِ الْكَبِيرِ مَعَ أَصْدِقَائِنَا.")
t=synth(TGT,5,ps=0.0)   # sm3 clean story male (young male timbre)
sf.write('/tmp/m2b_target.wav', t.astype(np.float32), 24000)
print("clean target sm3:", round(len(t)/24000,2),"s")

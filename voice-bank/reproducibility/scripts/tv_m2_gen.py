import sys, numpy as np, soundfile as sf, time
sys.path.insert(0,'/tmp/tv')
import onnxruntime as ort
from tiny_voca import text as tvtext
sess=ort.InferenceSession('/tmp/tv/onnx/model.onnx', providers=['CPUExecutionProvider'])
def synth(text, voice, ps=0.0, speed=1.0):
    ph=tvtext.phonemize(text)
    a,_=sess.run(None,{"tokens":np.array([ph.ids],dtype=np.int64),"stress":np.array([ph.stress],dtype=np.int64),
        "voice":np.array([voice],dtype=np.int64),"speed":np.array([speed],dtype=np.float32),
        "pitch_shift":np.array([ps],dtype=np.float32),"pitch_range":np.array([1.0],dtype=np.float32)})
    return a.squeeze()
SRC_TEXT=("مَرْحَبًا يَا أَصْدِقَاءُ! أَنَا فَارِس، وَأُحِبُّ الْمُغَامَرَاتِ كَثِيرًا. "
          "هَلْ تُرِيدُونَ أَنْ نَبْحَثَ عَنْ كَنْزٍ فِي الْحَدِيقَةِ بَعْدَ الْمَدْرَسَةِ؟")
TGT_TEXT=("كُنْتُ أَظُنُّ أَنَّ الرِّحْلَةَ طَوِيلَةٌ، لَكِنَّهَا كَانَتْ مُمْتِعَةً جِدًّا. "
          "سَنَلْعَبُ غَدًا فِي الْمَلْعَبِ الْكَبِيرِ مَعَ أَصْدِقَائِنَا.")
src=synth(SRC_TEXT,4)                 # sf1 story female (source performance)
tgt=synth(TGT_TEXT,5,ps=3.0)          # sm3 story male +3 semitones = boy target timbre
sf.write('/tmp/m2_source.wav', src.astype(np.float32), 24000)
sf.write('/tmp/m2_target_boy.wav', tgt.astype(np.float32), 24000)
print("source sf1:", round(len(src)/24000,2),"s | target boy (sm3+3):", round(len(tgt)/24000,2),"s")

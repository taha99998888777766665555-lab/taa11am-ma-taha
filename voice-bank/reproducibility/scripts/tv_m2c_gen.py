import sys, numpy as np, soundfile as sf
sys.path.insert(0,'/tmp/tv')
import onnxruntime as ort
from tiny_voca import text as tvtext
sess=ort.InferenceSession('/tmp/tv/onnx/model.onnx', providers=['CPUExecutionProvider'])
def synth(text, voice):
    ph=tvtext.phonemize(text)
    a,_=sess.run(None,{"tokens":np.array([ph.ids],dtype=np.int64),"stress":np.array([ph.stress],dtype=np.int64),
        "voice":np.array([voice],dtype=np.int64),"speed":np.array([1.0],dtype=np.float32),
        "pitch_shift":np.array([0.0],dtype=np.float32),"pitch_range":np.array([1.0],dtype=np.float32)})
    return a.squeeze()
S2=("اِنْظُرْ إِلَى النَّجْمَةِ الصَّغِيرَةِ فِي السَّمَاءِ، إِنَّهَا تَلْمَعُ مِثْلَ الْمَاسِ. "
    "سَنَعُودُ إِلَى الْبَيْتِ قَبْلَ أَنْ يَشْتَدَّ الْمَطَرُ.")
T2=("أَحْبَبْتُ الْكِتَابَ الْجَدِيدَ لِأَنَّ رُسُومَهُ مُلَوَّنَةٌ وَقِصَّتَهُ مُضْحِكَةٌ. "
    "سَأُعِيرُهُ لِصَدِيقِي غَدًا بَعْدَ الْاِخْتِبَارِ.")
S3=("هَلْ رَأَيْتَ الطَّائِرَ الْأَزْرَقَ عَلَى الشَّجَرَةِ؟ إِنَّهُ يَبْنِي عُشًّا صَغِيرًا بِجُهْدٍ كَبِيرٍ.")
T3=("نَزَلَ الْمَطَرُ طُولَ اللَّيْلِ، فَصَارَتِ الْأَرْضُ رَطْبَةً وَالْهَوَاءُ بَارِدًا. "
    "سَنَلْبَسُ مَعَاطِفَنَا عِنْدَ الْخُرُوجِ صَبَاحًا.")
for tag,stext,svoice,ttext,tvoice in [("p2",S2,4,T2,3),("p3",S3,0,T3,1)]:
    s=synth(stext,svoice); t=synth(ttext,tvoice)
    sf.write(f'/tmp/m2c_{tag}_src.wav', s.astype(np.float32), 24000)
    sf.write(f'/tmp/m2c_{tag}_tgt.wav', t.astype(np.float32), 24000)
    print(tag, "src", round(len(s)/24000,2), "tgt", round(len(t)/24000,2))

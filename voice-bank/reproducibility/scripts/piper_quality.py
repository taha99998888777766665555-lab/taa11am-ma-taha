import time, wave, numpy as np, re, difflib, json
from piper import PiperVoice, SynthesisConfig
from faster_whisper import WhisperModel

SENTS = [
 "مَرْحَبًا يَا أَصْدِقَاءُ! أَنَا فَارِس، وَأُحِبُّ الْمُغَامَرَاتِ كَثِيرًا.",
 "ذَهَبَ أَحْمَدُ إِلَى الْمَدْرَسَةِ صَبَاحًا وَقَرَأَ كِتَابًا جَمِيلًا.",
 "الْقِطَّةُ الصَّغِيرَةُ تَنَامُ عَلَى الْوِسَادَةِ فِي غُرْفَةِ الْجُلُوسِ.",
 "هَلْ تُرِيدُ أَنْ نَلْعَبَ فِي الْحَدِيقَةِ بَعْدَ الْغَدَاءِ؟",
 "كُنْتُ أَظُنُّ أَنَّ الرِّحْلَةَ طَوِيلَةٌ، لَكِنَّهَا كَانَتْ مُمْتِعَةً جِدًّا.",
]
def norm(t):
    t=re.sub(r'[\u064B-\u0652\u0670\u0640]','',t); t=re.sub(r'[^\u0621-\u064A\s]',' ',t)
    t=re.sub(r'[أإآ]','ا',t); t=re.sub(r'[ى]','ي',t); t=re.sub(r'[ة]','ه',t); return re.sub(r'\s+',' ',t).strip()
def cer(ref,hyp):
    r,h=norm(ref),norm(hyp); sm=difflib.SequenceMatcher(None,r,h)
    d=sum(max(i2-i1,j2-j1) for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag!='equal'); return d/max(len(r),1)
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
asr=WhisperModel("tiny", device="cpu", compute_type="int8")
voices={"clartts":"/tmp/ar/ar_JO-clartts-medium.onnx","kareem":"/tmp/ar/ar_JO-kareem-medium.onnx","emirati":"/tmp/ar/emirati.onnx"}
res={}
for vn,path in voices.items():
    v=PiperVoice.load(path); cers=[]; rtfs=[]; f0s=[]
    for i,s in enumerate(SENTS):
        t0=time.time(); chunks=list(v.synthesize(s, syn_config=SynthesisConfig(noise_scale=0.667, length_scale=1.0))); dt=time.time()-t0
        a=np.concatenate([np.frombuffer(c.audio_int16_bytes,dtype=np.int16) for c in chunks]); dur=len(a)/v.config.sample_rate
        out=f"/tmp/pq_{vn}_{i}.wav"
        with wave.open(out,'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(v.config.sample_rate); w.writeframes(a.tobytes())
        segs,_=asr.transcribe(out, language="ar", beam_size=1); hyp=" ".join(x.text for x in segs)
        cers.append(cer(s,hyp)); rtfs.append(dt/dur); f0s.append(f0(a.astype(np.float32)/32768, v.config.sample_rate))
    res[vn]={"cer_mean":round(float(np.mean(cers))*100,1),"cer_all":round(float(np.mean(cers))*100,1),"rtf_mean":round(float(np.mean(rtfs)),3),"f0":round(float(np.mean(f0s)),0)}
    print(vn, res[vn], flush=True)
print(json.dumps(res))

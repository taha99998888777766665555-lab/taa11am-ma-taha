import glob,json,re
from faster_whisper import WhisperModel
asr=WhisperModel("base",device="cpu",compute_type="int8")
files=sorted(glob.glob('/downloads/ElevenLabs_2027_01_01T*.mp3'))
out={}
for i,f in enumerate(files,1):
    segs,info=asr.transcribe(f,language="ar",beam_size=5,word_timestamps=True,condition_on_previous_text=False)
    words=[]
    for s in segs:
        for w in (s.words or []):
            words.append(dict(t=round(w.start,2),e=round(w.end,2),w=w.word.strip()))
    out[f]=words
    print(f"F{i} {f.split('-')[-1][:8]} dur={info.duration:.2f}")
    print("   ", " | ".join(f"{w['w']}@{w['t']}" for w in words))
json.dump(out,open('/tmp/ivc_words.json','w'),ensure_ascii=False,indent=1)

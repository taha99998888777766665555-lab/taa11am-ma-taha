import sys, os, shutil, json, time
from gradio_client import Client
ident=sys.argv[1]; prompt=sys.argv[2]; n=int(sys.argv[3]); cfg=float(sys.argv[4]) if len(sys.argv)>4 else 2.0
SENT="أَحْسَنْتَ يَا بَطَلُ، هَيَّا نَتَعَلَّمُ مَعًا"
c=Client("openbmb/voxcpm-demo", verbose=False)
log=[]
for k in range(1,n+1):
    t=time.time()
    try:
        out=c.predict(text_input=SENT, control_instruction=prompt, reference_wav_path_input=None,
                      use_prompt_text=False, prompt_text_input="", cfg_value_input=cfg, do_normalize=True, denoise=False,
                      api_name="/generate")
        dt=time.time()-t
        dst=f"/tmp/vox_{ident}_{k}.wav"
        if isinstance(out,str) and os.path.exists(out): shutil.copy(out,dst)
        else: dst=str(out)
        log.append(dict(k=k,out=dst,sec=round(dt,1)))
        print(f"{ident} try{k}: {dst} in {dt:.1f}s",flush=True)
    except Exception as e:
        print(f"{ident} try{k}: ERR {type(e).__name__} {str(e)[:160]}",flush=True)
        log.append(dict(k=k,error=str(e)[:200]))
json.dump(log,open(f"/tmp/vox_log_{ident}.json","w"),indent=1)

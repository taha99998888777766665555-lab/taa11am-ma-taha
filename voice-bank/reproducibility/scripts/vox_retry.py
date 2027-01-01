import sys, os, shutil, json, time
from gradio_client import Client
ident=sys.argv[1]; prompt=sys.argv[2]; want=int(sys.argv[3]); budget=float(sys.argv[4])
SENT="أَحْسَنْتَ يَا بَطَلُ، هَيَّا نَتَعَلَّمُ مَعًا"
c=Client("openbmb/voxcpm-demo", verbose=False)
got=0; t0=time.time(); k=0; log=[]
while got<want and time.time()-t0<budget:
    k+=1
    try:
        t=time.time()
        out=c.predict(text_input=SENT, control_instruction=prompt, reference_wav_path_input=None,
                      use_prompt_text=False, prompt_text_input="", cfg_value_input=2.0, do_normalize=True, denoise=False,
                      api_name="/generate")
        dt=time.time()-t; got+=1
        dst=f"/tmp/vox_{ident}_{got}.wav"
        if isinstance(out,str) and os.path.exists(out): shutil.copy(out,dst)
        else: dst=str(out)
        log.append(dict(n=got,out=dst,sec=round(dt,1)))
        print(f"{ident} sample{got}: {dst} in {dt:.1f}s",flush=True)
    except Exception as e:
        msg=str(e)[:120]
        print(f"{ident} attempt{k}: {type(e).__name__} {msg}",flush=True)
        log.append(dict(attempt=k,error=msg))
        time.sleep(8)
json.dump(log,open(f"/tmp/vox_log_{ident}.json","w"),indent=1)
print("done got",got,"attempts",k,"elapsed",round(time.time()-t0,1),flush=True)

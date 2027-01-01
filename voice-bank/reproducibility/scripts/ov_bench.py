import sys, time, os, numpy as np, soundfile as sf, resource, torch
sys.path.insert(0,'/tmp/OpenVoice')
t_import=time.time()
from openvoice.api import ToneColorConverter
imp=time.time()-t_import
ck='/tmp/OpenVoice/ckpt/converter'
t0=time.time(); tcc=ToneColorConverter(f'{ck}/config.json', device='cpu'); tcc.watermark_model=None
tcc.load_ckpt(f'{ck}/checkpoint.pth'); load=time.time()-t0
print(f"import={imp:.2f}s load={load:.2f}s rss_after_load={resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024:.0f}MB")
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
src='/tmp/ar/clartts_tashkeel.wav'
tgt='/tmp/ar/st_F1_tashkeel.wav'
src_se=tcc.extract_se([src]); tgt_se=tcc.extract_se([tgt])
def cos(a,b):
    a=np.asarray(a).ravel(); b=np.asarray(b).ravel()
    return float(np.dot(a,b)/(np.linalg.norm(a)*np.linalg.norm(b)+1e-9))
print(f"identity cosine: src~tgt={cos(src_se,tgt_se):.3f}")
xs,sr=sf.read(src); print(f"src F0={f0(xs,sr):.0f}Hz"); xt,srt=sf.read(tgt); print(f"tgt F0={f0(xt,srt):.0f}Hz")
for trial in range(3):
    t1=time.time(); tcc.convert(src, src_se, tgt_se, output_path='/tmp/ov_bench.wav', tau=0.3); dt=time.time()-t1
    y,s2=sf.read('/tmp/ov_bench.wav'); out_se=tcc.extract_se(['/tmp/ov_bench.wav'])
    print(f"trial{trial}: gen={dt:.2f}s dur={len(y)/s2:.2f}s RTF={dt/(len(y)/s2):.3f} F0={f0(y,s2):.0f}Hz cos(out,tgt)={cos(out_se,tgt_se):.3f} cos(out,src)={cos(out_se,src_se):.3f}")
# long text
long_src='/tmp/ar/clartts_long.wav'
t2=time.time(); tcc.convert(long_src, tcc.extract_se([long_src]), tgt_se, output_path='/tmp/ov_bench_long.wav', tau=0.3); dt=time.time()-t2
y,s3=sf.read('/tmp/ov_bench_long.wav'); print(f"long: gen={dt:.2f}s dur={len(y)/s3:.2f}s RTF={dt/(len(y)/s3):.3f}")
print("peak RSS MB", resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024)

import json,numpy as np,soundfile as sf,librosa,torch,warnings
warnings.filterwarnings("ignore")
from speechbrain.inference.speaker import EncoderClassifier
clf=EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb",run_opts={"device":"cpu"})
def emb(p,maxs=60):
    x,sr=sf.read(p)
    if x.ndim>1: x=x.mean(1)
    if sr!=16000: x=librosa.resample(x.astype(np.float32),orig_sr=sr,target_sr=16000)
    x=x[:16000*maxs]
    e=clf.encode_batch(torch.from_numpy(x).float().unsqueeze(0)).squeeze().detach().cpu().numpy()
    return e/(np.linalg.norm(e)+1e-9)
def cos(a,b): return float(np.dot(a,b)/(np.linalg.norm(a)*np.linalg.norm(b)+1e-9))
refs={'faisal':'/tmp/id_boy_older_sm3.wav','maryam':'/tmp/id_girl_older_a000.wav','noor':'/tmp/id_girl_small_sf1_p2.wav','walad':'/tmp/id_boy_small_sm3_p3.wav'}
E={'src':emb('/tmp/own_24k.wav')}
for k,v in refs.items(): E['t_'+k]=emb(v)
out={}
for k in refs:
    E['c_'+k]=emb(f'/tmp/own_{k}_full.wav')
    out[k]=dict(cos_src=round(cos(E['c_'+k],E['src']),3),cos_tgt=round(cos(E['c_'+k],E['t_'+k]),3),cos_src_tgt=round(cos(E['src'],E['t_'+k]),3))
    print(f"{k:7s} cos_out~src={out[k]['cos_src']:.3f} cos_out~tgt={out[k]['cos_tgt']:.3f} (src~tgt {out[k]['cos_src_tgt']:.3f})",flush=True)
json.dump(out,open('/tmp/own_ecapa.json','w'),indent=1)

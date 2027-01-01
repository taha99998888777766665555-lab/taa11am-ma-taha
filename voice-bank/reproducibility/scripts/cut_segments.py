import glob,json,numpy as np,soundfile as sf,librosa,hashlib,os
files=sorted(glob.glob('/downloads/ElevenLabs_2027_01_01T*.mp3'))
words=json.load(open('/tmp/ivc_words.json'))
SR=44100
def load(f):
    x,sr=sf.read(f)
    if x.ndim>1: x=x.mean(1)
    if sr!=SR: x=librosa.resample(x.astype(np.float32),orig_sr=sr,target_sr=SR)
    return x.astype(np.float32)
def trim(y,thr_db=-42,pad=0.02):
    fl=int(0.01*SR)
    r=np.array([np.sqrt(np.mean(y[i:i+fl]**2)) for i in range(0,max(1,len(y)-fl),fl)]) if len(y)>fl else np.array([np.sqrt(np.mean(y**2))])
    if len(r)==0: return y
    d=20*np.log10(r+1e-9); m=d>d.max()+thr_db
    if not m.any(): return y
    i0=max(0,np.argmax(m)*fl-int(pad*SR)); i1=min(len(y),(len(m)-np.argmax(m[::-1]))*fl+int(pad*SR))
    return y[i0:i1]
def fade(y,ms=8):
    n=int(ms/1000*SR); y=y.copy()
    if len(y)>2*n:
        y[:n]*=np.linspace(0,1,n); y[-n:]*=np.linspace(1,0,n)
    return y
# word index per source file
idx={f:words[f] for f in files}
plan=[]
F1,F2,F3,F4,F5,F6=files
units=[("n_01","واحد"),("n_02","اثنان"),("n_03","ثلاثة"),("n_04","اربعة"),("n_05","خمسة"),("n_06","ستة"),("n_07","سبعة"),("n_08","ثمانية"),("n_09","تسعة"),("n_10","عشر")]
for k,label in units: plan.append((k,F1,label))
teens=["احد","عشر","اثنى","عشر","فلا","فتعشر","اربعة","عشر","خمسة","عشر","ستتعشر","سبعة","عشر","فمنية","عشر","تسعة","عشر","عشرون"]
# teens are multiword; define explicit spans by word index
teen_defs=[("t_11",(0,1)),("t_12",(2,3)),("t_13",(4,5)),("t_14",(6,7)),("t_15",(8,9)),("t_16",(10,10)),("t_17",(11,12)),("t_18",(13,14)),("t_19",(15,16)),("n_20",(17,17))]
tens_waw=[("d_20","وعشرون،"),("d_30","وثلاثون،"),("d_40","وأربعون،"),("d_50","وخمسون،"),("d_60","وستون،"),("d_70","وسبعون،"),("d_80","وثمانون،"),("d_90","وتسعون")]
tens_plain=[("e_30","ثلاثون،"),("e_40","أربعون،"),("e_50","خمسون،"),("e_60","سكتون،"),("e_70","سبعون،"),("e_80","ثمانون،"),("e_90","تسعون،"),("n_100","مئة،"),("n_00","صفر")]
ops=[("op_zayed","زائد"),("op_naqes","ناقص"),("op_yesawi","يساوي"),("op_akbar","أكبر"),("op_min","من"),("op_asghar","أصغر"),("op_jam","الجمع"),("op_tarh","الطرح"),("op_natij","الناتج")]
verbs=[("v_ma_alamad","ملعدد"),("v_akmil","كملعدد"),("v_sabiq","السابق"),("v_tali","التالي"),("v_naqis","الناقس"),("v_ikhtar","اختر"),("v_akmil2","اكمل"),("v_qaren","قارن"),("v_uktub","اكتب"),("v_idda","عدة")]
out={}
def cut(fname, i0, i1):
    ws=idx[fname]; t0=ws[i0]['t']; t1=ws[i1]['e']
    # extend to midpoints of neighbouring gaps
    if i0>0: t0=(ws[i0-1]['e']+ws[i0]['t'])/2
    if i1+1<len(ws): t1=(ws[i1]['e']+ws[i1+1]['t'])/2
    return t0,t1
cache={}
def get(fname):
    if fname not in cache: cache[fname]=load(fname)
    return cache[fname]
def find_idx(fname, label, start=0):
    ws=idx[fname]
    for i in range(start,len(ws)):
        if ws[i]['w'].strip('،')==label.strip('،'): return i
    return None
rows=[]
for name,fname,label in plan:
    i=find_idx(fname,label)
    t0,t1=cut(fname,i,i)
    y=trim(get(fname)[int(t0*SR):int(t1*SR)]); y=fade(y)
    sf.write(f'/downloads/ivc_segments/{name}.wav',y,SR)
    rows.append(dict(name=name,src=os.path.basename(fname),t0=round(t0,3),t1=round(t1,3),dur=round(len(y)/SR,3),label=label,sha=hashlib.sha256(y.tobytes()).hexdigest()[:16]))
for name,(a,b) in teen_defs:
    t0,t1=cut(F2,a,b)
    y=trim(get(F2)[int(t0*SR):int(t1*SR)]); y=fade(y)
    sf.write(f'/downloads/ivc_segments/{name}.wav',y,SR)
    rows.append(dict(name=name,src=os.path.basename(F2),t0=round(t0,3),t1=round(t1,3),dur=round(len(y)/SR,3),label="+".join(teens[a:b+1]),sha=hashlib.sha256(y.tobytes()).hexdigest()[:16]))
for lst,fname in ((tens_waw,F3),(tens_plain,F4),(ops,F5),(verbs,F6)):
    for name,label in lst:
        i=find_idx(fname,label)
        if i is None: print("MISS",name,label); continue
        t0,t1=cut(fname,i,i)
        y=trim(get(fname)[int(t0*SR):int(t1*SR)]); y=fade(y)
        sf.write(f'/downloads/ivc_segments/{name}.wav',y,SR)
        rows.append(dict(name=name,src=os.path.basename(fname),t0=round(t0,3),t1=round(t1,3),dur=round(len(y)/SR,3),label=label,sha=hashlib.sha256(y.tobytes()).hexdigest()[:16]))
json.dump(rows,open('/downloads/ivc_segments/map.json','w'),ensure_ascii=False,indent=1)
print("segments",len(rows))
for r in rows: print(f"{r['name']:12s} {r['t0']:6.2f}-{r['t1']:6.2f} {r['dur']:.2f}s  {r['label']}")

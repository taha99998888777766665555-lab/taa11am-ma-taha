import numpy as np, soundfile as sf, json, hashlib, os
SR=44100; SEG='/downloads/ivc_segments'
def L(n): 
    x,sr=sf.read(f'{SEG}/{n}.wav'); return x.astype(np.float32)
def sil(ms): return np.zeros(int(ms/1000*SR),dtype=np.float32)
def join(parts,gaps):
    out=[parts[0]]
    for g,p in zip(gaps,parts[1:]):
        out.append(sil(g)); out.append(p)
    return np.concatenate(out)
UNIT={1:'n_01',2:'n_02',3:'n_03',4:'n_04',5:'n_05',6:'n_06',7:'n_07',8:'n_08',9:'n_09'}
TEN={2:'d_20',3:'d_30',4:'d_40',5:'d_50',6:'d_60',7:'d_70',8:'d_80',9:'d_90'}
WORDS={1:'واحد',2:'اثنان',3:'ثلاثة',4:'أربعة',5:'خمسة',6:'ستة',7:'سبعة',8:'ثمانية',9:'تسعة'}
TW={2:'عشرون',3:'ثلاثون',4:'أربعون',5:'خمسون',6:'ستون',7:'سبعون',8:'ثمانون',9:'تسعون'}
out={}
GAP_INNER=45  # ms between unit and "و+tens"
def num_text(n):
    if n<10: return WORDS[n]
    if n==10: return 'عشرة'
    if 11<=n<=19: return {11:'أحد عشر',12:'اثنا عشر',13:'ثلاثة عشر',14:'أربعة عشر',15:'خمسة عشر',16:'ستة عشر',17:'سبعة عشر',18:'ثمانية عشر',19:'تسعة عشر'}[n]
    if n%10==0 and n<100: return TW[n//10]
    if n==100: return 'مئة'
    if n==0: return 'صفر'
    return f"{WORDS[n%10]} و{TW[n//10]}"
files={}
for n in range(21,100):
    if n%10==0: continue
    u=n%10; t=n//10
    y=join([L(UNIT[u]),L(TEN[t])],[GAP_INNER])
    p=f'/downloads/ivc_composites/num_{n:03d}.wav'; sf.write(p,y,SR); files[n]=p
    out[n]=dict(text=num_text(n),file=p,parts=[UNIT[u],TEN[t]],gap=GAP_INNER)
# math problems
def make(seq,gaps,name,text):
    parts=[L(s) for s in seq]; y=join(parts,gaps)
    p=f'/downloads/ivc_composites/{name}.wav'; sf.write(p,y,SR)
    out[name]=dict(text=text,file=p,parts=seq,gaps=gaps)
G_OP=150; G_EQ=190; G_Q=230
make(['n_05','op_zayed','n_01','op_yesawi','v_ma_alamad'],[G_OP,G_OP,G_EQ,G_Q],'prob_add_q','خمسة زائد واحد يساوي ما العدد؟')
make(['n_05','op_zayed','n_01','op_yesawi','n_06'],[G_OP,G_OP,G_EQ,G_OP],'prob_add_full','خمسة زائد واحد يساوي ستة')
make(['n_07','op_naqes','n_06','op_yesawi','v_ma_alamad'],[G_OP,G_OP,G_EQ,G_Q],'prob_sub_q','سبعة ناقص ستة يساوي ما العدد؟')
make(['n_07','op_naqes','n_06','op_yesawi','n_01'],[G_OP,G_OP,G_EQ,G_OP],'prob_sub_full','سبعة ناقص ستة يساوي واحد')
make(['n_03','op_zayed','n_04','op_yesawi','v_ma_alamad'],[G_OP,G_OP,G_EQ,G_Q],'prob3_q','ثلاثة زائد أربعة يساوي ما العدد؟')
make(['n_03','op_zayed','n_04','op_yesawi','n_07'],[G_OP,G_OP,G_EQ,G_OP],'prob3_full','ثلاثة زائد أربعة يساوي سبعة')
json.dump(out,open('/downloads/ivc_composites/index.json','w'),ensure_ascii=False,indent=1)
print("built",len(files),"numbers +6 problems")
for k in (21,35,47,99):
    print(k, out[k]['text'], round(len(sf.read(out[k]['file'])[0])/SR,2),"s")
for n in ['prob_add_q','prob_add_full','prob_sub_q','prob_sub_full','prob3_q','prob3_full']:
    print(n, round(len(sf.read(out[n]['file'])[0])/SR,2),"s")

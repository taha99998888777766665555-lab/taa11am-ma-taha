import sys;sys.path.insert(0,'/home/sandbox/hw')
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
src=sys.argv[1];dst=sys.argv[2]
a=np.asarray(Image.open(src).convert('RGB')).astype(float)
near=a.min(axis=2)>=244
lab,n=ndi.label(near);sz=ndi.sum(near,lab,range(1,n+1))
border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
bgc=[i+1 for i,s in enumerate(sz) if (i+1) in border or s>=25]
bg=np.isin(lab,bgc)
fg=~bg;fg=ndi.binary_opening(fg,iterations=1)
lab2,n2=ndi.label(fg);sz2=ndi.sum(fg,lab2,range(1,n2+1));fg=np.isin(lab2,[i+1 for i,s in enumerate(sz2) if s>800])
fg=ndi.binary_erosion(fg,iterations=2)
al=np.clip((ndi.gaussian_filter(fg.astype(float),0.8)-0.15)/0.7,0,1)
inner=ndi.binary_erosion(fg,iterations=3)
idx=ndi.distance_transform_edt(~inner,return_distances=False,return_indices=True)
c=np.where(inner[...,None],a,a[idx[0],idx[1]])
out=Image.fromarray(np.dstack([c,al*255]).clip(0,255).astype('uint8'),'RGBA');out=out.crop(out.getbbox());out.save(dst)
al2=np.asarray(out)[...,3];print(out.size,'transparent',int((al2==0).sum()),'opaque',int((al2==255).sum()),'semi',int(((al2>0)&(al2<255)).sum()),'removed near-white comps',len(bgc),'of',n)

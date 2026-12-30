import numpy as np, json
from PIL import Image
from scipy import ndimage as ndi
from layers import I, alpha_from, rgba
H,W=I['empty'].shape[:2]
yy,xx=np.mgrid[0:H,0:W]
# closed leaves: arch opening (measured: inner edges x682..828, apex y529, bottom y774), inset 1px
Lx,Rx,top,bot=683,827,530,774; cx=(Lx+Rx)/2; r=(Rx-Lx)/2; cy=top+r
op=((xx>=Lx)&(xx<=Rx)&(yy>=cy)&(yy<=bot))|(((xx-cx)**2+(yy-cy)**2)<=r*r)&(yy<cy)
op&=(yy<=bot)
al=ndi.gaussian_filter(op.astype(float),0.7);al=np.clip((al-0.2)/0.6,0,1)
SEAM=755
def crop(rgb,alpha,mask,name):
    ys,xs=np.where(mask);b=(xs.min(),ys.min(),xs.max()+1,ys.max()+1)
    arr=np.dstack([rgb,alpha*255]).clip(0,255).astype('uint8')[b[1]:b[3],b[0]:b[2]]
    Image.fromarray(arr,'RGBA').save(name);return list(map(int,b))
man={'source_size':[W,H]}
mL=op&(xx<SEAM);mR=op&(xx>=SEAM)
man['leafL_closed']=crop(I['closed'],al*(xx<SEAM),mL,'leafL_closed.png')
man['leafR_closed']=crop(I['closed'],al*(xx>=SEAM),mR,'leafR_closed.png')
# open leaves: diff of open vs empty, outside nothing else; seam splits left/right
d=np.abs(I['open']-I['empty']).max(axis=2)
m=np.zeros((H,W),bool);m[470:840,520:1000]=d[470:840,520:1000]>40
m=ndi.binary_closing(m,iterations=3);m=ndi.binary_fill_holes(m);m=ndi.binary_opening(m,iterations=2)
lab,n=ndi.label(m);sz=ndi.sum(m,lab,range(1,n+1))
keep=[i+1 for i,s in enumerate(sz) if s>3000];print('open comps',[(i,int(sz[i-1])) for i in keep])
M=np.isin(lab,keep)
for nm,mk in (('L',M&(xx<SEAM)),('R',M&(xx>=SEAM))):
    a=ndi.gaussian_filter(mk.astype(float),0.7);a=np.clip((a-0.2)/0.6,0,1)
    man['leaf'+nm+'_open']=crop(I['open'],a,mk,f'leaf{nm}_open.png')
Image.fromarray((np.where(M,255,0)).astype('uint8')).save('/tmp/openmask.png')
rgba(I['empty'],*alpha_from(I['empty']))  # body already saved by layers.py
man['opening']={'Lx':Lx,'Rx':Rx,'apex_y':top,'bottom_y':bot,'seam_x':SEAM}
json.dump(man,open('manifest.json','w'),indent=1);print(json.dumps(man))

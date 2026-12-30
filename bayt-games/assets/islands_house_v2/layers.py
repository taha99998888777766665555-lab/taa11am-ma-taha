import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
D='originals/'
F={'closed':'house_closed_IMG_2258.jpeg','empty':'house_empty_IMG_2260.jpeg','open':'house_open_outward_IMG_2264.jpeg'}
I={k:np.asarray(Image.open(D+v).convert('RGB')).astype(float) for k,v in F.items()}
def bgmask(a,t=238):
    near=a.min(axis=2)>=t
    lab,n=ndi.label(near)
    border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    return np.isin(lab,list(border))
def alpha_from(a):
    bg=bgmask(a)
    fg=~bg
    fg=ndi.binary_opening(fg,iterations=1)
    lab,n=ndi.label(fg);sizes=ndi.sum(fg,lab,range(1,n+1));fg=lab==(1+int(np.argmax(sizes)))
    fg=ndi.binary_fill_holes(fg)
    fg=ndi.binary_erosion(fg,iterations=3)
    al=ndi.gaussian_filter(fg.astype(float),0.8)
    al=np.clip((al-0.15)/0.7,0,1)
    return al,fg
def rgba(a,al,fg):
    # decontaminate edge: replace near-edge colours by nearest interior colour
    inner=ndi.binary_erosion(fg,iterations=3)
    idx=ndi.distance_transform_edt(~inner,return_distances=False,return_indices=True)
    c=a[idx[0],idx[1]]
    c=np.where(inner[...,None],a,c)
    out=np.dstack([c,al*255]).clip(0,255).astype('uint8')
    return Image.fromarray(out,'RGBA')
if __name__=='__main__':
    for k in F:
        al,fg=alpha_from(I[k]);im=rgba(I[k],al,fg);im.save(f'{k}_rgba.png');
        print(k,'alpha>0',int((al>0).sum()),'semi',int(((al>0.02)&(al<0.98)).sum()),'bbox',im.getbbox())

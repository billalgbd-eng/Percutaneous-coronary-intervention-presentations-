import pydicom,numpy as np
from scipy.ndimage import uniform_filter
def load(f):
    d=pydicom.dcmread(f); a=d.pixel_array.astype(np.float32)
    if a.ndim==2:a=a[None]
    if a.max()>255:a=a/a.max()*255
    if d.PhotometricInterpretation=='MONOCHROME1':a=255-a
    return a,float(d.get('PositionerPrimaryAngle') or 0),float(d.get('PositionerSecondaryAngle') or 0)
def ves(y):
    s=y[::2,::2]; e=np.maximum(uniform_filter(s,15)-s-6,0); return e[20:-20,20:-20].mean()
def best(a):
    idx=np.unique(np.linspace(0,len(a)-1,min(30,len(a))).round().astype(int)); v=np.array([ves(a[i]) for i in idx]); v=np.convolve(v,[.25,.5,.25],'same'); return int(idx[v.argmax()])
def best(a):
    idx=np.unique(np.linspace(0,len(a)-1,min(30,len(a))).round().astype(int))
    if len(idx)<4: return int(idx[len(idx)//2])
    s=a[idx][:,::4,::4]*.5+a[idx][:,1::4,1::4]*.5; bg=np.sort(s,0)[-max(1,len(idx)//6)]; v=[]
    for f in s:
        d=bg-f; e=np.maximum(d-uniform_filter(d,15)-5,0); v.append(e[8:-8,8:-8].mean())
    v=np.array(v); v=np.convolve(np.pad(v,1,'edge'),[.25,.5,.25],'valid'); return int(idx[v.argmax()])

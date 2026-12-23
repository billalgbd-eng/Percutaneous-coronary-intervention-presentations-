import sys,json,os;sys.path.insert(0,'.')
from fr import *; import onnxruntime as ort
from PIL import Image
k=int(sys.argv[1]); o=ort.SessionOptions(); o.intra_op_num_threads=1
A=ort.InferenceSession('m/anat.q.onnx',o);T=ort.InferenceSession('m/sten.q.onnx',o)
J=[('sie',i,v) for i,s in enumerate(json.load(open('sie.json'))) for v in s['videos']]+[('phi',i,v) for i,s in enumerate(json.load(open('phi_sub.json'))) for v in s['videos']]
for n,(d,i,v) in enumerate(J):
    if n%4!=k: continue
    b=f'out/{d}_{i:02d}_{n:03d}'
    if os.path.exists(b+'.json'): continue
    try:
        a,p,s=load(v['path'][2:]); f=best(a); y=a[f]
        if y.shape!=(512,512): y=np.asarray(Image.fromarray(y).resize((512,512),Image.BILINEAR))
        x=((y-y.mean())/(y.std()+1e-6))[None,None].astype(np.float32)
        L,ft=A.run(['logits','feat'],{'input':x}); c=L[0].argmax(0).astype(np.uint8); st=1/(1+np.exp(-T.run(None,{'input':x})[0][0,0]))
        c.tofile(b+'.seg'); np.clip(-np.log10(np.maximum(1-st.astype(np.float64),1e-7))*36,0,255).astype(np.uint8).tofile(b+'.st'); y.astype(np.uint8).tofile(b+'.img')
        json.dump(dict(study=i,set=d,angle=[p,s],artery=v['artery'],feat=ft.ravel().round(4).tolist()),open(b+'.json','w'))
    except Exception as e: print(n,e,flush=True)

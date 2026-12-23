# worker i of n: features (512) of every run for the 5 folds of its artery; m='video' or 'still' (one frame held for 32)
import sys;sys.path.insert(0,'base')
from net import *;import json,os,time,fr
i,n,sets,mode=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3].split(','),sys.argv[4]; lim=float(sys.argv[5]) if len(sys.argv)>5 else 1e9
torch.set_num_threads(max(1,4//n)); os.makedirs('base/f',exist_ok=True); t0=time.time(); c=0
J=[(v['path'],side) for d in sets for s in json.load(open(d+'.json')) for side in('Left','Right') for v in s['videos_'+side.lower()]]
for side in('Left','Right'):
    T=[p for p,q in J if q==side][i::n]; nets=None
    for p in T:
        o=f"base/f/{mode}_{side}_{p[2:].replace('/','_')}.npy"
        if os.path.exists(o): continue
        if time.time()-t0>lim: print(i,c,time.time()-t0); sys.exit()
        if nets is None: nets=[Net(side,k).model.to(memory_format=torch.channels_last_3d) for k in range(5)]
        v=read(p)
        if mode=='still': f=fr.best(fr.load(p)[0]); v=np.repeat(v[f:f+1],32,0)
        x=tens(clip(v)).contiguous(memory_format=torch.channels_last_3d)
        with torch.inference_mode(),torch.autocast('cpu',torch.bfloat16): r=np.stack([m(x)[0].float().numpy() for m in nets])
        np.save(o+'.tmp.npy',r); os.rename(o+'.tmp.npy',o); c+=1
print(i,'finished',c,round(time.time()-t0))

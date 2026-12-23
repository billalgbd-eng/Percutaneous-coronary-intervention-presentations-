# reads base/f, applies each fold's LSTM, combines as the authors do; bootstraps; view subsets
import sys;sys.path.insert(0,'base')
import warnings;warnings.filterwarnings('ignore')
from net import *;import json,os
torch.set_num_threads(1)
L={(q,k):Net(q,k).lstm for q in('Left','Right') for k in range(5)}; sc=json.load(open('cs/scaling_coeffs.json')); A=np.array([sc[f'fold{k}']['a'] for k in range(5)]);B=np.array([sc[f'fold{k}']['b'] for k in range(5)])
rng=np.random.default_rng(0)
def F(mode,q,v):
    f=f"base/f/{mode}_{q}_{v['path'][2:].replace('/','_')}.npy"; return np.load(f) if os.path.exists(f) else None
def side(fs,q):
    if not len(fs): return np.zeros(5)
    x=torch.from_numpy(np.stack(fs))  # runs,5,512
    with torch.inference_mode(): return np.array([float(torch.exp(L[q,k](x[None,:,k])[0].mean(1)[0,1]))-1 for k in range(5)])
def comb(l,r,scale): s=l+r; return max(0.,float((A*s+B if scale else s).mean()))
def met(y,p):
    y,p=np.array(y),np.array(p); t,h=y>=22,p>=22; return dict(r=np.corrcoef(y,p)[0,1],ba=((h[t].mean() if t.any() else np.nan)+(~h[~t]).mean())/2,mae=abs(y-p).mean(),bias=(p-y).mean(),same22=((y>22)==(p>22)).mean())
def show(nm,y,p):
    m=met(y,p); y,p=np.array(y),np.array(p); b=[]
    for _ in range(2000):
        i=rng.integers(0,len(y),len(y))
        if y[i].std()>0 and p[i].std()>0: b.append((np.corrcoef(y[i],p[i])[0,1],abs(y[i]-p[i]).mean()))
    c=np.percentile(b,[2.5,97.5],axis=0); print(f"{nm:34s} n {len(y):3d} r {m['r']:.3f} [{c[0,0]:.2f},{c[1,0]:.2f}] BA {m['ba']:.3f} MAE {m['mae']:.1f} [{c[0,1]:.1f},{c[1,1]:.1f}] bias {m['bias']:+.1f} same22 {m['same22']:.2f} sens>=22 {(p[y>=22]>=22).mean():.2f} spec {(p[y<22]<22).mean():.2f}")
out={}
for d in('sie','phi'):
    S=json.load(open(d+'.json'))
    for mode in('video','still'):
        R=[]
        for s in S:
            g={q:[F(mode,q,v) for v in s['videos_'+q.lower()]] for q in('Left','Right')}
            if any(x is None for q in g for x in g[q]): continue
            R.append((s,g))
        if len(R)<5: print(d,mode,'only',len(R)); continue
        y=[s['mean_syntax'] for s,_ in R]
        for scale in(0,1):
            p=[comb(side(g['Left'],'Left'),side(g['Right'],'Right'),scale) for _,g in R]; show(f'{d} {mode} all runs scaled={scale}',y,p); out[f'{d}_{mode}_{scale}']=[[s['study_uid'],a,b] for (s,_),a,b in zip(R,y,p)]
        if len(sys.argv)>1:
            for nl,nr in((3,1),(3,2)):
                M=[]
                for t in range(20):
                    ch=lambda fs,n:[fs[i] for i in np.sort(rng.permutation(len(fs))[:n])]
                    p=[comb(side(ch(g['Left'],nl),'Left'),side(ch(g['Right'],nr),'Right'),1) for _,g in R]; M.append(list(met(y,p).values()))
                print(f'   {d} {mode} random {nl}+{nr} views x20, scaled: r/BA/MAE/bias/same22',np.round(np.mean(M,0),2))
json.dump(out,open('base/pred.json','w'))

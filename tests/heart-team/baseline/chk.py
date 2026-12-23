import sys;sys.path.insert(0,'base')
from net import *;import json
torch.set_num_threads(4);q=sys.argv[1];d=sys.argv[2];k=int(sys.argv[3]);S=json.load(open(d+'.json'));n=Net(q,k)
s=S[int(sys.argv[4])];p=s['videos_'+q.lower()][0]['path']
with torch.no_grad(): a=n.model(tens(clip(read(p))))
b=torch.from_numpy(np.load(f"base/f/video_{q}_{p[2:].replace('/','_')}.npy")[k:k+1]); o=lambda f:float(torch.exp(n.lstm(f[None])[0].mean(1)[0,1])-1)
print('CHECK',q,d,k,'full precision',round(o(a),2),'fast',round(o(b),2))

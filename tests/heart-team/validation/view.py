import json,glob,numpy as np
D=[json.load(open(f)) for f in sorted(glob.glob('out/*.json'))]; X=np.array([d['feat'] for d in D]);Y=np.array([d['angle'] for d in D],float);S=np.array([d['set']=='sie' for d in D]);G=np.array([d['study'] for d in D])
print(len(D),S.sum())
def fit(X,Y,l):
    mu,sd=X.mean(0),X.std(0)+1e-6;Z=(X-mu)/sd;b=Y.mean(0);W=np.linalg.solve(Z.T@Z+l*np.eye(Z.shape[1]),Z.T@(Y-b));return mu,sd,b,W
pr=lambda m,X:(X-m[0])/m[1]@m[3]+m[2]
c=lambda a,t:np.where(a>t,1,np.where(a<-t,-1,0))
acc=lambda P,Y:(np.mean(c(P[:,0],15)==c(Y[:,0],15)),np.mean(c(P[:,1],12)==c(Y[:,1],12)),np.mean((c(P[:,0],15)==c(Y[:,0],15))&(c(P[:,1],12)==c(Y[:,1],12))),np.abs(P-Y).mean(0))
A=~S
for l in(30,100,300,1000,3000):   # choose on Philips only, by study
    P=np.zeros_like(Y)
    for k in range(4): te=A&(G%4==k);P[te]=pr(fit(X[A&(G%4!=k)],Y[A&(G%4!=k)],l),X[te])
    print('cv',l,acc(P[A],Y[A]))
import sys;l=float(sys.argv[1]); m=fit(X[A],Y[A],l);print('SIEMENS',acc(pr(m,X[S]),Y[S]))
r=lambda a:[float(f'{v:.4g}') for v in a]
json.dump(dict(mu=r(m[0]),sd=r(m[1]),b=r(m[2]),w0=r(m[3][:,0]),w1=r(m[3][:,1])),open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../../app/heart-team/view.json'),'w'),separators=(',',':'))

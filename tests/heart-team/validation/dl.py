import subprocess,os
from concurrent.futures import ThreadPoolExecutor
L=open('urls.txt').read().split('\n'); J=[(L[i],L[i+1].strip()[4:]) for i in range(0,len(L)-1,2)]
def f(j):
    os.makedirs(os.path.dirname(j[1]),exist_ok=True); r=subprocess.run(['curl','-sfL','--retry','4','-m','120','-o',j[1]+'.part',j[0]]); 
    if r.returncode==0: os.rename(j[1]+'.part',j[1])
    return r.returncode
with ThreadPoolExecutor(24) as e: r=list(e.map(f,J)); print('done',len(r),'fail',sum(map(bool,r)))

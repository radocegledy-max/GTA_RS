# offset of each plan against the building seen by the airborne scan (plans are up to a few metres off)
import sys,json,numpy as np
sys.path.insert(0,'/tmp/claude-0/s/895844480482/scratchpad/ag/strechy.out')
import rf3
from scipy.ndimage import binary_dilation,binary_erosion
W='/tmp/claude-0/s/895844480482/scratchpad/work'
N=np.load(W+'/ndsm.npy',mmap_mode='r');B=json.load(open('m0.json'));R={};K=10
def bodies(b):
    if b.get('wings'):
        for w in b['wings']:yield w['i'],w['p']
    else:yield b['i'],b['p']
for b in B:
  for i,p in bodies(b):
    a0,a1,M,E=rf3.cells(p,0)
    if a0.min()<K+2 or a1[0]>=N.shape[1]-K-2 or a1[1]>=N.shape[0]-K-2 or M.sum()<24:continue
    Mp=np.pad(M,3);ring=binary_dilation(Mp,iterations=3)&~Mp;inn=binary_erosion(Mp,iterations=1)
    big=np.asarray(N[a0[1]-3-K:a1[1]+3+K,a0[0]-3-K:a1[0]+3+K],float);big=np.nan_to_num(big,nan=0);hi=big>max(2.,.55*float(np.median(big[K:-K,K:-K][np.pad(M,3)])))
    h,w=Mp.shape;sc={}
    for dz in range(-K,K+1):
        for dx in range(-K,K+1):
            if dx*dx+dz*dz>64:continue
            sc[(dx,dz)]=float(hi[K+dz:K+dz+h,K+dx:K+dx+w][inn].mean())
    top=max(sc.values());i0=sc[(0,0)];target=.97*top
    if i0>=target or top<.6:R[i]=dict(dx=0.,dz=0.,inside0=round(i0,3),inside=round(i0,3),top=round(top,3))
    else:
        d,v,k=min((np.hypot(*k),-v,k) for k,v in sc.items() if v>=target)
        R[i]=dict(dx=k[0]*.5,dz=k[1]*.5,inside0=round(i0,3),inside=round(-v,3),top=round(top,3))
json.dump(R,open('shift.json','w'))
d=np.array([np.hypot(r['dx'],r['dz']) for r in R.values()])
print(len(R),'moved',(d>0).sum(),'>=1m',(d>=1).sum(),'>=2m',(d>=2).sum(),'>=3',(d>=3).sum(),'low top',sum(r['top']<.6 for r in R.values()))
for i in (5194,6119,32,5257,3007,3421,3903,5490,3485,13,2355,4276):print(i,R.get(i))

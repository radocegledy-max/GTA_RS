# local-frame lidar table: python3 loc.py ID edge s0 s1 ds t0 t1 dt [flip]
import sys,json,numpy as np
W='/tmp/claude-0/s/895844480482/scratchpad/work';O='/tmp/claude-0/s/895844480482/scratchpad/ag/modely.out'
import os
D=np.load(os.environ['SRC'],mmap_mode='r') if os.environ.get('SRC') else np.load(W+'/dsm.npy',mmap_mode='r');B={b['i']:b for b in json.load(open(O+'/m0.json'))}
def at(x,z):return float(D[int((z+2060)*2),int((x+3300)*2)])-(0 if os.environ.get('SRC') else 252.217)
def table(i,e,s0,s1,ds,t0,t1,dt,sign=1,P=None):
    b=B[i];P=np.array(P or b['p']);a=P[e];c=P[(e+1)%len(P)];L=np.hypot(*(c-a));u=(c-a)/L;v=np.array([u[1],-u[0]])*sign
    print(i,'edge',e,'L',round(L,2),'yg',round(b['yg'],2),'heights above yg+.14; rows s (along), cols t')
    ts=np.arange(t0,t1+1e-6,dt);print('   s\\t '+' '.join(f'{t:5.1f}' for t in ts))
    for s in np.arange(s0,s1+1e-6,ds):
        print(f'{s:6.1f} '+' '.join(f'{at(*(a+u*s+v*t))-b["yg"]-.14:5.1f}' for t in ts))
if __name__=='__main__':
    a=sys.argv;table(int(a[1]),int(a[2]),*map(float,a[3:9]),sign=int(a[9]) if len(a)>9 else 1)

import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import sys;sys.path.insert(0,REPO+'/scripts');sys.dont_write_bytecode=True
from audit_returns import *
from concurrent.futures import ProcessPoolExecutor
W=AERIAL;X0,Z0,NC,NR=-3300,-2060,11264,9216
bias=read(DATA/'rs-wall-alignment.json')['registration']['bias'];reg=read(ROOT/'src/data/scan-registration.json')['tiles']
def f(t):
    with gzip.open(TILES/t['file'],'rb') as s:raw=s.read()
    m,n,*bd=HEADER.unpack(raw[:HEADER.size]);pl=raw[HEADER.size:];x0,y0,z0,sx,sy,sz,_=bd;x0-=bias[0];z0-=bias[1]
    d=np.frombuffer(pl,'<u2',3*n).reshape(3,n);x,y,z=[lo+np.cumsum(q,dtype=np.uint16)*(s/65535.) for q,lo,s in zip(d,(x0,y0,z0),(sx,sy,sz))]
    e=reg.get(t['file'])
    if e:y=y-registration_offsets(e,raw)/100.
    r,g,b=np.frombuffer(pl,'u1',3*n,6*n).reshape(3,n).astype(np.float32);k=~((g>1.08*r)&(g>1.10*b))
    c=np.floor((x-X0)*2).astype(np.int64);j=np.floor((z-Z0)*2).astype(np.int64);k&=(c>=0)&(c<NC)&(j>=0)&(j<NR);key=(j*NC+c)[k];y=y[k]
    o=np.lexsort((-y,key));key=key[o];y=y[o];u,i,ct=np.unique(key,return_index=True,return_counts=True);w=ct>=3
    return u[w],y[i[w]+2].astype(np.float32),ct[w]
if __name__=='__main__':
    T=read(TILES/'index.json')['tiles'];top=np.full(NR*NC,-99,np.float32);cn=np.zeros(NR*NC,np.uint16)
    with ProcessPoolExecutor(4) as ex:
        for u,y,c in ex.map(f,T,chunksize=8):top[u]=np.maximum(top[u],y);cn[u]+=np.minimum(c,9999).astype(np.uint16)
    np.save(W+'/srftop.npy',top.reshape(NR,NC));np.save(W+'/srfcn.npy',cn.reshape(NR,NC));print((top>-90).sum())

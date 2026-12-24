import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import json,math,numpy as np
from load import *
R=REPO+'/';f=R+'src/data/aerial-ground.json';g=json.load(open(f));o=json.load(open(R+'public/data/rimavska-sobota-osm.json'))['cycleways']
dt=np.load(W+'/dtm.npy',mmap_mode='r');ds=np.load(W+'/dsm.npy',mmap_mode='r')
def med(a,x,z):
    i=int((x-X0)/P);j=int((z-Z0)/P);return float(np.median(a[j-1:j+2,i-1:i+2]))-252.217
g['decks']=[d for d in g['decks'] if not str(d['road']).startswith('c')]
# (before, bridge way, after); span = part whose deck stands above the ground
for b,ways,span in((10,(11,10,5),(-1,36)),(6,(5,6,9),(0,19)),(4,(1,4,3),(0,11)),(8,(9,8,1),(0,12))):
    chain=[]
    for w in ways:
        for q in o[w]['p']:
            if not chain or math.hypot(q[0]-chain[-1][0],q[1]-chain[-1][1])>.05:chain.append(q[:2])
    c=np.array(chain);s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]
    k=int(np.argmin(np.hypot(*(c-np.array(o[b]['p'][0][:2])).T)));T=np.arange(s[k]-26,s[k]+span[1]+26,2);T=T[(T>=0)&(T<=s[-1])]
    X=np.interp(T,s,c[:,0]);Z=np.interp(T,s,c[:,1]);y=np.array([med(dt,x,z) for x,z in zip(X,Z)]);u=T-s[k];on=(u>span[0]-3)&(u<span[1]+3)
    e=np.nonzero(~on)[0];y[on]=np.interp(T[on],[T[e[e<np.nonzero(on)[0][0]][-1]],T[e[e>np.nonzero(on)[0][-1]][0]]],[y[e[e<np.nonzero(on)[0][0]][-1]],y[e[e>np.nonzero(on)[0][-1]][0]]])
    print(b,np.round(y,2));g['decks'].append(dict(road='c%d'%b,p=[[round(float(a),2),round(float(q),2),round(float(h),2)] for a,q,h in zip(X,Z,y)]))
json.dump(g,open(f,'w'),separators=(',',':'),ensure_ascii=False)

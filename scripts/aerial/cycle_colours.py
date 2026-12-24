import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import json,math,os,time,requests,numpy as np,concurrent.futures as C
from PIL import Image,ImageDraw
from oimg import ortho,px
from load import *
o=json.load(open(REPO+'/public/data/rimavska-sobota-osm.json'));k=json.load(open(REPO+'/public/data/kurinec.json')) if os.path.exists(REPO+'/public/data/kurinec.json') else o.get('kurinec',{})
A=[('o%d'%i,c['p']) for i,c in enumerate(o['cycleways'])]+[('k%d'%i,c['p']) for i,c in enumerate(k.get('cycleways',[]))]
def walk(p,s):
    r=[];d=0
    for a,b in zip(p,p[1:]):
        L=math.hypot(b[0]-a[0],b[1]-a[1])
        while d<L:r.append((a[0]+(b[0]-a[0])*d/L,a[1]+(b[1]-a[1])*d/L,(b[0]-a[0])/L,(b[1]-a[1])/L));d+=s
        d-=L
    return r
pts={n:[q for q in walk(p,4) if -3300<q[0]<2030 and -2050<q[1]<4950] for n,p in A}
T=set()
for v in pts.values():
    for x,z,*_ in v:
        for dx in(-4,4):
            for dz in(-4,4):
                a=px(x+dx,z+dz);T.add((int(a[0]//256),int(a[1]//256)))
T=[t for t in T if not os.path.exists('ot/%d_%d.jpg'%t)];print('tiles',len(T))
def g(t):
    for a in range(3):
        try:
            r=requests.get('https://ofmozaika.tiles.freemap.sk/19/%d/%d.jpg'%t,headers={'User-Agent':'tile-client/1.0'},timeout=30)
            if r.status_code==200:open('ot/%d_%d.jpg'%t,'wb').write(r.content);return 1
        except Exception:time.sleep(1)
    return 0
with C.ThreadPoolExecutor(5) as ex:print(sum(ex.map(g,T)))
dsm=np.load(W+'/dsm.npy',mmap_mode='r');dtm=np.load(W+'/dtm.npy',mmap_mode='r')
G=lambda a,x,z:float(a[int((z-Z0)/P),int((x-X0)/P)]) if X0<x<X0+NC*P-1 and Z0<z<Z0+NR*P-1 else float('nan')
for n,v in pts.items():
    if not v:continue
    c=np.array([np.median(np.asarray(ortho(x-1,z-1,2,8)).reshape(-1,3),0) for x,z,*_ in v]).astype(float)
    red=(c[:,0]>c[:,2]*1.35)&(c[:,0]>c[:,1]*1.25);h=[(round(G(dsm,x,z)-G(dtm,x,z),1),round(x),round(z)) for x,z,*_ in v]
    print(n,len(v)*4,'m med',np.median(c,0).astype(int),'red%%=%.0f'%(red.mean()*100),'raised',[q for q in h if 1<q[0]<7][:6])
json.dump({n:v for n,v in pts.items()},open('cyc.json','w'))

# Second step of cap53: where the paving is still covered after the node was
# lowered, the surface follows the terrain itself and lowering cannot help;
# those nodes get their scanned height back.
# python3 uncap53.py bury_old.bin bury_after_cap.bin aerial-ground.json aerial-ground.before_cap.json
import numpy as np,json,sys
from scipy import ndimage as ni
NX,NZ=6600,5800;X0,Z0=-1750,-1550;P=['sidewalk','parkingLot']
def L(b):
    d=np.fromfile(b,np.float32).reshape(NZ,NX);m=np.fromfile(b+'.mat',np.uint8).reshape(NZ,NX);n=json.load(open(b+'.names'))
    return np.nan_to_num(d,nan=-9),np.isin(m,[n.index(k) for k in P])&(d==d)
o,po=L(sys.argv[1]);n,pn=L(sys.argv[2])
bur=po&(o<=.02)&pn&(n>.02);near=ni.maximum_filter(bur.astype(np.uint8),size=15)
a=json.load(open(sys.argv[3]));b=json.load(open(sys.argv[4]));x0,z0,st,cols,rows=a['x0'],a['z0'],a['step'],a['cols'],a['rows']
cells=a['fine']['cells'];cm=np.array(a['fine']['cm'],np.int32).reshape(-1,25);dc=np.array(a['deltaCm'],np.int32);db=np.array(b['deltaCm'],np.int32)
nb=len(b['fine']['cells']);cb=np.array(b['fine']['cm'],np.int32).reshape(-1,25);back=0
for q,k in enumerate(cells):
    j,i=divmod(k,cols-1);kk=j*cols+i
    if q<nb:orig=cb[q]
    else:
        c=[db[kk],db[kk+1],db[kk+cols],db[kk+cols+1]]
        orig=np.array([round((c[0]*(1-m/4)+c[1]*m/4)*(1-t/4)+(c[2]*(1-m/4)+c[3]*m/4)*t/4) for t in range(5) for m in range(5)])
    for s in np.nonzero(cm[q]!=orig)[0]:
        t,m=divmod(int(s),5);u=int(round((x0+i*st+m*st/4-X0)*2));v=int(round((z0+j*st+t*st/4-Z0)*2))
        if 0<=u<NX and 0<=v<NZ and near[v,u]:
            cm[q,s]=orig[s];back+=1
            if t in(0,4) and m in(0,4):dc[(j+(t==4))*cols+i+(m==4)]=db[(j+(t==4))*cols+i+(m==4)]
a['fine']['cm']=cm.reshape(-1).tolist();a['deltaCm']=dc.tolist()
json.dump(a,open(sys.argv[3],'w'),separators=(',',':'))
chg=0;mx=0;tot=0
for q,k in enumerate(cells):
    if q<nb:
        d=cb[q]-cm[q];chg+=(d!=0).sum();mx=max(mx,d.max());tot+=(d!=0).any()
print('still covered m2',bur.sum()/4,'| node samples given back',back,'| samples left lowered',chg,'in',tot,'cells, max cm',mx)

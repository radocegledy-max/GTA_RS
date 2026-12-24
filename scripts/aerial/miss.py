import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
from load import *
import shapely as sh
from shapely.geometry import Polygon,MultiPoint
from scipy.ndimage import label,binary_opening,binary_dilation,find_objects,binary_closing
from PIL import Image,ImageDraw
from oimg import ortho
from concurrent.futures import ProcessPoolExecutor as PE
sys.argv=['x']
S={b['i']:b for b in json.load(open(AERIAL+'/models.json'))}
from sel import REM
nd=np.asarray(np.load(W+'/ndsm.npy',mmap_mode='r'));print(nd.shape)
I=Image.new('L',(NC,NR));D=ImageDraw.Draw(I)
for i,b in S.items():
    if i in REM:continue
    D.polygon([((x-X0)/P,(z-Z0)/P) for x,z in b['p']],fill=1)
M=np.array(I)>0;M=binary_dilation(M,iterations=3)
H=np.where(np.isnan(nd),0,nd);C=(H>1.9)&~M
dl=np.asarray(np.load(W+'/dsm.npy',mmap_mode='r'));k=2
L=np.full(dl.shape,9,np.float32);L[k:-k,k:-k]=np.maximum(abs(dl[k:-k,2*k:]+dl[k:-k,:-2*k]-2*dl[k:-k,k:-k]),abs(dl[2*k:,k:-k]+dl[:-2*k,k:-k]-2*dl[k:-k,k:-k]))
sm=C&(L<.3);sm=binary_opening(sm,np.ones((4,4)))
lb,n=label(sm);ob=find_objects(lb);out=[]
for j,s in enumerate(ob):
    q=lb[s]==j+1;a=q.sum()*P*P
    if a<10:continue
    jj,ii=np.nonzero(q);h=H[s][q];x=X0+(ii+s[1].start+.5)*P;z=Z0+(jj+s[0].start+.5)*P
    r=MultiPoint(np.c_[x,z]).minimum_rotated_rectangle.buffer(.6,join_style=2);fill=a/max(1,MultiPoint(np.c_[x,z]).minimum_rotated_rectangle.buffer(.25,join_style=2).area)
    A=np.c_[np.ones(len(x)),x-x.mean(),z-z.mean()];w=np.linalg.lstsq(A,h,rcond=None)[0];res=float(np.median(abs(h-A@w)))
    out.append(dict(p=np.array(r.exterior.coords)[:4].tolist(),a=float(a),h=float(np.median(h)),fill=float(fill),res=res))
def g(o):
    p=np.array(o['p']);s=max(np.ptp(p[:,0]),np.ptp(p[:,1]))+2;m=p.mean(0)-s/2;N=max(20,int(s*4));a=np.asarray(ortho(*m,s,N)).astype(float)
    I=Image.new('L',(N,N));ImageDraw.Draw(I).polygon([tuple((q-m)/s*N) for q in p],fill=1);k=np.array(I)>0;v=a[k];return float(((2*v[:,1]-v[:,0]-v[:,2])/(v.sum(1)+1)>.05).mean()) if len(v) else 1
if __name__=='__main__':
    print(n,len(out))
    with PE(4) as ex:G=list(ex.map(g,out,chunksize=40))
    for o,v in zip(out,G):o['green']=v
    json.dump(out,open(W+'/miss.json','w'));c=[o for o in out if o['green']<.4];print(len(c),sum(o['a']>=25 for o in c))

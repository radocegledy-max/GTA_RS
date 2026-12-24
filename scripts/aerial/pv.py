from load import *
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from msheet import sheet
dsm=np.load(W+'/dsm.npy',mmap_mode='r');dtm=np.load(W+'/dtm.npy',mmap_mode='r');OFF=252.217
def ix(x,z):return int((x-X0)/P),int((z-Z0)/P)
a,b=ix(-2250,700);c,d=ix(-1500,1400);s=np.s_[b:d,a:c];h=np.asarray(dsm[s])-np.asarray(dtm[s]);g=np.asarray(dtm[s])-OFF
m=(h>.9)&(h<4);L,n=nd.label(m);out=[]
for k,sl in enumerate(nd.find_objects(L),1):
    q=L[sl]==k;w=q.shape[1]*P;t=q.shape[0]*P
    if w<6:continue
    jj,ii=np.nonzero(q);z=jj*P;x=ii*P;H_=h[sl][q];A=np.c_[z,x,np.ones(len(z))];co=np.linalg.lstsq(A,H_,rcond=None)[0]
    fill=q.sum()/q.size
    if fill<.6 or co[0]>-.15 or t>7:
        if w>12 and t<30:print('rej',round(-2250+sl[1].start*P),round(700+sl[0].start*P),w,t,round(fill,2),round(co[0],2))
        continue
    x0=-2250+sl[1].start*P;z0=700+sl[0].start*P
    # per-column slant: rows not exactly E-W
    zc=[ (jj[ii==i].min()*P) for i in np.unique(ii)];sk=np.polyfit(np.unique(ii)*P,zc,1)[0]
    Gx=g[sl];out.append([round(x0,1),round(z0,1),w,t,round(sk,3),round(fill,2),round(float(np.percentile(H_,97)),2),round(float(np.percentile(H_,4)),2),round(float(co[0]),2),round(float(Gx[:,0].mean()),2),round(float(Gx[:,-1].mean()),2)])
print(len(out));[print(o) for o in out]
json.dump(out,open(W+'/pvrows.json','w'))
def sq(x,z,r):return [[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]]
sheet([('a',sq(-1880,860,30)),('b',sq(-2060,1000,60))],'pv.jpg',cols=2,n=500,pad=2)

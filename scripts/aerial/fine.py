import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
from load import *
from scipy.ndimage import gaussian_filter,map_coordinates,percentile_filter
from PIL import Image,ImageDraw
R=REPO+'/';OFF=252.217
g=json.load(open(R+'src/data/aerial-ground.json'));g.pop('fine',None);g.pop('decks',None)
C=np.array(g['deltaCm']).reshape(269,337)/100.;D=json.load(open(W+'/dem.json'));B=np.array(D['ins']).reshape(269,337)
coarse=B+C  # game height at nodes
dt0=np.asarray(np.load(W+'/dtm.npy',mmap_mode='r')).astype('f4');dtm=dt0[::2,::2];ds=np.load(W+'/dsm.npy',mmap_mode='r')
s=gaussian_filter(np.where(np.isnan(dtm),np.nanmedian(dtm),dtm),1.0)-OFF
osm=json.load(open(R+'public/data/rimavska-sobota-osm.json'))
S4=15.75/4;n5=np.arange(5)*S4
xs=-3276+np.arange(336*4+1)*S4;zs=-2016+np.arange(268*4+1)*S4
Zg,Xg=np.meshgrid(zs,xs,indexing='ij');F=map_coordinates(s,[Zg-Z0-.5,Xg-X0-.5],order=1,mode='nearest')
up=lambda a:map_coordinates(a,np.meshgrid(np.arange(268*4+1)/4,np.arange(336*4+1)/4,indexing='ij'),order=1)
Cb=up(coarse)
mask=Image.new('L',(F.shape[1],F.shape[0]));d=ImageDraw.Draw(mask);U=lambda p:[((x+3276)/S4,(z+2016)/S4) for x,z in p]
for m in json.load(open(W+'/mods.json')):d.polygon(U(m['p']),fill=1,outline=1)
for w in osm['waterways']:
    if w['t']=='river':d.line(U(w['p']),fill=1,width=22)
bl=np.array(mask)>0
bridges=[810,824]
cells=[];fine={}
hot=np.zeros((268,336),bool)
E=np.abs(F-Cb)
for r in range(268):
    for c in range(336):
        q=np.s_[r*4:r*4+5,c*4:c*4+5]
        if bl[q].any():continue
        if E[q].max()>.8:hot[r,c]=1
# survey insets own their mesh
ins=np.abs(np.array(D['ins'])-np.array(D['base'])).reshape(269,337)>.004
for r,c in zip(*np.nonzero(hot)):
    if ins[r:r+2,c:c+2].any():hot[r,c]=0
print('fine cells',hot.sum(),'err>.8 total cells',sum(E[r*4:r*4+5,c*4:c*4+5].max()>.8 for r in range(268) for c in range(336)))
# edge towards an unrefined cell stays linear; corner nodes stay
k=[];v=[]
bb=up(B)
for r,c in zip(*np.nonzero(hot)):
    q=np.s_[r*4:r*4+5,c*4:c*4+5];a=F[q].copy();l=Cb[q]
    for t,(rr,cc),sl in((0,(r-1,c),np.s_[0,:]),(1,(r+1,c),np.s_[4,:]),(2,(r,c-1),np.s_[:,0]),(3,(r,c+1),np.s_[:,4])):
        if not(0<=rr<268 and 0<=cc<336 and hot[rr,cc]):a[sl]=l[sl]
    a[[0,0,4,4],[0,4,0,4]]=l[[0,0,4,4],[0,4,0,4]]
    k.append(int(r*336+c));v+=np.rint((a-bb[q])*100).astype(int).ravel().tolist()
g['fine']=dict(cells=k,cm=v)
# measured road level over bridges with their approaches
nb=lambda i:[(n,q) for n,q in enumerate(osm['roads']) if n!=i]
def med(a,x,z):
    j,i=int((z-Z0)/P),int((x-X0)/P);return float(np.nanmedian(a[j-2:j+3,i-2:i+3]))-OFF
def walk(p,L,i,used):
    """follow the connecting street from the bridge end"""
    out=[];cur=p[-1];prev=p[-2] if len(p)>1 else None;left=L
    while left>0:
        best=None;dx,dz=cur[0]-prev[0],cur[1]-prev[1];dl=math.hypot(dx,dz) or 1
        for n,q in enumerate(osm['roads']):
            if n==i or (q['t'] not in('primary','secondary','tertiary','residential','unclassified')):continue
            for m,a in enumerate(q['p']):
                if math.hypot(a[0]-cur[0],a[1]-cur[1])<.3:
                    for b in(q['p'][m-1] if m else None,q['p'][m+1] if m+1<len(q['p']) else None):
                        if b is None:continue
                        l=math.hypot(b[0]-a[0],b[1]-a[1])
                        if l<.1:continue
                        co=((b[0]-a[0])*dx+(b[1]-a[1])*dz)/l/dl
                        if co>.6 and (best is None or co>best[0]):best=(co,b,l)
        if not best:break
        _,b,l=best;t=min(1,left/l);nx=[cur[0]+(b[0]-cur[0])*t,cur[1]+(b[1]-cur[1])*t];out.append(nx);prev,cur=cur,nx;left-=l
    return out
decks=[]
for i in(61,110,192,632,810,824):
    q=[list(a[:2]) for a in osm['roads'][i]['p']];ext=36
    tail=walk(q,ext,i,0);head=walk(q[::-1],ext,i,0)[::-1];p=head+q+tail
    # resample 3 m
    acc=[0]
    for a,b in zip(p,p[1:]):acc.append(acc[-1]+math.hypot(b[0]-a[0],b[1]-a[1]))
    s0=acc[len(head)];s1=acc[len(head)+len(q)-1];T=np.r_[np.arange(0,acc[-1],3),acc[-1]];X=np.interp(T,acc,[a[0] for a in p]);Zz=np.interp(T,acc,[a[1] for a in p])
    y=[]
    for t,x,z in zip(T,X,Zz):y.append(med(ds,x,z) if s0-10<=t<=s1+10 else med(dt0,x,z))
    y=np.array(y);on=(T>=s0-10)&(T<=s1+10)
    # cars and lamps stand above the deck: robust quadratic over the span
    w=np.ones(on.sum());
    for _ in range(12):
        co=np.polyfit(T[on]-s0,y[on],2,w=w);e=y[on]-np.polyval(co,T[on]-s0);w=np.where(e>.12,.03,np.where(e<-.5,.03,1))
    print(i,'len',round(s1-s0),'ends',round(s0),round(acc[-1]-s1),'resid',np.percentile(e,[5,50,95]).round(2));y[on]=np.polyval(co,T[on]-s0)
    decks.append(dict(road=i,p=[[round(float(a),2),round(float(b),2),round(float(h),2)] for a,b,h in zip(X,Zz,y)]))
g['decks']=decks
json.dump(g,open(R+'src/data/aerial-ground.json','w'),separators=(',',':'),ensure_ascii=False);print(os.path.getsize(R+'src/data/aerial-ground.json'))

import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import exlib as X
from exlib import *
import fit as FT
from oimg import ortho
from scipy.optimize import minimize
B=json.load(open(W+'/blob2.json'))
BAD=set(map(int,'''1345 1735 1582 167 1444 1295 492 744 392 982 687 1363 1372 1403 1409 1390 459 1097 818 875 838 846 848 862 644 974 944 1764 1105 2117 766 1034 1864
1080 1378 520 35 2211 1352 893 1133 1655 706 897 1804 1982 618 1206 284 2012 1892 1368 2175 892 847 628 555 2045 1201 1885
614 462 1540 679 2013 1393 664 958 673 885 637 336 597 484 1757 1418 99 94 96 98 100 95 90 108 87 1358 1761 708 865 1357 1361 667 1121 861 527 651 659 558 646 914 537 968 468
978 662 638 641 649 613 671 522 395 508 1758 883 2070 507 677 960 616 621 678 627 935 541 184 1510 907 599 963 941 517 582 1425 987 561 815 615 626 525 647 1768 973 1748 1706 1422'''.split()))
pv=lambda o:o['fill']>.95 and 2<o['wd']<4 and o['h']<3
r=[o for o in json.load(open(W+'/bcand.json')) if o['k'] not in BAD and not pv(o)];print('buildings',len(r))
dtm=np.load(W+'/dtm.npy',mmap_mode='r')
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
MEAN=json.load(open(REPO+'/src/data/roof-albedo.json'))
def colour(p):
    p=np.array(p);s=max(np.ptp(p[:,0]),np.ptp(p[:,1]))+1;m=(p.min(0)+p.max(0))/2-s/2;n=max(24,int(s*4));a=np.asarray(ortho(*m,s,n)).astype(float)
    g=Polygon(p).buffer(-.8);g=Polygon(p) if g.is_empty or g.geom_type!='Polygon' else g
    I=Image.new('L',(n,n));ImageDraw.Draw(I).polygon([tuple((np.array(q)-m)/s*n) for q in g.exterior.coords],fill=1);v=a[np.array(I)>0];c=np.median(v,0)/255;l=lin(c)*.62
    k='roofTerra' if c[0]>c[2]*1.32 and c[0]>.42 else 'roofFlatWhite' if c.mean()>.72 else 'roofBitumen'
    return k,[int(round(min(20000,t/m*1000))) for t,m in zip(l,MEAN[k])]
def ground(p):
    p=np.array(p);q=[]
    for (x,z),(u,v) in zip(p,np.roll(p,-1,0)):
        for t in(0,.5):q.append(float(dtm[int((z+(v-z)*t-Z0)/P),int((x+(u-x)*t-X0)/P)])-OFF)
    return min(q),float(np.mean(q))
S=lambda q:sum(q[j][0]*q[(j+1)%len(q)][1]-q[(j+1)%len(q)][0]*q[j][1] for j in range(len(q)))
def one(o):
    p=o['p'] if S(o['p'])<0 else o['p'][::-1];y0,yg=ground(p);FT.MOD={0:dict(i=0,p=p,yg=yg)};MOD0=FT.MOD
    _,f=FT.work(0);out=[]
    if not f or f['fit']>.45:
        return [dict(p=p,h=R2(o['h']-(yg+.14-(yg))-.08),y=[R2(y0),R2(yg)],k=o['k'])] if o['fill']>.8 else []
    cs,sn=math.cos(f['th']),math.sin(f['th']);cx,cz=f['c'];wd=lambda a,q:(cx+a*cs-q*sn,cz+a*sn+q*cs)
    for q in f['parts']:
        g=Polygon(q['p'],q['ho'])
        if q['k']=='shed' and np.ptp(pred('shed',q['a'],*np.array(q['p']).T))<.3:q=dict(q,k='flat',a=[float(pred('shed',q['a'],np.array([g.centroid.x]),np.array([g.centroid.y]))[0])])
        ys=pred(q['k'],q['a'],*np.array(q['p']).T);e=float(ys.min())
        if g.area<5 or q['k']=='flat' and e<1.6:continue
        m=mesh(q);
        if m:e=min(e,min(w[2] for w in m[0]))
        if e<1.2:m=None;e=float(np.median(ys))
        P2=[[R2(t) for t in wd(*a)] for a in q['p']]
        if S(P2)>0:P2=P2[::-1]
        d=dict(p=P2,h=R2(e),y=[R2(y0),R2(yg)],k=o['k'])
        if m and max(w[2] for w in m[0])-e>.12:d['v']=[[R2(s) for s in wd(w[0],w[1])]+[R2(w[2])] for w in m[0]];d['t']=m[1]
        else:d['h']=R2(e-.08)
        out.append(d)
    return out
def box_(x0,z0,x1,z1):return [[x0,z0],[x0,z1],[x1,z1],[x1,z0]]
if __name__=='__main__':
    os.environ['OMP_NUM_THREADS']='1'
    with ProcessPoolExecutor(4) as ex:L=list(ex.map(one,r,chunksize=10));C=list(ex.map(colour,[q['p'] for l in L for q in l],chunksize=30))
    N=[q for l in L for q in l];print('parts',len(N),'empty',sum(not l for l in L))
    from collections import Counter
    for q,c in zip(N,C):q['r'],q['c']=c
    print(Counter(q['r'] for q in N),Counter('v' in q for q in N),np.percentile([q['h'] for q in N],[0,5,50,95,100]))
    json.dump(N,open(W+'/newb.json','w'))

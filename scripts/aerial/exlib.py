import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
from conf import *
from shapely.ops import split as csplit
import collections
CONF=set(json.load(open(W+'/conflict.json')))
NEW={913,914,4134,5738,5428,3208,4156,3992,1902,3206,1840,1635,6368,575,2695,1070,5597}
SRC={b['i']:b for b in json.load(open(AERIAL+'/models.json'))}
RUIN={497:2.6,4205:3.0,4208:2.4,3290:2.6};OPEN={}
CROP={1661,74,1590,1278,501,1037,3658,6408,2731,5995,4241,5713,1551,1793,2549,1070}-NEW
SKIPT={59,904,2551,3092,3094,3098,3091,3189,3568,3933,4290,5626,5849,6045,5701,4834,1663,5485,672,3308,3636,5298,585}
EXEMPT={4078,4089,4211,490,545,3343,3465,3902,3628,3629,3630,3631,3641,1621,3123,4087,61,1662,5260,3271,3898,1542,4813,5224,557,49,3375,1149,1450,2583,3651,3619,3618,3642}
TP={int(k):[q[0] for q in v] for k,v in json.load(open(W+'/treeparts.json')).items() if int(k) not in EXEMPT and v[0][4]>0}
FORCEQ={3080,3286,3975,3991,4328,4493,2435}
R2=lambda q:round(float(q),2)
def cut(g,ln):
    try:return [q for q in csplit(g,ln).geoms if q.geom_type=='Polygon' and q.area>1e-4]
    except Exception:return [g]
def tri(faces):
    """faces: list of (polygon in uv, plane function)"""
    v=[];ix={};t=[]
    def V(a,b,y):
        k=(round(a,3),round(b,3),round(y,2))
        if k not in ix:ix[k]=len(v);v.append((a,b,y))
        return ix[k]
    for g,f in faces:
        for q in sh.constrained_delaunay_triangles(g).geoms:
            c=list(q.exterior.coords)[:3];n=[V(a,b,f(a,b)) for a,b in c]
            if len(set(n))==3:t.append(n)
    return v,t
def mesh(q):
    g=Polygon(q['p'],q['ho']);k,a=q['k'],q['a'];fp=lambda x,y:float(pred(k,a,np.array([x]),np.array([y]))[0]);b=g.bounds;big=1e3
    if k=='flat':return None
    ls=[]
    if k in('gable','hip'):
        ax,c=a[0],a[1];ls.append(LineString([(-big,c),(big,c)]) if ax==0 else LineString([(c,-big),(c,big)]))
        if k=='hip':
            R,sl,sr,mid,t,e,sg=a[2:]
            for s in((1,-1) if sg==0 else(sg,)):
                # crease between end slope and each side: e*(s(b-mid)-t)=sl*(c-a) or sr*(a-c)
                for m,d in((sl,-1),(sr,1)):
                    L=80;w=L*e/m;A=(mid+s*t,c);B=(mid+s*(t+L),c+d*w);ls.append(LineString([A,B] if ax==0 else [A[::-1],B[::-1]]))
    pcs=[g]
    # hip creases start on the ridge: cut with the ridge first, then add the creases per half
    for n,l in enumerate(ls):
        nx=[]
        for p in pcs:nx+=cut(p,l) if l.intersects(p) else [p]
        pcs=nx
    return tri([(p,fp) for p in pcs])
def circ(p):
    pl=Polygon(p);return len(p)>=8 and 4*math.pi*pl.area/pl.length**2>.94
ADS=[(a['x'],a['z']) for a in json.load(open(REPO+'/public/data/rs-ad-surfaces90.json'))]
T_=sh.STRtree([Polygon(b['p']).buffer(0) for b in SRC.values()]);K_=list(SRC);ADB={K_[j] for a in ADS for j in T_.query(sh.Point(a).buffer(1.5),predicate='intersects')}
print('ad walls',len(ADB),'gone with ads',ADB&REM)
def main():
    ok=[i for i,r in F.items() if r['cur']>.45 and i not in REM and CC.get(i,{}).get('low',0)<.7 and r['fit']<.3 and r['in3']>.6 and r['cur']-r['fit']>.3];ok+= [i for i in CROP if i not in ok and i in F and F[i]['fit']<.4]
    out={};why=collections.Counter();voids=[]
    for i in sorted(set(ok)):
        b=MOD[i];r=F[i];c=b['c'];fl=set(b.get('flags',[]))
        if i in SKIPT:why['tree']+=1;continue
        if i in NEW or i in CONF or i in RUIN or SRC[i]['source'] in('ortho','landmark','square','fence') or SRC[i]['kind'] in('openSite',) or c in('canopy','bridge'):why['skip']+=1;continue
        sl,E,jj,ii,x,z=cells(i,2)
        if len(jj)<16:sl,E,jj,ii,x,z=cells(i,1)
        H=np.asarray(dsm[sl])[jj,ii]-OFF;C=np.asarray(m1[sl])[jj,ii];e=(H-C);e=e[~np.isnan(e)];d=float(np.median(e));dev=float(np.median(abs(e-d)));p80=float(np.percentile(abs(e-d),80))
        block=c in('cinziak','tower')
        if i not in FORCEQ and (block or (dev<.22 and p80<.6) or ({'square','squareRoof','amphitheatre'}&fl and dev<.6)):
            if abs(d)<.4 or (block and abs(d)<.6):why['small']+=1;continue
            if block and dev>.8:why['block?']+=1;continue
            h=b['h']+d
            if i in ADB and d<0:why['ad']+=1;continue
            if h<1.2:why['lowh']+=1;continue
            out[i]=dict(d=R2(d));why['lift']+=1;continue
        if i in ADB:why['ad']+=1;continue
        if {'square','squareRoof','amphitheatre'}&fl:why['sq']+=1;continue
        p=np.array(b['p'],float);th=r['th'];cs,sn=math.cos(th),math.sin(th);cx,cz=r['c'];wd=lambda a,q:(cx+a*cs-q*sn,cz+a*sn+q*cs);uv=lambda X,Z:((X-cx)*cs+(Z-cz)*sn,-(X-cx)*sn+(Z-cz)*cs)
        parts=[]
        if circ(b['p']):
            rr=np.hypot(x-cx,z-cz);y=H-(b['yg']+.14);k=~np.isnan(y);A=np.c_[np.ones(k.sum()),rr[k]];w=irls(A,y[k]);rad=float(np.mean(np.hypot(*(p-[cx,cz]).T)));eav=float(w[0]+w[1]*rad)
            if w[1]<-.05 and cost(y[k]-A@w)<.8:
                n=len(p);parts=[dict(p=b['p'],e=list(range(n)),h=R2(eav),v=[[R2(a),R2(q),R2(eav)] for a,q in p]+[[R2(cx),R2(cz),R2(w[0])]],t=[[j,(j+1)%n,n] for j in range(n)])]
        if not parts:
            for q in r['parts']:
                g=Polygon(q['p'],q['ho'])
                if q['k']=='shed':
                    ys=pred('shed',q['a'],*np.array(q['p']).T)
                    if np.ptp(ys)<.3:q=dict(q,k='flat',a=[float(pred('shed',q['a'],np.array([g.centroid.x]),np.array([g.centroid.y]))[0])])
                ys=pred(q['k'],q['a'],*np.array(q['p']).T);eav=float(ys.min())
                if q['k']=='flat' and eav<1.2 or g.area<.8:voids.append((i,round(g.area),round(eav,1)));continue
                if q['ho']:why['hole']+=1
                m=mesh(q);
                if m:eav=min(eav,min(w[2] for w in m[0]))
                eav=max(eav,1.0)
                P2=[wd(*a) for a in q['p']];n=len(P2);pp=[]
                # snap to source corners
                for a in P2:
                    dd=np.hypot(*(p-a).T);j=int(dd.argmin());pp.append([float(p[j][0]),float(p[j][1])] if dd[j]<.02 else [round(a[0],3),round(a[1],3)])
                e=[]
                for j in range(n):
                    A,B=np.array(pp[j]),np.array(pp[(j+1)%n]);hit=-1
                    for k in range(len(p)):
                        s=LineString([p[k],p[(k+1)%len(p)]]) if not np.allclose(p[k],p[(k+1)%len(p)]) else None
                        if s and s.distance(sh.Point(A))<.03 and s.distance(sh.Point(B))<.03:hit=k if abs(s.length-np.hypot(*(B-A)))<.06 else k+1000;break
                    e.append(hit)
                # keep the winding of the source plan
                o=dict(p=pp,e=e,h=R2(eav))
                if q['ho']:o['ho']=[[[R2(s) for s in wd(*a)] for a in h] for h in q['ho']]
                if m and max(w[2] for w in m[0])-eav>.12:
                    o['v']=[[round(s,3) for s in wd(w[0],w[1])]+[R2(w[2])] for w in m[0]];o['t']=m[1]
                if 'v' not in o:o['h']=R2(o['h']-.08)
                parts.append(o)
        if i in TP:
            ok_=[o for j,o in enumerate(parts) if j not in TP[i]]
            if not ok_:why['tree']+=1;continue
            ok_.sort(key=lambda o:o['h']);ar=np.cumsum([Polygon(o['p']).area for o in ok_]);hh=ok_[int(np.searchsorted(ar,ar[-1]/2))]['h']
            for j in TP[i]:
                if j<len(parts):o=parts[j];o['h']=hh;o.pop('v',None);o.pop('t',None)
            why['treepart']+=1
        if not parts:why['none']+=1;continue
        S=lambda q:sum(q[j][0]*q[(j+1)%len(q)][1]-q[(j+1)%len(q)][0]*q[j][1] for j in range(len(q)))
        for o in parts:
            if S(o['p'])*S(b['p'])<0:o['p']=o['p'][::-1];o['e']=o['e'][::-1][1:]+o['e'][::-1][:1]
        out[i]=dict(q=parts);why['shape']+=1
    print(why);print('voids',len(voids),sorted(voids,key=lambda v:-v[1])[:80]);json.dump(voids,open(W+'/voids.json','w'))
    res=dict(source='ÚGKK SR, DMP 1.0 a DMR 5.0 (letecké laserové skenovanie), CC BY 4.0. Heights in metres above the street datum of each building.',gone=sorted(REM),ruins=RUIN,roofs={str(k):v for k,v in out.items()})
    json.dump(res,open(REPO+'/src/data/aerial-buildings.json','w'),separators=(',',':'),ensure_ascii=False)


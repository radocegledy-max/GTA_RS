# v54. Street pavement strips checked one by one against building footprints,
# fences confirmed by the 2019-20 airborne lidar, and the 2024 orthophoto.
# Inputs are scratch files of the session (dump of the strips from the built
# model, ortho mosaic, nDSM); the result is src/data/sidewalk-cuts54.json.
# Run from the scratch directory: python3 scripts/roads54/sidewalk_cuts54.py
import json,math,sys,numpy as np
sys.path.insert(0,'.')
from shapely.geometry import Polygon,LineString
from shapely.strtree import STRtree
from an3 import cls,hgt,D
from lid import ridge
A='/tmp/claude-0/s/895844480482/scratchpad/ag/cesty2/'
B=[Polygon([q[:2] for q in b['p']]).buffer(0) for b in D['models'] if b.get('p') and len(b['p'])>=3]
BI=[b['i'] for b in D['models'] if b.get('p') and len(b['p'])>=3]
bt=STRtree(B)
F=json.load(open(A+'public/data/rs-fences90.json'))
aud=json.load(open(A+'scripts/rs-fences53-audit.json'))['not_added_on_model_sidewalk']
FS=[(f[:4],'plot %d'%k)+ridge(*f[:4]) for k,f in enumerate(F)]
FS=[f for f in FS if f[2]>=.5]+[(f['seg'][:4],'lidar-plot',f['ridge_frac'],f['lidar_h']) for f in aud]
FL=[LineString([f[0][:2],f[0][2:4]]) for f in FS];ft=STRtree(FL)
print('lidar-confirmed fences',len(FS))
out={'note':'v54: pásy chodníkov popri uliciach. none = strana bez chodníka (ortofoto 2024 ukazuje zeleň), runs = úseky [od m, do m, najväčšia šírka m (0 = nič), dôvod] v staničení rozdelenej osi cesty. x,z = prvý bod cesty (kontrola, že položka patrí k tej istej geometrii).','roads':{}}
aud_out=[]
for st in D['strips']:
    r=st['road'];P=np.array(st['pts']);rd=D['roads'][r];ent={}
    for side,wi,bi,sg,allow in(('L',5,9,1,st['allowL']),('R',6,10,-1,st['allowR'])):
        if not allow:continue
        ok=(P[:,bi]==0)&(P[:,8]==0)&(P[:,11]==1)
        if ok.sum()<2:continue
        off=np.arange(.25,3.6,.25)
        X=P[:,0][:,None]+sg*P[:,2][:,None]*(P[:,4][:,None]+off[None,:]);Z=P[:,1][:,None]+sg*P[:,3][:,None]*(P[:,4][:,None]+off[None,:])
        C=cls(X,Z);H=hgt(X,Z);inw=off[None,:]<=P[:,wi][:,None]
        vis=(C!=0)&(C!=3)&(H<2.0)&inw
        v=vis[ok];n=v.sum()
        veg=float(((C[ok]==1)&v).sum()/max(1,n));pav=float((((C[ok]==2)|(C[ok]==5))&v).sum()/max(1,n));visf=float(v.sum()/max(1,inw[ok].sum()));miss=float((C[ok]==0).mean())
        m=float(ok.sum()*2.1)
        # the same test 0-3.5 m from the kerb: a pavement set back behind a verge is not "no pavement"
        allv=(C[ok]!=0)&(C[ok]!=3)&(H[ok]<2.0)
        wide=float(((C[ok]==1)&allv).sum()/max(1,allv.sum()))
        if m>=15 and visf>=.25 and veg>=.4 and pav<=.3 and wide>=.4:
            ent[side]={'none':True,'veg':round(veg,2),'veg_0_3.5m':round(wide,2),'pav':round(pav,2),'vis':round(visf,2),'m':round(m),'ortho_missing':round(miss,2)}
            aud_out.append(('S%d%s'%(r,side),rd['n'],'none',round(m),round(veg,2),round(pav,2)))
            continue
        lim=np.full(len(P),9.);why=['']*len(P)
        def setlim(i,w,t):
            if w<lim[i]:lim[i]=w;why[i]=t
        # vegetation runs: every visible cell of the strip is vegetation, at least two cells seen
        allveg=ok&(vis.sum(1)>=2)&(((C==1)|~vis).all(1))
        i=0
        while i<len(P):
            if allveg[i]:
                j=i
                while j+1<len(P) and allveg[j+1]:j+=1
                if j-i+1>=4:
                    for k in range(i,j+1):setlim(k,0,'ortofoto: zeleň')
                i=j+1
            else:i+=1
        # buildings and confirmed fences across the strip
        for i in range(len(P)):
            if not ok[i]:continue
            for t in(0,.5):
                if t and i+1>=len(P):continue
                a=P[i] if not t else (P[i]+P[i+1])/2
                w=a[wi];k0=(a[0]+sg*a[2]*a[4],a[1]+sg*a[3]*a[4]);k1=(a[0]+sg*a[2]*(a[4]+w),a[1]+sg*a[3]*(a[4]+w))
                ray=LineString([k0,k1]);best=9;tag=''
                for q in bt.query(ray):
                    g=B[q]
                    if not g.intersects(ray):continue
                    x=ray.intersection(g)
                    d=min(ray.project(__import__('shapely').geometry.Point(c)) for c in (x.coords if x.geom_type=='LineString' else [c for gg in getattr(x,'geoms',[]) for c in getattr(gg,'coords',[])] or [(k0[0],k0[1])]))
                    if d+.13<best and d+.38<w:best=d+.13;tag='budova %d'%BI[q]
                for q in ft.query(ray):
                    x=FL[q].intersection(ray)
                    if x.is_empty:continue
                    d=ray.project(x.representative_point())-.08
                    if d<best:best=d;tag='%s (lidar %.2f, %.1f m)'%(FS[q][1],FS[q][2],FS[q][3])
                if best<w-.05:
                    for k in([i] if not t else [i,i+1]):
                        if ok[k]:setlim(k,0 if best<.75 else round(best,2),tag)
        runs=[];i=0
        while i<len(P):
            if lim[i]<9:
                j=i
                while j+1<len(P) and lim[j+1]<9 and (lim[j+1]==0)==(lim[i]==0) and abs(lim[j+1]-lim[i])<=.3:j+=1
                tags=sorted(set(why[i:j+1]))
                runs.append([round(float(P[i,7])-1.06,1),round(float(P[j,7])+1.06,1),float(min(lim[i:j+1])),'; '.join(tags)[:120]])
                i=j+1
            else:i+=1
        if runs:
            ent[side]={'runs':runs}
            aud_out.append(('S%d%s'%(r,side),rd['n'],'runs',len(runs),round(sum(q[1]-q[0] for q in runs if q[2]==0)),round(sum(q[1]-q[0] for q in runs if q[2]>0))))
    if ent:out['roads'][str(r)]={'x':rd['p'][0][0],'z':rd['p'][0][1],'n':rd['n'],**ent}
json.dump(out,open(A+'src/data/sidewalk-cuts54.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(aud_out,open('cuts54_audit.json','w'),ensure_ascii=False)
no=[a for a in aud_out if a[2]=='none'];ru=[a for a in aud_out if a[2]=='runs']
print('sides removed',len(no),'m',sum(a[3] for a in no));print('sides with runs',len(ru),'removed m',sum(a[4] for a in ru),'narrowed m',sum(a[5] for a in ru))
for a in no:print(a)
for a in sorted(ru,key=lambda a:-(a[4]+a[5]))[:40]:print(a)

# v54. Rows of parking stalls measured on the 2024 orthophoto, aisle by aisle.
# For every service road and side: how far the hard surface reaches from the
# axis (0.5 m mosaic, no vegetation, no building, lidar nDSM < 2.5 m), where
# the next parallel aisle lies, and - on the native 0.2 m photo - whether the
# band shows the 2.2-3.1 m rhythm of stall lines or parked cars. Only bands
# with that rhythm become rows; pitch and count come from the rhythm.
# Result: src/data/parking54.json.
import json,math,sys,numpy as np
sys.path.insert(0,'.');sys.path.insert(0,'/tmp/claude-0/s/895844480482/scratchpad/work')
from shapely.geometry import LineString,Polygon,Point
from shapely.strtree import STRtree
from shapely import prepared
from an3 import cls,hgt
from oimg import px,OT
from PIL import Image
import os
A='/tmp/claude-0/s/895844480482/scratchpad/ag/cesty2/'
D=json.load(open('sw1.json'))
B=[Polygon([q[:2] for q in b['p']]).buffer(0) for b in D['models'] if b.get('p') and len(b['p'])>=3];bt=STRtree(B)
RD=[r for r in D['roads'] if len(r['p'])>=2 and r['prof'][4] and not r['area53']]
RL=[LineString(r['p']) for r in RD];rt=STRtree(RL)
_t={}
def tile(X,Y):
    k=(X,Y)
    if k not in _t:
        f=f'{OT}/{X}_{Y}.jpg'
        _t[k]=np.asarray(Image.open(f).convert('L').resize((256,256)),float) if os.path.exists(f) else None
        if len(_t)>600:_t.pop(next(iter(_t)))
    return _t[k]
def native(x,z):
    u,v=px(x,z);t=tile(int(u//256),int(v//256))
    return float('nan') if t is None else t[int(v%256),int(u%256)]
def inb(x,z):
    p=Point(x,z)
    return any(B[q].contains(p) for q in bt.query(p))
rows=[];cand=0
CACHE=os.path.exists('parking_cand.json') and '--fresh' not in sys.argv
if CACHE:rows=json.load(open('parking_cand.json'))
for r in ([] if CACHE else RD):
    if r['t']!='service' or r['bridge']:continue
    p=r['p'];hw=r['prof'][1]/2;acc=0
    for i in range(len(p)-1):
        a,b=p[i],p[i+1];L=math.hypot(b[0]-a[0],b[1]-a[1])
        if L<12:acc+=L;continue
        dx,dz=(b[0]-a[0])/L,(b[1]-a[1])/L
        for sgn,side in((1,'L'),(-1,'R')):
            nx,nz=-dz*sgn,dx*sgn
            S=np.arange(.5,L,1.0);off=np.arange(0,24.01,.5)
            X=a[0]+dx*S[:,None]+nx*off[None,:];Z=a[1]+dz*S[:,None]+nz*off[None,:]
            C=cls(X,Z);H=hgt(X,Z);hard=(C!=1)&(C!=0)&(H<2.5)
            ext=np.zeros(len(S));par=np.full(len(S),np.nan)
            for k in range(len(S)):
                e=0
                for j in range(len(off)):
                    if not hard[k,j] and (j+1>=len(off) or not hard[k,j+1]):break
                    e=off[j]
                # a building ends the surface
                ray=LineString([(X[k,0],Z[k,0]),(X[k,-1],Z[k,-1])])
                for q in bt.query(ray):
                    x=B[q].intersection(ray)
                    if not x.is_empty:e=min(e,ray.project(Point(x.coords[0] if x.geom_type=='LineString' else x.representative_point().coords[0]))-.3)
                for q in rt.query(ray):
                    o=RD[q]
                    if o is r:continue
                    x=RL[q].intersection(ray)
                    if x.is_empty:continue
                    c=x.representative_point();d=ray.project(c)
                    if d<1:continue
                    if o['t']=='service':
                        s2=RL[q].project(c);u=RL[q].interpolate(max(0,s2-1));w=RL[q].interpolate(min(RL[q].length,s2+1))
                        ux,uz=w.x-u.x,w.y-u.y;ul=math.hypot(ux,uz) or 1
                        if abs(ux*dx+uz*dz)/ul>.85:par[k]=d if not par[k]==par[k] else min(par[k],d)
                        else:e=min(e,d-o['prof'][1]/2)
                    else:e=min(e,d-o['prof'][1]/2)
                ext[k]=e
            # band of stalls: between two aisles it sits in the middle, at the edge of a lot along the outer rim
            inner=np.full(len(S),np.nan);outer=np.full(len(S),np.nan)
            for k in range(len(S)):
                if par[k]==par[k] and ext[k]>=par[k]-2.5:
                    if par[k]>=13:outer[k]=par[k]/2;inner[k]=par[k]/2-5
                elif ext[k]>=6.5 and not par[k]==par[k]:outer[k]=ext[k];inner[k]=ext[k]-5
            k=0
            while k<len(S):
                if outer[k]==outer[k]:
                    j=k
                    while j+1<len(S) and outer[j+1]==outer[j+1] and abs(outer[j+1]-outer[k])<1.6 and (par[j+1]==par[j+1])==(par[k]==par[k]):j+=1
                    if S[j]-S[k]>=11:
                        cand+=1
                        o=float(np.median(outer[k:j+1]));inn=o-5;s0=S[k]-.5;s1=S[j]+.5
                        # rhythm on the native photo
                        ss=np.arange(s0,s1,.2);dd=np.arange(inn+.8,o-.79,.4)
                        M=np.array([[native(a[0]+dx*s+nx*d,a[1]+dz*s+nz*d) for d in dd] for s in ss])
                        if np.isnan(M).mean()<.1 and len(ss)>=50:
                            M=np.nan_to_num(M,nan=np.nanmean(M))
                            best=(0,0)
                            for row in M.T:           # one profile per depth: lines and cars repeat at every depth
                                pr=row-np.convolve(row,np.ones(31)/31,'same')
                                if pr.std()<2:continue
                                pr=(pr-pr.mean())/pr.std();n=len(pr)
                                ac=[float((pr[:n-l]*pr[l:]).mean()) for l in range(0,33)]
                                for l in range(11,16):
                                    if ac[l]>ac[l-1] and ac[l]>=ac[l+1] and 2*l<33:
                                        sc=(ac[l]+ac[2*l])/2
                                        if sc>best[0]:best=(sc,l*.2)
                            prm=M.mean(1);prm=prm-np.convolve(prm,np.ones(31)/31,'same')
                            sc2=0;pitch2=0
                            if prm.std()>1:
                                prm=(prm-prm.mean())/prm.std();n=len(prm);ac=[float((prm[:n-l]*prm[l:]).mean()) for l in range(0,33)]
                                for l in range(11,16):
                                    if ac[l]>ac[l-1] and ac[l]>=ac[l+1]:
                                        if (ac[l]+ac[2*l])/2>sc2:sc2=(ac[l]+ac[2*l])/2;pitch2=l*.2
                            Xs=a[0]+dx*ss[:,None]+nx*dd[None,:];Zs=a[1]+dz*ss[:,None]+nz*dd[None,:]
                            Cs=cls(Xs,Zs)
                            rows.append({'road':r['i'],'side':side,'seg':i,'x1':round(a[0]+dx*s0,2),'z1':round(a[1]+dz*s0,2),'x2':round(a[0]+dx*s1,2),'z2':round(a[1]+dz*s1,2),'n':[round(nx,4),round(nz,4)],
                              'inner':round(inn,2),'outer':round(o,2),'len':round(s1-s0,1),'double':bool(par[k]==par[k]),'aisle_gap':round(float(np.nanmedian(par[k:j+1])),1) if par[k]==par[k] else None,
                              'rhythm':round(max(best[0],sc2),2),'pitch':best[1] if best[0]>=sc2 else pitch2,'bright':round(float(np.median(M))),'light_share':round(float(((Cs==2)).mean()),2)})
                    k=j+1
                else:k+=1
        acc+=L
if not CACHE:json.dump(rows,open('parking_cand.json','w'))
print('bands tested',cand,'with photo',len(rows))
import collections
print(np.percentile([q['rhythm'] for q in rows],[10,25,50,75,90]))
for q in rows:
    if -260<q['x1']<-80 and 720<q['z1']<880:print(q)

# ---- selection -------------------------------------------------------------
# kept: (a) a pale paved band between two parallel asphalt aisles (the paving of
# the stalls differs from the aisle), or (b) a band with the stall rhythm
# (score >= 0.25). Dropped: bands beside railway tracks (platforms) and bands
# where the lidar shows something higher than 2.5 m on more than 10 % of cells.
osm=json.load(open(A+'public/data/rimavska-sobota-osm.json'))
rails=[LineString(w['p'] if isinstance(w,dict) else w) for w in osm.get('railways',[]) if len(w['p'] if isinstance(w,dict) else w)>=2]
keep=[]
for q in rows:
    why='pale paving between two aisles' if q['double'] and q['light_share']>=.6 else 'stall rhythm' if q['rhythm']>=.25 else None
    if not why:continue
    n=q['n'];mid=((q['x1']+q['x2'])/2+n[0]*(q['inner']+2.5),(q['z1']+q['z2'])/2+n[1]*(q['inner']+2.5))
    band=LineString([(q['x1']+n[0]*(q['inner']+2.5),q['z1']+n[1]*(q['inner']+2.5)),(q['x2']+n[0]*(q['inner']+2.5),q['z2']+n[1]*(q['inner']+2.5))])
    if any(r.distance(band)<9 for r in rails):continue
    t=np.linspace(0,1,max(2,int(q['len'])));dd=np.arange(q['inner']+.5,q['outer'],1.)
    X=q['x1']+(q['x2']-q['x1'])*t[:,None]+n[0]*dd[None,:];Z=q['z1']+(q['z2']-q['z1'])*t[:,None]+n[1]*dd[None,:]
    if (hgt(X,Z)>2.5).mean()>.1:continue
    pale=q['light_share']>=.6 and q['bright']>=190
    pitch=q['pitch'] if q['rhythm']>=.25 and q['pitch'] else 2.5
    keep.append({**{k:(float(v) if isinstance(v,(np.floating,)) else v) for k,v in q.items()},'why':why,'surface':'pavers' if pale else 'asphalt','pitch':round(float(pitch),2),'pitch_measured':bool(q['rhythm']>=.25 and q['pitch']),'stalls':int(q['len']//pitch)})
out={'note':'v54: rady parkovacích státí zmerané z ortofota 2024. Rad = pás medzi inner a outer (m od osi uličky road, na strane n) od (x1,z1) po (x2,z2). why = dôkaz (svetlá dlažba medzi dvoma uličkami, alebo rytmus čiar/áut 2,2-3,1 m na natívnej snímke, rhythm = sila). pitch = rozstup státí; pitch_measured=false: rozstup 2,5 m je predpoklad (na prázdnej ploche čiary nevidno). Státia kolmé na uličku. Ulička = pás od okraja cesty po inner.','rows':[k for k in keep if k['pitch_measured']],
     'not_drawn_note':'Svetlé dlaždené pásy medzi uličkami (Kaufland a i.) zmerané, ale nekreslené: z výšky pôsobili ako záplaty na fotopodklade, kým nie je vyplnená celá plocha parkoviska.',
     'not_drawn':[k for k in keep if not k['pitch_measured']]}
json.dump(out,open(A+'src/data/parking54.json','w'),ensure_ascii=False,separators=(',',':'))
keep_all=keep;keep=out['rows']
print('measured bands',len(keep_all),'rows drawn',len(keep),'stalls',sum(k['stalls'] for k in keep),'m',round(sum(k['len'] for k in keep)),'pavers',sum(k['surface']=='pavers' for k in keep),'measured pitch',sum(k['pitch_measured'] for k in keep))

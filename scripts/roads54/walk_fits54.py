# v54. Mapped walks that lie on a fence confirmed by the airborne lidar are
# moved off it, piece by piece: the walk keeps to the side it is on, between
# the fence and the kerb of the nearest carriageway; where less than 1.5 m is
# left it is narrowed to what is left, and below 0.8 m that piece is dropped.
# Result: src/data/walk-fits54.json, one entry per walk with the numbers.
import json,math,sys,os,numpy as np
sys.path.insert(0,'.')
from shapely.geometry import LineString,Point,Polygon
from shapely.strtree import STRtree
from lid import ridge
A='/tmp/claude-0/s/895844480482/scratchpad/ag/cesty2/'
D=json.load(open('sw0.json'))
F=json.load(open(A+'public/data/rs-fences90.json'))
aud=json.load(open(A+'scripts/rs-fences53-audit.json'))['not_added_on_model_sidewalk']
FS=[]
for k,f in enumerate(F):
    L=math.hypot(f[2]-f[0],f[3]-f[1])
    if L<1:continue
    fr,h=ridge(*f[:4])
    if fr>=.5:FS.append((f[:4],'plot %d'%k,round(fr,2),round(h,1)))
for f in aud:FS.append((f['seg'][:4],'lidar-plot',f['ridge_frac'],f['lidar_h']))
FL=[LineString([f[0][:2],f[0][2:4]]) for f in FS];ft=STRtree(FL)
RL=[];RW=[]
for r in D['roads']:
    if r['prof'][4] and len(r['p'])>=2 and not r['area53']:RL.append(LineString(r['p']));RW.append(r['prof'][1]/2)
rt=STRtree(RL)
B=[Polygon([q[:2] for q in b['p']]).buffer(0) for b in D['models'] if b.get('p') and len(b['p'])>=3];bt=STRtree(B)
out={'note':'v54: chodníky (walks) odsunuté z plotov potvrdených lidarom. Kľúč = sourceWay a prvý bod pôvodnej čiary; pieces = nové úseky [čiara, šírka]; meas = merania (plot, strana, vzdialenosť plota od osi chodníka, voľná šírka po okraj vozovky).','walks':[]}
rep=[]
for wi,w in enumerate(D['walks']):
    if w.get('bridge') or w.get('zebra') or len(w['p'])<2:continue
    line=LineString(w['p']);L=line.length;hw=w['width']/2
    if L<3:continue
    if not any(FL[q].distance(line)<hw for q in ft.query(line.buffer(hw+.3))):continue
    n=max(2,int(math.ceil(L/1.5)));S=[L*i/n for i in range(n+1)]
    P=[];N=[]
    for s in S:
        a=line.interpolate(max(0,s-.4));b=line.interpolate(min(L,s+.4));dx,dz=b.x-a.x,b.y-a.y;l=math.hypot(dx,dz) or 1
        c=line.interpolate(s);P.append((c.x,c.y));N.append((-dz/l,dx/l))
    lo=[-hw]*len(S);hi=[hw]*len(S);meas=[];hit=[False]*len(S)
    for i,(p,nrm) in enumerate(zip(P,N)):
        cross=LineString([(p[0]-nrm[0]*4,p[1]-nrm[1]*4),(p[0]+nrm[0]*4,p[1]+nrm[1]*4)])
        fl=None;fr_=None
        for q in ft.query(cross):
            x=FL[q].intersection(cross)
            if x.is_empty:continue
            # only fences running along the walk
            f=FS[q][0];fx,fz=f[2]-f[0],f[3]-f[1];fl_=math.hypot(fx,fz)
            if abs((fx*nrm[0]+fz*nrm[1])/fl_)>.5:continue
            c=x.representative_point();d=(c.x-p[0])*nrm[0]+(c.y-p[1])*nrm[1]
            if abs(d)<hw+.12:
                hit[i]=True
                if d>=0:hi[i]=min(hi[i],d-.12);fr_=(q,d)
                else:lo[i]=max(lo[i],d+.12);fl=(q,d)
        if hit[i]:
            # room on the open side: up to the kerb of the nearest carriageway or a building
            for sgn,arr in((1,hi),(-1,lo)):
                if (sgn>0 and fr_) or (sgn<0 and fl):continue
                room=3.0
                for q in rt.query(cross):
                    x=RL[q].intersection(cross)
                    if x.is_empty:continue
                    c=x.representative_point();d=((c.x-p[0])*nrm[0]+(c.y-p[1])*nrm[1])*sgn
                    if d>0:room=min(room,d-RW[q]+.05)
                    else:room=min(room,max(0,RW[q]+d)*-1) if RW[q]+d>0 else room
                for q in bt.query(cross):
                    x=B[q].intersection(cross)
                    if x.is_empty:continue
                    ds=[((cx-p[0])*nrm[0]+(cz-p[1])*nrm[1])*sgn for cx,cz in (x.coords if x.geom_type=='LineString' else [])]
                    ds=[d for d in ds if d>0]
                    if ds:room=min(room,min(ds)-.1)
                if sgn>0:hi[i]=max(lo[i],min(room,lo[i]+2*hw))
                else:lo[i]=min(hi[i],max(-room,hi[i]-2*hw))
            q,d=(fr_ or fl);meas.append([round(S[i],1),FS[q][1],FS[q][2],FS[q][3],round(d,2),round(hi[i]-lo[i],2)])
    if not any(hit):continue
    # taper 3 m into the untouched line
    ctr=[(a+b)/2 if h else 0. for a,b,h in zip(lo,hi,hit)];wid=[(b-a) if h else 2*hw for a,b,h in zip(lo,hi,hit)]
    for _ in range(2):
        c2=ctr[:];w2=wid[:]
        for i in range(len(S)):
            if not hit[i]:
                nb=[j for j in(i-1,i+1) if 0<=j<len(S)]
                c2[i]=max((ctr[j] for j in nb),key=abs)*.5 if nb else 0;w2[i]=min([2*hw]+[ (wid[j]+2*hw)/2 for j in nb if wid[j]>=.8])
        ctr,wid=c2,w2
    pieces=[];cur=None
    for i in range(len(S)):
        if wid[i]<.8:
            cur=None;continue
        wq=2*hw if wid[i]>=2*hw-.12 else math.floor(max(.8,wid[i])*10)/10
        pt=[round(P[i][0]+N[i][0]*ctr[i],2),round(P[i][1]+N[i][1]*ctr[i],2)]
        if cur and abs(cur['width']-wq)<.01:cur['p'].append(pt)
        else:
            if cur:cur['p'].append(pt)
            cur={'p':[pt],'width':wq};pieces.append(cur)
    # thin collinear points
    for pc in pieces:
        if len(pc['p'])>2:
            g=LineString(pc['p']).simplify(.04);pc['p']=[[round(x,2),round(z,2)] for x,z in g.coords]
    pieces=[pc for pc in pieces if len(pc['p'])>=2 and LineString(pc['p']).length>=1]
    moved=sum(1 for i in range(len(S)) if hit[i])*L/n;dropped=sum(1 for i in range(len(S)) if wid[i]<.8)*L/n
    out['walks'].append({'sourceWay':w['sourceWay'],'x':w['p'][0][0],'z':w['p'][0][1],'index':wi,'pieces':pieces,'moved_m':round(moved,1),'dropped_m':round(dropped,1),'max_shift_m':round(max(abs(c) for c in ctr),2),'meas':meas})
    rep.append((wi,w['sourceWay'],round(L,1),round(moved,1),round(dropped,1),round(max(abs(c) for c in ctr),2),len(pieces),sorted(set(round(pc['width'],2) for pc in pieces))))
json.dump(out,open(A+'src/data/walk-fits54.json','w'),ensure_ascii=False,separators=(',',':'))
print('walks fitted',len(rep),'moved m',round(sum(r[3] for r in rep)),'dropped m',round(sum(r[4] for r in rep)))
for r in sorted(rep,key=lambda r:-r[3]):print(r)

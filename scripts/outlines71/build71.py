# corner order: walls that stay keep their number, everything keyed by building and edge follows them
import json,sys,re,glob,collections,numpy as np
from shapely.geometry import Polygon,LineString,Point
from shapely.strtree import STRtree
A='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy/';O='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy.out/'
R=json.load(open(O+'refit.json'));ML=[b for b in json.load(open(O+'mA.json')) if b.get('p')];M={b['i']:b for b in ML if b.get('partOf') is None}
RAW={b['i']:b for b in json.load(open(A+'public/data/rs-buildings-3d.json'))}
NOTM={'wall-survey.json','rs-wall-details.json','rs-sidewalk-grass90.json','scan-registration.json','wall-reviews.json','rs-photo-walls.json','rs-relief.json','wall-colors54.json','wall-colors57.json','aprons53.json','wall-blends.json','outlines71.json','outline-roofs71.json'}
MEAS=collections.defaultdict(set)      # edges with openings measured or read from photographs
for f in glob.glob(A+'src/data/*.json')+glob.glob(A+'src/engine/*.js'):
    n=f.split('/')[-1]
    if n in NOTM:continue
    for a,b in re.findall(r"(?<![\d_.])(\d{1,7})_(\d{1,2})(?![\d_])",open(f).read()):
        if a in R:MEAS[int(a)].add(int(b))
FAC=json.load(open(A+'public/data/rs-scan-facades.json'))
for k in FAC['surveyViews']:
    a,b=k.split('_')
    if a in R:MEAS[int(a)].add(int(b))
FEAT=json.load(open(O+'edgeprops.json')) if __import__('os').path.exists(O+'edgeprops.json') else {}
for a,v in FEAT.items():
    for e in v:MEAS[int(a)].add(int(e))
OK=set('originalRoof referenceHeight use groundShift l r w rf estimate calibrated rise surveyRidge aerialShift ho west zbgis orthoRoofRgb houseEntry garageEntry sobotkaAccess photoGates photoGateSpans gateCounts surveyGates homeDoors sectionWindows sectionPaint buFootprint outbuilding laterFix52 roofFinish44 westGates roofMesh44 roofMesh45 photoRoof footprintShift54 roofFix53 roofFix54 roofFix58 roofFix67 roofMesh53 sectionEave cloudRoof90 roof46 garageSlope westRise measuredEave47 airborneRoof'.split())
polys=[Polygon(b['p']).buffer(0) for b in ML];TR=STRtree(polys)
ADS=[(a['x'],a['z']) for a in json.load(open(A+'public/data/rs-ad-surfaces90.json'))]
osm=json.load(open(A+'public/data/rimavska-sobota-osm.json'))
def clean(p,old):
    """drop corners that bend the outline by less than 0.3 m unless they are kept old ones needed for the shape"""
    p=[tuple(q) for q in p];ch=True
    while ch and len(p)>4:
        ch=False;best=None
        for i in range(len(p)):
            a,b,c=np.array(p[i-1]),np.array(p[i]),np.array(p[(i+1)%len(p)]);l=np.hypot(*(c-a))
            if l<1e-6:best=(0,i);break
            d=abs((b-a)[0]*(c-a)[1]-(b-a)[1]*(c-a)[0])/l
            isold=min(np.hypot(*(np.array(q)-b)) for q in old)<.02
            lim=.12 if isold else .32
            if d<lim and (best is None or d<best[0]):best=(d,i)
        if best:p.pop(best[1]);ch=True
    # jogs shorter than 0.6 m
    return p
def hold(new,old,e,sh):
    """put the measured wall e back into the new outline as it was; the rest of the longer wall continues it"""
    c,d=np.array(old[e])+sh,np.array(old[(e+1)%len(old)])+sh;k=np.hypot(*(d-c));t=(d-c)/k;nn=np.array([-t[1],t[0]]);n=len(new);best=None
    for u in range(n):
        a,b=np.array(new[u]),np.array(new[(u+1)%n]);l=np.hypot(*(b-a))
        if l<.5 or ((b-a)/l)@t<.985:continue
        off=max(abs((a-c)@nn),abs((b-c)@nn));ta,tb=(a-c)@t,(b-c)@t
        if off<1.0 and ta<.9 and tb>k-.9 and (best is None or off<best[0]):best=(off,u,ta,tb)
    if best is None:return new
    _,u,ta,tb=best;out=[tuple(q) for q in new];A=c+t*min(ta,0) if ta<-.6 else c;B=c+t*tb if tb>k+.6 else d
    out[u]=tuple(A);out[(u+1)%n]=tuple(B);ins=[]
    if ta<-.6:ins.append(tuple(c))
    if tb>k+.6:ins.append(tuple(d))
    return out[:u+1]+ins+out[u+1:]
def match(new,old,sh=(0,0)):
    """for every new edge the old edge it continues"""
    out=[];n=len(new);m=len(old)
    for i in range(n):
        a,b=np.array(new[i]),np.array(new[(i+1)%n]);l=np.hypot(*(b-a));best=None
        if l<.02:out.append(None);continue
        t=(b-a)/l;nn=np.array([-t[1],t[0]])
        for j in range(m):
            c,d=np.array(old[j])+sh,np.array(old[(j+1)%m])+sh;k=np.hypot(*(d-c))
            if k<.4 or ((d-c)/k)@t<.985:continue
            off=abs(((c+d)/2-a)@nn);u0,u1=sorted([(c-a)@t,(d-a)@t]);ov=min(l,u1)-max(0,u0)
            if off>1.6 or ov<.5*k:continue
            s=ov-off*1.2
            if best is None or s>best[0]:best=(s,j,off,(c-a)@t)
        out.append(best)
    # one old edge to one new edge
    own={}
    for i,b in enumerate(out):
        if b and (b[1] not in own or out[own[b[1]]][0]<b[0]):own[b[1]]=i
    return [ (b[1],b[2],b[3]) if b and own[b[1]]==i else None for i,b in enumerate(out)]
def place(new,mt,n0,meas):
    """array of corners in which matched edges have their old index; None = not possible"""
    n=len(new);cand=[i for i in range(n) if mt[i]]
    if not cand:return None
    def feasible(sel):
        # sel: new edge -> old index, circular order must agree with one wrap
        ks=sorted(sel);best=None
        st=min(ks,key=lambda i:sel[i]);ks=ks[ks.index(st):]+ks[:ks.index(st)]
        ol=[sel[i] for i in ks]
        if any(a>=b for a,b in zip(ol,ol[1:])):return None
        arr=[None]*0;res={}
        out=[]
        first=ol[0];lead=(ks[0]-ks[-1]-1)%n if len(ks)>1 else n-1
        before=min(first,lead)
        # corners before the first kept wall
        idx=[(ks[0]-before+t)%n for t in range(before)];out=idx+[idx[-1] if False else ks[0]]*0
        slots=idx;pad=first-before
        out=[('p',ks[0] if not idx else idx[0])]*pad+[('e',i) for i in slots]
        for a,(i,o) in enumerate(zip(ks,ol)):
            assert len(out)==o,(len(out),o)
            out.append(('e',i))
            if a+1<len(ks):
                nx=ks[a+1];mid=[(i+1+t)%n for t in range((nx-i-1)%n)];room=ol[a+1]-o-1
                if len(mid)>room:return None
                out+=[('e',t) for t in mid]+[('p',nx)]*(room-len(mid))
        rest=lead-before;i=ks[-1]
        out+=[('e',(i+1+t)%n) for t in range(rest)]
        return out
    sel={i:mt[i][0] for i in cand}
    order=sorted(cand,key=lambda i:(mt[i][0] in meas,np.hypot(*(np.array(new[(i+1)%n])-new[i]))))
    while sel:
        r=feasible(sel)
        if r is not None:return r,sel
        done=False
        # drop the least important wall that makes it possible, else the least important one
        for i in order:
            if i in sel:
                s={k:v for k,v in sel.items() if k!=i}
                if s and feasible(s) is not None:sel=s;done=True;break
        if not done:
            i=next(i for i in order if i in sel);sel.pop(i)
    return None
def party(a,b,i):
    a,b=np.array(a),np.array(b);l=np.hypot(*(b-a))
    if l<.05:return 0
    t=(b-a)/l;n=np.array([-t[1],t[0]]);k=0;N=9
    for s in (np.arange(N)+.5)/N:
        q=Point(*(a+t*l*s+n*.35))
        k+=any(ML[j]['i']!=i and ML[j].get('partOf')!=i and ML[j]['c']!='canopy' and polys[j].contains(q) for j in TR.query(q))
    return int(k>=.7*N)
roads=[(LineString(r['p']),r) for r in osm['roads'] if len(r['p'])>1];RT=STRtree([r[0] for r in roads])
EN=json.load(open(O+'ex1.json'))['en']
# two terraced houses: the scan shows one long roof, the photo where one house ends (red | white)
HANDP={'3658':([[1025.49,257.55],[1033.06,252.45],[1039.9,262.6],[1032.34,267.7]],6),'3660':([[1035.48,255.82],[1042.70,250.97],[1048.9,260.35],[1041.68,265.2]],6)}
for k,(p,e) in HANDP.items():
    if k in R:R[k].update(p=p,e=e)
def main():
    out={};skip={};ACC=[]
    why=json.load(open(O+'veto.json')) if __import__('os').path.exists(O+'veto.json') else {}
    for k,x in R.items():
        i=int(k);b=M[i];ks=set(b['k'].split(','))
        def no(w):skip[k]=dict(why=w,c=b['c'],e0=x['e0'],e=x['e'])
        if k in why:no(why[k]);continue
        if not (x['e']<=.55*x['e0'] and x['e0']-x['e']>=5):no('nový obrys nesedí na sken zreteľne lepšie');continue
        cu=sorted(ks-OK)
        if cu:no('vlastný model budovy (%s)'%cu[0]);continue
        old=[tuple(q) for q in b['p']]
        sh=(0,0)
        if x['kind']=='posun':new=[tuple(q) for q in x['p']];sh=x['d']
        else:new=clean(x['p'],old)
        P=Polygon(new);P0=Polygon(old).buffer(0)
        if not P.is_valid or P.geom_type!='Polygon' or P.area<10:no('nový obrys nie je platný');continue
        # neighbours: new ground must be free
        add=P.difference(P0);bad=[]
        for j in TR.query(P):
            if ML[j]['i']!=i and ML[j].get('partOf')!=i:
                a=P.intersection(polys[j]).area-P0.intersection(polys[j]).area
                if a>.3:bad.append((ML[j]['i'],round(a,1)))
        ov=[(q,g) for q,g in ACC if P.intersection(g).area>.15]
        bad+=[(q,round(P.intersection(g).area,1)) for q,g in ov]
        if bad:
            Q=P
            for q,g in ov:Q=Q.difference(g.buffer(.02,join_style=2))
            for j,_ in bad:
                for t in TR.query(P):
                    if ML[t]['i']==j:Q=Q.difference(polys[t].buffer(.02,join_style=2))
            if Q.geom_type=='Polygon' and Q.area>(.75 if ov else .9)*P.area and not Q.interiors:
                new=clean([tuple(np.round(c,2)) for c in Q.exterior.coords[:-1]],old);P=Polygon(new)
                if not P.is_valid or any(P.intersection(g).area>.6 for q,g in ov) or any(P.intersection(polys[t]).area-P0.intersection(polys[t]).area>.6 for t in TR.query(P) if ML[t]['i']!=i and ML[t].get('partOf')!=i):no('prekrýval by suseda %s'%bad[0][0]);continue
            else:no('prekrýval by suseda %s'%bad[0][0]);continue
        add=P.difference(P0)
        rd=[r for l,r in (roads[t] for t in RT.query(P.buffer(8))) if l.distance(add)<(r.get('w') or 5)/2] if add.area>0 else []
        if rd:no('zasahoval by do cesty');continue
        if any(P.buffer(3).contains(Point(q)) and not P0.contains(Point(q)) or P0.buffer(1.5).contains(Point(q)) for q in ADS):no('pri budove je reklamná plocha');continue
        sg=lambda p:np.sign(sum(p[a][0]*p[(a+1)%len(p)][1]-p[(a+1)%len(p)][0]*p[a][1] for a in range(len(p))))
        if sg(new)!=sg(old):new=new[::-1]
        meas=MEAS.get(i,set())
        if x['kind']!='posun':
            for e in sorted(meas):
                if e<len(old):new=hold(new,old,e,sh)
            P=Polygon(new)
            if not P.is_valid:no('nový obrys nie je platný');continue
        mt=[(j,0,0) for j in range(len(old))] if x['kind']=='posun' else match(new,old)
        r=place(new,mt,len(old),meas)
        if r is None:
            if meas:no('zanikli by zamerané okná alebo vráta (všetky steny sa menia)');continue
            r=[('e',u) for u in range(len(new))],{}
        arr,sel=r;lost=sorted(e for e in meas if e<len(old) and e not in sel.values())
        # a measured wall also has to keep its start and length closely enough for its openings
        inv={v:u for u,v in sel.items()};n=len(new);cut=[]
        for e in meas:
            if e in inv:
                a,c=np.array(old[e])+sh,np.array(old[(e+1)%len(old)])+sh;u=inv[e];a2,c2=np.array(new[u]),np.array(new[(u+1)%n])
                if np.hypot(*(a-a2))>.6 or np.hypot(*(c-c2))>.6:cut.append(e)
        if lost or cut:no('zanikli by zamerané okná alebo vráta (steny %s)'%','.join(map(str,sorted(lost+cut))));continue
        p=[];f=[];of=b['f'] or [];eo=[]
        for t,(kind,u) in enumerate(arr):
            p.append([round(float(new[u][0]),2),round(float(new[u][1]),2)])
            if kind=='p':f.append(0);eo.append(-1);continue
            if u in sel:f.append(of[sel[u]] if sel[u]<len(of) else 0);eo.append(sel[u]);continue
            a,c=np.array(new[u]),np.array(new[(u+1)%n]);l=np.hypot(*(c-a));fl=party(a,c,i);eo.append(-1)
            if not fl and l>.3:
                tt=(c-a)/l
                for j in range(len(old)):
                    d=np.array(old[(j+1)%len(old)])-old[j];q=np.hypot(*d)
                    if q>.8 and d@tt/q>.9 and j<len(of) and of[j]&2:fl=2
            f.append(fl)
        # walls that stay but touch or no longer touch a neighbour
        for t in range(len(p)):
            if eo[t]>=0:
                pa=party(p[t],p[(t+1)%len(p)],i)
                if pa and not f[t]&1 and eo[t] not in meas:f[t]|=1
        e=dict(o=[old[0][0],old[0][1],len(old)],p=p,f=f,keep=[q for q in eo if q>=0],e0=round(x['e0'],1),e=round(x['e'],1),A0=round(P0.area,1),A=round(P.area,1),add=round(add.area,1),cut=round(P0.difference(P).area,1),kind=x['kind'])
        if x['kind']=='posun':e['d']=x['d']
        en=EN.get(k)
        if en is not None:
            es=(en if isinstance(en,list) else [en]) or [0]
            if not any(q in eo and np.hypot(*(np.array(p[(q+1)%len(p)])-p[q]))>2.2 for q in es if q<len(p)):
                q0=es[0] if es[0]<len(old) else 0;v0=np.array(old[(q0+1)%len(old)])-old[q0];v0=v0/(np.hypot(*v0) or 1);be=None
                for t in range(len(p)):
                    v=np.array(p[(t+1)%len(p)])-p[t];l=np.hypot(*v)
                    if l<2.2 or f[t]&1:continue
                    s=3*(v@v0/l)+min(l,6)/6+(1 if f[t]&2 else 0)
                    if be is None or s>be[0]:be=(s,t)
                if be:e['en']=be[1]
        out[k]=e;ACC.append((i,Polygon(p).buffer(0)))
    json.dump(out,open(O+'outl.json','w'));json.dump(skip,open(O+'skip.json','w'),ensure_ascii=False)
    json.dump(dict(plans=out),open(A+'src/data/outlines71.json','w'));print(len(out),collections.Counter(M[int(k)]['c'] for k in out));print(collections.Counter(re.sub(r' \(.*| \d+$','',v['why']) for v in skip.values()))
if __name__=='__main__':main()

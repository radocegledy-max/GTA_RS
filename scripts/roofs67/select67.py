# python3 select67.py OUTDIR – which fitted roofs enter src/data/roof-fixes67.json, and why the others do not.
# Inputs in OUTDIR: m0.json + top0.f32 (rast67.mjs with NO67=1), fit*.pkl (run67.py); optional revert.json (check67.py).
import sys,json,pickle,collections,os,numpy as np
sys.path.insert(0,__file__.rsplit('/',1)[0])
import fit67,lib67
from scipy.ndimage import label
O=sys.argv[1];A=os.path.abspath(__file__).rsplit('/',3)[0]
dsm,dtm,green=lib67.load();T0=lib67.top(O+'/top0.f32')
B={b['i']:b for b in json.load(open(O+'/m0.json'))}
F={}
for f in sorted(os.listdir(O)):
    if f.startswith('fit') and f.endswith('.pkl'):F.update(pickle.load(open(O+'/'+f,'rb')))
ADS=np.array([[a['x'],a['z']] for a in json.load(open(A+'/public/data/rs-ad-surfaces90.json'))])
REV=json.load(open(O+'/revert.json')) if os.path.exists(O+'/revert.json') else {}
# keys every house carries, or that describe walls only; a house with any other key has a roof or a front
# that somebody modelled or measured by hand – those are compared with the scan but not changed
PLAIN=set('originalRoof referenceHeight use groundShift l r w rf estimate calibrated rise surveyRidge aerialShift ho west zbgis orthoRoofRgb houseEntry garageEntry sobotkaAccess photoGates photoGateSpans gateCounts surveyGates homeDoors sectionWindows sectionPaint buFootprint outbuilding laterFix52 roofFinish44 westGates roofMesh44 roofMesh45 photoRoof footprintShift54'.split())
MEASURED=dict(roofMesh53='roof-fixes53',roofFix53='roof-fixes53',roofFix58='roof-fixes58',hand56='hand-models56',roof46='pozemný sken (roof46)',cloudRoof90='pozemný sken (cloud-roofs90)',sectionEave='pozemný sken (house-sections)',surveyWings='letecké telesá')
# the house the owner reported (Dukelských hrdinov 38): fieldFixes90 gave it rf 'gable', which no renderer draws
FORCE={2879:'keep'}
CATS=('house',)
def r2(v,n=2):return [round(float(x),n) for x in v]
from shapely.geometry import Polygon,box
from shapely import affinity
def edges(ring,P0,tol=.03):
    """for each edge of the ring: index of the plan edge that carries it (+1000 when only a share), -1 for a cut"""
    P0=np.asarray(P0,float);n=len(P0);out=[]
    for j in range(len(ring)):
        A_=np.array(ring[j]);B_=np.array(ring[(j+1)%len(ring)]);hit=-1
        for k in range(n):
            C=P0[k];D=P0[(k+1)%n];d=D-C;l=np.hypot(*d)
            if l<1e-6:continue
            t=d/l;nn=np.array([-t[1],t[0]])
            if abs((A_-C)@nn)>tol or abs((B_-C)@nn)>tol:continue
            a,b=(A_-C)@t,(B_-C)@t
            if min(a,b)<-tol or max(a,b)>l+tol or b<a:continue
            hit=k if (a<tol and b>l-tol) else 1000+k;break
        out.append(hit)
    return out
def area2(p):
    p=np.asarray(p);return float(np.sum(p[:,0]*np.roll(p[:,1],-1)-np.roll(p[:,0],-1)*p[:,1]))
def bodies(b,f,r,q):
    """two bodies along the first dividing line of the fit, each with its own wall head; None if the plan does not divide cleanly"""
    P=np.asarray(b['p'],float);poly=Polygon(P).buffer(0)
    if poly.geom_type!='Polygon':return None
    cnt=collections.Counter((c[0],round(c[2],3)) for part in f['parts'] for c in part['cut'])
    for (ax,t),_ in cnt.most_common():
        side=[];idx=[]
        for k,part in enumerate(f['parts']):
            hit=[(n,c[1]) for n,c in enumerate(part['cut']) if c[0]==ax and abs(c[2]-t)<2e-3]
            if hit:side.append(hit[0][1]);idx.append(hit[0][0])
            else:side.append(0);idx.append(None)
        # a dividing line bounds parts on both of its sides; the end of a dormer does not
        if not(1 in side and -1 in side):continue
        for k,part in enumerate(f['parts']):
            if side[k]==0:
                o=np.array(q[k]['o']);co=o@(r.u if ax==0 else r.v);side[k]=1 if co<t else -1
        axis=r.u if ax==0 else r.v;out=[]
        for sg in (1,-1):
            # half plane sg*(coord-t)<=0 as a large rectangle in the frame
            big=60.;a0=t-big if sg>0 else t;a1=t if sg>0 else t+big
            cs=[(a0,-1e4),(a1,-1e4),(a1,1e4),(a0,1e4)]
            pts=[(c*axis[0]+w*(-axis[1]),c*axis[1]+w*axis[0]) for c,w in cs]
            g=poly.intersection(Polygon(pts))
            if g.geom_type!='Polygon' or g.area<8 or g.interiors:return None
            ring=[list(c) for c in g.exterior.coords[:-1]]
            if area2(ring)*area2(P)<0:ring=ring[::-1]
            ring=[[round(float(x),3),round(float(z),3)] for x,z in ring]
            e=edges(ring,P)
            if e.count(-1)!=1:return None
            qs=[]
            for k,part in enumerate(q):
                if side[k]!=sg:continue
                part=dict(part)
                if idx[k] is not None:
                    part['cut']=[c for n,c in enumerate(part['cut']) if n!=idx[k]]
                    if not part['cut']:part.pop('cut');part.pop('top',None)
                qs.append(part)
            out.append(dict(p=ring,e=e,q=lib67.tops(qs,ring)))
        return out
    return None
roofs={};why=collections.Counter();rep={}
for i,b in B.items():
    if b['c'] not in CATS or b.get('partOf') is not None or b.get('wings'):continue
    f=F.get(i);e=rep[i]=dict(c=b['c'],m=b.get('m'))
    if not f:why['bez lidaru (malý pôdorys / mimo rastra)']+=1;e['skip']='no lidar';continue
    r=fit67.Roof(b['p'],dsm,dtm,green,tuple(f['shift']))
    sel=r.keep;base=f['base']
    q=lib67.tops([dict(x) for x in f['q']],b['p'])
    hq=lib67.height(q,r.x,r.y)+base;fit,fp90,_=lib67.errs((hq-r.z)[sel])
    t=lib67.model_cells(T0,r);ok=sel&np.isfinite(t)
    if ok.sum()<24:why['bez lidaru (malý pôdorys / mimo rastra)']+=1;e['skip']='no model cells';continue
    was,wp90,_=lib67.errs((t-r.z)[ok])
    P=np.array(b['p'],float);hc=lib67.height(q,P[:,0],P[:,1]);low=float(hc.min());topy=float(max(hc.max(),(hq-base)[sel].max()))
    kinds=f['kinds'];form='+'.join(kinds)
    e.update(was=was,wp90=wp90,fit=fit,fp90=fp90,form=form,n=int(sel.sum()),tree=f['tree'],low=f['low'],shift=f['shift'],eave=low,ridge=topy,h=b['h'],parts=len(q))
    keys=set(b['k'].split(','));custom=sorted(keys-PLAIN)
    meas=[MEASURED[k] for k in custom if k in MEASURED]
    e['custom']=custom
    bad=None
    if i in FORCE:pass
    elif custom:
        bad='individuálne meraná/ručná strecha: '+(meas[0] if meas else 'vlastný modul ('+custom[0]+')')
        # only an obvious contradiction is reported
        if was>=.8 and fit<=.2 and f['tree']<.1 and f['low']<.05:e['conflict']=1
    elif not fit67.sane([dict(t=x['t'],P=x['P']) for x in f['parts']]):bad='tvar sa nedá vyjadriť (steny ako strešné roviny)'
    elif f['tree']>.25 or f['spike']>.12:bad='stromy nad strechou'
    elif f['low']>.12 or np.hypot(*f['shift'])>2.6:bad='pôdorys nesedí na budovu v skene'
    elif sel.sum()<40:bad='málo buniek'
    elif (fit>.2 or fp90>.5) and not (fit<=.26 and fp90<=.8 and was>=2.2*fit and was-fit>=.3):bad='zložitá strecha (zhoda horšia než 20 cm, resp. 26 cm pri veľkom zlepšení)'
    elif was-fit<max(.08,.25*was):bad='doterajšia strecha sedí rovnako dobre'
    elif low<1.9:bad='odkvap pod 1,9 m'
    elif topy-low>min(9,.9*f['W']+1.5):bad='neprimeraný vzostup'
    if not bad:
        # one wall head per building: a part whose own eave lies far below the others needs its own body
        eaves=[];pe=[]
        # wall head under each part: its lowest point along the outline of the plan
        bp=np.concatenate([P[k]+np.outer(np.linspace(0,1,max(2,int(np.hypot(*(P[(k+1)%len(P)]-P[k]))/.04)),endpoint=False),P[(k+1)%len(P)]-P[k]) for k in range(len(P))])
        hb=lib67.height(q,bp[:,0],bp[:,1])
        for part in q:
            hp=lib67.part_height(part,r.x[sel],r.y[sel])
            own=hp>=lib67.height(q,r.x[sel],r.y[sel])-1e-6
            if own.sum()>=6:eaves.append((float(np.percentile(hp[own],3)),int(own.sum())))
            ob=lib67.part_height(part,bp[:,0],bp[:,1])>=hb-1e-6
            pe.append(float(hb[ob].min()) if ob.sum()>=3 else None)
        e['partEaves']=pe
        main=max(eaves,key=lambda t:t[1])[0] if eaves else low
        e['mainEave']=main
        if main-low>.7 and i not in FORCE:
            bd=bodies(b,f,r,q) if not (b.get('sw') or keys&{'homeDoors','sectionPaint','photoGates','surveyGates','westGates','gateCounts'}) else None
            if bd is None:bad='nízka prístavba v pôdoryse, ktorá sa nedá oddeliť (alebo merané steny)'
            else:e['bodies']=bd
    if not bad and str(i) in REV:bad='vrátené po kontrole: '+REV[str(i)]
    if not bad and np.hypot(*(ADS-np.mean(P,0)).T).min()<max(r.L,r.W)/2+3:bad='pri dome je reklamná plocha (stena sa nemení)'
    if bad:
        why[bad]+=1;e['skip']=bad;continue
    d=dict(q=q)
    if e.get('bodies'):d=dict(b=e.pop('bodies'));e['body']=1
    sw=b.get('sw') or {}
    swtop=max([w[3] for row in sw.values() for w in (row[1] or [])]+[0])
    pe=e.get('partEaves',[low]*len(q))
    need=[max(0.,b['h']-x) if x is not None else 0. for x in pe]
    keep='q' in d and (FORCE.get(i)=='keep' or (bool(sw) and max(need)<=.35))
    lift=0.
    if keep:
        # each part is raised to the measured wall head if the scan puts its eave lower; a part that lies
        # far below it (only on a forced house) stays the flat roof at the wall head that the model had
        for part,up in zip(q,need):
            if up>.35:
                for key in ('a','s','hip'):part.pop(key,None)
                part['t']='f';part['y']=round(b['h'],2);d['flat']=d.get('flat',0)+1
                if 'top' in part:part['top']=part['y']
            elif up>0:
                part['y']=round(part['y']+up,2)
                if 'top' in part:part['top']=round(part['top']+up,2)
        lift=max(need);d['keep']=1
        if lift>.005:d['lift']=[round(x,2) for x in need]
    elif sw:
        # openings measured above the new wall head: kept where the wall under the roof is high enough
        gw=[];lost=0
        for k,row in sw.items():
            k=int(k);a=P[k];c=P[(k+1)%len(P)];L=np.hypot(*(c-a));tx=(c-a)/L
            for w in row[1] or []:
                if w[3]<=low-.17:continue
                xs=np.array([w[0]-.1,(w[0]+w[2])/2,w[2]+.1]);pts=a+np.outer(xs,tx)
                if lib67.height(q,pts[:,0],pts[:,1]).min()>=w[3]+.2:gw.append([k]+r2(w[:4]))
                else:lost+=1
        if gw:d['gw']=gw
        if lost:d['lost']=lost
    # chimneys: compact returns well above the fitted roof (at most 1.5 m2), not under a canopy
    res=r.z-(lib67.height(q,r.x,r.y)+base);img=np.zeros(r.M.shape,bool);hot=(res>=.5)&~r.istree;img[r.rr[hot],r.cc[hot]]=True
    lab,nl=label(img,structure=np.ones((3,3)));ch=[]
    edge=np.array([min(np.hypot(*(np.array([x,y])-P[k]-np.clip(((np.array([x,y])-P[k])@(P[(k+1)%len(P)]-P[k]))/max(1e-9,(P[(k+1)%len(P)]-P[k])@(P[(k+1)%len(P)]-P[k])),0,1)*(P[(k+1)%len(P)]-P[k]))) for k in range(len(P))) for x,y in zip(r.x,r.y)]) if nl else None
    for j in range(1,nl+1):
        m=(lab[r.rr,r.cc]==j)
        # at most 1 m2, 0.6 to 1.8 m above the roof, at least 1 m inside the plan, on a roof that fits around it
        if not(1<=m.sum()<=4) or not(.6<=res[m].max()<=1.8) or r.isgreen[m].mean()>.5 or edge[m].min()<1.:continue
        if max(np.ptp(r.x[m]),np.ptp(r.y[m]))>.51:continue
        cx,cy=float(r.x[m].mean()),float(r.y[m].mean());ring=(~m)&(np.hypot(r.x-cx,r.y-cy)<1.6)
        if ring.sum()<8 or np.median(np.abs(res[ring]))>.2 or r.istree[ring].any():continue
        ch.append([round(cx,2),round(cy,2),round(float(r.z[m].max()-base),2),.5,.5])
    if 0<len(ch)<=4:d['ch']=ch
    d['lidar']=dict(n=int(sel.sum()),fit=int(round(fit*100)),was=int(round(was*100)),p90=int(round(fp90*100)),
                    eave=round(low+lift+base-f['g'],2),ridge=round(topy+lift+base-f['g'],2),form=form)
    if np.hypot(*f['shift'])>0:d['lidar']['shift']=f['shift']
    # six returns of the scan on the roof (x, z, height above the datum) so that the data can be checked without the scan
    ks=np.flatnonzero(sel&~r.istree);ks=ks[np.linspace(0,len(ks)-1,6).astype(int)]
    d['lidar']['s']=[[round(float(r.x[k]),2),round(float(r.y[k]),2),round(float(r.z[k]-base),2)] for k in ks]
    if (np.abs(res[ks])>.6+lift).sum()>2:
        bad='zložitá strecha: z kontrolných bodov skenu sedia menej než štyri zo šiestich';why[bad]+=1;e['skip']=bad;continue
    e['fix']=1;e['keep']=int(keep);e['lift']=lift
    if b['m']=='mansard' and 'roofMesh44' in keys:pass
    roofs[i]=d;why['oprava: '+('dve telesá' if 'b' in d else 'viac častí' if len(q)>1 else kinds[0])]+=1
# colour of the roofing from the 2024 photo
for i,d in roofs.items():
    b=B[i];c=lib67.photo(b['p'],F[i]['shift']);e=rep[i]
    if not c or 'rgb' not in c or c['green']>.15 or c['miss']>0 or c.get('sp',99)>40:e['colour']='nezmeraná (strom/tieň/pestrá)';continue
    pitched=any(x['t']!='f' for x in (d.get('q') or [y for bd in d['b'] for y in bd['q']]));m=lib67.cls(c['rgb'],pitched)
    d['m']=m;d['c']=lib67.tint(m,c['rgb']);d['rgb']=c['rgb'];e['colour']=lib67.name(c['rgb'],m);e['rgb']=c['rgb']
    mr=lib67.model_rgb(b);e['rgb0']=[int(x) for x in mr] if mr is not None else None
# 2879: the gable strips above the kept wall head take the paint surveyed for the house (fieldFixes90, #c4bbb0)
if 2879 in roofs:roofs[2879]['wt']={str(j):'c4bbb0' for j in range(len(B[2879]['p']))}
print(len(roofs),'fixes')
for k,v in why.most_common():print('%5d  %s'%(v,k))
src="ÚGKK SR, DMP 1.0 a DMR 5.0 (letecké laserové skenovanie 2019–2020), CC BY 4.0; Ortofotomozaika SR 2024, GKÚ Bratislava a NLC. Heights in metres above the street datum of each building (yg + 0.14)."
json.dump(dict(source=src,roofs={str(k):roofs[k] for k in sorted(roofs)}),open(A+'/src/data/roof-fixes67.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(dict(why=dict(why),rep={str(k):v for k,v in rep.items()}),open(O+'/rep67.json','w'))

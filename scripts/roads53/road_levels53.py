# Road and cycle-path level profiles from the airborne scan (DMR 5.0, ÚGKK SR, CC BY 4.0).
# Usage: python3 road_levels53.py PROBE_PREFIX LIDAR_DIR  (see probe53.mjs for the probe)
# The 31.5 m terrain grid cannot hold a 9 m wide embankment, so a street on one sinks
# with the grid. Every run listed here is a stretch where the built street mesh was
# more than 0.6 m (cycle path 0.4 m) off the scan for at least 8 m; its profile is the
# scan itself, sampled every 2 m on the axis. Nothing else is touched.
import json,math,sys,os,numpy as np
pref,W=sys.argv[1],sys.argv[2]
R=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')+'/'
m=json.load(open(pref+'_meta.json'));NX,NZ=m['NX'],m['NZ']
H=np.fromfile(pref+'_h.f32','f4').reshape(NZ,NX)
def lid(n):
    a=np.load(W+'/%s.npy'%n,mmap_mode='r');c0=int((m['X0']+3300)/.5);r0=int((m['Z0']+2060)/.5)
    return np.array(a[r0:r0+NZ,c0:c0+NX])-252.217
D=lid('dtm');S=lid('dsm')
def at(a,x,z):
    r=int(round((z-m['Z0'])/.5));c=int(round((x-m['X0'])/.5))
    return float(a[r,c]) if 1<=r<NZ-1 and 1<=c<NX-1 else float('nan')
def med(a,x,z):
    r=int(round((z-m['Z0'])/.5));c=int(round((x-m['X0'])/.5))
    return float(np.median(a[r-1:r+2,c-1:c+2])) if 1<=r<NZ-1 and 1<=c<NX-1 else float('nan')
f=json.load(open(pref+'_roads.json'))
base=json.load(open(R+'src/data/aerial-ground.json'))['decks']
def deckY(x,z,reach=2.0):
    best=None
    for d in base:
        p=d['p']
        for i in range(1,len(p)):
            ax,az,ay=p[i-1];bx,bz,by=p[i];dx,dz=bx-ax,bz-az
            t=max(0,min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz or 1)))
            q=math.hypot(x-ax-t*dx,z-az-t*dz)
            if q<reach and (best is None or q<best[0]):best=(q,ay+(by-ay)*t)
    return None if best is None else best[1]
def line(p,step=2.0):
    out=[];s=0
    for i in range(len(p)-1):
        a,b=p[i],p[i+1];l=math.hypot(b[0]-a[0],b[1]-a[1]);n=max(1,int(round(l/step)))
        for k in range(n):t=k/n;out.append((a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])))
    out.append(tuple(p[-1][:2]));return out
def runs(kind,i,p,thr,off,minlen):
    P=line(p);e=[]
    for x,z in P:
        h=at(H,x,z);d=med(D,x,z)
        if not(h>-900) or d!=d:e.append(0.);continue
        v=h-d-off;s=h-med(S,x,z)-off
        e.append(0. if abs(s)<abs(v) and abs(s)<thr else v)   # deck of an unlisted culvert
    out=[];k=0
    while k<len(P):
        if abs(e[k])>thr:
            j=k
            g=j
            while g+1<len(P) and g-j<20:   # join stretches less than 40 m apart
                g+=1
                if abs(e[g])>thr*.75:j=g
            if (j-k)*2>=minlen:
                a=max(0,k-15);b=min(len(P)-1,j+15);pts=[]
                for q in range(a,b+1):
                    x,z=P[q];y=deckY(x,z)
                    if y is None:y=med(D,x,z)
                    pts.append([round(x,2),round(z,2),y])
                ys=np.array([q[2] for q in pts]);sm=ys.copy()
                for q in range(len(ys)):sm[q]=np.median(ys[max(0,q-2):q+3])
                for q,y in zip(pts,sm):q[2]=round(float(y),2)
                out.append(dict(road='%s%d'%(kind,i),from_=[round(v,1) for v in P[k]],to=[round(v,1) for v in P[j]],
                    was=[round(min(e[k:j+1]),2),round(max(e[k:j+1]),2)],p=pts))
            k=j+1
        else:k+=1
    return out
# Houses keep their own surveyed datum, so a street is only moved where no
# building stands within 10 m of the stretch.
from PIL import Image,ImageDraw
from scipy import ndimage as ndi
I=Image.new('L',(NX,NZ),0);dr=ImageDraw.Draw(I)
for src in (json.load(open(R+'public/data/rs-buildings-3d.json')),json.load(open(R+'public/data/rimavska-sobota-osm.json'))['buildings'],json.load(open(R+'src/data/sobotka.json'))):
    for b in src:
        if len(b.get('p',[]))>=3:dr.polygon([((q[0]-m['X0'])/.5,(q[1]-m['Z0'])/.5) for q in b['p']],fill=1)
NEAR=ndi.binary_dilation(np.asarray(I)>0,iterations=20)
def clear(q):
    a,b=q['from_'],q['to'];n=max(2,int(math.hypot(b[0]-a[0],b[1]-a[1])))
    return not any(at(NEAR,a[0]+(b[0]-a[0])*t/n,a[1]+(b[1]-a[1])*t/n)>0 for t in range(n+1))
res=[]
for i,r in enumerate(f['roads']):
    if r['bridge'] or len(r['p'])<2:continue
    res+=runs('r',i,r['p'],.6,.17,8)
for i,c in enumerate(f['cycleways']):res+=runs('y',i,c['p'],.4,.15,10)
# Stretches at the very end of a way or locked by a junction do not respond to a
# profile (checked by rebuilding); they stay as they were.
NOEFFECT={'r560','r590','r1059','r1151','y17'}
keep=lambda q:q['road'] not in NOEFFECT and (q['road'][0]=='y' or clear(q))
skipped=[q for q in res if not keep(q)];res=[q for q in res if keep(q)]
print('near buildings, left alone:',[(q['road'],q['from_'],q['was']) for q in skipped])
for q in res:q['from']=q.pop('from_')
out=dict(source='ÚGKK SR, DMR 5.0 (2019–2020), CC BY 4.0; výška v hre = DMR − 252,217 m',
  note='Úseky, kde bola vozovka alebo cyklotrasa viac než 0,6 m (0,4 m) mimo skenu; was = odchýlka pred opravou [min,max] v m',levels=res)
json.dump(out,open(R+'src/data/road-levels53.json','w'),ensure_ascii=False,separators=(',',':'))
for q in res:print(q['road'],q['from'],q['to'],q['was'],len(q['p']))
print(len(res),'runs')

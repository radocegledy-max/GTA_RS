# built buildings against the scan, before and after; walls that stay keep their windows
import json,sys,numpy as np,collections
A='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy/';O='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy.out/'
sys.path.insert(0,A+'scripts/roofs67');sys.path.insert(0,O)
import lib67,fit67
from shapely.geometry import Polygon,LineString
from shapely.ops import unary_union
import build71
dsm,dtm,green=lib67.load();T0=lib67.top(O+'topA.f32');T3=lib67.top(O+'top2.f32')
P=json.load(open(A+'src/data/outlines71.json'))['plans'];M0={b['i']:b for b in json.load(open(O+'mA.json')) if b.get('partOf') is None};M3={b['i']:b for b in json.load(open(O+'m3.json')) if b.get('partOf') is None}
E1=json.load(open(O+'ex1.json'));E3=json.load(open(O+'ex3.json'))
W=('win','sash','door','shop','gate','garage','scanAtlas')
def grid(F):
    g=collections.defaultdict(list)
    for x,y,z,k in F:
        if k.startswith(W) or 'Glass' in k or 'Door' in k:g[int(x//8),int(z//8)].append((x,y,z))
    return g
G1,G3=grid(E1['feat']),grid(E3['feat'])
def near(G,a,b,y0,y1):
    a=np.array(a);b=np.array(b);l=np.hypot(*(b-a));t=(b-a)/l;n=np.array([-t[1],t[0]]);lo=np.minimum(a,b)-1;hi=np.maximum(a,b)+1;pts=set()
    for i in range(int(lo[0]//8),int(hi[0]//8)+1):
        for j in range(int(lo[1]//8),int(hi[1]//8)+1):
            for x,y,z in G.get((i,j),()):
                d=np.array([x,z])-a
                if .02<d@t<l-.02 and -.25<d@n<.35 and y0-1<y<y1+.3:pts.add((round(d@t,1),round(y-y0,1)))
    return pts
rows={}
for k,e in P.items():
    i=int(k);b0,b3=M0[i],M3[i];p0,p=b0['p'],b3['p'];U=unary_union([Polygon(p0).buffer(0),Polygon(p).buffer(0)])
    if U.geom_type!='Polygon':U=U.convex_hull
    r=fit67.Roof([list(c) for c in U.exterior.coords[:-1]],dsm,dtm,green,(0.,0.))
    if not r.ok:continue
    z=r.Z[r.rr,r.cc];gnd=r.G[r.rr,r.cc]
    e0,e3=[float(np.abs(np.where(np.isfinite(t),np.maximum(t,gnd),gnd)-z)[~r.istree].mean()) for t in (lib67.model_cells(T,r) for T in (T0,T3))]
    r2=fit67.Roof(build71_dd:=[q for n,q in enumerate(p) if q!=p[n-1]],dsm,dtm,green,(0.,0.));t2=lib67.model_cells(T3,r2);own=float(np.abs(t2-r2.z)[r2.keep&np.isfinite(t2)].mean())
    lost=[]
    for j in e['keep']:
        if j>=len(p0) or np.hypot(*(np.array(p[(j+1)%len(p)])-p[j]))<.3:continue
        q0=near(G1,p0[j],p0[(j+1)%len(p0)],b0['yg']+.14,b0['yg']+b0['h']);q3=near(G3,p[j],p[(j+1)%len(p)],b3['yg']+.14,b3['yg']+b3['h'])
        if len(q0)!=len(q3):lost.append((j,len(q0),len(q3),j in build71.MEAS.get(i,())))
    rows[k]=dict(c=b0['c'],e0=round(e0,2),e=round(e3,2),own=round(own,2),h0=b0['h'],h=round(b3['h'],2),win=lost)
json.dump(rows,open(O+'check71.json','w'))
for c in('house','garage'):
    v=[r for r in rows.values() if r['c']==c];print(c,len(v),'chyba nad spojeným pôdorysom medián %.2f → %.2f'%(np.median([r['e0'] for r in v]),np.median([r['e'] for r in v])),'>0,5:',sum(r['e0']>.5 for r in v),'→',sum(r['e']>.5 for r in v),'horšie',[k for k,r in rows.items() if r['c']==c and r['e']>r['e0']-.05])
print('zmena okien na zamer. stenách',[(k,[w for w in r['win'] if w[3]]) for k,r in rows.items() if any(w[3] for w in r['win'])])
print('zmena výplní na nezameraných ostávajúcich stenách',sum(any(not w[3] for w in r['win']) for r in rows.values()))
print('strecha vlastná >0.42',[(k,r['own']) for k,r in rows.items() if r['own']>.42])
bad=[k for k in M3 if M3[k]['h']!=M3[k]['h']];print('NaN',bad)
o=[k for k in M0 if str(k) not in P and k in M3 and 'yg' in M0[k] and (abs(M0[k]['h']-M3[k]['h'])>.005 or abs(M0[k]['yg']-M3[k]['yg'])>.005)];print('iné budovy so zmenou výšky/terénu',len(o),o[:10])

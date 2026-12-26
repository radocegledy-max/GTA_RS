# python3 cmp73.py OUTDIR A B – whole town, state A against B (rast73.mjs: topX.f32, mX.json, perX.json, exX.json
# in OUTDIR or OUTDIR/X): materials per class, buildings that lost or gained something, error against the scan.
import sys,json,os,collections,numpy as np
S=os.path.abspath(__file__).rsplit('/',3)[0];sys.path.insert(0,S+'/scripts/roofs67')
O,a,b=sys.argv[1:4]
def L(k):
    f=lambda n,e:O+'/'+k+'/'+n+'.'+e if os.path.isdir(O+'/'+k) else O+'/'+n+k+'.'+e
    return [json.load(open(f(n,'json'))) for n in ('m','per','ex')]+[f('top','f32')]
A,B=L(a),L(b);C={x['i']:x for x in A[0] if x.get('partOf') is None};D={x['i']:x for x in B[0] if x.get('partOf') is None}
tot=collections.Counter();by=collections.defaultdict(collections.Counter)
for i in set(A[1])|set(B[1]):
    p,q=A[1].get(i,{}),B[1].get(i,{});c=C.get(int(i),{}).get('c','?')
    for k in set(p)|set(q):
        d=q.get(k,0)-p.get(k,0)
        if d:tot[k]+=d;by[c][k]+=d
print('trojuholniky podľa materiálu',dict(tot.most_common()))
for c in by:print(' ',c,dict(by[c].most_common(8)))
def pts(e):
    r=collections.Counter()
    for x,y,z,k in e['feat']:r[(round(x,1),round(y,1),round(z,1),k)]+=1
    return r
p,q=pts(A[2]),pts(B[2])
from shapely.geometry import Polygon,Point;from shapely.strtree import STRtree
ids=[i for i in D if len(D[i]['p'])>2];G=[Polygon(D[i]['p']).exterior for i in ids];tr=STRtree(G)
who=lambda k:ids[tr.nearest(Point(k[0],k[2]))]
lost=collections.defaultdict(collections.Counter);won=collections.defaultdict(collections.Counter)
for k,n in (p-q).items():lost[who(k)][k[3]]+=n
for k,n in (q-p).items():won[who(k)][k[3]]+=n
out={i:[dict(lost[i]),dict(won[i])] for i in set(lost)|set(won)}
print('otvory a lišty: stratené',sum((v for v in lost.values()),collections.Counter()).most_common(8),'nové',sum((v for v in won.values()),collections.Counter()).most_common(8),'budov',len(out))
print('podľa triedy',collections.Counter(D[i]['c'] for i in out))
import lib67
Z=np.load(lib67.__dict__.get('DSM','')) if lib67.__dict__.get('DSM') else None
dsm,dtm,_=lib67.load();TA,TB=lib67.top(A[3]),lib67.top(B[3])
import shapely
err={}
for i,m in D.items():
    if len(m['p'])<3:continue
    P=np.array(m['p']);x0,z0=P.min(0);x1,z1=P.max(0);c0,c1=int((x0+3300)*2),int((x1+3300)*2)+1;r0,r1=int((z0+2060)*2),int((z1+2060)*2)+1
    s=np.s_[r0:r1,c0:c1];ta,tb=TA[s],TB[s];d=np.abs(ta-tb)>.03
    if not np.nansum(d):continue
    X,Y=np.meshgrid(np.arange(c0,c1)*.5-3300+.25,np.arange(r0,r1)*.5-2060+.25)
    try:k=shapely.contains_xy(Polygon(m['p']).buffer(-.5),X,Y)
    except Exception:continue
    v=np.abs(dsm[s]-252.217-ta)[k],np.abs(dsm[s]-252.217-tb)[k];ok=np.isfinite(v[0])&np.isfinite(v[1])
    if ok.sum()>3 and (d&k).any():err[i]=[round(float(np.minimum(x[ok],4).mean()),2) for x in v]
ch={i:e for i,e in err.items() if abs(e[0]-e[1])>.02}
print('strecha zmenená',len(ch),'lepšia',sum(e[1]<e[0] for e in ch.values()),'horšia',sorted(((round(e[1]-e[0],2),i) for i,e in ch.items() if e[1]>e[0]),reverse=True)[:25])
json.dump(dict(feat=out,err=err),open(O+'/cmp_%s_%s.json'%(a,b),'w'))

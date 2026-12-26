# python3 evid73.py OUTDIR READINGS_DIR – one row per building that a person read on a street photograph:
# storeys/roof of the reading, wall head, ridge, window rows and roof form the game draws, eave, ridge and planes
# of the airborne scan. Needs m0.json/top0.f32/ex0.json of scripts/outlines71/rast71.mjs. Writes OUTDIR/evid.json.
import sys,json,os,re,signal,collections,numpy as np
from multiprocessing import Pool
A=os.path.abspath(__file__).rsplit('/',3)[0];sys.path.insert(0,A+'/scripts/roofs67')
import fit67,lib67,planes67b as pb
O,C=sys.argv[1:3]
dsm,dtm,green=lib67.load();T=lib67.top(O+'/top0.f32')
M=json.load(open(O+'/m0.json'));B={b['i']:b for b in M if b.get('partOf') is None}
R={}
def st(t):
    t=t.lower()
    for k,v in (('manzard','manzarda'),('polvalb','polvalbova'),('valbov','valbova'),('stanov','valbova'),('sedl','sedlova'),('pult','pultova'),('ploch','plocha')):
        if k in t:return v
for n in json.load(open(C+'/../street66/nalezy.json')):
    if not n['citatelne']:continue
    f=n['fotka'];p=f['podlazia'];m=re.match(r'^(\d+)(?! *–)',p)
    R[n['id']]=dict(q=n['citatelne'],podl=int(m[1]) if m else None,podkr='podkrov' in p or 'manzard' in p,txt=p,strecha=st(f['strecha_typ']),stit='ulica' if 'štítom do ulice' in f['strecha_typ'] else None,stxt=f['strecha_typ'],src='n')
for k in (1,2,3):
    for l in open(C+'/cast%d.jsonl'%k):
        x=json.loads(l)
        if not x['q']:continue
        if x['id'] in R and R[x['id']]['q']>x['q']:continue
        R[x['id']]=dict(q=x['q'],podl=x['podl'],podkr=x['podkr'],strecha=x['strecha'],stit=x['stit'],pozn=x['pozn'],src='c',okna=x['okna'])
D=collections.defaultdict(list)
for x in json.load(open(C+'/rozdiely71.json'))['rozdiely']:D[x['id']].append(x['co'])
def best(r,p,base,floor=None):
    got=[]
    for seed,minc in ((1,12),(2,12),(1,24)):
        m,w=pb.mesh(r,p,base,seed,minc,floor)
        if m is None:continue
        got.append((m['over']>1.5 or m['under']>1.5,round(m['fit'],2)+.0006*len(m['t']),seed,m))
    return min(got,key=lambda g:g[:3])[3] if got else None
def _to(*a):raise TimeoutError()
def dd(p):
    q=[p[0]]
    for a in p[1:]:
        if np.hypot(a[0]-q[-1][0],a[1]-q[-1][1])>.015:q.append(a)
    if np.hypot(q[0][0]-q[-1][0],q[0][1]-q[-1][1])<.015:q.pop()
    return q
def run(i):
    signal.signal(signal.SIGALRM,_to)
    b=B.get(i)
    if not b:return i,None
    p=dd(b['p']);base=b['yg']+.14;d=dict(c=b['c'],h=b['h'],sr=b.get('sr'),rise=b.get('rise'),m=b['m'],x=b['k'],sw=sorted((b.get('sw') or {}).keys()),se=b.get('se'),orr=b.get('orr'),wings=len(b.get('wings') or []))
    r=fit67.Roof(p,dsm,dtm,green,(0.,0.));d['area']=getattr(r,'area',None)
    if not r.ok:return i,d
    t=lib67.model_cells(T,r);ok=r.keep&np.isfinite(t)
    z=r.z-base;d.update(tree=round(float(r.istree.mean()),2),low=round(float(r.islow.mean()),2),n=int(ok.sum()),p=[round(float(q),2) for q in np.percentile(z[r.keep],(2,10,25,50,75,90,98))])
    d['mp']=[round(float(q),2) for q in np.percentile(t[ok]-base,(2,10,25,50,75,90,98))] if ok.any() else None
    d['err']=round(float(np.abs(t-r.z)[ok].mean()),2) if ok.any() else None;d['bias']=round(float((t-r.z)[ok].mean()),2) if ok.any() else None
    try:signal.alarm(20);m=best(r,p,base);signal.alarm(0)
    except TimeoutError:m=None
    if m:
        d.update(le=m['h'],lt=m['top'],lfit=round(m['fit'],2),lp90=round(m['p90'],2),planes=m['planes'],ntri=len(m['t']))
        # height of the contour along every wall longer than 1.5 m: min, max
        V=np.array(m['v']);P=np.array(b['p']);E={}
        for e in range(len(P)):
            a=P[e];w=P[(e+1)%len(P)]-a;l=np.hypot(*w)
            if l<1.5:continue
            q=V[:,:2]-a;off=np.abs(q[:,0]*w[1]-q[:,1]*w[0])/l;s=q@w/l;k=(off<3e-3)&(s>-1e-2)&(s<l+1e-2)
            if k.sum()>1:
                kk=np.flatnonzero(k);ys=V[k,2];E[e]=[round(float(l),1),round(float(ys.min()),2),round(float(ys.max()),2)]
        d['E']=E
    return i,d
if __name__=='__main__':
    import pickle
    if os.path.exists(O+'/lid.pkl'):X=pickle.load(open(O+'/lid.pkl','rb'))
    else:
        with Pool(3) as q:X=dict(q.imap_unordered(run,sorted(R),4))
        pickle.dump(X,open(O+'/lid.pkl','wb'))
    from shapely.geometry import Polygon,Point;from shapely.strtree import STRtree
    ids=[i for i in B if len(B[i]['p'])>2 and 'yg' in B[i]];G=[Polygon(B[i]['p']).exterior for i in ids];tr=STRtree(G)
    rows=collections.defaultdict(lambda:collections.defaultdict(list))
    F=[f for f in json.load(open(O+'/ex0.json'))['feat'] if re.search('lass',f[3])]
    for x,y,z,k in F:
        j=tr.nearest(Point(x,z));i=ids[j]
        if G[j].distance(Point(x,z))>.6:continue
        P=np.array(B[i]['p']);best_=min(range(len(P)),key=lambda e:Polygon([P[e],P[(e+1)%len(P)],P[e]]).distance(Point(x,z)) if np.hypot(*(P[(e+1)%len(P)]-P[e]))>.1 else 9)
        rows[i][best_].append(round(y-B[i]['yg']-.14,2))
    out={}
    for i in sorted(R):
        d=X.get(i)
        if d is None:continue
        w={}
        for e,ys in rows[i].items():
            ys=sorted(ys);c=[[ys[0]]]
            for y in ys[1:]:
                if y-c[-1][-1]>1.0:c.append([])
                c[-1].append(y)
            w[int(e)]=[[round(float(np.median(q)),2),len(q)] for q in c]
        d.update(R=R[i],w=w,rows=max((len(v) for v in w.values()),default=0),rz=D.get(i,[]))
        out[i]=d
    json.dump(out,open(O+'/evid.json','w'),ensure_ascii=False);print(len(out),collections.Counter(d['c'] for d in out.values()))

# python3 fit81.py STATE OUT.json id... – plain roofs of fit77.py for the listed buildings: the best of every single form and the best composed one.
import os;os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import sys,json,numpy as np,shapely
sys.path.insert(0,os.path.abspath(__file__).rsplit('/',2)[0]+'/strechy77')
import fit77 as F,fit67,lib67
from shapely.geometry import Polygon
D,O=sys.argv[1:3];ids=[int(i) for i in sys.argv[3:]];F.init(D);G=F.G;out=json.load(open(O)) if os.path.exists(O) else {}
for i in ids:
    b=G['M'][i];p=F.dd(b['p']);r=fit67.Roof(p,G['dsm'],G['dtm'],G['green'],(0.,0.))
    if not r.ok:out[i]=None;print(i,'bez skenu');continue
    P=shapely.make_valid(Polygon(p));H0=lib67.model_cells(G['T'],r);sel=r.keep&~(r.isgreen&(np.abs(r.z-H0)>.8));base=b['yg']+.14;C=[]
    if sel.sum()<24:sel=r.keep
    for ty in 'fsgh':
        q=[fit67.single(r,sel,[],'f')] if ty=='f' else F.one(r,sel,[],ty)
        q=[x for x in q if x]
        if q:C.append((ty,[min(q,key=lambda x:F.score(r,[x],sel))]))
    ex=[fit67.export(r,dict(q),base) for q in ()]
    res=[]
    for ty,c in C:
        H=F.height(r,c);res.append(dict(form=ty,st=F.stat(r,H,sel),old=F.stat(r,H0,sel),n=int(sel.sum()),q=[fit67.export(r,dict(q,cut=[x[:3] for x in q.get('cut',[])]),base) for q in c]))
    x=F.work(i)[1]
    for o in (x or {}).get('new',[])[:2]:res.append(dict(form='+'.join(q['t'] for q in o['q']),st=o['st'],old=o['old'],n=o['n'],bad=o['bad'],tot=o['tot'],q=o['q']))
    g=float(np.median(r.G[r.M]));eave=np.asarray(r.z)
    out[i]=dict(tree=round(float(r.istree.mean()),2),h=b['h'],base=base,ground=g,res=res)
    print(i,'h',round(b['h'],2),'strom',out[i]['tree'],'teraz',res[0]['old'] if res else None,*[(o['form'],*o['st'],[(q['t'],q['y'],q.get('s'),q.get('hip')) for q in o['q']][:3] if o['form'] in 'fsgh' else '') for o in res],sep=' ',flush=True)
    json.dump({str(k):v for k,v in out.items()},open(O,'w'))

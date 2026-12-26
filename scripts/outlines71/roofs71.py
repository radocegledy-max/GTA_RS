# roof planes over the new plans (roofs67/planes67b.py); m2.json: models with the new plans, before the roofs
import sys,json,pickle,time,signal,numpy as np
from multiprocessing import Pool
A='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy/';O='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy.out/'
sys.path.insert(0,A+'scripts/roofs67')
import fit67,lib67,planes67b as pb
dsm,dtm,green=lib67.load();P=json.load(open(O+'outl.json'))
M={b['i']:b for b in json.load(open(O+'mA.json')) if b.get('partOf') is None};M0={b['i']:b for b in json.load(open(O+'mA.json')) if b.get('partOf') is None};T=lib67.top(O+'topA.f32')
def dd(p):
    q=[p[0]]
    for a in p[1:]:
        if np.hypot(a[0]-q[-1][0],a[1]-q[-1][1])>.015:q.append(a)
    if np.hypot(q[0][0]-q[-1][0],q[0][1]-q[-1][1])<.015:q.pop()
    return q
def best(r,p,base,floor=None):
    got=[];why=None
    for seed,minc in ((1,12),(2,12),(1,24),(3,18)):
        m,w=pb.mesh(r,p,base,seed,minc,floor)
        if m is None:why=why or w;continue
        res=r.z-base-m['H'];sel=r.keep&np.isfinite(m['H'])
        ks=np.flatnonzero(sel);ks=ks[np.linspace(0,len(ks)-1,6).astype(int)]
        m['s']=[[round(float(r.x[k]),2),round(float(r.y[k]),2),round(float(r.z[k]-base),2)] for k in ks];m['sbad']=int((np.abs(res[ks])>.6).sum())
        got.append((len(m['t'])>170,m['over']>1.5 or m['under']>1.5,round(m['fit'],2)+.0006*len(m['t']),len(m['t']),seed,m))
    if not got:return None,why
    return min(got,key=lambda g:g[:5])[5],None
def _to(*a):raise TimeoutError()
def run(k):
    signal.signal(signal.SIGALRM,_to);i=int(k);b=M[i];p=dd(P[k]['p']);base=b['yg']+.14
    r=fit67.Roof(p,dsm,dtm,green,(0.,0.))
    if not r.ok:return k,dict(skip='málo buniek skenu bez stromov')
    try:signal.alarm(25);m,why=best(r,p,base);signal.alarm(0)
    except TimeoutError:return k,dict(skip='rozklad na roviny zlyhal (čas)')
    if m is None:return k,dict(skip='rozklad na roviny zlyhal (%s)'%why.split(' ')[0])
    t=lib67.model_cells(T,r);z=np.where(np.isfinite(t),t,M0[i]['yg']);ok=r.keep;m.pop('H')
    d=dict(m,was=float(np.abs(z-r.z)[ok].mean()),tree=float(r.istree.mean()),low=float(r.islow.mean()),cells=int(ok.sum()),g=r.g,base=base,p=p);h0=M0[i]['h']
    d['h0']=h0;d['fl']=None
    if h0-m['h']>.02:
        try:signal.alarm(25);f,_=best(r,p,base,h0);signal.alarm(0)
        except TimeoutError:f=None
        if f is not None:f.pop('H');d['fl']=f
    lim=2.0 if M0[i]['c']=='house' else 1.7
    if m['h']<lim-.1:
        try:signal.alarm(25);f,_=best(r,p,base,lim);signal.alarm(0)
        except TimeoutError:f=None
        if f is not None:f.pop('H');d['lo']=f
    if M0[i]['c']=='house' and m['h']<2.2 and M0[i]['h']>=2.4:
        try:signal.alarm(25);f,_=best(r,p,base,2.35);signal.alarm(0)
        except TimeoutError:f=None
        if f is not None:f.pop('H');d['lo2']=f
    return k,d
if __name__=='__main__':
    t=time.time()
    with Pool(3) as q:R=dict(q.imap_unordered(run,sys.argv[1:] or list(P),4))
    if sys.argv[1:]:
        for k,d in R.items():print(k,{a:(b if a not in('v','t','fl','s') else len(b or [])) for a,b in d.items()})
    else:pickle.dump(R,open(O+'mesh71.pkl','wb'));import collections;print(len(R),collections.Counter(d.get('skip') for d in R.values()));f=[d['fit'] for d in R.values() if 'fit' in d];print(np.percentile(f,[10,50,75,90,97]))
    print(time.time()-t)

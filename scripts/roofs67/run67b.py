# python3 run67b.py OUTDIR – plane meshes (planes67b.py) for the houses round 67 left and for garages and
# ancillary buildings up to 80 m2. Needs m1.json/top1.f32 (state after round 67) and rep67.json. Writes mesh67b.pkl.
import sys,json,pickle,os,time,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import fit67,lib67,planes67b as pb
O=sys.argv[1];A=os.path.abspath(__file__).rsplit('/',3)[0]
dsm,dtm,green=lib67.load();T=lib67.top(O+'/top1.f32')
B={b['i']:b for b in json.load(open(O+'/m1.json'))}
rep=json.load(open(O+'/rep67.json'))['rep']
F={};[F.update(pickle.load(open(O+'/fitH%d.pkl'%k,'rb'))) for k in (0,1)]
R67=json.load(open(A+'/src/data/roof-fixes67.json'))['roofs']
def area(p):return abs(sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p))))/2
def best(r,p,base,floor=None):
    # three readings of the same cells; the one nearest to the scan that stays within 170 triangles
    got=[];why=None
    for seed,minc in ((1,12),(2,12),(1,24)):
        m,w=pb.mesh(r,p,base,seed,minc,floor)
        if m is None:why=why or w;continue
        res=r.z-base-m['H'];sel=r.keep&np.isfinite(m['H'])
        ks=np.flatnonzero(sel);ks=ks[np.linspace(0,len(ks)-1,6).astype(int)]
        m['s']=[[round(float(r.x[k]),2),round(float(r.y[k]),2),round(float(r.z[k]-base),2)] for k in ks];m['sbad']=int((np.abs(res[ks])>.6).sum())
        m['eave']=float(np.percentile((r.z-base)[sel],3))
        got.append((len(m['t'])>170,m['over']>1.5 or m['under']>1.5,round(m['fit'],2),len(m['t']),seed,m))
    if not got:return None,why
    return min(got,key=lambda g:g[:5])[5],None
import signal
def _to(*a):raise TimeoutError()
signal.signal(signal.SIGALRM,_to)
out={};t0=time.time();n=0
only=set(map(int,sys.argv[2:]))
for i,b in B.items():
    if not b.get('p') or b.get('partOf') is not None or b.get('wings') or str(i) in R67:continue
    if only and i not in only:continue
    if b['c']=='house':
        e=rep.get(str(i))
        if not e or 'was' not in e:continue
    elif b['c'] in ('garage','ancillary'):
        if area(b['p'])>80:continue
    else:continue
    shift=tuple(F[i]['shift']) if i in F else tuple(fit67.est_shift(b['p'],dsm,dtm)[0])
    r=fit67.Roof(b['p'],dsm,dtm,green,shift)
    if not r.ok:out[i]=dict(skip='bez lidaru (malý pôdorys / mimo rastra)');continue
    base=b['yg']+.14
    t=lib67.model_cells(T,r);ok=r.keep&np.isfinite(t)
    if ok.sum()<24:out[i]=dict(skip='bez lidaru (malý pôdorys / mimo rastra)');continue
    was,wp90,_=lib67.errs((t-r.z)[ok])
    signal.alarm(20)
    try:m,why=best(r,b['p'],base)
    except TimeoutError:m,why=None,'timeout'
    signal.alarm(0)
    fl=None
    if m is not None and b['c']=='house' and b['h']-m['h']>.02:
        signal.alarm(20)
        try:fl,_=best(r,b['p'],base,b['h'])
        except TimeoutError:fl=None;print('timeout floor',i,flush=True)
        signal.alarm(0)
        if fl is not None:fl.pop('H')
    d=dict(was=was,wp90=wp90,tree=float(r.istree.mean()),low=float(r.islow.mean()),shift=[float(shift[0]),float(shift[1])],cells=int(r.keep.sum()),g=r.g,base=base)
    if why=='timeout':print('timeout',i,flush=True)
    if m is None:d['skip']='rozklad na roviny zlyhal (%s)'%why.split(' ')[0]
    else:
        m.pop('H');d.update(m);d['fl']=fl
    out[i]=d;n+=1
    if n%200==0:print(n,int(time.time()-t0),flush=True)
pickle.dump(out,open(O+'/mesh67b.pkl','wb'));print(len(out),'done',int(time.time()-t0),'s')

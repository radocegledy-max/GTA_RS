# python3 second77.py STATE FIT.pkl OUT.pkl – buildings no plain roof of fit77.py fits. Two more ways, both on the planes of
# the scan: (1) the plan divided along lines where the scan itself steps, a roof without steps on either side; (2) the mesh of
# roofs67/planes67b.py read anew with other seeds and plane sizes, kept only where it carries at most 40 % of the false steps.
import sys,os,json,pickle,numpy as np,shapely,signal
sys.path.insert(0,os.path.abspath(__file__).rsplit('/',2)[0]+'/roofs67');sys.path.insert(0,os.path.abspath(__file__).rsplit('/',1)[0])
import lib67,fit67,planes67b,fit77,find77
from shapely.geometry import Polygon
G=fit77.G
class Part:
    """the cells of one side as a roof of its own for planes67b.segment()"""
    def __init__(s,r,m):
        for k in ('M','u','v','p'):setattr(s,k,getattr(r,k))
        for k in ('rr','cc','x','y','z','keep','A','B'):setattr(s,k,getattr(r,k)[m])
        s.n=int(m.sum())
def lines(r,b,P):
    L=set(fit77.splits(r,r.p));h=b.get('mesh')
    if h:
        V=np.array(h['v'])[:,:2]
        for t,u in zip(h['t'],h['steep']):
            if not u:continue
            e=V[t];k=max(((0,1),(1,2),(2,0)),key=lambda q:np.hypot(*(e[q[1]]-e[q[0]])));d=e[k[1]]-e[k[0]];l=np.hypot(*d)
            if l<1:continue
            m=(e[k[0]]+e[k[1]])/2
            if abs(d@r.u)>.98*l:L.add((1,round(float(m@r.v),1)))
            elif abs(d@r.v)>.98*l:L.add((0,round(float(m@r.u),1)))
    return [q for q in L if fit77.jump(r,*q,P,G['dsm'])][:6]
def export(parts,base,r):
    out=[]
    for q in parts:
        o=[round(float(t),2) for t in q['o']];pl=[[round(float(a[0]+a[1]*(o[0]-q['o'][0])+a[2]*(o[1]-q['o'][1])-base),3),round(float(a[1]),4),round(float(a[2]),4)] for a in q['pl']]
        d=dict(t='p',o=o,y=round(max(a[0] for a in pl),2),pl=pl)
        if q.get('cut'):
            d['cut']=[]
            for ax,sg,v in q['cut']:
                n=(r.u if ax==0 else r.v)*sg;d['cut'].append([round(float(n[0]),4),round(float(n[1]),4),round(float(sg*v-n@np.array(o)),2)])
            # the cut faces start above the highest point of the part
            d['top']=round(float(max(min(a[0]+a[1]*(x-o[0])+a[2]*(y-o[1]) for a in pl) for x,y in r.p)),2)+1
        out.append(d)
    return out
def work(i):
    b=G['M'][i];p=fit77.dd(b['p']);r=fit67.Roof(p,G['dsm'],G['dtm'],G['green'],tuple(G['shift'].get(str(i),(0.,0.))))
    if not r.ok:return i,None
    P=shapely.make_valid(Polygon(p));H0=lib67.model_cells(G['T'],r);sel=r.keep&~(r.isgreen&(np.abs(r.z-H0)>.8));base=b['yg']+.14;S0,s0=G['st'].get(str(i),{}).get('area',0),G['st'].get(str(i),{}).get('false',0);out=[]
    def rate(H,tot,bad,extra,tilt):
        cl=fit77.clutter(r,H0,H,sel);k=sel&~cl
        o=dict(st=fit77.stat(r,H,k),old=fit77.stat(r,H0,k),n=int(k.sum()),patch=fit77.patches(r,r.z-H,k),oldpatch=fit77.patches(r,r.z-H0,k),tot=round(tot,2),bad=round(bad,2),sc=fit77.score_(r,H,k)+.03*bad+extra,tilt=tilt,turn=0)
        n,w=o['st'],o['old'];o['ok']=n[0]<=w[0]+.05 and n[1]<=w[1]+.08 and n[2]<=w[2]+.035 and o['patch']<=max(o['oldpatch']+6,10) and bad<=max(.25,.4*s0) and tot<=max(.2,.8*S0)
        return o
    signal.signal(signal.SIGALRM,fit77._to);signal.alarm(60)
    try:
        for ax,v in lines(r,b,P):
            X=r.A if ax==0 else r.B;a=X<=v
            if min((a&sel).sum(),(~a&sel).sum())<16:continue
            la,lb=[],[]
            for m,l in ((a,la),(~a,lb)):
                q=Part(r,m);l+=fit77.lattice(q,sel[m])
                for c in fit77.one(q,sel[m],[],'s')[:2]:
                    # a single slope or level annex
                    D=np.c_[np.ones(m.sum()),r.x[m]-r.x.mean(),r.y[m]-r.y.mean()];k=np.linalg.lstsq(D[sel[m]],r.z[m][sel[m]],rcond=None)[0];l.append((D@k,[dict(t='p',o=(r.x.mean(),r.y.mean()),pl=[k])],1,1));break
            if not la or not lb:continue
            f=lambda l,m:min(l,key=lambda c:float(np.minimum(np.abs(r.z[m][sel[m]]-c[0][sel[m]]),1).mean())+.01*c[3]+.02*(1-c[2]))
            x,y=f(la,a),f(lb,~a);H=np.zeros(r.n);H[a]=x[0];H[~a]=y[0]
            q=export([dict(k,cut=[(ax,1,v)]) for k in x[1]]+[dict(k,cut=[(ax,-1,v)]) for k in y[1]],base,r)
            # the step along the line, against the scan
            d=r.u if ax==0 else r.v;t=r.v if ax==0 else r.u;C=r.p@t;u=np.arange(C.min()+.125,C.max(),.25);pts=d*v+u[:,None]*t
            pts=pts[shapely.contains_xy(P,*pts.T)&(shapely.distance(shapely.points(pts),P.boundary)>.3)];tot=bad=0.
            if len(pts):
                w=[np.max([lib67.part_height({k:c for k,c in z.items() if k!='cut'},*pts.T) for z in g],0) for g in (q[:len(x[1])],q[len(x[1]):])];J=w[1]-w[0];sg=np.sign(J);J=np.abs(J)
                z=[fit77.samp(G['dsm'],pts+d*k+np.array(r.shift)) for k in (.5,1.5,-.5,-1.5)];jl=sg*((1.5*z[0]-.5*z[1])-(1.5*z[2]-.5*z[3]));vis=J>.2;tot=float(J[vis].sum()*.25);bad=float(J[vis&(jl<.5*J)].sum()*.25)
            o=rate(H,tot,bad,.012*(x[3]+y[3])+.02,4);o['q']=q;out.append(o)
        if not any(o['ok'] for o in out):
            for mc in (12,16,24,40,64):
                for seed in (1,2,3):
                    m,_=planes67b.mesh(r,p,base,seed,mc)
                    if not m or m['over']>1.2 or m['under']>1.2:continue
                    V=m['v'];fs=[[i,'',*(c for k in t for c in (V[k][0],V[k][2],V[k][1]))] for t in m['t'][len(m['t'])-m['n']:]] if m['n'] else []
                    G['T_']=None;s=find77.steps(i,fs,b['p'],True) if fs else None
                    o=rate(m['H']+base,s['area'] if s else 0,s['false'] if s else 0,.05,5);o['mesh']=dict(v=[round(float(c),4) for q in V for c in q],t=[int(c) for q in m['t'] for c in q],n=m['n']);out.append(o)
    except TimeoutError:pass
    signal.alarm(0)
    if not out:return i,None
    out.sort(key=lambda o:(not o['ok'],o['sc']));return i,dict(tree=round(float(r.istree.mean()),2),low=round(float(r.islow.mean()),2),new=out[:2])
def init(D):
    fit77.init(D);G['st']=json.load(open(D+'/steps.json'));find77.T=G['T'];find77.dsm=G['dsm']
if __name__=='__main__':
    D,F,O=sys.argv[1:4];X=pickle.load(open(F,'rb'));st=json.load(open(D+'/steps.json'))
    todo=[int(i) for i in sys.argv[4:]] or [i for i,x in X.items() if x and st.get(str(i),{}).get('area',0)>.3 and not any(c['ok'] and c['tot']<=max(.2,.8*st[str(i)]['area']) for c in x['new'])]
    Y=pickle.load(open(O,'rb')) if os.path.exists(O) else {};todo=[i for i in todo if i not in Y or len(sys.argv)>4];print(len(todo),flush=True)
    from multiprocessing import Pool
    with Pool(int(os.environ.get('N',3)),init,(D,)) as p:
        for n,(i,x) in enumerate(p.imap_unordered(work,todo)):
            Y[i]=x
            if n%25==24:pickle.dump(Y,open(O,'wb'))
    pickle.dump(Y,open(O,'wb'))
    print(len(Y),'vyhovuje',sum(bool(x and x['new'][0]['ok']) for x in Y.values()),'z toho delené',sum(bool(x and x['new'][0]['ok'] and x['new'][0]['tilt']==4) for x in Y.values()))

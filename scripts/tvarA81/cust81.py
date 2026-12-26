# Roof written out by hand and settled on the scan: cust(i, parts, skip=[...]) refines height, position and slopes of the parts
# (world coordinates, form of roofs77.json; cuts as [nx,nz,x,z] = vertical face through the point x,z, the part lies on the side
# against n) on the cells outside the skipped boxes [x0,x1,z0,z1]. 'fix' in a part keeps it.
import os;os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import sys,json,numpy as np
R=os.path.abspath(__file__).rsplit('/',3)[0];sys.path[:0]=[R+'/scripts/strechy77',R+'/scripts/roofs67']
import fit77 as F,fit67,lib67
from scipy.optimize import least_squares
O='/tmp/claude-0/s/895844480482/scratchpad/ag/tvarA81.out/'
def up(q,v,j):
    """one part with its parameters"""
    a=np.array(q['a']) if 'a' in q else None;w=dict(t=q['t']);o=np.array(q['o'],float)
    if q['t']=='f':w['y']=v[j];n=1
    else:
        c=np.array([-a[1],a[0]]);w['a']=[float(x) for x in a];w['y']=v[j]
        if q['t']=='s':w['s']=[v[j+1]]*2;n=2
        else:
            o=o+c*v[j+1];w['s']=[v[j+2],v[j+3]];n=4
            if q['t']=='h':o=o+a*v[j+4];w['hip']=[v[j+5],v[j+6]];n=7
    w['o']=[float(x) for x in o]
    if q.get('cut'):w['cut']=[[c[0],c[1],float(c[0]*(c[2]-o[0])+c[1]*(c[3]-o[1]))] for c in q['cut']];w['top']=30.
    return w,j+n
def x0(q):
    if q['t']=='f':return [q['y']],[q['y']-3],[q['y']+3]
    if q['t']=='s':return [q['y'],q['s'][0]],[q['y']-3,-1.3],[q['y']+3,1.3]
    v,l,h=[q['y'],0,*q['s']],[q['y']-3,-3,.03,.03],[q['y']+3,3,1.5,1.5]
    if q['t']=='h':v+=[0,*q['hip']];l+=[-4,.2,0];h+=[4,1.8,40]
    return v,l,h
def cust(i,parts,skip=(),edges=(),shift=(0.,0.),D=O+'A',fs=.15,show=True,H0=None):
    if not F.G:F.init(D)
    G=F.G;b=G['M'][i];r=fit67.Roof(F.dd(b['p']),G['dsm'],G['dtm'],G['green'],shift);base=b['yg']+.14
    HH=lib67.model_cells(G['T'],r);sel=~r.islow&~r.istree
    if sel.sum()<20:sel=~r.islow
    for a in skip:sel&=~((r.x>a[0])&(r.x<a[1])&(r.y>a[2])&(r.y<a[3]))
    for k,w in edges:
        a,c=np.array(b['p'][k]),np.array(b['p'][(k+1)%len(b['p'])]);t=(c-a)/np.hypot(*(c-a));sel&=~((np.abs((r.x-a[0])*t[1]-(r.y-a[1])*t[0])<w)&((r.x-a[0])*t[0]+(r.y-a[1])*t[1]>-1)&((r.x-c[0])*t[0]+(r.y-c[1])*t[1]<1))
    z=r.z-base;v=[];l=[];h=[];n=[]
    for q in parts:
        if q.get('fix'):n.append(None);continue
        a,c,d=x0(q);n.append(len(v));v+=a;l+=c;h+=d
    v,l,h=map(np.array,(v,l,h))
    def mk(v):return [up(q,x0(q)[0],0)[0] if n[k] is None else up(q,v,n[k])[0] for k,q in enumerate(parts)]
    X,Y,Z=r.x[sel],r.y[sel],z[sel]
    f=lambda v:np.clip(lib67.height(mk(v),X,Y),-20,40)-Z
    if len(v):v=least_squares(f,np.clip(v,l+1e-6,h-1e-6),bounds=(l,h),loss='soft_l1',f_scale=fs,max_nfev=150).x
    q=mk(v)
    for p in q:
        p['o']=[round(c,2) for c in p['o']];p['y']=round(float(p['y']),2)
        if 'a' in p:p['a']=[round(c,4) for c in p['a']]
        if 's' in p:p['s']=[round(float(c),3) for c in p['s']]
        if 'hip' in p:p['hip']=[round(float(p['hip'][0]),3),round(float(p['hip'][1]),2)]
        if 'cut' in p:p['cut']=[[round(c,4) for c in e[:2]]+[round(e[2],2)] for e in p['cut']];p.pop('top')
    q=lib67.tops(q,b['p']);H=lib67.height(q,r.x,r.y);c=lambda v:'/'.join(str(round(100*t)) if t==t else 'x' for t in v)
    global LAST;LAST=float(np.minimum(abs(z-H)[sel],1.).mean())
    if show:print(i,'n',int(sel.sum()),'teraz',c(F.stat(r,HH-base,sel) if 0 else [np.nanmedian(abs(z-HH+base)[sel]),np.nanpercentile(abs(z-HH+base)[sel],90),np.nanmean(np.minimum(abs(z-HH+base)[sel],1.5))]),'nové',c([np.median(abs(z-H)[sel]),np.percentile(abs(z-H)[sel],90),np.minimum(abs(z-H)[sel],1.5).mean()]),*[(p['t'],p['o'],p['y'],p.get('s'),p.get('hip')) for p in q],sep=' ')
    return q
def half(q,p,end,drop,slope=.9):
    """half-hip: the ridge end of part q over the wall is cut back so that the hip starts drop below the ridge.
    end +1 along a, -1 against it. The other end stays as it was."""
    q=dict(q);a=np.array(q['a']);o=np.array(q['o']);T=(np.array(p)-o)@a
    X=(np.array(p)-o)@np.array([-a[1],a[0]])
    cr=[T[n-1]+(T[n]-T[n-1])*X[n-1]/(X[n-1]-X[n]) for n in range(len(p)) if (X[n-1]>0)!=(X[n]>0)]  # where the ridge line leaves the plan
    e=max(t*end for t in cr)
    ridge=e-drop/slope                      # end of the ridge along end*a, from o
    oth=q['hip'][1] if q['t']=='h' else 40.; ch=q['hip'][0] if q['t']=='h' else slope
    L=(ridge+oth)/2;q['t']='h';q['hip']=[slope if ch==slope or oth>15 else ch,round(L,2)];mv=a*end*(ridge-L)
    n=o+mv
    if q.get('cut'):q['cut']=[[c[0],c[1],round(c[2]-(c[0]*mv[0]+c[1]*mv[1]),2)] for c in q['cut']]
    q['o']=[round(float(t),2) for t in n];return q

# python3 find77.py DIR – steep faces inside the plans (rast77.mjs: top.f32, m.json, w.json in DIR) against the scan.
# At every 0.25 m along a face: J = height of the face above the lower roof, jl = step of the scan at the same place (both
# sides carried on to the line from 0.5 and 1.5 m, median over 1.25 m). DIR/steps.json: {id: area m2, false area, longest false run, faces}.
import sys,json,collections,numpy as np,shapely,os
sys.path.insert(0,os.path.abspath(__file__).rsplit('/',2)[0]+'/roofs67')
import lib67
from shapely.geometry import Polygon
def at(A,x,z):
    c=(np.asarray(x)+3300)/.5-.5;r=(np.asarray(z)+2060)/.5-.5;c=np.clip(np.round(c).astype(int),0,lib67.NC-1);r=np.clip(np.round(r).astype(int),0,lib67.NR-1);return np.asarray(A[r,c],float)
def steps(i,faces,p,exact=False):
    P=shapely.make_valid(Polygon(p));E=P.boundary;seen={};S=[]
    for w in faces:
        q=np.array(w[2:]).reshape(3,3);e=q[:,[0,2]];k=max(((0,1),(1,2),(2,0)),key=lambda t:np.hypot(*(e[t[1]]-e[t[0]])));a,b=e[k[0]],e[k[1]];l=np.hypot(*(b-a))
        if l<.3:continue
        t=(b-a)/l;n=np.array([-t[1],t[0]]);U=(e-a)@t
        for u in np.arange(.125,l,.25):
            c=a+t*u;g=(round(c[0]*4),round(c[1]*4));ys=[]
            for m,k2 in ((0,1),(1,2),(2,0)):
                if min(U[m],U[k2])-1e-6<=u<=max(U[m],U[k2])+1e-6 and abs(U[m]-U[k2])>1e-6:ys.append(q[m,1]+(q[k2,1]-q[m,1])*(u-U[m])/(U[k2]-U[m]))
            if not ys:continue
            if g in seen:
                k3=S[seen[g]];k3[4]=min(k3[4],*ys);k3[5]=max(k3[5],*ys);continue
            seen[g]=len(S);S.append([*c,*n,min(ys),max(ys)])
    if not S:return None
    S=np.array(S);ok=shapely.contains_xy(P,S[:,0],S[:,1])&(shapely.distance(shapely.points(S[:,:2]),E)>.3);S=S[ok]
    if not len(S):return None
    m=[at(T,*(S[:,:2]+S[:,2:4]*d).T) for d in (.4,-.4)];sg=np.sign(m[0]-m[1])
    # a face hidden under the roof (the wall between two bodies) shows only what stands between the two slopes carried on to it
    far=[at(T,*(S[:,:2]+S[:,2:4]*d).T) for d in (.9,-.9)];e=[a+np.clip(a-b,-.7,.7)*.8 for a,b in zip(m,far)]
    J=S[:,5]-S[:,4] if exact else np.minimum(S[:,5]-S[:,4],np.abs(e[0]-e[1]));J=np.clip(J,0,None)
    z=[at(dsm,*(S[:,:2]+S[:,2:4]*d).T)-252.217 for d in (.5,1.5,-.5,-1.5)]
    jl=sg*((1.5*z[0]-.5*z[1])-(1.5*z[2]-.5*z[3]))
    d=np.hypot(S[:,None,0]-S[None,:,0],S[:,None,1]-S[None,:,1])<.65;jl=np.array([np.nanmedian(jl[q]) if np.isfinite(jl[q]).any() else 0 for q in d])
    vis=J>.35;f=vis&(jl<.5*J)
    return dict(area=round(float(J[vis].sum()*.25),2),false=round(float((J-np.clip(jl,0,None))[f].sum()*.25),2),run=round(float(f.sum()*.25),2),jmax=round(float(J[f].max()) if f.any() else 0,2),
        at=[round(float(v),2) for v in S[f][np.argmax(J[f])][:2]] if f.any() else None)
if __name__=='__main__':
    D=sys.argv[1];dsm,dtm,_=lib67.load();T=lib67.top(D+'/top.f32')
    M={b['i']:b for b in json.load(open(D+'/m.json')) if b.get('partOf') is None and len(b['p'])>2}
    F=collections.defaultdict(list)
    for w in json.load(open(D+'/w.json')):F[w[0]].append(w)
    out={}
    for i,fs in {**{i:[] for i in M if M[i].get('mesh')},**F}.items():
        if i not in M:continue
        h=M[i].get('mesh')
        # roofs with a mesh: its own upright faces, without the stacks that stand on it
        if h:fs=[[i,'',*(v for k in t for v in (h['v'][k][0],h['v'][k][2],h['v'][k][1]))] for t,u in zip(h['t'],h['steep']) if u]
        s=steps(i,fs,M[i]['p'],bool(h)) if fs else None
        if s and s['area']>.3:out[i]=s
    json.dump(out,open(D+'/steps.json','w'))
    fl={i:s for i,s in out.items() if s['false']>=.4}
    print('budov so zvislou plochou',len(out),'falošných',len(fl),'plocha',round(sum(s['false'] for s in fl.values())))
    def kind(b):
        k=b['k'].split(',')
        return 'wings' if b.get('wings') else 'f73' if b.get('body73') or (b.get('mesh') and b.get('f73') and not b['fix']) else '67' if b['fix'] and b.get('mesh') else '53q' if b.get('q') and b.get('mesh') else 'mesh?' if b.get('mesh') else 'iné'
    c=collections.Counter((kind(M[i]),M[i]['c']) for i in fl);print(c)
    for i in ():print(i,out.get(i),kind(M[i]) if i in M else None, M.get(i,{}).get('c'),M.get(i,{}).get('o71'))

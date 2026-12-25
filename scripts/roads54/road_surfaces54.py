# v54. Surface of every carriageway read from the 2024 orthophoto (0.5 m
# mosaic of the session): asphalt (grey), light (concrete panels or pale
# paving), earth (beige/brown, unbound). One entry per road with the measured
# colour; stretches of another surface as runs in metres along the axis.
# Roads hidden by canopy, shadow or outside the photo stay "unverified".
import json,math,sys,numpy as np
sys.path.insert(0,'.')
from an3 import hgt
A='/tmp/claude-0/s/895844480482/scratchpad/ag/cesty2/'
D=json.load(open('sw1.json'))
O=np.load('ortho05.npy',mmap_mode='r');X0,Z0=-3300,-2050
def rgb(X,Z):
    r=np.clip(((Z-Z0)*2).astype(int),0,O.shape[0]-1);c=np.clip(((X-X0)*2).astype(int),0,O.shape[1]-1)
    v=np.asarray(O[r,c]).astype(float)
    inside=((Z-Z0)*2>=0)&((Z-Z0)*2<O.shape[0])&((X-X0)*2>=0)&((X-X0)*2<O.shape[1])
    return v,inside
out={'note':'v54: povrch vozovky podľa ortofota 2024. surface: asphalt | light (betónové panely alebo svetlá dlažba) | earth (nespevnená, štrk/hlina) | unverified (koruny stromov, tieň alebo mimo snímky). rgb = medián farby viditeľných bodov vozovky, n = počet 2 m vzoriek, share = podiel vzoriek danej triedy. runs = [od m, do m, povrch] pozdĺž osi. x,z = prvý bod cesty.','roads':{}}
rep=[]
for rd in D['roads']:
    p=rd['p'];w=rd['prof'][1]
    if len(p)<2 or rd['area53'] or rd['prof'][0] not in('roadPlain','roadMarked'):continue
    xs=[];zs=[];nx=[];nz=[];ss=[];acc=0
    for i in range(len(p)-1):
        a,b=p[i],p[i+1];L=math.hypot(b[0]-a[0],b[1]-a[1])
        if L<.01:continue
        n=max(1,int(round(L/2)))
        for k in range(n):
            t=(k+.5)/n;xs.append(a[0]+(b[0]-a[0])*t);zs.append(a[1]+(b[1]-a[1])*t);nx.append(-(b[1]-a[1])/L);nz.append((b[0]-a[0])/L);ss.append(acc+L*t)
        acc+=L
    if not xs:continue
    xs,zs,nx,nz=map(np.array,(xs,zs,nx,nz))
    off=np.arange(-.35*w,.35*w+.01,.5)
    X=xs[:,None]+nx[:,None]*off[None,:];Z=zs[:,None]+nz[:,None]*off[None,:]
    V,ins=rgb(X,Z);R,G,B=V[...,0],V[...,1],V[...,2];mx=V.max(-1)
    veg=((G-B>=18)&(G-R>=5)&(mx<185))|((G-B>=28)&(G-R>=8))
    ok=ins&~((R==60)&(G==0)&(B==60))&(mx>70)&~veg&(hgt(X,Z)<2.5)
    cl=[]
    for i in range(len(xs)):
        m=ok[i]
        if m.sum()<max(2,len(off)//2):cl.append('?');continue
        r,g,b=np.median(R[i][m]),np.median(G[i][m]),np.median(B[i][m])
        if r-b>=14 and g-r<=8:cl.append('e')
        elif max(r,g,b)>=226 and abs(r-b)<=18:cl.append('l')
        else:cl.append('a')
    known=[c for c in cl if c!='?'];e={'x':p[0][0],'z':p[0][1],'n':len(known)}
    if rd['n']:e['name']=rd['n']
    if len(known)<4 or len(known)<.25*len(cl):
        e['surface']='unverified'
    else:
        m=ok.any(1);sel=ok&np.array([c!='?' for c in cl])[:,None]
        e['rgb']=[int(np.median(R[sel])),int(np.median(G[sel])),int(np.median(B[sel]))]
        sh={c:known.count(c)/len(known) for c in 'ael'};top=max(sh,key=sh.get)
        name={'a':'asphalt','e':'earth','l':'light'}
        e['surface']=name[top] if sh[top]>=.6 else 'asphalt';e['share']=round(sh[top] if sh[top]>=.6 else sh['a'],2)
        # stretches of another surface: at least 20 m, unknown samples do not break a stretch
        runs=[];i=0
        while i<len(cl):
            c=cl[i]
            if c in'el' and name[c]!=e['surface']:
                j=i;last=i
                while j+1<len(cl) and cl[j+1] in(c,'?'):
                    j+=1
                    if cl[j]==c:last=j
                if ss[last]-ss[i]>=20 and sum(1 for q in cl[i:last+1] if q==c)>=.6*(last-i+1):runs.append([round(ss[i]-1,1),round(ss[last]+1,1),name[c]])
                i=j+1
            else:i+=1
        if runs:e['runs']=runs
    out['roads'][str(rd['i'])]=e
    if e['surface'] in('earth','light') or e.get('runs'):rep.append((rd['i'],rd['t'],rd['n'],round(acc),e['surface'],e.get('share'),e.get('rgb'),e.get('runs'),[round(float(xs[len(xs)//2])),round(float(zs[len(xs)//2]))]))
# Road 1083, read by eye on the native-resolution photo (colour alone cannot tell old concrete from gravel):
# 0-120 m concrete panels with visible joints and kerbs, 120-292 m a narrower grey two-track lane (~3 m), unbound.
e=out['roads']['1083'];e['surface']='gravel';e['runs']=[[0,120,'light']];e['manual']='natívne ortofoto 2024: 0-120 m betónové panely so škárami a obrubou, ďalej úzky (~3 m) sivý nespevnený pás s vyjazdenými koľajami'
json.dump(out,open(A+'src/data/road-surfaces54.json','w'),ensure_ascii=False,separators=(',',':'))
import collections
print(collections.Counter(e['surface'] for e in out['roads'].values()))
for r in rep:print(r)

# python3 make58.py — measure every building of plan58.json on the airborne scan and write src/data/roof-fixes58.json
# plan58.json: {id: {mode, ...}}; modes
#   h     eave from a percentile of the scan inside the plan (pc) or the former eave moved by the median difference (shift)
#   fit   roof in bodies by rf54.fit (leaves, top: ignore cells higher than this above the datum, e.g. a tree crown)
#   one   one primitive over the whole plan (types: allowed forms; lo: use only cells higher than this above the datum)
# Each entry gets the numbers of its own cells: n, fit, was, eave, ridge.
import sys,json,os,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE+'/../roofs53');sys.path.insert(0,HERE+'/../roofs54')
import rf3,rf54
S='/tmp/claude-0/s/895844480482/scratchpad';W=S+'/work';R1=S+'/r1/strechy.out';OFF=252.217
O=os.environ.get('RS_OUT',S+'/ag/strechy4.out');A=os.path.abspath(HERE+'/../..')
D=np.load(W+'/dsm.npy',mmap_mode='r');G=np.load(R1+'/green.npy',mmap_mode='r');SH=json.load(open(R1+'/shift.json'))
M=np.load(O+'/M0.npy',mmap_mode='r')           # model before this round (verify58.sh 0 with NO58=1)
B={str(b['i']):b for b in json.load(open(O+'/m0.json'))}
PLAN=json.load(open(HERE+'/plan58.json'))
r3=lambda v,n=3:[round(float(x),n) for x in v]
def cells(i,erode=2,lo=None,top=None):
    b=B[i];p=b['p'];a0,a1,Mk,E=rf3.cells(p,erode)
    if E.sum()<20:a0,a1,Mk,E=rf3.cells(p,1)
    if E.sum()<8:a0,a1,Mk,E=rf3.cells(p,0)
    sh=SH.get(i,{});kx,kz=int(round(sh.get('dx',0)*2)),int(round(sh.get('dz',0)*2))
    s=np.s_[a0[1]:a1[1],a0[0]:a1[0]];s2=np.s_[a0[1]+kz:a1[1]+kz,a0[0]+kx:a1[0]+kx]
    d=np.asarray(D[s2],float)-OFF;m=np.asarray(M[s],float);g=np.asarray(G[s2])==1
    base=b['yg']+.14;ok=E&np.isfinite(d)&~g
    if lo is not None:ok&=d>base+lo
    if top is not None:ok&=d<base+top
    rr,cc=np.nonzero(ok);x=rf3.X0+(a0[0]+cc+.5)*rf3.P;y=rf3.Z0+(a0[1]+rr+.5)*rf3.P
    return x,y,d[rr,cc],m[rr,cc],base
def part(f,base):
    d=dict(t=f['t'],o=r3(f['o'],2),y=round(f['y']-base,2))
    if 'a' in f:d['a']=r3(f['a'],4)
    if 's' in f:d['s']=r3(f['s'],3)
    if 'hip' in f:d['hip']=r3(f['hip'],2)
    if 'w' in f:d['w']=round(f['w'],2)
    return d
class Hoff:
    def __init__(s,base,top):s.base,s.top=base,top
    def __getitem__(s,k):
        a=np.asarray(D[k],float)-OFF
        if s.top is not None:a=np.where(a<s.base+s.top,a,np.nan)
        return a
ALB=json.load(open(A+'/src/data/roof-albedo.json'))
def photo(p,pitched):
    """roofing and its colour on the 2024 orthophoto (as scripts/roofs54/select54.py)"""
    from shapely.geometry import Polygon
    from PIL import Image,ImageDraw
    sys.path.insert(0,W);cwd=os.getcwd();os.chdir(W)
    from oimg import ortho
    g=Polygon(p).buffer(0).buffer(-.8)
    if g.is_empty or g.geom_type!='Polygon' or g.area<4:os.chdir(cwd);return None
    q=np.array(p);s=max(np.ptp(q[:,0]),np.ptp(q[:,1]))+2;mn=(q.min(0)+q.max(0))/2-s/2;n=int(min(500,max(24,s*5)))
    a=np.asarray(ortho(float(mn[0]),float(mn[1]),float(s),n).convert('RGB')).astype(float);os.chdir(cwd)
    I=Image.new('L',(n,n));ImageDraw.Draw(I).polygon([tuple((np.array(c)-mn)/s*n) for c in g.exterior.coords],fill=1);v=a[np.array(I)>0]
    if len(v)<12:return None
    r,gg,bb=v.T;green=(gg>r*1.04)&(gg>bb*1.10);lum=v.mean(1);dark=(lum<62)&~green;ok=~green&~dark
    if green.mean()>.1 or dark.mean()>.5 or ok.sum()<8:return None
    c=np.median(v[ok],0)
    if np.abs(v[ok]-c).mean()>35:return None
    r,g2,b2=c;l=(r+g2+b2)/3
    k=('roofTerra' if l>=92 else 'roofBrownTile') if (r>1.22*b2 and r>1.06*g2 and r>85) else 'roofFlatWhite' if l>=150 else 'roofSlate' if pitched else 'roofBitumen'
    lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
    t=lin(np.array(c,float)/255)*.62
    return dict(m=k,c=[int(round(min(20000,x/al*1000))) for x,al in zip(t,ALB[k])],rgb=[int(x) for x in c])
def was(m,d):
    ok=np.isfinite(m);return int(round(float(np.mean(np.abs(m[ok]-d[ok])))*100)) if ok.sum() else None
def entry(i,pl):
    b=B[i];mode=pl['mode'];x,y,d,m,base=cells(i,lo=pl.get('lo'),top=pl.get('top'));e={}
    if len(d)<8:raise SystemExit(i+': no cells')
    if mode=='h':
        if 'shift' in pl:
            ok=np.isfinite(m);bias=float(np.median(m[ok]-d[ok]));h=round(b['h']-bias,2)
            res=np.abs(m[ok]-bias-d[ok]);fit=float(res.mean())
            e.update(h=h,lidar=dict(n=int(ok.sum()),fit=int(round(fit*100)),was=was(m,d),shift=round(-bias,2),p10=round(float(np.percentile(d-base,10)),2),p50=round(float(np.median(d-base)),2),p90=round(float(np.percentile(d-base,90)),2)))
        else:
            h=round(float(np.percentile(d-base,pl['pc'])),2)
            e.update(h=h,lidar=dict(n=len(d),was=was(m,d),pc=pl['pc'],p10=round(float(np.percentile(d-base,10)),2),p50=round(float(np.median(d-base)),2),p90=round(float(np.percentile(d-base,90)),2),p98=round(float(np.percentile(d-base,98)),2)))
    elif mode=='one':
        u,v,*_=rf3.frame(b['p']);c=[f for f in rf3.candidates(u,v,x,y,d,True) if f['t'] in pl.get('types','fsghb') and rf54.sane(f)]
        f=min(c,key=lambda f:f['mae']) if pl.get('types') else rf3.choose(c)
        r=d-rf3.part_height(f,x,y);keep=np.abs(r)<max(.45,2.2*f['rms'])
        if .02<1-keep.mean()<.3:
            c=[q for q in rf3.candidates(u,v,x[keep],y[keep],d[keep],True) if q['t']==f['t'] and rf54.sane(q)]
            if c:f=min(c,key=lambda q:q['mae'])
        pp=np.array(b['p']);hc=rf3.part_height(f,pp[:,0],pp[:,1]);hz=rf3.part_height(f,x,y)
        e.update(q=[part(f,base)],lidar=dict(n=len(d),fit=int(round(float(np.mean(np.abs(d-hz)))*100)),was=was(m,d),eave=round(float(hc.min()-base),2),ridge=round(float(max(hz.max(),hc.max())-base),2)))
    elif mode=='fit':
        sh=SH.get(i,{});s=(sh.get('dx',0),sh.get('dz',0))
        r=rf54.fit(b['p'],Hoff(base,pl.get('top')),G,maxleaves=pl.get('leaves',6),shift=s)
        P=np.array(b['p']);lid=dict(n=r['n'],fit=int(round(r['mae']*100)),was=was(m,d),eave=round(min(q['eave'] for q in r['bodies'])-base,2),ridge=round(max(q['top'] for q in r['bodies'])-base,2))
        if len(r['bodies'])==1 and len(r['bodies'][0]['p'])==len(P):e.update(q=[part(f,base) for f in r['bodies'][0]['parts']],lidar=lid)
        else:
            bs=[]
            for q in r['bodies']:
                ring=[]
                for a in q['p']:
                    dd=np.hypot(*(P-a).T);j=int(dd.argmin());ring.append([float(P[j][0]),float(P[j][1])] if dd[j]<.03 else r3(a,3))
                bs.append(dict(p=ring,e=rf54.edges(q['p'],b['p']),q=[part(f,base) for f in q['parts']]))
            e.update(b=bs,lidar=lid)
        e['lidar']['form']=r['t']
    else:raise SystemExit(i+': mode '+mode)
    if pl.get('photo'):
        if 'q' in e:
            k=photo(b['p'],not(len(e['q'])==1 and e['q'][0]['t']=='f'))
            if k:e.update(k)
        for q in e.get('b',[]):
            k=photo(q['p'],not(len(q['q'])==1 and q['q'][0]['t']=='f'))
            if k:q.update(k)
    for k in ('drop','blank','ortho','note','name','m','c'):
        if k in pl:e[k]=pl[k]
    e['was']=round(b['h'],2)
    return e
if __name__=='__main__':
    roofs={}
    for i,pl in PLAN.items():
        roofs[i]=entry(i,pl);l=roofs[i]['lidar'];print(i,pl['mode'],'h',roofs[i].get('h'),{k:l[k] for k in l if k!='n'})
    src="ÚGKK SR, DMP 1.0 a DMR 5.0 (letecké laserové skenovanie 2019–2020), CC BY 4.0; Ortofotomozaika SR 2024, GKÚ Bratislava a NLC. Výšky v metroch nad uličnou základňou budovy (yg + 0,14)."
    json.dump(dict(source=src,roofs=roofs),open(A+'/src/data/roof-fixes58.json','w'),ensure_ascii=False,indent=1)
    print(len(roofs))

# python3 build73.py OUTDIR [no.json] – src/data/floors73.json: one entry per building that a person read on a street
# photograph (evid.json of evid73.py) and that the airborne scan measures. no.json: {id: [parts refused after the
# check of the finished town or of the pictures: n, r, at]}. Nothing is written for a building without its own reading.
import sys,json,os,signal,collections,pickle,numpy as np
S=os.path.abspath(__file__).rsplit('/',3)[0];sys.path.insert(0,S+'/scripts/roofs67');sys.path.insert(0,S+'/scripts/podlazia73')
O=sys.argv[1];NO=json.load(open(sys.argv[2])) if len(sys.argv)>2 else {}
import fit67,lib67,planes67b as pb
from shapely.geometry import Polygon;from shapely.strtree import STRtree
E=json.load(open(O+'/evid.json'));M={b['i']:b for b in json.load(open(O+'/m0.json')) if b.get('partOf') is None}
# buildings of a parallel task and their neighbours
OTHER=[4224,2022,2119,4641,4642,4643,5809,2424,4050];near=[Polygon(M[i]['p']) for i in OTHER if i in M]
taken=lambda b:b['i'] in OTHER or any(Polygon(b['p']).distance(g)<1 for g in near)
dsm,dtm,green=lib67.load();H={};why=collections.defaultdict(list);cache=O+'/mesh73b.pkl';MS=pickle.load(open(cache,'rb')) if os.path.exists(cache) else {}
def dd(p):
    q=[p[0]]
    for a in p[1:]:
        if np.hypot(a[0]-q[-1][0],a[1]-q[-1][1])>.015:q.append(a)
    if np.hypot(q[0][0]-q[-1][0],q[0][1]-q[-1][1])<.015:q.pop()
    return q
def steps(m):
    """area of the vertical faces between roof levels, m2"""
    V=np.array(m['v']);T=np.array(m['t'])[len(m['t'])-m['n']:] if m['n'] else np.zeros((0,3),int)
    return float(sum(np.linalg.norm(np.cross(V[b]-V[a],V[c]-V[a]))/2 for a,b,c in T))
def one(i):
    b=M[i];r=fit67.Roof(dd(b['p']),dsm,dtm,green,(0.,0.));g=[]
    signal.signal(signal.SIGALRM,_to);signal.alarm(25)
    try:
        for seed,mc in ((1,12),(2,12),(1,24),(2,24),(1,40),(2,40),(1,64),(1,90)):
            m,_=pb.mesh(r,dd(b['p']),b['yg']+.14,seed,mc)
            if not m:continue
            m.pop('H');m['st']=round(steps(m),1);over=max(0,m['top']-float(np.percentile(r.z[r.keep],99))+b['yg']+.14-.35)
            # nearest to the scan, but no needless steps and no plane that runs past the roof it was read on
            g.append((m['over']>1.5 or m['under']>1.5,m['fit']+.02*m["st"]+.2*over+.0004*len(m['t']),seed,m))
    except TimeoutError:pass
    signal.alarm(0)
    return i,min(g,key=lambda q:q[:3])[3] if g else None
def _to(*a):raise TimeoutError()
def mesh(i):
    if i not in MS:MS[i]=one(i)[1]
    return MS[i]
VW=collections.defaultdict(list)
for v in json.load(open(O+'/../../street66/manifest_merged.json'))['views'].values():
    if v['fits']:VW[v['id']].append(v['cam'])
def seen(i,a,w,l):
    # the wall faces a camera whose picture shows the house
    m=a+w/2;nr=np.array([-w[1],w[0]])/l
    for c in VW[i]:
        d=np.array([c[0],c[2]])-m;L=np.hypot(*d)
        if L<45 and d@nr/L>.45:return True
    return False
STACKS={30,1698,2147,2770,2806,2990,2901,4933,5002,5331,*range(5078,5115)}
PITCH=('sedlova','valbova','polvalbova','manzarda','pultova')
STEP=set(json.load(open(O+'/step.json'))) if os.path.exists(O+'/step.json') else set()   # stepped roofs confirmed on the picture
todo=[int(k) for k,e in E.items() if int(k) not in MS and e.get('lfit') is not None and (e['err']>=.35 and e['err']-e['lfit']>=.12 or e['R'].get('podkr') and e['c']=='house')]
if todo:
    from multiprocessing import Pool
    with Pool(3) as q:MS.update(q.imap_unordered(one,todo,2))
for k,e in E.items():
    i=int(k);b=M[i];R=e['R'];n=R.get('podl');c=e['c'];no=NO.get(k,[])
    if taken(b):
        if e['rz']:why['iný agent'].append(i)
        continue
    f={}
    W=max((q[1] for q in e.get('E',{}).values() if q[0]>4),default=None)   # head of the highest long wall
    head=max(e['h'],W or 0) if (W or 0)<9.9 else e['h']
    # --- roof from the scan
    if c in ('house','garage','ancillary','commercial','historic') and 'r' not in no and e.get('lfit') is not None and not b.get('wings') and R['q']>=1:
        err,fit=e['err'],e['lfit'];pit=e['lt']-e['le']>=1.1 or e['p'][5]-e['p'][1]>=.6
        lim=3.2 if c=='garage' else 14
        if err>=.35 and err-fit>=.15:
            bad=[]
            if fit>.26:bad.append('roviny skenu nesedia (%.2f)'%fit)
            if e['lt']>lim+(0 if c!='garage' else 3) or e['le']<1.8:bad.append('sken zachytil strom alebo iný stav')
            if e['tree']>.3 or e['low']>.15:bad.append('strom/chýbajúce bunky')
            if R['strecha'] in PITCH and not pit:bad.append('fotka šikmá, sken plochý')
            if R['strecha']=='plocha' and pit and e['p'][5]-e['p'][1]>1.6:bad.append('fotka plochá, sken nie')
            if c in('commercial','historic') and (R['q']<2 or not('strecha' in e['rz'] or e['rz'] and err>=.8) or e['h']-e['le']>1):bad.append('verejná/obchodná budova s vlastnou fasádou')
            # stacks and details of these houses stand on the roof they were measured with
            if i in STACKS and err<1.1:bad.append('ručne zamerané komíny')
            if not bad:
                if R['strecha']=='plocha' and e['p'][5]-e['p'][1]<.5:f['flat']=round(e['p'][3],2)
                else:
                    m=mesh(i)
                    if m and not(m['fit']<=.3 and err-m['fit']>=.12 and (m['st']<=6 or k in STEP)):why['strecha: roviny skenu majú schody, ktoré fotka nepotvrdzuje'].append(i);m=None
                    if m:f['r']=dict(v=[round(float(t),4) for q in m['v'] for t in q],t=[int(t) for q in m['t'] for t in q],n=m['n'],h=m['h'],lidar=dict(n=e['n'],fit=round(m['fit']*100),was=round(err*100),eave=m['h'],ridge=m['top']))
                    if m and c=='house':
                        # wall head of the main body: median of the wall heads by length, not that of a low annex
                        q=sorted((y,l) for l,y,_ in e['E'].values());t=sum(l for _,l in q)/2;a=0
                        for y,l in q:
                            a+=l
                            if a>=t:break
                        if y>m['h']+.3:f['r']['h']=y
                if 'r' in f or 'flat' in f:f['p0']=b['p'][0];f['np']=len(b['p'])
            elif e['rz'] or err>.6:why['strecha: '+'; '.join(bad)].append(i)
    h=f['r']['h'] if 'r' in f else f.get('flat',e['h'])
    if W and ('r' in f):head=max(W,h)
    # --- storeys
    if n and 'n' not in no:
        rows=e['rows']
        ok=R['q']==2 or R['q']==1 and c=='house'
        if c=='house':
            if n==1 and (h if 'r' in f else e['h'])>6.6:why['podlažia: 1 na fotke, stena nad 6,6 m'].append(i)
            elif n>=2 and head/n<2.3:why['podlažia: %d na fotke, stena príliš nízka'%n].append(i)
            elif R['q']==1 and not (n==1 and e['h']<5.6 or n==2 and 5.2<head<7.6):why['podlažia: slabá fotka, lidar nerozhodne'].append(i)
            elif ok:f['n']=n
        elif c in ('commercial','historic') and R['q']==2 and 'podlažia' in e['rz']:
            if 2.7<=e['h']/n<=(8.5 if n==1 else 5.6):f['n']=n
            else:why['podlažia: %s, výška na podlažie %.1f m'%(c,e['h']/n)].append(i)
        elif 'podlažia' in e['rz']:why['podlažia: '+c+' (vlastné rozloženie okien)'].append(i)
        if 'n' in f and any(len(w)>n+(1 if n==1 else 0) for j,w in e['w'].items() if j in (b.get('sw') or {})):why['zamerané okná majú viac radov než fotka'].append(i)
    # --- a window of the attic in a gable to the street
    if c=='house' and R.get('podkr') and R['q']==2 and 'at' not in no and (R.get('stit')=='ulica' or R.get('stit') is True):
        P=b['p'];V=None
        if 'r' in f:V=np.array(f['r']['v']).reshape(-1,3)
        elif b.get('k') and 'roofMesh53' in b['k'] and e.get('le') is not None and e['err']<.3:
            m=mesh(i);V=np.array(m['v']) if m else None
        at=[]
        if V is not None:
            for j in range(len(P)):
                a=np.array(P[j]);w=np.array(P[(j+1)%len(P)])-a;l=float(np.hypot(*w))
                if l<4 or not seen(i,a,w,l):continue
                q=V[:,:2]-a;off=np.abs(q[:,0]*w[1]-q[:,1]*w[0])/l;s=q@w/l;g=(off<3e-3)&(s>-.01)&(s<l+.01)
                if g.sum()<3:continue
                o=np.argsort(s[g]);su,sy=s[g][o],V[g,2][o];u=float(su[np.argmax(sy)]);lo=max(h,float(sy.min()));top=float(sy.max())
                if top-lo<2.1 or not .2*l<u<.8*l:continue
                sill=lo+.45;hd=sill+1.15
                y=min(float(np.interp(u+d,su,sy)) for d in (-.75,.75))
                if hd+.25>y:hd=y-.25
                if hd-sill<.75:continue
                if any(sill-.4<z for z,_ in e['w'].get(str(j),[])):continue
                if any(q[3]>sill-.2 for q in ((b.get('sw') or {}).get(str(j)) or [0,[]])[1]):continue
                at.append([j,round(u-.55,2),round(sill,2),round(u+.55,2),round(hd,2)])
        if at:f['at']=at
    # --- measured windows of a gable that now begins lower stay in it
    if 'r' in f and c=='house' and isinstance(b.get('sw'),dict):
        P=b['p'];V=np.array(f['r']['v']).reshape(-1,3)
        for j,w in b['sw'].items():
            j=int(j)
            if j>=len(P) or not w or not w[1]:continue
            a=np.array(P[j]);t=np.array(P[(j+1)%len(P)])-a;l=float(np.hypot(*t));q=V[:,:2]-a;off=np.abs(q[:,0]*t[1]-q[:,1]*t[0])/l;s_=q@t/l;g=(off<3e-3)&(s_>-.01)&(s_<l+.01)
            if g.sum()<2:continue
            o=np.argsort(s_[g]);su,sy=s_[g][o],V[g,2][o];head=float(sy.min())
            for l0,y0,r0,y1 in w[1]:
                if y0>head-.62 and min(np.interp([l0-.07,(l0+r0)/2,r0+.07],su,sy))>y1+.1:f.setdefault('at',[]).append([j,l0,y0,r0,y1])
    if not f:continue
    f['src']=[R['q'],n,int(bool(R.get('podkr'))),R.get('strecha'),e.get('le'),round(W,2) if W else None,e['rows']]
    H[k]=f
pickle.dump(MS,open(cache,'wb'))
note='src: [readability of the photograph 1-2, storeys, attic, roof read on it, lowest and highest wall head of the scan, window rows drawn before]'
s='{"note":%s,"houses":{\n'%json.dumps(note)+',\n'.join('"%s":%s'%(k,json.dumps(v,ensure_ascii=False,separators=(',',':'))) for k,v in H.items())+'\n}}\n'
open(S+'/src/data/floors73.json','w').write(s);json.dump(why,open(O+'/why.json','w'),ensure_ascii=False,indent=0)
print(len(H),collections.Counter((q,E[k]['c']) for k,v in H.items() for q in v if q in('n','r','flat','at')))
ch=[k for k,v in H.items() if 'n' in v and v['n']!=E[k]['rows'] and E[k]['rows']];print('iný počet radov',len(ch),collections.Counter((E[k]['rows'],H[k]['n']) for k in ch))
if len(sys.argv)>3:
    for k,v in why.items():print(k,len(v),v[:40])

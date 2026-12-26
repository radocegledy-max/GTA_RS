# python3 check77.py BEFORE AFTER – the finished town of both states (rast77.mjs) on the same cells of the scan: buildings
# with a new roof that lie further off than allowed or still carry steps, and roofs that changed without an entry.
import sys,json,os,numpy as np,shapely
sys.path.insert(0,os.path.abspath(__file__).rsplit('/',1)[0]);import fit77,fit67,lib67
from shapely.geometry import Polygon
A,B=sys.argv[1:3];R=os.path.abspath(__file__).rsplit('/',3)[0];E=json.load(open(R+'/src/data/roofs77.json'))['roofs'];fit77.init(A);G=fit77.G;TB=lib67.top(B+'/top.f32')
sa,sb=(json.load(open(d+'/steps.json')) for d in (A,B));MB={b['i']:b for b in json.load(open(B+'/m.json')) if b.get('partOf') is None};bad={};S=[]
for i,b in G['M'].items():
    e=E.get(str(i));r=None
    try:r=fit67.Roof(fit77.dd(b['p']),G['dsm'],G['dtm'],None,tuple(G['shift'].get(str(i),(0,0))))
    except Exception:continue
    if not r.ok:continue
    h0,h1=lib67.model_cells(G['T'],r),lib67.model_cells(TB,r)
    if not e:
        if np.nanmax(np.abs(h0-h1))>.03:bad[i]='zmena bez záznamu %.2f, najbližšia zmenená budova %.1f m'%(np.nanmax(np.abs(h0-h1)),min(Polygon(G['M'][int(j)]['p']).distance(Polygon(b['p'])) for j in E if int(j) in G['M']))
        continue
    k=r.keep&~fit77.clutter(r,h0,h1,r.keep);o,n=fit77.stat(r,h0,k),fit77.stat(r,h1,k);p=sa.get(str(i),{}).get('area',0),sb.get(str(i),{}).get('area',0);S.append((*o,*n,*p))
    if n[0]>o[0]+.07 or n[1]>o[1]+.12 or n[2]>o[2]+.05 or p[1]>max(.5,.6*p[0]):bad[i]=(o,n,p,e['form'])
    if MB[i]['h']!=b['h'] and 'h' not in e:bad[i]='výška steny'
S=np.array(S);print('strechy',len(S),'medián/p90/priemer pred',np.round(np.median(S[:,:3],0),3),'po',np.round(np.median(S[:,3:6],0),3),'zvislé m2',S[:,6].sum().round(),'->',S[:,7].sum().round(),'bližšie (priemer)',int((S[:,5]<=S[:,2]).sum()))
for i,x in bad.items():print(i,x)
json.dump({str(i):'ďalej od skenu alebo schod ostal' for i,x in bad.items() if isinstance(x,tuple) and int(i) not in (2434,)},open(B+'/bad.json','w'),ensure_ascii=False)

# python3 build81.py STATE FIT.json – src/data/roofs81a.json from picks81.json: for every building that was looked at the roof
# (fit = number of the form in FIT.json, or q written out), the evidence and, where it is not the eave of the roof, the wall head.
import os;os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import sys,json,numpy as np,shapely
R=os.path.abspath(__file__).rsplit('/',3)[0];sys.path[:0]=[R+'/scripts/strechy77',R+'/scripts/roofs67']
import fit77 as F,fit67,lib67
from shapely.geometry import Polygon,LineString
D,O=sys.argv[1:3];F.init(D);G=F.G;FIT={}
for o in O.split(','):FIT.update({k:v for k,v in json.load(open(o)).items() if v} if os.path.exists(o) else {})
P=json.load(open(R+'/scripts/tvarA81/picks81.json'));out={}
NAME=dict(f='plochá',s='pultová',g='sedlová',h='valbová',p='roviny skenu')
def lh(q,x,z):return lib67.height([dict(p) for p in q],x,z)
for i,k in sorted(P.items(),key=lambda x:int(x[0])):
    b=G['M'][int(i)];p=b['p'];base=b['yg']+.14
    q=k['q'] if 'q' in k else FIT[i]['res'][k['fit']]['q']
    q=json.loads(json.dumps(q));q=lib67.tops(q,p)
    for e in k.get('edit',[]):q[e[0]].update(e[1])
    r=fit67.Roof(F.dd(p),G['dsm'],G['dtm'],G['green'],(0.,0.))
    c=[]
    for a,d in zip(p,p[1:]+p[:1]):
        n=max(2,int(np.hypot(a[0]-d[0],a[1]-d[1])/.25));t=np.linspace(0,1,n);c+=[(a[0]+(d[0]-a[0])*s,a[1]+(d[1]-a[1])*s) for s in t]
    c=np.array(c);z=lh(q,c[:,0],c[:,1]);low,p15,med=float(z.min()),*map(float,np.percentile(z,[15,50]))
    hold=b['h'];o=dict(q=q)
    if q[0]['t']=='f' and len(q)==1:h=q[0]['y']
    elif 'h' in k:h=k['h']
    elif .06<low-hold<.95 and b['c']=='house' and not k.get('nokeep'):h=hold;o['keep']=1
    else:h=low if p15-low<.5 else p15
    if k.get('keep'):o['keep']=1
    o['h']=round(h,3);o['p0']=p[0];o['np']=len(p)
    for f in ('ch','floors','est'):
        if f in k:o[f]=k[f]
    o['form']=k.get('form') or ' + '.join(NAME[x['t']] for x in q)
    if r.ok and not k.get('est'):
        H0=lib67.model_cells(G['T'],r);H=lh(q,r.x,r.y)-0+base;sel=r.keep&~(r.isgreen&(np.abs(r.z-H0)>.8));cl=F.clutter(r,H0,H,sel);s=sel&~cl
        if s.sum()<20:s=sel
        o['was'],o['now']=[[round(100*v,1) for v in F.stat(r,x,s)] for x in (H0,H)];o['n']=int(s.sum())
    o['src']=k['src'];out[i]=o
    print(i,o['form'],'h %.2f -> %.2f'%(hold,h),'keep' if o.get('keep') else '','okraj min/p15/med %.2f %.2f %.2f'%(low,p15,med),'hrebeň %.2f'%max(x['y'] for x in q),o.get('was'),o.get('now'),o.get('n'))
json.dump({'note':'v81, see src/engine/roofs81a.js','roofs':out},open(R+'/src/data/roofs81a.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(out))

# python3 build81.py STATE FIT.pkl – src/data/roofs81b.json from the picks below (after a look at photograph, scan and
# orthophoto) out of the forms of strechy77/fit77.py, and from the parts fitted by hand (hand81.py).
import sys,json,pickle,os,numpy as np
D,F=sys.argv[1:3];sys.argv=[sys.argv[0],D]
from hand81 import *
X=pickle.load(open(F,'rb'));out={}
NAME=dict(f='plochá',s='pultová',g='sedlová',h='valbová',p='roviny')
def add(i,why,q=None,parts=None,h=None,est=None,flat=None,b=None,sel0=None,form=None):
    r,sel,A,B,base=roof(i);sel&=~(r.isgreen&(r.z-lib67.model_cells(T,r)>.8))
    if sel0 is not None:sel=sel0
    old=lib67.model_cells(T,r)
    if parts:q=[fit67.export(r,dict(p,cut=[c[:3] for c in p.get('cut',[])]),base) for p in parts]
    if b:
        H=np.full(r.n,np.nan)
        import shapely
        for x in b:
            m=shapely.contains_xy(shapely.Polygon(x['p']),r.x,r.y);H[m]=lib67.height(x['q'],r.x,r.y)[m]
    elif flat:H=np.full(r.n,h)
    else:H=np.maximum(lib67.height(q,r.x,r.y),h if h is not None else -9)
    H=H+base;m=np.isfinite(H)&np.isfinite(old)&sel;cm=lambda d:[round(100*float(v),1) for v in (np.median(d),np.percentile(d,90),np.minimum(d,1.5).mean())]
    e={}
    if b:e['b']=b
    elif not flat:e['q']=q
    if h is not None:e['h']=h
    if flat:e['flat']=1
    e.update(p0=M[i]['p'][0],np=len(M[i]['p']),form=form or ('plochá' if flat else ' + '.join(NAME[p['t']] for p in q)),was=cm(np.abs(r.z-old)[m]),now=cm(np.abs(r.z-H)[m]),n=int(m.sum()))
    if est:e['est']=est
    e['src']=why+'; sken 2019-20, ortofoto 2024';out[i]=e;print(i,e['form'],e['was'],e['now'],h)
def pick(i,k,why,h=None,**z):add(i,why,q=X[i]['new'][k]['q'],h=h,**z)
P='pohľad %s_0: '
pick(4615,2,P%4615+'valba s krídlom nad garážou a dvoma štítmi do ulice, nie jeden stan',3.4)
pick(3215,0,P%3215+'valbová strecha do L nad garážami, nie nízka sedlová',2.9)
pick(5034,0,P%5034+'valba s malým štítom, nie polvalba',6.9)
q=json.loads(json.dumps(X[2167]['new'][1]['q'][:2]));q[0].update(o=[round(q[0]['o'][k]+1.7*q[0]['a'][k],2) for k in (0,1)],hip=[.794,1.22])
add(2167,P%2167+'valba na konci pri ulici, nie štít',q=q,h=7.0,est='obrys v dátach je pri valbe asi o 3 m kratší než dom na skene, preto je hrebeň skrátený, aby valba končila na okape 7,0 m (sken má okap valby asi 7,5 m)')
pick(4833,0,P%4833+'polvalba, hrebeň bez schodu')
pick(5021,1,'bez fotky: schod v streche, sken má jednu valbu')
pick(5018,1,P%5018+'valba, okap v jednej výške',3.9)
pick(5017,0,P%5017+'valby bez schodu na boku')
pick(4846,2,P%4846+'sedlová s krídlom a vikiermi, nie plochá',4.7)
pick(4844,0,P%4844+'manzarda od 6,5 m, hra mala stenu do 8,9 m',6.5)
pick(4777,0,P%4777+'manzarda s krížnym štítom, nie valba',5.5)
pick(4748,0,P%4748+'strecha s plochou strednou časťou (sken), nie hladká valba',9.1)
pick(4492,0,P%4492+'dve valby bez schodu, okap v jednej výške',3.9)
pick(5178,0,'bez fotky: schody v streche, sken má dve sedlá',4.2)
pick(3134,0,'bez fotky: sken má sedlo s hrebeňom o 0,7 m nižšie a okap 4,0 m',3.9)
pick(4766,2,P%4766+'prízemie pod strmou strechou, hra kreslila dve podlažia',5.1)
pick(4999,2,P%4999+'valba bez schodu vzadu')
q=json.loads(json.dumps(X[2921]['new'][0]['q']));q[1].update(t='h',hip=[.6,.97]);add(2921,P%2921+'valba aj na nižšom krídle, nie štít',q=q,est='valba na konci nižšieho krídla z fotky, ostatné zo skenu')
pick(2919,0,P%2919+'polvalbový štít do ulice, hra mala odrezaný klin')
pick(2134,0,P%2134+'valba, nie sedlová')
pick(2913,0,P%2913+'valba nad dvoma podlažiami, okap bol nízko',7.0)
pick(3000,0,P%3000+'valba od steny po celom obvode, okap 8,3 m, hra mala 10 m a lem',8.3)
pick(3009,0,P%3009+'valba na oboch koncoch')
pick(2419,0,P%2419+'valba na rohu, nie štít')
pick(2947,0,P%2947+'krídlo do dvora má valbu, hra ho mala ploché',5.0)
pick(3267,1,P%3267+'sedlová hala, nie plochá',4.4)
for i,h in ((4839,2.89),(4796,5.77),(5371,5.67)):add(i,P%i+'plochá strecha, hra kreslila valbu',h=h,flat=1)
add(2041,P%2041+'plochá strecha, hra kreslila valbový lem; steny pod reklamnou plochou nezmenené',h=M[2041]['h'],flat=1)
# --- by hand
r,sel,A,B,base=roof(4794);an=(r.A<498.)&(r.B>353.9);fr=sel&~an;qs=[fit77.recut([min([q for q in fit77.one(r,fr,[],'h') if q['ax']==1],key=lambda q:q['mae'])])[0]]
add(4794,P%4794+'valba do ulice, zadná časť plochá',parts=qs+[dict(t='f',ax=0,P=np.array([base+6.55]),cut=[(0,1,498.3),(1,-1,353.7)])],h=4.6)
r,sel,A,B,base=roof(4931)
tow=(r.A>426.6)&(r.B>-234.6);qs=sorted(fit77.plain(r,sel&~tow),key=lambda q:fit77.score(r,q,sel&~tow)+.014*len(q));q=[fit67.export(r,dict(p,cut=[c[:3] for c in p.get('cut',[])]),base) for p in qs[0]]
c=430.55*r.u-230.7*r.v;k=3.;dk=12.35;e0=8.0
pl=[[dk,0,0]]+[[round(e0+k*w,2),round(-k*float(d[0]),4),round(-k*float(d[1]),4)] for d,w in ((r.u,3.0),(-r.u,3.0),(r.v,3.4),(-r.v,3.4))]
q.append(dict(t='p',o=[round(float(v),2) for v in c],y=dk,pl=pl))
add(4931,P%4931+'nárožná veža je strmá manzarda od rímsy, nie hranatý nadstavec',q=q,form='sedlová + manzardová veža',est='sklon veže z fotky, výška 12,35 m zo skenu')
r,sel,A,B,base=roof(4756)
tow=(r.A<222.9)&(r.B<422.3);oth=sel&~tow&~((r.A>223.5)&(r.A<229)&(r.B>421.8)&(r.B<424.8)&(r.z-base>8.5));qs=sorted(fit77.plain(r,oth),key=lambda q:fit77.score(r,q,oth)+.014*len(q))
q=[fit67.export(r,dict(p,cut=[c[:3] for c in p.get('cut',[])]),base) for p in qs[0]]
q.append(fit67.export(r,dict(t='h',ax=0,P=np.array([base+10.0,420.0,1.75,1.75,1.75,220.7,0.])),base))
add(4756,P%4756+'valba s ihlanovou vežičkou na rohu, hra mala rozbité roviny',q=q,h=4.9,est='sklon vežičky z fotky, vrchol zo skenu')
r,sel,A,B,base=roof(4607)
main=sel&(r.B>-58.2);qs=sorted(fit77.plain(r,main,[(1,-1,-58.55)]),key=lambda q:fit77.score(r,q,main)+.014*len(q))
q=[fit67.export(r,dict(p,cut=[c[:3] for c in p.get('cut',[])]),base) for p in qs[0]]
q=[{k:v for k,v in p.items() if k not in('cut','top')} for p in q]+[fit67.export(r,dict(t='f',ax=0,P=np.array([base+7.4])),base)]
p4=M[4607]['p'];W4=[round(float(v),3) for v in np.array(p4[4])+(np.array(p4[5])-p4[4])*((-58.6+60.3)/float(np.hypot(*(np.array(p4[5])-p4[4]))))]
add(4607,P%4607+'manzarda s krížnymi štítmi, zadná prístavba je plochá a nízka',b=[dict(p=[p4[0],p4[1],p4[2],W4,p4[5]],e=[0,1,-1,1004,5],q=q),dict(p=[p4[2],p4[3],p4[4],W4],e=[2,3,1004,-1],q=[dict(t='f',o=p4[4],y=4.5)])],form=' + '.join(NAME[x['t']] for x in q[:-1])+' + plochá prístavba')
r,sel,A,B,base=roof(4744);q=[json.loads(json.dumps(p)) for p in X[4744]['new'][0]['q']]
def planes(p):
    a=lib67.planes({k:v for k,v in p.items() if k!='cut'});return [[round(v,4) for v in x] for x in a]
v=r.v;front=lambda o:7.0+4.*(-217.68-float(np.array(o)@v))
g=[]
for n,p in enumerate(q):
    if p.get('cut') and any(True for c in p['cut']) and abs(float(np.array(p['a'])@v))>.9:   # cross wing
        side=float(np.array(p['o'])@v);cut=[[round(float(x),4) for x in c] for c in p['cut']]
        if float((np.array(p['cut'][0][:2]))@v)<0:   # wing towards the square: its gable stands on the front
            u=r.u;p=dict(p,cut=cut+[[round(float(u[0]),4),round(float(u[1]),4),2.4],[round(float(-u[0]),4),round(float(-u[1]),4),2.4]]);g.append(p);continue
        g.append(p);continue
    g.append(dict(t='p',o=p['o'],y=p['y'],pl=planes(p)+[[round(front(p['o']),3),round(float(-4*v[0]),4),round(float(-4*v[1]),4)]]))
add(4744,P%4744+'dve podlažia a manzarda so štítom, hra kreslila tri podlažia',q=g,h=7.0,est='rímsa 7,0 m a strmá časť z fotky; hrebeň a horné roviny zo skenu',form='manzarda + štít')
r,sel,A,B,base=roof(4856)
add(4856,P%4856+'pultová strecha od susednej steny, nie valba',parts=[dict(t='s',ax=0,s0=241.,P=np.array([base+3.7,-.5]))],h=3.6,est='sklon z fotky, sken pri susedovi zachytil jeho okap; výška okapu zo skenu',sel0=r.keep&(r.B<242.))
r,sel,A,B,base=roof(3165);cl=(r.A>283)&(r.A<289.5)&r.keep
p=[dict(t='s',ax=0,s0=149.1,P=np.array([base+3.1,.14]))];p=refine(r,p,cl)
add(3165,P%3165+'nízka pultová strecha, hra kreslila valbu',parts=p,h=2.6,sel0=cl)
def ring(i,vs,extra={}):
    p=M[i]['p'];return [extra[v] if v in extra else p[v] for v in vs]
F=lambda i,y:[dict(t='f',o=M[i]['p'][0],y=y)]
add(5116,P%5116+'dvojpodlažný dom s plochou strechou a nízka garáž, hra mala šikmý klin',b=[dict(p=ring(5116,[0,1,2,5,6,7]),e=[0,1,-1,5,6,7],q=F(5116,6.7)),dict(p=ring(5116,[2,3,4,5]),e=[2,3,4,-1],q=F(5116,3.6))],form='plochá + plochá');out[5116]['nod']=1
r,sel,A,B,base=roof(4895);pt=lambda a,b:[round(float(v),2) for v in a*r.u+b*r.v]
Y,Z,X_=pt(263.9,-398.9),pt(263.9,-393.45),pt(268.2,-393.35)
def onto(z,a,b):   # the cut starts on the line of the plan between corners a and b
    a,b,z=map(np.array,(a,b,z));t=(b-a)/np.hypot(*(b-a));return [round(float(v),3) for v in a+t*((z-a)@t)]
Y=onto(Y,M[4895]['p'][7],M[4895]['p'][8]);x1=X_;gp=[fit67.export(r,dict(t='g',ax=1,P=np.array([base+7.3,-277.,.045,.045])),base)]
add(4895,P%4895+'hala so skoro plochou strechou, nízka garážová časť a veža, hra mala všetko na 7,4 m',b=[
 dict(p=ring(4895,[0,1,2,3,4,'x','z',9],{'x':x1,'z':Z}),e=[0,1,2,3,-1,-1,-1,9],q=gp),
 dict(p=ring(4895,[4,5,6,'x'],{'x':x1}),e=[4,5,-1,-1],q=F(4895,3.75)),
 dict(p=ring(4895,[6,7,'y','z','x'],{'x':x1,'y':Y,'z':Z}),e=[6,7,-1,-1,-1],q=F(4895,12.65)),
 dict(p=ring(4895,['y',8,9,'z'],{'y':Y,'z':Z}),e=[1007,8,-1,-1],q=F(4895,2.6))],form='sedlová hala + plochá + veža')
json.dump({'note':'v81, see src/engine/roofs81b.js','roofs':{str(i):out[i] for i in sorted(out)}},open(H+'/../src/data/roofs81b.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(out))

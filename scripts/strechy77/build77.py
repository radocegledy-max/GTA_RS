# python3 build77.py STATE FIT.pkl [no.json] – src/data/roofs77.json: the plain roof of fit77.py where it lies on the scan as
# well as the present one and takes its steps away. no.json {id: reason}: refused after a look at the pictures.
import sys,json,os,pickle,re,collections
R=os.path.abspath(__file__).rsplit('/',3)[0];J=lambda n:json.load(open(R+'/src/data/'+n+'.json'))
D,F=sys.argv[1:3];NO=json.load(open(sys.argv[3])) if len(sys.argv)>3 and os.path.exists(sys.argv[3]) else {}
X=pickle.load(open(F,'rb'));Y=pickle.load(open(D+'/../second.pkl','rb')) if os.path.exists(D+'/../second.pkl') else {};W=json.load(open(D+'/candwhy.json'));S=json.load(open(D+'/steps.json'));M={b['i']:b for b in json.load(open(D+'/m.json')) if b.get('partOf') is None}
hand={4050,4224,4641,4642,4643,2022,2436,3135,6535}   # house4050_65.js, houses74.js
OLD={n:J(n) for n in ('roof-fixes53','roof-fixes54','roof-fixes58','roof-fixes67','roof-fixes67b')};OUTL=J('outlines71')['plans'];FL=J('floors73')['houses']
def source(i):
    k=str(i)
    if FL.get(k,{}).get('r'):return 'floors73'
    if k in OUTL and OUTL[k].get('r'):return 'outlines71'
    for n in ('roof-fixes67b','roof-fixes67','roof-fixes58','roof-fixes54','roof-fixes53'):
        if k in OLD[n]['roofs']:return n
    return 'starší tvar'
NAME=dict(f='plochá',s='pultová',g='sedlová',h='valbová')
def form(q):
    if q[0]['t']=='p':return 'zložená z %d rovín skenu'%len({tuple(a) for p in q for a in p['pl']})
    return ' + '.join(NAME[p['t']] for p in q)
out={};why=collections.defaultdict(list)
for i,x in X.items():
    st,pt=W.get(str(i),[S.get(str(i),{}).get('area',0),0]);st=S.get(str(i),{}).get('area',0);stp=st>.3
    if not stp and pt<12:why['bez schodu (len komín)'].append(i);continue
    if i in hand:why['ručne modelovaná'].append(i);continue
    if x is None:why['málo buniek skenu'].append(i);continue
    if str(i) in NO:why['vrátené po pohľade'].append(i);continue
    best=next((c for c in x['new'] if c['ok'] and c['tot']<=max(.2,.8*st)),None)
    if not best and (Y.get(i) or {}).get('new',[{}])[0].get('ok') and ('q' in Y[i]['new'][0] or not M[i].get('wings')):best=Y[i]['new'][0]
    if x['tree']>.4 or x['low']>.25:why['strom alebo chýbajúca strecha v skene'].append(i);continue
    if not best:why['jednoduchý tvar nesedí na sken'].append(i);continue
    cm=lambda v:[round(100*t,1) for t in v]
    b=M[i];p=b['p']
    why['opravené, časť schodov' if best['tilt']>3 else 'opravené, schod' if stp else 'opravené, roh/diera'].append(i)
    out[i]=dict(**({'q':best['q']} if 'q' in best else {'mesh':best['mesh']}),p0=p[0],np=len(p),form=form(best['q']) if 'q' in best else 'roviny skenu s menším počtom schodov',was=cm(best['old']),now=cm(best['st']),n=best['n'],step=[round(st,1),best['tot']],
        src=('schody v streche (%s)'%source(i) if stp else 'roh alebo plocha mimo skenu (%s)'%source(i))+'; tvar preložený skenom 2019-20')
for i,e in json.load(open(R+'/scripts/strechy77/hand77.json')).items():
    if i not in NO:out[int(i)]=e;why['podľa fotky'].append(int(i))
json.dump({'note':'v77, see src/engine/roofs77.js','roofs':{str(i):out[i] for i in sorted(out)}},open(R+'/src/data/roofs77.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump({k:sorted(v) for k,v in why.items()},open(D+'/../why77.json','w'),ensure_ascii=False)
print(len(X),{k:len(v) for k,v in why.items()})


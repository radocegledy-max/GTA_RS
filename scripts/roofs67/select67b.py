# python3 select67b.py OUTDIR – which plane meshes of mesh67b.pkl replace the roof after round 67.
# Writes src/data/roof-fixes67b.json and OUTDIR/rep67b.json. Optional OUTDIR/revert67b.json, OUTDIR/conflict67b.json (ids to take).
import sys,json,pickle,os,re,collections,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lib67
O=sys.argv[1];A=os.path.abspath(__file__).rsplit('/',3)[0]
D=pickle.load(open(O+'/mesh67b.pkl','rb'));B={b['i']:b for b in json.load(open(O+'/r1_m1.json'))}
rep67=json.load(open(O+'/rep67.json'))['rep']
PLAIN=set(re.search(r"PLAIN=set\('([^']*)'",open(os.path.dirname(os.path.abspath(__file__))+'/select67.py').read()).group(1).split())|{'roofFix53','roofFix67'}
REV=json.load(open(O+'/revert67b.json')) if os.path.exists(O+'/revert67b.json') else {}
TAKE=json.load(open(O+'/conflict67b.json')) if os.path.exists(O+'/conflict67b.json') else {}
ADS=np.array([[a['x'],a['z']] for a in json.load(open(A+'/public/data/rs-ad-surfaces90.json'))])
def step(d):
    # the highest vertical face between two roof levels
    V=d['v'];T=d['t'][len(d['t'])-d['n']:]
    return max([max(V[k][2] for k in t)-min(V[k][2] for k in t) for t in T],default=0)
roofs={};rep={};why=collections.Counter()
for i,d in sorted(D.items()):
    b=B[i];e=rep[i]=dict(c=b['c'],was=d.get('was'),fit=d.get('fit'));bad=None
    keys=set(b['k'].split(','));custom=sorted(keys-PLAIN);P=np.array(b['p'],float)
    old=rep67.get(str(i),{}).get('skip','')
    if 'skip' in d:bad=d['skip']
    elif str(i) in TAKE:pass
    elif b['c']=='house' and old.startswith('individuálne'):bad='individuálne meraná/ručná strecha'
    elif b['c']=='house' and 'ručne' in old:bad='ručná fasáda viazaná na výšku steny'
    elif b['c']!='house' and custom:bad='vlastný modul budovy (%s)'%custom[0]
    if not bad:
        f,w=d['fit'],d['was'];pitched=d['top']-d['h']>.4
        if str(i) in REV:bad='vrátené po kontrole: '+REV[str(i)]
        elif d['tree']>.25:bad='stromy nad strechou'
        elif d['low']>.12 or np.hypot(*d['shift'])>2.6:bad='pôdorys nesedí na budovu v skene'
        elif d['cells']<40:bad='málo buniek'
        elif b['c']!='house' and w<.4:bad='doterajšia strecha je do 0,4 m od skenu (garáž)'
        elif w-f<.10 or f>.75*w:bad='doterajšia strecha sedí rovnako dobre'
        elif (f>.30 or d['p90']>.9 or d['sbad']>2) and not (f<=.40 and d['p90']<=1.3 and d['sbad']<=2 and w>=2.2*f and w-f>=.3):bad='ani roviny zo skenu nesedia (zhoda horšia než 30 cm, resp. 40 cm pri veľkom zlepšení)'
        elif d['over']>1.5 or d['under']>1.5 or abs(d['area']-1)>.005:bad='rovina vybieha viac než 1,5 m nad/pod sken alebo plochy nepokrývajú pôdorys'
        elif b['c']!='house' and step(d)>1.0:bad='časť pôdorysu garáže prekrýva vyššia susedná strecha alebo strom (skok nad 1 m)'
        elif b['c']!='house' and d['top']-d['h']>3:bad='garáž so strechou vyššou než 3 m nad odkvapom (strom alebo susedná strecha v skene)'
        elif len(d['t'])>170:bad='príliš členitá (viac než 170 trojuholníkov)'
        elif d['h']<(1.9 if b['c']=='house' else 1.6):bad='odkvap pod 1,9 m (1,6 m pri garáži)'
        elif np.hypot(*(ADS-P.mean(0)).T).min()<np.hypot(*np.ptp(P,0))/2+3:bad='pri budove je reklamná plocha'
    out=None
    if not bad:
        out=dict(v=[x for v in d['v'] for x in v],t=[int(x) for t in d['t'] for x in t],n=d['n'],h=d['h'])
        if str(i) in TAKE or b.get('sw') or keys&{'homeDoors','sectionPaint','photoGates','surveyGates','westGates','gateCounts'}:
            out['keep']=1
            if b['h']-d['h']>.02:
                # the wall head stays: the planes are cut flat where they run below it
                g=d.get('fl')
                if not g:bad='merané steny/otvory siahajú nad odkvap zo skenu'
                elif g['fit']>.75*w or w-g['fit']<.1:bad='merané steny siahajú nad odkvap zo skenu; strecha nad nimi nesedí lepšie než doterajšia'
                elif len(g['t'])>170:bad='príliš členitá (viac než 170 trojuholníkov)'
                else:
                    d=dict(d,**g);out.update(v=[x for v in d['v'] for x in v],t=[int(x) for t in d['t'] for x in t],n=d['n'],h=d['h'],floor=1)
    if bad:why[bad]+=1;e['skip']=bad;continue
    if str(i) in TAKE:out['drop']=TAKE[str(i)];out['note']='lidar 2019–20 aj ortofoto 2024 ukazujú iný tvar než doterajšia meraná strecha'
    out['lidar']=dict(n=d['cells'],fit=int(round(d['fit']*100)),was=int(round(d['was']*100)),p90=int(round(d['p90']*100)),planes=d['planes'],
                      eave=round(d['h']+out.get('up',0)+d['base']-d['g'],2),ridge=round(d['top']+out.get('up',0)+d['base']-d['g'],2),s=d['s'])
    if np.hypot(*d['shift'])>0:out['lidar']['shift']=d['shift']
    c=lib67.photo(b['p'],d['shift'])
    if c and 'rgb' in c and c['green']<=.15 and c['miss']==0 and c.get('sp',99)<=40:
        m=lib67.cls(c['rgb'],pitched);out['m']=m;out['c']=lib67.tint(m,c['rgb']);out['rgb']=c['rgb'];e['colour']=lib67.name(c['rgb'],m)
    e.update(fix=1,planes=d['planes'],tris=len(d['t']),h0=b['h'],h=d['h'],keep=out.get('keep',0))
    roofs[i]=out;why['oprava: %s'%b['c']]+=1
print(len(roofs),'fixes')
for k,v in why.most_common():print('%5d  %s'%(v,k))
src="ÚGKK SR, DMP 1.0 a DMR 5.0 (letecké laserové skenovanie 2019–2020), CC BY 4.0; Ortofotomozaika SR 2024, GKÚ Bratislava a NLC. Heights in metres above the street datum of each building (yg + 0.14)."
json.dump(dict(source=src,roofs={str(k):roofs[k] for k in sorted(roofs)}),open(A+'/src/data/roof-fixes67b.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(dict(why=dict(why),rep={str(k):v for k,v in rep.items()}),open(O+'/rep67b.json','w'))

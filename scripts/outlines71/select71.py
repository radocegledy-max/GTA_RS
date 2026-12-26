import json,pickle,sys,os,collections,numpy as np
A='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy/';O='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy.out/'
sys.path.insert(0,A+'scripts/roofs67')
import lib67,sunny70
from multiprocessing import Pool
P=json.load(open(O+'outl.json'));D=pickle.load(open(O+'mesh71.pkl','rb'));M0={b['i']:b for b in json.load(open(O+'mA.json')) if b.get('partOf') is None}
for k in P:sunny70.B[int(k)]=dict(sunny70.B.get(int(k),{}),p=D[k].get('p') or P[k]['p'])
SK=json.load(open(O+'skip.json'))
sys.path.insert(0,O);import build71
FR={int(k.split('_')[0]) for k in json.load(open(A+'src/data/house-features69.json'))}
HAND=json.load(open(O+'hand71.json'))
def step(d):
    V=d['v'];T=d['t'][len(d['t'])-d['n']:];return max([max(V[k][2] for k in t)-min(V[k][2] for k in t) for t in T],default=0)
if __name__=='__main__':
    with Pool(3) as q:C=dict(q.imap_unordered(sunny70.run,[int(k) for k in P],4))
    old67={**json.load(open(A+'src/data/roof-fixes67.json'))['roofs'],**json.load(open(A+'src/data/roof-fixes67b.json'))['roofs']}
    out={};cc=collections.Counter()
    for k,e in P.items():
        d=D[k];b=M0[int(k)];house=b['c']=='house';bad=None
        if 'skip' in d:bad=d['skip']
        else:
            f=d['fit'];lim=1.9 if house else 1.6
            if d['h']<lim and d.get('lo') and d['lo']['fit']<=min(.35,.7*d['was']):d.update(d['lo'],low2=1);cc['odkvap zarovnaný na 2,0/1,7 m']+=1
            if house and d['h']<2.2 and d.get('lo2') and d['lo2']['fit']<=max(d['fit']+.07,.2) and d['lo2']['fit']<=.7*d['was']:d.update(d['lo2'],low2=1);cc['odkvap 2,35 m kvôli oknám']+=1
            f=d['fit']
            if d['tree']>.25:bad='stromy nad strechou'
            elif d['low']>.12:bad='nový obrys nesedí na sken'
            elif f>.30 or d['p90']>.9 or d['sbad']>2:
                if not(f<=.42 and d['p90']<=1.3 and d['was']>=2.*f):bad='ani roviny zo skenu nesedia'
            if not bad and (d['over']>1.5 or d['under']>1.5 or abs(d['area']-1)>.005):bad='rovina vybieha mimo sken'
            if not bad and len(d['t'])>170:bad='príliš členitá strecha'
            if not bad and d['h']<(1.9 if house else 1.6):bad='odkvap pod 1,9 m (1,6 m pri garáži)'
        r=None
        if not bad:
            keep=bool(b.get('sw') or build71.MEAS.get(int(k)) or set(b['k'].split(','))&{'homeDoors','sectionPaint','photoGates','surveyGates','westGates','gateCounts','sectionWindows'})
            q=d
            if keep and b['h']-d['h']>.02:
                q=d['fl']
                if not q or len(q['t'])>170 or q['fit']>max(.45,.0) or q['fit']>.75*d['was']:bad='merané steny siahajú nad odkvap zo skenu a strecha nad nimi nesedí'
            if keep and not bad and q['h']-b['h']>1.6:bad='meraná stena je o viac než 1,6 m nižšia než odkvap zo skenu'
        if bad:SK[k]=dict(why=bad,c=b['c'],e0=e['e0'],e=e['e'],stage=2);cc[bad]+=1;continue
        r=dict(v=[x for v in q['v'] for x in v],t=[int(x) for t in q['t'] for x in t],n=q['n'],h=q['h'])
        if keep:r['keep']=1
        if int(k) in FR and b['sr'] is not None:r['sr']=b['sr']
        r['lidar']=dict(n=d['cells'],fit=int(round(q['fit']*100)),was=int(round(d['was']*100)),p90=int(round(q['p90']*100)),planes=q['planes'],s=d['s'])
        if k in HAND:r=dict({a:c for a,c in HAND[k].items()});r['lidar']['was']=int(round(d['was']*100))
        v=C.get(int(k));o=old67.get(k,{})
        if isinstance(v,dict) and v['r']>=.7:
            pitched=q['top']-q['h']>.4;L=sum(v['lit'])/3
            t=(L+sum(v['dark'])/3)/2 if v['rng']>=.25 else L
            rgb=[int(min(255,round(x*t/L))) for x in v['lit']];m=lib67.cls(rgb,pitched)
            red=(o.get('m') or b['r']) in ('roofTerra','roofBrownTile')
            if m=='roofSlate' and red and 'rgb' in o:m=o['m'];rgb=o['rgb'];cc['farba: červená ostáva']+=1
            r.update(m=m,c=lib67.tint(m,rgb),rgb=rgb,sun=1);cc['farba zo slnečnej polovice']+=1
        elif 'c' in o:r.update(m=o['m'],c=o['c'],rgb=o.get('rgb'));cc['farba doterajšia 67']+=1
        else:cc['farba doterajšia']+=1
        x={a:c for a,c in e.items() if a in('o','p','f','keep','d','en')};x['lidar']=[e['e0'],e['e']];x['r']=r;out[k]=x;cc['HOTOVO '+b['c']]+=1
    print(len(out),cc.most_common())
    src="ÚGKK SR, DMP 1.0 a DMR 5.0 (letecké laserové skenovanie 2019–2020), CC BY 4.0; Ortofotomozaika SR 2024, GKÚ Bratislava a NLC. Heights in metres above the street datum of each building (yg + 0.14)."
    json.dump(dict(source=src,plans=out),open(A+'src/data/outlines71.json','w'),ensure_ascii=False,separators=(',',':'));json.dump(SK,open(O+'skip2.json','w'),ensure_ascii=False)

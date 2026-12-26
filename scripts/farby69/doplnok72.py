# v72, after citanie69.py: python3 doplnok72.py REC.json CAST.jsonl... ; REC from shot69.cjs. Run once on fresh output.
# 1. A family house read in one paint (the second one, if any, only on fields or trim) keeps no foreign side walls.
# 2. OWN: houses put right by hand beside the photograph, or by what the owner of the project reported.
import json,re,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];F=ROOT/'src/data/wall-colors69.json'
OWN={  # id: changes of the entry
 '4943':dict(also=[[.524,.581,.625]]),
 '3973':dict(also=[[.245,.216,.212]]),
 '1536':dict(c='#98969a'),
 '1173':dict(c='#c3bdb8'),                                  # yellow is only the upper floor, which the model lacks
 '4613':dict(c='#cfccc6',c2='#a53c28',was2=[.376,.413,.468]),  # red front, pale sides
 '2869':dict(c='#f0eee8',was=[.342,.319,.407],also=[[.791,.753,.687],[.631,.546,.521],[.680,.397,.283],[.558,.328,.337]],q=2,src='majiteľ'),
}
SIDE=re.compile(r'bo[kč]|štít|dvor|zad|vpravo|vľavo|prav|ľav|časť|polovic|prístav|krídl|poschod|prízem|garáž|hor|dol|spod|vrch',re.I)
lum=lambda c:.2126*c[0]+.7152*c[1]+.0722*c[2]
fam=lambda c,m:lum(c)>1e-4 and lum(m)>1e-4 and all(abs(c[k]/lum(c)-m[k]/lum(m))<.25 for k in range(3))
rec=json.load(open(sys.argv[1]))['rec'];R={}
for f in sys.argv[2:]:
    for l in open(f):
        if l.strip():r=json.loads(l);R[str(r['id'])]=r
B={str(b['i']):b for b in json.load(open(ROOT/'public/data/rs-buildings-3d.json'))}
d=json.load(open(F));W=d['walls'];done=[]
for i,q in W.items():
    r=R.get(i)
    if i in OWN or not r or r['q']<2 or i not in rec or B.get(i,{}).get('c') not in('house','garage') or r.get('mat')!='omietka':continue
    if r.get('stena2') and (SIDE.search(r.get('stena_pozn') or '') or not r.get('stena_pozn')):continue
    if SIDE.search(r.get('stena_pozn') or ''):continue
    have=[q['was']]+([q['was2']] if 'was2' in q else [])+q.get('also',[])
    v=[([float(x) for x in k.split(',')],a[0]) for k,a in rec[i].items() if a[0]>4];t=sum(a for _,a in v);add=[]
    for c,a in sorted(v,key=lambda x:-x[1]):
        if lum(c)>.1 and not any(fam(c,m) for m in have+add):add.append(c)
    s=sum(a for c,a in v if any(fam(c,m) for m in add))
    if add and s>.12*t:q['also']=q.get('also',[])+add;done.append((i,round(s/t,2),q['c']))
for i,e in OWN.items():
    q=W.setdefault(i,{});also=q.get('also',[])+e.get('also',[]);q.update(e)
    if also:q['also']=also
d['counts'].update(walls=len(W),also=sum('also' in q for q in W.values()),two=sum('c2' in q for q in W.values()))
F.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(len(done),done)

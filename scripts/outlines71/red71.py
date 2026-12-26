# Red roofs whose sunny pitch is overexposed on the 2024 photo (v71): python3 red71.py out.json (from roofs67/sunny70.py).
# Shade turns a roof blue and never makes it redder, so where the shaded pitch is the redder one its hue is the paint
# and the pale sunny pitch is glare (a sunny pitch without any red is another roofing and stays). Brightness stays as it was (mean of both pitches).
import json,os,sys
from multiprocessing import Pool
A=os.path.abspath(__file__).rsplit('/',3)[0];sys.path.insert(0,A+'/scripts/roofs67')
import lib67,sunny70
sat=lambda c:(max(c)-min(c))/max(max(c),1)
def redder(v):
    l,d=v['lit'],v['dark']
    return v['r']>=.5 and v['rng']>=.17 and d[0]>1.25*max(d[1:]) and sat(d)>sat(l)+.08 and l[0]>1.05*max(l[1:]) and l[0]>=d[0]*.95
def paint(f,v):
    d=v['dark'];t=(sum(v['lit'])+sum(d))/6;k=t/(sum(d)/3);rgb=[int(min(255,round(x*k))) for x in d]
    m=lib67.cls(rgb,True)
    if m=='roofSlate':return False
    f.update(m=m,rgb=rgb,c=lib67.tint(m,rgb),sun=2);return True
if __name__=='__main__':
    F=A+'/src/data/outlines71.json';d=json.load(open(F));P=d['plans'];old=json.load(open(sys.argv[1]));done=[]
    for k,e in P.items():sunny70.B[int(k)]=dict(sunny70.B.get(int(k),{}),p=e['p'])
    with Pool(3) as q:new=dict(q.imap_unordered(sunny70.run,[int(k) for k in P],4))
    for k,e in P.items():
        v=new[int(k)]
        if isinstance(v,dict) and e.get('r') and 'm' in e['r'] and e['r']['m'] in lib67.CAL and redder(v):
            w=e['r'].get('rgb')
            if paint(e['r'],v):done.append((k,w,e['r']['rgb'],v['lit'],v['dark']))
    json.dump(d,open(F,'w'),ensure_ascii=False,separators=(',',':'))
    for n in ('roof-fixes67.json','roof-fixes67b.json'):
        F=A+'/src/data/'+n;d=json.load(open(F))
        for k,f in d['roofs'].items():
            v=old.get(k)
            if k not in P and isinstance(v,dict) and f.get('m') in lib67.CAL and redder(v):
                w=f.get('rgb')
                if paint(f,v):done.append((k,w,f['rgb'],v['lit'],v['dark']))
        json.dump(d,open(F,'w'),ensure_ascii=False,separators=(',',':'))
    print(len(done));[print(x) for x in done]

# Colour of the changed roofs from the sunny pitch: python3 apply70.py out.json (out.json is written by sunny70.py).
# The median over the outline (v67) mixed in the shaded pitch, which the sky turns blue, and the outline lies up to 2-3 m
# beside the roof on the photo, so red tiles came out as slate.
import json,os,sys,collections
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lib67
A=os.path.abspath(__file__).rsplit('/',3)[0];M=json.load(open(sys.argv[1]));C=collections.Counter()
for name in ('roof-fixes67.json','roof-fixes67b.json'):
    F=A+'/src/data/'+name;d=json.load(open(F))
    for k,f in d['roofs'].items():
        v=M.get(k)
        if 'rgb' not in f or f.get('m') not in lib67.CAL:continue
        if not isinstance(v,dict) or v['r']<.7 or v['rng']<.25:C['kept']+=1;continue
        L=sum(v['lit'])/3;t=(L+sum(v['dark'])/3)/2
        rgb=[int(min(255,round(x*t/L))) for x in v['lit']];m=lib67.cls(rgb,True)
        # shade can only take red away: a roof that was red already stays red
        if m=='roofSlate' and f['m']!='roofSlate':C['kept red']+=1;continue
        C[f['m']+' > '+m]+=1;f['m']=m;f['rgb']=rgb;f['c']=lib67.tint(m,rgb);f['sun']=1
    json.dump(d,open(F+'.tmp','w'),ensure_ascii=False,separators=(',',':'));os.replace(F+'.tmp',F)
print(dict(C))

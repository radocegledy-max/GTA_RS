# python3 recolour67b.py – tints of roof-fixes67.json and roof-fixes67b.json again from the stored orthophoto colour (lib67.tint)
import json,os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lib67
A=os.path.abspath(__file__).rsplit('/',3)[0];n=0
for name in ('roof-fixes67.json','roof-fixes67b.json'):
    d=json.load(open(A+'/src/data/'+name))
    for f in d['roofs'].values():
        if 'rgb' in f and f.get('m') in lib67.CAL:f['c']=lib67.tint(f['m'],f['rgb']);n+=1
    json.dump(d,open(A+'/src/data/'+name+'.tmp','w'),ensure_ascii=False,separators=(',',':'));os.replace(A+'/src/data/'+name+'.tmp',A+'/src/data/'+name)
print(n,'tints')

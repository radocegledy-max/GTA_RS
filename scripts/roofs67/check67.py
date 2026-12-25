# python3 check67.py OUTDIR [write] – the built meshes before (top0, per0) and after (top1, per1) against the scan.
# Lists fixes whose built roof is not better than the former one; with "write" adds them to revert.json.
import sys,json,pickle,collections,os,numpy as np
sys.path.insert(0,__file__.rsplit('/',1)[0])
import fit67,lib67
O=sys.argv[1];A=os.path.abspath(__file__).rsplit('/',3)[0]
dsm,dtm,green=lib67.load();T0=lib67.top(O+'/top0.f32');T1=lib67.top(O+'/top1.f32')
B={b['i']:b for b in json.load(open(O+'/m0.json'))};B1={b['i']:b for b in json.load(open(O+'/m1.json'))}
F={}
for f in sorted(os.listdir(O)):
    if f.startswith('fit') and f.endswith('.pkl'):F.update(pickle.load(open(O+'/'+f,'rb')))
R=json.load(open(A+'/src/data/roof-fixes67.json'))['roofs']
P0=json.load(open(O+'/per0.json'));P1=json.load(open(O+'/per1.json'))
REV=json.load(open(O+'/revert.json')) if os.path.exists(O+'/revert.json') else {}
res={};bad={}
for i,b in B.items():
    if b['c']!='house' or b.get('partOf') is not None or b.get('wings') or i not in F:continue
    f=F[i];r=fit67.Roof(b['p'],dsm,dtm,green,tuple(f['shift']));sel=r.keep
    t0=lib67.model_cells(T0,r);t1=lib67.model_cells(T1,r);ok=sel&np.isfinite(t0)&np.isfinite(t1)
    if ok.sum()<24:continue
    a=lib67.errs((t0-r.z)[ok]);c=lib67.errs((t1-r.z)[ok]);res[i]=dict(was=a[0],now=c[0],wp90=a[1],np90=c[1],fix=str(i) in R,tree=f['tree'])
    if str(i) in R:
        if c[0]>a[0]-.05:bad[i]='postavená strecha nie je lepšia (%.2f → %.2f m)'%(a[0],c[0])
        elif c[0]>.3:bad[i]='postavená strecha sa od skenu líši o %.2f m'%c[0]
    elif abs(a[0]-c[0])>1e-6:print('ZMENA MIMO ZOZNAMU',i,a[0],c[0])
# walls: nothing but the fixed buildings may change; glass of the fixed ones is compared
roofkey=lambda k:k.startswith('rs_roof') or k.startswith('roof') or k=='anthraciteMetal' or k=='plasterClean'
other=0;glass=collections.Counter();lostglass=[]
for i in set(P0)|set(P1):
    a=P0.get(i,{});c=P1.get(i,{})
    if a==c:continue
    if i not in R and i!='-1':
        other+=1
        if other<=10:print('INÁ BUDOVA SA ZMENILA',i,{k:(a.get(k,0),c.get(k,0)) for k in set(a)|set(c) if a.get(k,0)!=c.get(k,0)})
        continue
    for k in set(a)|set(c):
        if 'lass' in k and a.get(k,0)!=c.get(k,0):
            glass[k]+=c.get(k,0)-a.get(k,0)
            if c.get(k,0)<a.get(k,0):lostglass.append((i,k,a.get(k,0),c.get(k,0)))
print('budovy mimo zoznamu so zmenenými trojuholníkmi:',other)
print('sklo (trojuholníky) na opravených domoch, rozdiel:',dict(glass),'domy s úbytkom skla:',len(lostglass),lostglass[:30])
v=lambda k,sel:np.array([x[k] for x in res.values() if sel(x)])
allh=lambda x:True;fx=lambda x:x['fix']
for name,sel in (('všetky domy',allh),('opravené',fx),('neopravené',lambda x:not x['fix'])):
    a=v('was',sel);c=v('now',sel)
    if len(a):print('%-12s n=%4d  odchýlka pred: medián %.2f p90 %.2f | po: medián %.2f p90 %.2f | >0,5 m: %d → %d'%(name,len(a),np.median(a),np.percentile(a,90),np.median(c),np.percentile(c,90),(a>.5).sum(),(c>.5).sum()))
print('na vrátenie:',len(bad));[print(' ',i,w) for i,w in list(bad.items())[:40]]
json.dump(res,open(O+'/check67.json','w'))
if len(sys.argv)>2:
    REV.update({str(i):w for i,w in bad.items()});json.dump(REV,open(O+'/revert.json','w'),ensure_ascii=False)

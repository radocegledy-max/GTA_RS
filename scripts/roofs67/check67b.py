# python3 check67b.py OUTDIR [write] – built meshes after round 67b (top2.f32, per2.json) against the scan and against
# the state after round 67 (r1_top1.f32, r1_per1.json) and before it (top0.f32). With "write": revert67b.json.
import sys,json,pickle,os,collections,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import fit67,lib67
O=sys.argv[1];A=os.path.abspath(__file__).rsplit('/',3)[0]
dsm,dtm,green=lib67.load();T0,T1,T2=(lib67.top(O+'/'+f) for f in ('top0.f32','r1_top1.f32','top2.f32'))
B={b['i']:b for b in json.load(open(O+'/r1_m1.json'))};D=pickle.load(open(O+'/mesh67b.pkl','rb'))
R=json.load(open(A+'/src/data/roof-fixes67b.json'))['roofs'];R1=json.load(open(A+'/src/data/roof-fixes67.json'))['roofs']
p1=json.load(open(O+'/r1_per1.json'));p2=json.load(open(O+'/per2.json'))
F={};[F.update(pickle.load(open(O+'/fitH%d.pkl'%k,'rb'))) for k in (0,1)]
REV=json.load(open(O+'/revert67b.json')) if os.path.exists(O+'/revert67b.json') else {}
bad={};rows={}
for i,b in B.items():
    if b['c'] not in ('house','garage','ancillary') or not b.get('p') or b.get('partOf') is not None:continue
    sh=D[i]['shift'] if i in D and 'shift' in D[i] else (F[i]['shift'] if i in F else None)
    if sh is None:continue
    r=fit67.Roof(b['p'],dsm,dtm,green,tuple(sh))
    if not r.ok:continue
    t=[lib67.model_cells(T,r) for T in (T0,T1,T2)];ok=r.keep&np.isfinite(t[0])&np.isfinite(t[1])&np.isfinite(t[2])
    if ok.sum()<24:continue
    e=[float(np.abs((x-r.z)[ok]).mean()) for x in t];rows[i]=dict(c=b['c'],e=e,fix=2 if str(i) in R else 1 if str(i) in R1 else 0)
    if str(i) in R:
        a,c=p1.get(str(i),{}),p2.get(str(i),{})
        if e[2]>e[1]-.1 or e[2]>.75*e[1]:bad[i]='postavená strecha nie je zreteľne lepšia (%.2f → %.2f m)'%(e[1],e[2])
        elif e[2]>.42 and not R[str(i)].get('floor'):bad[i]='postavená strecha sa od skenu líši o %.2f m'%e[2]
        elif any(c.get(k,0)<a.get(k,0) for k in a if k.startswith(('winGlass','sash','scanAtlas','door','shop','garage','gate'))) or \
             (a.get('plasterClean',0)>=150 and c.get('plasterClean',0)<.75*a['plasterClean']) or a.get('trimWhite',0)-c.get('trimWhite',0)>12:
            bad[i]='po oprave by zmizli okná, brány alebo ručné detaily fasády'
def line(name,ks):
    E=np.array([rows[k]['e'] for k in ks])
    if not len(E):return
    print('%-22s n=%4d | medián %s | p90 %s | >0,5 m %s'%(name,len(E),' → '.join('%.2f'%np.median(E[:,j]) for j in range(3)),' → '.join('%.2f'%np.percentile(E[:,j],90) for j in range(3)),' → '.join(str(int((E[:,j]>.5).sum())) for j in range(3))))
H=[k for k,v in rows.items() if v['c']=='house'];G=[k for k,v in rows.items() if v['c']!='house']
line('všetky domy',H);line('domy: oprava 67',[k for k in H if rows[k]['fix']==1]);line('domy: oprava 67b',[k for k in H if rows[k]['fix']==2]);line('domy: bez opravy',[k for k in H if rows[k]['fix']==0])
line('garáže a hosp. ≤80 m2',G);line('garáže: oprava 67b',[k for k in G if rows[k]['fix']==2])
print('na vrátenie:',len(bad),collections.Counter(v.split(' (')[0][:40] for v in bad.values()).most_common())
other=[k for k in set(p1)|set(p2) if k not in R and p1.get(k)!=p2.get(k)];print('iné budovy so zmenou trojuholníkov:',len(other))
json.dump({str(k):v for k,v in rows.items()},open(O+'/check67b.json','w'))
if len(sys.argv)>2:
    REV.update({str(i):w for i,w in bad.items()});json.dump(REV,open(O+'/revert67b.json','w'),ensure_ascii=False)

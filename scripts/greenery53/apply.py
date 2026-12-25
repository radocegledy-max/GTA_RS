import numpy as np,json,sys,collections,os
O,A=sys.argv[1],sys.argv[2];W='/tmp/claude-0/s/895844480482/scratchpad/work'
X0,Z0,P=-3300,-2060,.5
T=json.load(open(O+'/audit.json'));D={d['n']:d for d in json.load(open(O+'/decisions.json'))}
num=lambda v:str(int(v)) if float(v)==int(v) else repr(float(v))
stat=collections.Counter();logrows=[]
def log(t,d):
    logrows.append(dict(src=t['s'],idx=t['k'],x=t['x'],z=t['z'],h=t['h'],w=t.get('w',1),act=d['act'],why=d['why'],**({} if d['act']==['remove'] else dict(nx=d['x'],nz=d['z'],nh=d['h'],nw=d['w']))))
    for a in set(d['act']):stat[t['s']+' '+a]+=1
# --- greenery90
g=json.load(open(A+'/public/data/rs-greenery90.json'));new=[]
for t in [t for t in T if t['s']=='g90']:
    d=D.get(T.index(t)) if False else None
idx={ (t['s'],t['k']):n for n,t in enumerate(T)}
for k,row in enumerate(g['trees']):
    n=idx[('g90',k)];d=D.get(n)
    if not d:new.append(row);continue
    log(T[n],d)
    if d['act']==['remove']:continue
    new.append([d['x'],d['z'],d['h'],row[3],d['w']])
g['trees']=new
# shrubs: nothing on lidar (<0.3 m in a 2.5 m window)
N=np.load(W+'/ndsm.npy',mmap_mode='r');sh=[];srm=[]
for k,(x,z,h) in enumerate(g['shrubs']):
    j=int((z-Z0)/P);i=int((x-X0)/P)
    if 4<=j<9212 and 4<=i<11260 and float(np.nanmax(N[j-2:j+3,i-2:i+3]))<.3:srm.append([k,x,z,h,round(float(np.nanmax(N[j-2:j+3,i-2:i+3])),2)]);continue
    sh.append([x,z,h])
g['shrubs']=sh;stat['shrub remove']=len(srm)
# hedges: keep segments with lidar >=0.3 m (or under canopy) and green on the orthophoto, off the carriageway
runs=[];hlog=[]
for r,run in enumerate(g['medianHedges']):
    seg=json.load(open(O+f'/hedge{r}.json'));keep=[(s[3]>=.4 and not (s[2]<.3 and s[3]<.6) and not s[4]) for s in seg]
    if r in(2,3):keep=[False]*len(seg)   # 2: grass strip with a tree row, 3: marked parking bays (orthophoto 2024)
    # bridge single-segment gaps/islands
    for i in range(1,len(keep)-1):   # a lamp post or a crown above the hedge hides it: follow the neighbours
        if seg[i][2]>2.5 and not seg[i][4] and keep[i-1] and (keep[i+1] or (i+2<len(keep) and seg[i+1][2]>2.5 and keep[i+2])):keep[i]=True
    for i in range(1,len(keep)-1):
        if keep[i] and not keep[i-1] and not keep[i+1]:keep[i]=False
    i=0
    while i<len(keep):
        if not keep[i]:i+=1;continue
        j=i
        while j<len(keep) and keep[j]:j+=1
        pts=run[i:j+1];L=sum(np.hypot(pts[q+1][0]-pts[q][0],pts[q+1][1]-pts[q][1]) for q in range(len(pts)-1))
        hs=[s[2] for s in seg[i:j] if s[2]<2.5];hh=round(float(np.clip(np.median(hs) if hs else 1.1,.4,1.6)),2)
        if L>=4:
            runs.append([[p[0],p[1],hh if abs(hh-1.24)/hh>.3 else 1.24] for p in pts]);hlog.append([r,i,j,round(L,1),hh])
        i=j
    hlog.append([r,'removed segments',int(len(keep)-sum(keep)),'of',len(keep)])
g['medianHedges']=runs
json.dump(g,open(A+'/public/data/rs-greenery90.json','w'),separators=(',',':'))
# --- older lists in city.js: per-tree fixes
fx={}
for n,t in enumerate(T):
    if t['s'] in('plaza','amph','city','sobotka','extra') and n in D:
        d=D[n];key=num(t['ox'])+','+num(t['oz']);assert key not in fx,key
        fx[key]=0 if d['act']==['remove'] else [d['x'],d['z'],d['h'],d['w']];log(t,d)
keys=collections.Counter(num(t['ox'])+','+num(t['oz']) for t in T if t['s'] in('plaza','amph','city','sobotka','extra'))
dup=[k for k,v in keys.items() if v>1 and k in fx];print('duplicate keys among fixed',dup)
json.dump(dict(source='ÚGKK SR letecký lidar (DMP − DMR) a Ortofotomozaika SR 2024 © GKÚ, NLC. Kľúč: pôvodné x,z stromu v zozname; hodnota 0 = strom neexistuje, inak [x, z, výška, šírka koruny]. Každá položka je meranie daného stromu, viď scripts/greenery53/.',trees=fx),open(A+'/src/data/tree-fixes53.json','w'),separators=(',',':'),ensure_ascii=False)
# --- aerial trees
a=json.load(open(A+'/src/data/aerial-trees.json'));f=a['trees'];rows=[]
for k in range(len(f)//4):
    n=idx[('aer',k)];d=D.get(n)
    if not d:rows.append(f[4*k:4*k+4]);continue
    log(T[n],d)
    if d['act']==['remove']:continue
    rows.append([int(round(d['x']*10)),int(round(d['z']*10)),f[4*k+2],max(7,int(round(d['w']*20)))])
S=np.load(O+'/missing_sel.npy');add=[]
for x,z,h,R,gq,dr,lo,rg in S:
    w=float(np.clip(R/1.15/(.38*h),.35,1.6));rows.append([int(round(x*10)),int(round(z*10)),int(round(h*10)),int(round(w*20))])
    add.append([round(x,1),round(z,1),round(h,1),R,round(gq,2),round(dr),int(lo)])
stat['aer added']=len(add)
rows.sort(key=lambda r:(r[1]//2000,r[0]//2000))
a['trees']=[v for r in rows for v in r]
json.dump(a,open(A+'/src/data/aerial-trees.json','w'),separators=(',',':'),ensure_ascii=False)
os.makedirs(A+'/scripts/greenery53',exist_ok=True)
json.dump(dict(note='v53 greenery audit log: every changed tree with its measurement (lidar heights in m, crown radius by ring method, orthophoto green fraction).',changed=logrows,added=dict(cols=['x','z','lidar height','lidar crown radius','green fraction','distance to car road','lowres ortho'],rows=add),shrubsRemoved=dict(cols=['index','x','z','h','lidar max in 2.5 m'],rows=srm),hedges=hlog),
  open(A+'/scripts/greenery53/audit53.json','w'),separators=(',',':'))
for k in sorted(stat):print(k,stat[k])
print('g90 trees',len(g['trees']),'shrubs',len(sh),'hedge runs',len(runs),'aerial',len(rows),'fixes',len(fx));print(hlog)

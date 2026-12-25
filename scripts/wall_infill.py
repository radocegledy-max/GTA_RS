# Windows for bare walls. Run from a directory that holds the output of
#   node scripts/wall_probe.mjs <dir>
# as: python3 scripts/wall_infill.py x src/data/wall-infill.json
import sys,json,math,re,collections,statistics as st
Q=json.load(open('quads.json'));M=json.load(open('models.json'));P=json.load(open('panes.json'))
F=json.load(open('/home/user/gta_rs/public/data/rs-scan-facades.json'))['facades']
ADS=json.load(open('/home/user/gta_rs/public/data/rs-ad-surfaces90.json'))
OPEN=re.compile(r'winFrame|winGlass|shopGlass|sashPane|shopDoor|glassCurtain|gateSteel|EntryDoor|CurtainGlass|scanAtlas|InteriorGlow')
def grid(pts,c=8):
    G=collections.defaultdict(list)
    for p in pts:G[(int(p[0]//c),int(p[1]//c))].append(p)
    return G
GO=grid([(x,z,y) for k,x,y,z in Q if OPEN.search(k)])
GW=grid([(x,z,y) for k,x,y,z in Q if not OPEN.search(k) and (k.startswith('plaster') or 'Wall' in k or 'plinth' in k)])
GP=grid([(x,z,y,w,h) for x,y,z,w,h,k in P])
GA=grid([(a['x'],a['z']) for a in ADS])
def near(G,x0,z0,x1,z1):
    for i in range(int(min(x0,x1)//8)-1,int(max(x0,x1)//8)+2):
        for j in range(int(min(z0,z1)//8)-1,int(max(z0,z1)//8)+2):
            yield from G.get((i,j),())
def inside(x,z,p):
    c=False;n=len(p)
    for i in range(n):
        a=p[i];b=p[(i+1)%n]
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:c=not c
    return c
BG=collections.defaultdict(list)
for b in M:
    xs=[q[0] for q in b['p']];zs=[q[1] for q in b['p']];b['bb']=(min(xs),min(zs),max(xs),max(zs))
    for i in range(int(min(xs)//40),int(max(xs)//40)+1):
        for j in range(int(min(zs)//40),int(max(zs)//40)+1):BG[(i,j)].append(b)
def blocked(x,z,me):
    for o in BG.get((int(x//40),int(z//40)),[]):
        if o is me or o['h']<2.2:continue
        bb=o['bb']
        if bb[0]<=x<=bb[2] and bb[1]<=z<=bb[3] and inside(x,z,o['p']):return True
    return False
FILL={'house','historic','commercial','civic','retail','office','modern_office','industrial','hall','ancillary'}
OUT={};stat=collections.Counter()
for b in M:
    c=b['c'];p=b['p'];n=len(p);h=b['h']
    # Sobôtka was surveyed wall by wall; three more buildings have measured solid walls.
    if c not in FILL or h<3 or n<3 or b.get('west') or b['i'] in (2058,3086,3127):continue
    area=sum(p[i][0]*p[(i+1)%n][1]-p[(i+1)%n][0]*p[i][1] for i in range(n))/2;sg=1 if area>0 else -1
    E=[];panes=[]
    for i in range(n):
        x0,z0=p[i];x1,z1=p[(i+1)%n];L=math.hypot(x1-x0,z1-z0)
        if L<.5:continue
        tx,tz=(x1-x0)/L,(z1-z0)/L;nx,nz=sg*tz,-sg*tx
        loc=lambda q:((q[0]-x0)*tx+(q[1]-z0)*tz,(q[0]-x0)*nx+(q[1]-z0)*nz)
        band=lambda G,a=-.7,d=1.0:[q for q in near(G,x0,z0,x1,z1) if -.2<loc(q)[0]<L+.2 and a<loc(q)[1]<d]
        mine=[(loc(q)[0],q[2]-b['yg'],q[3],q[4]) for q in band(GP,-.5,.5)]
        panes+=[(i,)+m for m in mine]
        E.append(dict(i=i,L=L,x0=x0,z0=z0,t=(tx,tz),n=(nx,nz),op=len(band(GO)),wall=len(band(GW,-.3,.3)),ad=len(band(GA,-2,2.5)),
            free=sum(not blocked(x0+tx*L*f+nx*d,z0+tz*L*f+nz*d,b) for f in(.25,.5,.75) for d in(.6,3))))
    blank=[e for e in E if e['L']>=4 and e['free']>=5 and e['op']==0 and e['wall']>0 and not e['ad']]
    if not blank:continue
    good=[q for q in panes if .4<=q[3]<=2.6 and .45<=q[4]<=2.6 and q[2]>.3]
    rows=[]
    if len(good)>=2:
        for q in sorted(good,key=lambda q:q[2]):
            if rows and q[2]-rows[-1][-1][2]<.7:rows[-1].append(q)
            else:rows.append([q])
        rows=[r for r in rows if len(r)>=max(2,len(good)*.08)]
        gaps=[]
        for r in rows:
            by=collections.defaultdict(list)
            for q in r:by[q[0]].append(q[1])
            for us in by.values():
                us.sort();gaps+=[d for d in (v-u for u,v in zip(us,us[1:])) if 1.4<d<7]
        sp=st.median(gaps) if len(gaps)>=2 else 3.3
        spec=[(st.median(q[2] for q in r),st.median(q[3] for q in r),st.median(q[4] for q in r)) for r in rows]
        src='own'
    if not rows:
        if c in('industrial','hall'):
            # The town's usual hall: one strip of high windows.
            if h<4:stat['low shed kept plain']+=len(blank);continue
            blank=[e for e in blank if e['L']>=6]
            spec=[(h-.95,2.4,.7)];sp=4.0;src='typical'
        else:
            k=max(1,round(h/3.1));per=h/k
            spec=[((r+.56)*per,1.3,min(1.4,per*.5)) for r in range(k)];sp=3.3;src='typical'
    # A house with no window on any side was not measured, whatever the scan index says.
    bare=not good
    W=[]
    for e in blank:
        if c=='house' and not bare and f"{b['i']}_{e['i']}" in F:stat['house wall seen blank, kept']+=1;continue
        L=e['L'];ws=[]
        for y,w,hh in spec:
            if y+hh/2>h-.25 or y-hh/2<.45:continue
            k=max(1,round((L-.9)/sp));
            while k>1 and L/k<w+.7:k-=1
            ww=min(w,L/k-.7)
            if ww<.5:continue
            for j in range(k):ws.append([round((j+.5)*L/k,2),round(y,2),round(ww,2),round(hh,2)])
        if ws:W.append([round(e['x0'],2),round(e['z0'],2),round(e['t'][0],4),round(e['t'][1],4),round(e['n'][0],4),round(e['n'][1],4),ws]);stat[c+' '+src]+=1
    if W:OUT[b['i']]=W
json.dump(OUT,open(sys.argv[2] if len(sys.argv)>2 else 'wall-infill.json','w'),separators=(',',':'))
print(len(OUT),'buildings',sum(len(w) for w in OUT.values()),'walls',sum(len(x[6]) for w in OUT.values() for x in w),'windows');print(dict(stat))

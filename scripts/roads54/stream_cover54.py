# v54. Streams of the model against the lidar terrain (DTM 0.5 m). Every 2 m
# along a stream: the lowest ground within 4 m of the mapped line, compared
# with the ground 5-8 m to either side (and again 10 m wide, in case the mapped line is off the channel). Where no channel at least 0.3 m deep
# exists for 12 m or more, the stream runs in a pipe (or is not there) and no
# open water is drawn: src/data/stream-cover54.json, runs in metres along
# each stream with the measured depths.
import json,math,numpy as np
from shapely.geometry import LineString
A='/tmp/claude-0/s/895844480482/scratchpad/ag/cesty2/';W='/tmp/claude-0/s/895844480482/scratchpad/work/'
D=json.load(open('sw1.json'));dtm=np.load(W+'dtm.npy',mmap_mode='r')
def h(x,z):
    r=int(round((z+2060)/.5));c=int(round((x+3300)/.5))
    if not(0<=r<dtm.shape[0] and 0<=c<dtm.shape[1]):return float('nan')
    return float(dtm[r,c])-252.217
out={'note':'v54: úseky potokov bez otvoreného koryta podľa lidaru (DTM). covered = [od m, do m, medián hĺbky koryta m] pozdĺž čiary potoka; x,z = prvý bod potoka. Hĺbka = terén 5-8 m po stranách mínus najnižší bod do 4 m od čiary.','streams':{}}
tot=cov=0
for wi,w in enumerate(D['waterways']):
    if len(w['p'])<2 or w.get('t')=='river':continue
    wl=LineString([q[:2] for q in w['p']]);L=wl.length;n=max(1,int(L/2));dep=[];ss=[]
    for i in range(n+1):
        s=L*i/n;c=wl.interpolate(s);a=wl.interpolate(max(0,s-1));b=wl.interpolate(min(L,s+1));dx,dz=b.x-a.x,b.y-a.y;l=math.hypot(dx,dz) or 1;nx,nz=-dz/l,dx/l
        mid=[h(c.x+nx*o,c.y+nz*o) for o in np.arange(-4,4.01,.5)];side=[h(c.x+nx*o,c.y+nz*o) for o in(-8,-7,-6,-5,5,6,7,8)]
        mid=[q for q in mid if q==q];side=[q for q in side if q==q]
        # a mapped line can lie a few metres off the real channel: the same test 10 m wide must fail too
        mid2=[h(c.x+nx*o,c.y+nz*o) for o in np.arange(-10,10.01,.5)];side2=[h(c.x+nx*o,c.y+nz*o) for o in(-15,-14,-13,-12,12,13,14,15)]
        mid2=[q for q in mid2 if q==q];side2=[q for q in side2 if q==q]
        d1=np.median(side)-min(mid) if mid and len(side)>=4 else float('nan')
        d2=np.median(side2)-min(mid2) if mid2 and len(side2)>=4 else float('nan')
        dep.append(max(d1,d2-.2) if d1==d1 and d2==d2 else float('nan'));ss.append(s)
    runs=[];i=0
    while i<=n:
        if dep[i]==dep[i] and dep[i]<.3:
            j=i
            while j+1<=n and dep[j+1]==dep[j+1] and dep[j+1]<.3:j+=1
            if ss[j]-ss[i]>=12:runs.append([round(ss[i],1),round(ss[j],1),round(float(np.median(dep[i:j+1])),2)])
            i=j+1
        else:i+=1
    # an open scrap shorter than 15 m between two covered stretches is not a pond: join them
    k=0
    while k+1<len(runs):
        if runs[k+1][0]-runs[k][1]<15:
            n0=runs[k][1]-runs[k][0];n1=runs[k+1][1]-runs[k+1][0]
            runs[k]=[runs[k][0],runs[k+1][1],round((runs[k][2]*n0+runs[k+1][2]*n1)/(n0+n1),2)];del runs[k+1]
        else:k+=1
    tot+=L;cov+=sum(r[1]-r[0] for r in runs)
    c0=wl.interpolate(runs[0][0]) if runs else None
    print(wi,w.get('n'),'L',round(L),'median depth',round(float(np.nanmedian(dep)),2),'covered',[(r,round(wl.interpolate((r[0]+r[1])/2).x),round(wl.interpolate((r[0]+r[1])/2).y)) for r in runs])
    if runs:out['streams'][str(wi)]={'x':w['p'][0][0],'z':w['p'][0][1],'name':w.get('n',''),'length':round(L,1),'covered':runs}
json.dump(out,open(A+'src/data/stream-cover54.json','w'),ensure_ascii=False,separators=(',',':'))
print('streams m',round(tot),'covered m',round(cov))

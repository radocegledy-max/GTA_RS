import sys,json,numpy as np
from PIL import Image,ImageDraw
from shapely.geometry import Polygon
from oimg import ortho
O='/tmp/claude-0/s/895844480482/scratchpad/ag/strechy.out'
B=json.load(open(O+'/m0.json'));R={}
def bodies(b):
    if b.get('wings'):
        for w in b['wings']:yield w['i'],w['p']
    else:yield b['i'],b['p']
for b in B:
  for i,p in bodies(b):
    try:
        g=Polygon(p).buffer(0).buffer(-1.0)
        if g.is_empty or g.geom_type!='Polygon' or g.area<6:g=Polygon(p).buffer(0).buffer(-.5)
        if g.is_empty or g.geom_type!='Polygon':continue
        q=np.array(p);s=max(np.ptp(q[:,0]),np.ptp(q[:,1]))+2;m=(q.min(0)+q.max(0))/2-s/2;n=int(min(500,max(24,s*5)))
        a=np.asarray(ortho(float(m[0]),float(m[1]),float(s),n)).astype(float)
        I=Image.new('L',(n,n));ImageDraw.Draw(I).polygon([tuple((np.array(c)-m)/s*n) for c in g.exterior.coords],fill=1);v=a[np.array(I)>0]
        if len(v)<12:continue
        r,gg,bb=v.T;green=(gg>r*1.04)&(gg>bb*1.10);lum=v.mean(1);dark=(lum<62)&~green;miss=(r==60)&(gg==0)&(bb==60)
        ok=~green&~dark&~miss
        d=dict(n=int(len(v)),green=round(float(green.mean()),3),dark=round(float(dark.mean()),3))
        if ok.sum()>=8:
            c=np.median(v[ok],0);d['rgb']=[int(t) for t in c];d['sp']=round(float(np.abs(v[ok]-c).mean()),1)
        R[i]=d
    except Exception as e:print('ERR',i,repr(e))
json.dump(R,open(O+'/col.json','w'));print(len(R))

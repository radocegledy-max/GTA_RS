"""Measure paint colour from partial wall returns and rank outward-facing garage entrances.
Run from the root with python scripts/partial_walls.py. Does not change survey data.
"""
import json,math
from pathlib import Path
from collections import Counter
import numpy as np
from shapely import STRtree,Polygon,LineString,Point
from shapely.ops import nearest_points
from extra_scan_walls import extract,load_walls
root=Path(__file__).resolve().parents[1]
def read(n):return json.loads((root/'public/data'/(n+'.json')).read_text())
models=read('rs-buildings-3d')
current=read('rs-scan-facades')['facades']
roads=STRtree([LineString(r['p']) for r in read('rimavska-sobota-osm')['roads'] if len(r['p'])>=2 and r['t'] not in ('path','steps','footway','pedestrian')])
polys=STRtree([Polygon(b['p']).buffer(0) for b in models])
entrances={}
for b in models:
 if b['c'] not in ('garage','house'):continue
 garage=b['c']=='garage'
 candidates=[]
 for i,(x,z) in enumerate(b['p']):
  fl=b['f'][i]
  if fl&1:continue
  x1,z1=b['p'][(i+1)%len(b['p'])]
  size=math.hypot(x1-x,z1-z)
  if size<(2.35 if garage else 4):continue
  dx,dz=(z-z1)/size,(x1-x)/size
  x,z=(x+x1)/2,(z+z1)/2
  begin=Point(x+dx*.2,z+dz*.2)
  test=LineString([begin,(x+dx*3.2,z+dz*3.2)])
  if len(polys.query(test,predicate='intersects')):continue
  road=roads.geometries[roads.nearest(begin)]
  stop=nearest_points(begin,road)[1]
  dist=max(.2,begin.distance(stop))
  facing=((stop.x-x)*dx+(stop.y-z)*dz)/dist
  score=2.2*(fl&2>0)+1.2*facing+1/(1+dist*.05)
  if garage:score-=min(1.7,abs(size-3.25)*.46)
  else:score+=min(1,size/15)
  candidates.append((score,i))
 if candidates:entrances[b['i']]=max(candidates)[1]
print('Access candidates',len(entrances),flush=True)
colors={}
# Estimate one colour only when the surface forms a well-supported plane.
def measure(w,p):
 u,y,d,r,g,b=p
 good=(y>.72)&(y<w['h']-.26)&(u>.14)&(u<w['seg']-.14)&(abs(d)<1.2)
 if good.sum()<115:return
 mode=np.argmax(np.convolve(np.histogram(d[good],bins=24,range=(-1.2,1.2))[0],[1,1,1,1],mode='valid'))*.1-1.
 mask=good&(abs(d-mode)<.20)
 if mask.sum()<max(110,.47*good.sum()):return
 if np.percentile(u[mask],90)-np.percentile(u[mask],10)<min(6,w['seg']*.35):return
 if np.percentile(y[mask],90)-np.percentile(y[mask],10)<min(1.6,w['h']*.30):return
 if ((g[mask]>r[mask]*1.12)&(g[mask]>b[mask]*1.18)).mean()>.20:return
 # Drop glazing/shadow and saturated outliers. Use the actual chromaticity
 # of the bright central part, normalising only the exposure for the PBR shader.
 lum=(.27*r+.57*g+.16*b)
 lo,hi=np.percentile(lum[mask],[55,90])
 sel=mask&(lum>=lo)&(lum<=hi)
 color=np.array([np.median(channel[sel]) for channel in (r,g,b)])
 if min(color)<45 or max(color)/min(color)>2.15 or max(color)>253:return
 target=min(241,max(138,np.mean(color)*1.12+28))
 c=np.uint8(np.clip(color*(target/np.mean(color)),0,255))
 return '#' + ''.join('%02x'%i for i in c)
for w,points in extract([w for w in load_walls() if w['key'] not in current]):
 color=measure(w,points)
 if color:colors[w['key']]=color
print('Estimated tints',len(colors),len({k.split('_')[0] for k in colors}))
out=root/'src/data/rs-wall-details.json'
out.write_text(json.dumps(dict(colors=colors,entrances=entrances),sort_keys=True,separators=(',',':')))

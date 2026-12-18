"""Reproject pass 44 onto the previous and current Bakulínyho 780/4 roofs."""
from pathlib import Path
import json
import sys
import numpy as np
from shapely import contains_xy
from shapely.geometry import Polygon

root = Path(__file__).resolve().parents[1]
src = root/'src/data'
model = next(b for b in json.loads((root/'public/data/rs-buildings-3d.json').read_text()) if b['i']==3023)
prior = json.loads((src/'house-sections.json').read_text())['3023']
current = json.loads((src/'bakulinyho67.json').read_text())
p = np.asarray(model['p'])
tiles = []
for name in ('t_3_0.npz','t_4_0.npz'):
    with np.load(Path(sys.argv[1])/'44'/name,allow_pickle=False) as t:
        tiles.append(np.c_[t['p'],t['rgb'][:,0]])
x,h,z,red = np.concatenate(tiles).astype(float).T
h -= model['yg']+.14
xy = np.c_[x,z]


def uv(j):
    a,c = p[j+1]-p[j]
    return (((xy-p[j])@np.array([[a,c],[c,-a]]))/np.hypot(a,c)).T


def elevation(surface):
    out = np.full(h.shape,np.nan)
    points = np.asarray(surface['v'])
    for face in surface['t']:
        a,b,c = points[face]
        k = contains_xy(Polygon([a[:2],b[:2],c[:2]]),x,z)
        l,m,r = np.cross(b-a,c-a)
        out[k] = a[2]-((x[k]-a[0])*l+(z[k]-a[1])*m)/r
    return out


# Identical sample for both meshes. Exclude boundary walls and the
# raised stack. Do not mask the valleys or remove geometric outliers.
mask = contains_xy(Polygon(p).buffer(-.2),x,z)&(h>5.85)&(h<9.5)&(np.hypot(x-309.95,z-32.65)>.75)
assert mask.sum()==current['cells']==4072
a,b = abs(elevation(prior)-h),abs(elevation(current)-h)
assert all(abs(np.mean(e[mask])-current[k])<.00051 for e,k in [(a,'before'),(b,'after')])
u,d = uv(1)
for k in [mask,mask&(d<3)&(u<5.4),mask&(u>8.18)&(d>5.6)&(d<10.76)]:
    print('roof',k.sum(),np.round(np.percentile(a[k],[50,95]),3),np.round(np.percentile(b[k],[50,95]),3))
    assert k.sum()>460 and np.percentile(b[k],95)<.45*np.percentile(a[k],95)
body = (u>6.36)&(u<7.45)&(d>5.24)&(d<6.09)&(h>9.51)&(h<10)
vent = (u>6.82)&(u<7.24)&(d>5.46)&(d<5.85)&(h>10)
print('stack',body.sum(),vent.sum(),np.max(h[vent]))
assert body.sum()>35 and vent.sum()>9 and abs(np.max(h[vent])-10.41)<.02
# The upper apertures are visible above the crop in the original RGB
# samples. Compare to the centre pier and returns above and below.
for j,axis in [(1,2.92),(4,2.54)]:
    u,d = uv(j)
    wall = (abs(d)<.4)&(h>5.72)&(h<6.3)
    pier = wall&(abs(u-axis)<.125)
    for centre in (axis-.48,axis+.48):
        glass = wall&(abs(u-centre)<.21)
        print('light',j,centre,glass.sum(),np.median(red[glass]),np.median(red[pier]))
        assert glass.sum()>=4 and np.median(red[glass])<np.median(red[pier])-12

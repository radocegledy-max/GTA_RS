"""Recheck front-wing roof and opening depths in SRF1 pass 47."""

import json
import sys
from pathlib import Path
import numpy as np

source = Path(sys.argv[1]) / '47'
data = Path(__file__).resolve().parents[1] / 'public' / 'data'
b = next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==5045)
a,c = np.array(b['p'])[26]
dx,dz = np.array(b['p'])[27]-[a,c]
length = np.hypot(dx,dz)
with np.load(source/'t_2_-3.npz',allow_pickle=False) as t:
    x,y,z = t['p'].astype(float).T
    r,g,blue = t['rgb'].T
u = ((x-a)*dx+(z-c)*dz)/length
v = ((x-a)*dz-(z-c)*dx)/length
h = y-b['yg']-.14
edge = (u>1)&(u<22)&(v>.8)&(v<1.88)&(h>3.1)&(h<4.2)
shift = np.median(v[edge])
assert edge.sum()>800 and abs(shift-1.55)<.07
print('Composite front datum',round(shift,3),'m')
for U in (2.83,6.78,9,14.58,16.80,20.77):
    s = np.abs(u-U)<.35
    wall = s&(v>1.3)&(v<2)&(h>3.07)&(h<4.18)
    glass = s&(v>1.3)&(v<2.2)&(h>1)&(h<2.86)
    depth = np.median(v[glass])-np.median(v[wall])
    print('Window',U,glass.sum(),'recess',round(depth,3))
    assert glass.sum()>=45 and abs(depth-.26)<.12
    assert np.median(r[glass])<np.median(r[wall])
portal = (u>11.26)&(u<12.36)&(h>.3)&(h<3.12)&(v>1.4)&(v<2.55)
piers = (np.abs(np.abs(u-11.81)-1.29)<.17)&(h>.8)&(h<3.6)&(v>.65)&(v<1.25)
assert portal.sum()>80 and piers.sum()>30
depth = np.median(v[portal])-np.median(v[piers])
print('Portal',portal.sum(),piers.sum(),'recess',round(depth,3))
assert abs(depth-1.10)<.12
pin = (np.hypot(u-11.78,v-6.95)<.2)&(h>8.16)
assert pin.sum()>8 and abs(h[pin].max()-9.67)<.05
for left,right in [(3.1,8.4),(15,20.3)]:
    sel = (u>left)&(u<right)&(v>1.75)&(v<4.07)&(h>4.5)&(h<6.65)
    err = h[sel]-(4.68+(v[sel]-shift)*1.66/2.64)
    crest = (u>left)&(u<right)&(v>3.98)&(v<4.31)&(h>5.9)
    print('Roof',sel.sum(),'P95 error',round(np.percentile(abs(err),95),3))
    assert sel.sum()>450 and np.percentile(abs(err),95)<.23
    assert crest.sum()>36 and abs(np.median(h[crest])-6.34)<.1

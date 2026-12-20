"""Recheck both tracks against the source aerial images.

python3 scripts/school_fields125_check.py /path/to/ortho
GKÚ Bratislava / NLC Ortofotomozaika SR tiles in city coordinates.
The rendered goal heights are estimates, not measured elevations.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

def samples(cycle,x0,z0,L,n,x,z,degrees,d,U,V):
    tile=Path(sys.argv[1])/f'Ortofoto_{cycle}-{x0}-{z0}-{n}.jpg'
    image=np.array(Image.open(tile),dtype=float)
    assert image.shape==(n,n,3)
    c,s=np.cos(np.deg2rad(degrees)),np.sin(np.deg2rad(degrees))
    w=np.arange(128)/128
    def band(offset):
        straight=[np.c_[sign*(2*w-1)*d,sign*(V+offset)*np.ones_like(w)] for sign in [1,-1]]
        bend=[np.c_[sign*(d+(U+offset)*np.sin(w*np.pi)),(V+offset)*np.cos(w*np.pi)] for sign in [1,-1]]
        uv=np.concatenate(straight+bend)
        a,b=((uv@np.array([[c,s],[-s,c]])+[x-x0,z-z0])*n/L-.5).T
        return map_coordinates(image[:,:,0]-image[:,:,1],[b,a],order=1)
    # The clay path is warmer than the grass infield. Keep the four
    # sectors separate so one clear straight cannot mask a missing bend.
    center=band(0)
    count=np.count_nonzero(center.reshape(4,128)>0,axis=1)
    diff=np.median(center)-np.median(band(-5))
    print(cycle,x0,'warm centre samples per sector',count,'median contrast',round(diff,2))
    return count,diff

west=(-1568,-72,160,640,-1496.832,-4.283,44.017,30.385,25.9,25.9)
east=(-146,566,146,584,-73.03,637.25,53.98,37.48,13.41,26.2)
for cycle in ['hres','2cyklus']:
    count,diff=samples(cycle,*west)
    assert min(count)>=125 and count.sum()>500 and diff>35

# At Hostinského the older cycle shows an overgrown oval. It is an
# independent check of track-to-grass contrast, not the current colour.
count,diff=samples('hres',*east)
assert min(count)>=105 and count.sum()>470 and diff>15
_,diff=samples('2cyklus',*east)
assert diff>10

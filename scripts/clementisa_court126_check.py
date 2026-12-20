"""Recheck seams and curves against GKÚ/NLC aerials at Dr. Clementisa.

python3 scripts/clementisa_court126_check.py /path/to/ortho
Local top-left (-1605,-110), 93 m square at 558 pixels.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

def rotation(degrees):
    c,s=np.cos(np.deg2rad(degrees)),np.sin(np.deg2rad(degrees))
    return np.array([[c,s],[-s,c]])

for cycle in ['hres','2cyklus']:
    tile=Path(sys.argv[1])/f'Ortofoto_{cycle}--1605--110-558.jpg'
    image=np.array(Image.open(tile),dtype=float).mean(2)
    assert image.shape==(558,558)
    def sample(points):
        u,v=((points@rotation(43.668)+[54.45,31.84])*6-.5).T
        return map_coordinates(image,[v,u],order=1).T
    seams=[]
    for lines,lo,hi,horizontal in [
        ([-16.76,-13.12,-9.54,-5.90,-2.24,1.40,5.34,8.94,12.56,16.36],-10.1,10.1,False),
        ([12.16,15.68,19.28,22.76,26.36],35.9,47.5,False),
        ([-2.03,2.95],-19.3,19.5,True),([39.34,44.54],8.6,27.2,True)]:
        x,y=np.meshgrid(lines,np.linspace(lo,hi,181))
        def light(delta):
            return sample(np.stack([y,x+delta] if horizontal else [x+delta,y],-1))
        seams.extend(((light(.37)+light(-.37))*.5-light(0)).mean(0))
    print(cycle,len(seams),'panel seam contrasts',np.round(seams,1))
    assert len(seams)==19 and min(seams)>4

    # Along each quarter arc find the dark silhouette inside a profile
    # crossing the board. The older cycle has a larger shadow offset.
    angle=np.arange(1024)*np.pi/512
    n=np.c_[np.cos(angle),np.sin(angle)]
    q=n*6.10+np.sign(n)*[5.44,1.08]
    p=q@rotation(-1.45)+[18.02,41.44]
    t=np.arange(-.8,.82,.025)
    values=sample(p[None]+t[:,None,None]*(n@rotation(-1.45))[None])
    strong=(np.ptp(values,axis=0)>40)&(values.min(0)<140)
    err=abs(t[values.argmin(0)])[strong]
    print(cycle,len(err),'strong profiles, median distance to the four arcs',np.median(err))
    assert len(err)>900
    if cycle=='hres':
        assert np.median(err)<.09 and (err<.3).sum()>820
    else:
        assert np.median(err)<.4

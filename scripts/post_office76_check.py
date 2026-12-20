"""Pošta Jánošíkova 1, check the raised wing in independent SRF1 inputs.

python3 scripts/post_office76_check.py PATH_TO_UNITS
Each file is an unmerged unit with registered world x,y,z in array p.
Pass 43 supplies the datum. Compare 24 and 25 by relative elevations only.
"""
import json
from pathlib import Path
import sys
import numpy as np


def section(path, b):
    dx,dz=.757634,-.65268
    samples=[]
    for f in sorted(path.glob('t_*.npz')):
        with np.load(f, allow_pickle=False) as arrays:
            x,y,z=arrays['p'].astype(float).T
        x+=450.385
        z-=37.473
        u,v=x*dx+z*dz,x*dz-z*dx
        h=y-b['yg']-.14
        keep=(u>-2)&(u<26)&(v>17)&(v<39)&(h>5.1)
        if keep.any():
            samples.append(np.c_[u[keep],v[keep],h[keep]])
    return np.vstack(samples).T


def check(path):
    b=next(v for v in json.loads(Path('public/data/rs-buildings-3d.json').read_text()) if v['i']==2198)
    levels = {}
    for n in (43,25,24):
        u,v,h=section(path/str(n),b)
        # Test the discrepancy at separate raised and lower roof edges.
        # The two parapets estimate the offset. The enclosure at the
        # centre is held out and should move by the same amount.
        edges=[]
        for a,c,d,e in [(1,21,17,19),(1,21,36,39),(4.5,6.1,25,29.8),
                        (6,11.8,23,25),(6,11.8,30.5,32.6)]:
            k=(u>a)&(u<c)&(v>d)&(v<e)&(h>13)
            assert k.sum()>=12
            edges.append(np.percentile(h[k],97.5))
        levels[n]=np.array(edges)
        if n!=43:
            delta=levels[n]-levels[43]
            shift=np.mean(delta[:2])
            print(n,'relative to 43, parapet and enclosure offsets',delta.round(3))
            assert abs(shift-(4.46 if n==24 else -.50))<.14
            assert np.max(abs(delta[2:]-shift))<.18
            if n==24:
                # The same raised surfaces explain the artificial upper
                # layer in this pass. This does not register individual
                # points, establish a city-wide offset or change flags.
                continue
        for side,(a,d,l,r,count) in enumerate([(u,18.45-v,-.38,24.63,21),
                                                (u,v-37.50,-.38,24.63,21),
                                                (v,u-24.63,18.45,37.50,16),
                                                (v,-.38-u,18.45,37.50,16)]):
            if n==25 and side not in (1,3):
                continue
            pitch=(r-l)/count
            relief=(h>10.9)&(h<15.5)&(d>.19)&(d<.46)
            ribs=[]
            for j in range(1,count):
                delta=a-l-j*pitch
                valid=relief&(abs(delta)<.31)
                assert valid.sum()>=5
                ribs.append(np.median(delta[valid]))
            # Check spacing separately from the route-wide shift.
            period=pitch+np.polyfit(np.arange(1,count),ribs,1)[0]
            assert abs(period-1.20)<.029
            assert np.median(np.abs(ribs))<(.22 if n==25 else .17)
            print(n,side,dict(fins=len(ribs),pitch=round(float(period),3)))
            if n==25:
                continue
            for first,last,depth in [(1,5,[.44,.51,.157,.32][side]),(6,15,[.17,.17,.157,.32][side])]:
                index=(a-l)/pitch
                centre=(index>first)&(index<last)&(abs(index%1-.5)<.2)&(abs(d)<.85)
                glass=centre&(h>12.2)&(h<13.52)
                lintel=centre&(h>14.1)&(h<15.1)
                assert glass.sum()>=10 and lintel.sum()>5
                recess=np.median(d[lintel])-np.median(d[glass])
                assert abs(recess-depth)<.08
                print('  ',int(glass.sum()),round(float(recess),3))
        if n!=43:
            continue
        # Wall zero. The same 15 projecting ribs continue across the next
        # row down. In contrast the lowest window row has slim dividers.
        pitch=19.05/16
        shifted=(v-18.45)/pitch
        ribs=(u<-.56)&(u>-.86)
        for k in range(1,16):
            band=ribs&(abs(shifted-k)<.31)
            assert (band&(h>8.85)&(h<10.15)).sum()>=10
            assert (band&(h>5.55)&(h<6.85)).sum()<6
        for lo,hi,depth in [(5.5,6.85,.174),(8.85,10.15,.16)]:
            for k in range(16):
                centre=(h>lo)&(h<hi)&(abs(shifted-k-.5)<.2)&(abs(u+.38)<.45)
                assert centre.sum()>20
                assert abs(np.median(u[centre])+.38-(depth if k%5 else .11))<.085
        # Compare slim vertical traces and wider heads independently.
        for x,z,neck,tip in [(12.56,25.34,19.85,20.19),(13.56,31.27,19.49,19.87)]:
            region=(abs(u-x)<.62)&(abs(v-z)<.55)
            support=region&(h>18.35)&(h<neck)
            head=region&(h>=neck)
            assert support.sum()>=14 and head.sum()>=24
            assert abs(h[head].max()-tip)<.02
            assert np.median(np.hypot(u[support]-x,v[support]-z))<.13
            assert np.ptp(u[head])>.4
            print('Device',int(support.sum()),int(head.sum()),round(float(h[head].max()),2))


if __name__=='__main__':
    check(Path(sys.argv[1]))

"""Check Školská service courtyard against unmerged passes 15 and 26.

Run from repository root with the exported unit directories in order.
The pavement datum comes from the adjacent 4B frontage on both drives.
"""
import json
from pathlib import Path
import sys
import numpy as np
from workwear85_check import points

models={m['i']:m for m in json.loads(Path('public/data/rs-buildings-3d.json').read_text())}
def coords(p,i,xy):
    p=np.asarray(p['p'])
    a,c=p[(i+1)%len(p)]-p[i]
    return ((xy-p[i])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T

garage=models[2790]
shop=models[2788]
assert len(sys.argv)==3
for run,root in zip((15,26),sys.argv[1:]):
    xy,h=points(Path(root),shop['yg']+.14)
    u,v=coords(shop,3,xy)
    street=(u>0)&(u<7.6)&(v>2)&(v<5.4)&(h<1.6)
    assert street.sum()>=25
    shift=np.median(h[street])+.10
    h+=shop['yg']-garage['yg']-shift
    u,v=coords(garage,4,xy)
    in_front=(u>5.5)&(u<16.2)&(h>.3)
    pier=in_front&(v>.8)&(v<1.28)&(h<2.5)&(u>8.14)&(u<9.21)
    reveal=in_front&(v>.14)&(v<.79)&(h<2.67)
    edge=in_front&(v>1.3)&(v<1.94)&(h>3.1)
    print(run,'pavement',street.sum(),shift.round(2),'pier',pier.sum(),np.median(v[pier]),
          'recesses',reveal.sum(),np.median(v[reveal]),'edge',edge.sum(),np.median(h[edge]))
    assert pier.sum()>=11 and abs(np.median(v[pier])-1.04)<.09
    assert reveal.sum()>80 and abs(np.median(v[reveal])-.58)<.07
    assert edge.sum()>=68 and abs(np.median(h[edge])-3.44)<.09
    if run==15:
        k=(u>5)&(u<16)&(v>-5.36)&(v<.52)&(h>3.1)&(h<5.1)
        err=abs(h[k]-3.54-(1.46-v[k])*.98/7.18)
        print('roof',k.sum(),np.median(err))
        assert k.sum()>=36 and np.median(err)<.10

"""Tompu 609/1. Compare individual passes before using the high returns.

Usage: python3 scripts/tompu67_runs.py /tmp/rs63/units
"""
import json
from pathlib import Path
import sys
import numpy as np


source = Path(sys.argv[1])
data = Path(__file__).resolve().parents[1] / 'public/data'
model = next(b for b in json.loads((data/'rs-buildings-3d.json').read_text()) if b['i']==4709)
p = np.asarray(model['p'])


def local(x,z,edge):
    dx,dz = (p[edge+1]-p[edge])/np.linalg.norm(p[edge+1]-p[edge])
    return ((np.c_[x,z]-p[edge])@np.array([[dx,dz],[dz,-dx]])).T


for n in [20,30,31,47]:
    tiles = []
    for key in ['0_-3','0_-4','1_-4']:
        path = source/str(n)/('t_'+key+'.npz')
        if not path.is_file():
            continue
        with np.load(path,allow_pickle=False) as t:
            tiles.append(np.c_[t['p'],t['rgb'][:,0]])
    x,y,z,red = np.concatenate(tiles).astype(float).T
    u,v = local(x,z,1)
    h = y-model['yg']-.14
    if n==47:
        # The pavement is obscured from this side. Compare the mast's
        # extent relative to the crest in this pass alone.
        crest = (abs(u-26.6)<.32)&(v>4.5)&(v<7)&(h>18.35)
        rod = (abs(u-26.55)<.27)&(abs(v-2.95)<.4)&(h>19.83)
        projection = np.percentile(h[rod],99)-np.percentile(h[crest],96)
        assert rod.sum()>8 and abs(projection-2.85)<.3
        print(n,'upper rod above crest',rod.sum(),round(projection,2))
        continue

    yard = (u>18)&(u<33)&(v>-3)&(v<-1)&(h<5)
    pavement = np.median(h[yard])
    h -= pavement
    assert yard.sum()>50 and abs(pavement-{20:-.98,30:-.22,31:.12}[n])<.08
    crest = (abs(u-26.4)<.32)&(v>20)&(v<23.6)&(h>16.68)
    height = np.percentile(h[crest],94)
    assert crest.sum()>7 and abs(height-17.5)<.15
    parapet = (u>22)&(u<30.7)&(abs(v)<.5)&(h>13.8)
    crown = np.percentile(h[parapet],97)
    assert parapet.sum()>20 and abs(crown-15.24)<.26
    rod = (abs(u-26.47)<.24)&(abs(v-4.85)<.4)&(h>17.74)
    assert rod.sum()>5
    print(n,'datum',round(pavement,2),'crest',crest.sum(),round(height,2),
          'parapet',parapet.sum(),round(crown,2),'rod',rod.sum(),round(max(h[rod]),2))
    if n!=30:
        continue
    assert abs(max(h[rod])-20.35)<.14
    for edge,axes in [(3,[1.21,4.03,6.83,9.65,12.41]),(5,[2.15,5.2,8.24]),
                      (7,[1.44,4.24,7.04,9.84,12.64])]:
        a,d = local(x,z,edge)
        centre = np.min(abs(a[:,None]-np.array(axes)),axis=1)<.25
        centre &= abs(d)<.7
        top = 9.96 if edge==5 else 8.48
        low = 6.63 if edge==5 else 6.32
        dark = centre&(h>low+.18)&(h<top-.14)
        sill = centre&(h<low-.1)&(h>low-.32)
        lintel = centre&(h>top+.13)&(h<top+.34)
        assert dark.sum()>250 and sill.sum()>10 and lintel.sum()>10
        assert min(np.median(red[sill]),np.median(red[lintel]))-np.median(red[dark])>38
        print(edge,'upper glazing and masonry',dark.sum(),sill.sum(),lintel.sum())
    for axis in (34.42,38.27):
        top = (abs(u-axis)<1.07)&(abs(v-27)<.68)&(h>12)
        assert top.sum()>75 and abs(np.percentile(h[top],95)-14)<.11

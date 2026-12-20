"""Cross-check Dom kultúry with surrounding pavement in original pass 24.

Run with a local copy of the pass ZIP. Only terrain outside every building
is used to measure the local offset. Does not edit the source or merge the
two copies; the pavement on the other two sides is insufficient.
"""
import math
from pathlib import Path
import sys
import zipfile
import numpy as np
from part_datum import voxels, TILE
import scan_control as sc
import scan_datum as sd


def local(x, z):
    c, s = math.cos(.693), math.sin(.693)
    return (x+165.3)*c - (z-102)*s, (x+165.3)*s + (z-102)*c


def check(path):
    bias = sd.read(sd.DATA/'rs-wall-alignment.json')['registration']['bias']
    ground = sc.controls(path, None)
    u, v = local(*ground[:, :2].T)
    offsets = ground[:, 2]-ground[:, 3]
    front = offsets[(v>31)&(v<46)&(u>-26)&(u<36)]
    flank = offsets[(u< -27)&(u> -43)&(v> -23)&(v<31)]
    assert len(front) >= 100 and len(flank) >= 25
    estimate = np.median(front)
    # Flank withheld from the estimate. The two sides have different slopes.
    assert abs(np.median(flank)-estimate) < .3
    assert np.percentile(abs(flank-estimate),90) < .55
    base = next(b['baseY'] for b in sd.read(sd.DATA/'rs-city-audit.json')['buildings']
                if b['id']==2166)
    parts = []
    with zipfile.ZipFile(path) as archive:
        for name in archive.namelist():
            match = TILE.fullmatch(name)
            if not match:
                continue
            gx,gz = map(int, match.groups())
            if gx not in (-3,-2) or gz not in (0,1):
                continue
            x,y,z,_,_ = voxels(archive.read(name),gx,gz,bias)
            u,v = local(x,z)
            mask = (u>=-15.5)&(u<1.6)&(v>5)&(v<27)&(y-base>14)
            parts.append(y[mask]-base)
    height = np.concatenate(parts)
    assert len(height) > 10000
    print('Pavement cells and median offsets:',len(front), round(estimate,3),
          len(flank),round(np.median(flank),3))
    print('Tower:',len(height),'returns, raw maximum',round(max(height),3),
          'after pavement correction',round(max(height)-estimate,3))
    assert abs((max(height)-estimate)-20.25) < .20


if __name__ == '__main__':
    check(Path(sys.argv[1]))

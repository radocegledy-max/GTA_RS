"""Reproject the 20 rendered roof masts and 38 arms into SRF1.

Run python3 -B scripts/house_aerials61_check.py from the project root.
The original roof is checked separately from the receiver equipment.
The production audit compares returns to structureTop. The comparison
with each tip is hypothetical only. The city review is not modified.
"""
from pathlib import Path
import sys
import json
import subprocess
import numpy as np
import shapely as sh
sys.path.insert(0,str(Path.cwd()/'scripts'))
from bodona import returns
from west_sections55_check import counts


def check(row):
    x,z,base,tip=row['x'],row['z'],row['base'],row['tip']
    roof=row['structure']
    boundary=sh.Polygon(row['p'])
    assert boundary.buffer(-1.6).contains(sh.Point(x,z))
    samples=np.vstack(list(returns(boundary.bounds)))
    radius=np.linalg.norm(samples[:,[0,2]]-[x,z],axis=1)
    nearby=radius<3.5
    xyz=samples[nearby]-[0,base,0]
    dist=radius[nearby]
    mast=(dist<.275)&(xyz[:,1]>roof+.35)&(xyz[:,1]<tip+.20)
    levels=np.unique(xyz[mast,1])
    err=abs(levels-tip).min()
    span=np.ptp(levels)
    gap=np.max(np.diff(levels))
    assert mast.sum()>=18 and err<.19 and span>1.3 and gap<.47, (row['id'],mast.sum(),err,span,gap)
    arm_counts=[]
    for a,c in row['arms']:
        left,right=np.asarray(a),np.asarray(c)
        d=right-left
        length=np.linalg.norm(d)
        axis=d/length
        along=(xyz-left)@axis
        dy=abs(xyz[:,1]-left[1])
        across=abs((xyz-left)@np.array([-axis[2],0,axis[0]]))
        # Count support away from the pole, so a shaft without a
        # corresponding horizontal run cannot explain an antenna arm.
        sel=(dy<.20)&(across<.24)&(dist>.30)&(along>-.18)&(along<length+.18)
        reach=np.ptp(along[sel])/length
        assert sel.sum()>=6 and reach>.65, (row['id'],a,c,sel.sum(),reach)
        arm_counts.append(int(sel.sum()))
    cx,cz=boundary.centroid.coords[0]
    before,after=counts(dict(x=cx,z=cz,p=row['p'],baseY=base),[roof,tip])
    # The upper gate of the existing sampler is five metres over
    # the model. The two tallest tips add a few newly eligible points.
    extra=(samples[:,1]>base+roof+5)&(samples[:,1]<=base+tip+5)
    extra_hits=sh.contains_xy(boundary,samples[extra,0],samples[extra,2]).sum()
    assert after[0]-before[0]==extra_hits, (row['id'],before,after,extra_hits)
    print('%4d mast n=%3d span=%.2f gap=%.2f tipError=%.2f arms=%s structural cells=%d hypothetical tip cells=%d'%
          (row['id'],mast.sum(),span,gap,err,arm_counts,before[1],after[1]),flush=True)
    return int(mast.sum()),sum(arm_counts),before[0],before[1],after[1],int(before[1]>=5>after[1])


if __name__=='__main__':
    out=subprocess.check_output(['node','scripts/house_aerials61_test.mjs','--report'],text=True)
    report=json.loads(out.splitlines()[-1])
    totals=np.sum([check(r) for r in report],axis=0)
    print('Mast hits, arm hits, structural returns, structural cells, hypothetical tip cells, contrast:',*totals)

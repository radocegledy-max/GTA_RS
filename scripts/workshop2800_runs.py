"""Mlynská 2043. Run scripts/workshop2800_runs.py /tmp/rs63/units."""
import json
from pathlib import Path
import sys
import numpy as np

data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==2800)
p=np.asarray(model['p'])
assert {'2800_6','2800_7'}.issubset(json.loads((data/'rs-scan-facades.json').read_text())['photoKeys'])
a,c=p[6]-p[5]
frame=np.array([[a,-c],[c,a]])/np.hypot(a,c)
for run in (16,24):
    rows=[]
    for name in ('t_0_4','t_1_4','t_0_5','t_1_5'):
        path=Path(sys.argv[1])/str(run)/(name+'.npz')
        with np.load(path,allow_pickle=False) as t:
            rows.append(t['p'].astype(float))
    x,h,z=np.concatenate(rows).T
    h-=model['yg']+.14
    u,v=(-(np.c_[x,z]-p[6])@frame).T
    if run==16:
        # Front pitch and parking apron are in one coherent local datum.
        floor=(u>12)&(u<25)&(v>-.7)&(v<.7)&(h<.6)
        assert abs(np.median(h[floor])-.20)<.035
        plane=(u>15)&(u<29)&(v>1.65)&(v<7.65)&(h>4.33)&(h<7)
        soffit=(u>65.35)&(u<68.84)&(v>2)&(v<8.9)&(h>3.52)&(h<3.96)
        assert soffit.sum()>100 and abs(np.median(h[soffit])-3.72)<.03
        print('soffit',soffit.sum())
        for station in [2.35,3.56,4.79,5.86,6.96,8.08]:
            hit=(abs(u-68.84)<.18)&(abs(v-station)<.16)&(h>.3)&(h<3.51)
            print('upright',station,hit.sum(),len(np.unique(h[hit])))
            assert len(np.unique(h[hit]))>=7 and np.ptp(h[hit])>1.7
        end=(abs(u-65.35)<.25)&(v>2)&(v<8.9)&(h>4.4)&(h<6.65)
        assert end.sum()>20 and abs(np.median(u[end])-65.35)<.12
        shift=0
        centre=7.9
    else:
        # The independent opposite face peaks around H=12.3, but the
        # ground at the foot of the wall in the same pass is near H=5.65.
        # Its crest is shifted transversely too. Use only its measured
        # cross-section, never the unregistered absolute height.
        floor=(u>21)&(u<32)&(v>16.15)&(v<16.75)&(h<6.1)&(h>5.1)
        shift=np.median(h[floor])
        print('run 24 local datum',floor.sum(),round(shift,3))
        assert floor.sum()>120 and abs(shift-5.7)<.18
        plane=(u>19)&(u<36)&(v>7.45)&(v<13.5)&(h>9.6)&(h<12.5)
        centre=7
    slope,bias=np.polyfit(v[plane],h[plane]-shift,1)
    crest=slope*centre+bias
    rim=crest-6.62*abs(slope)
    error=np.median(np.abs(h[plane]-shift-slope*v[plane]-bias))
    print(run,'roof samples',plane.sum(),'slope, crest, eave, median residual',
          np.round([slope,crest,rim,error],3))
    assert plane.sum()>2800 and error<.055 and abs(abs(slope)-.328)<.01
    assert abs(crest-6.57)<.15 and abs(rim-4.4)<.15

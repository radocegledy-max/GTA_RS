"""Reproduce the two roof lines from the registered end walls, in metres.

Run from repository root with python3 -B scripts/annex_halls59_check.py.
The independent registry height discrepancy is explicitly reported, not waived.
"""
from pathlib import Path
import sys
import numpy as np
import shapely as sh
sys.path.insert(0,str(Path.cwd()/'scripts'))
from audit_returns import read, DATA
from bodona import returns
from west_sections55_check import counts


def check():
    models={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    audit={b['id']:b for b in read(DATA/'rs-city-audit.json')['buildings']}
    for i,edge,end,h,crest,old,new in [
            (2898,0,9.17,5.47,7.38,3.73,7.38),
            (3851,1,-11.4,6.33,7.62,5.86,9.54)]:
        row=audit[i]
        p=np.asarray(models[i]['p'])
        x,z=row['x'],row['z']
        cloud=np.vstack(list(returns((x-17,z-17,x+17,z+17))))
        near=(abs(cloud[:,0]-x)<17)&(abs(cloud[:,2]-z)<17)
        cloud=cloud[near]
        axis=p[edge+1]-p[edge]
        a,c=axis/np.linalg.norm(axis)
        u,v=((cloud[:,[0,2]]-[x,z])@np.array([[a,c],[c,-a]])).T
        y=cloud[:,1]-row['baseY']
        m=(abs(u-end)<.59)&(abs(v)<6.13)&(y>h-.40)&(y<7.94)
        caps=[(j,y[k].max())for j in np.arange(-6,6,.25)
              if (k:=m&(abs(v-j)<.125)).any()]
        assert len(caps)>=45
        along,levels=np.array(caps).T
        width=np.linalg.norm(p[(edge+2)%4]-p[edge+1])
        slope,ridge=np.polyfit(abs(along),levels,1)
        low=ridge+slope*width/2
        residual=np.median(abs(levels-ridge-slope*abs(along)))
        assert residual<.10 and abs(low-h)<.06 and abs(ridge-crest)<.06
        print(i,len(caps),'profiles, median absolute residual %.3f m, eave %.2f m, ridge %.2f m'%
              (residual,low,ridge))
        if i==3851:
            mask=(abs(u+3.46)<1.25)&(abs(v+4.22)<.72)&(y>6.66)
            top=y[mask].max()
            assert mask.sum()>400 and abs(top-new)<.05
            print('Rooftop unit:',mask.sum(),'returns, measured top %.2f m'%top)
        pair=counts(row,[old,new])
        print('Returns and high cells before / after:',pair)
        assert pair[0][1]>=5 and pair[1][1]<pair[0][1]
        if i==3851:
            # Lifting the roof raises the top+5 m audit cutoff. The newly
            # included points lie at the tree on the orthophoto, not the
            # rooftop unit. Keep this as an open discrepancy.
            interior=sh.contains_xy(sh.Polygon(p).buffer(-.6),cloud[:,0],cloud[:,2])
            mask=interior&(y>new+1.50)&(y<=new+5)
            print('High returns by the crown in the corner:',int(mask.sum()))
            assert mask.sum()>100 and np.all((u[mask]>7.1)&(v[mask]<-4))
            assert pair[1][1]==6
        else:
            assert pair[1][1]==0
        print('Remaining discrepancy against GKÚ: %.2f m'%(new-row['referenceTop']))


if __name__=='__main__':
    check()

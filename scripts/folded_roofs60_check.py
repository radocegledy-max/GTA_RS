"""Cross-check the upper street profiles and rooftop returns against SRF1.

Run from repository root with python3 -B scripts/folded_roofs60_check.py.
The attic is above the earlier facade atlas crop on both houses.
"""
from pathlib import Path
import sys
import numpy as np
sys.path.insert(0,str(Path.cwd()/'scripts'))
from audit_returns import read, DATA
from bodona import returns
from west_sections55_check import counts


def check():
    models={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    audit={b['id']:b for b in read(DATA/'rs-city-audit.json')['buildings']}
    atlas=read(DATA/'rs-scan-facades.json')['facades']
    for i,edge,profile,old,new in [
            (1560,0,[(1.15,4.56),(6.1,4.53),(8.33,6.24),(11.25,4.02)],6.46,9.97),
            (2470,2,[(0,5.14),(3.48,5.14),(4.09,6.62),(6.24,7.56),
                     (8.36,6.68),(8.97,5.08),(12.3,5.07)],6.92,9.07)]:
        row=audit[i]
        p=np.asarray(models[i]['p'])
        x,z=row['x'],row['z']
        assert f'{i}_{edge}' in atlas
        cloud=np.vstack(list(returns((x-17,z-17,x+17,z+17))))
        near=(abs(cloud[:,0]-x)<17)&(abs(cloud[:,2]-z)<17)
        cloud=cloud[near]
        axis=p[edge+1]-p[edge]
        a,c=axis/np.linalg.norm(axis)
        u,v=((cloud[:,[0,2]]-p[edge])@np.array([[a,c],[c,-a]])).T
        y=cloud[:,1]-row['baseY']
        m=(abs(v)<.23)&(y>2.9)&(y<7.8)
        along,levels=np.array(profile).T
        caps=[(j,y[k].max())for j in np.arange(along.min(),along.max(),.4)
              if (k:=m&(abs(u-j)<.23)).any()]
        assert len(caps)>=20
        axis,height=np.array(caps).T
        residual=np.median(abs(height-np.interp(axis,along,levels)))
        assert residual<.22
        print(i,len(caps),'street profiles, median absolute residual %.3f m'%residual)
        if i==1560:
            mast=(abs(u-5.79)<.42)&(abs(v-5.54)<.46)&(y>7.90)&(y<9.80)
            arms=(abs(u-5.93)<1.50)&(abs(v-5.54)<1.60)&(y>9.60)
            assert mast.sum()>=12 and arms.sum()>=65
            print('Mast and aerial',int(mast.sum()),int(arms.sum()))
        else:
            for center in [5.82,6.37]:
                stack=(abs(u-center)<.26)&(abs(v-4.72)<.43)&(y>8.2)
                assert stack.sum()>=16 and abs(y[stack].max()-new)<.13
                print('Flue returns',int(stack.sum()))
        pair=counts(row,[old,new])
        print('Returns and high cells before / after:',pair)
        assert pair[0][1]>=5 and pair[1][1]<5


if __name__=='__main__':
    check()

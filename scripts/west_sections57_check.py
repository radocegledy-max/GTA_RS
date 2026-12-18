"""Measure the Kpt. Šmála roof and cross-check the high surfaces on the west garages.

Run python3 -B scripts/west_sections57_check.py [--dmr /path/to/DMR/cache].
The optional independent ground check reads GKÚ output from dmr52.py.
No files or audit thresholds are changed. All point sets use the same
horizontal registration and game terrain datum as the rendered model.
"""
from pathlib import Path
import sys
import argparse
import numpy as np
sys.path.insert(0,str(Path.cwd()/'scripts'))
from audit_returns import read, DATA
from bodona import returns
from west_sections55_check import counts


def smala(model,audit,cache):
    b=audit[1811]
    p=np.asarray(model[1811]['p'])
    x,z=b['x'],b['z']
    cloud=np.vstack(list(returns((x-13,z-13,x+13,z+13))))
    xy=cloud[:,[0,2]]
    # Nearby ground returns and independent DMR are both roughly
    # .94 m above the local game DEM. Do not copy that bias to the house.
    bias=.94
    y=cloud[:,1]-b['baseY']-bias
    if cache:
        from dmr52 import control
        dmr=control(cache)
        e=dmr(*p.T)-209.08-b['baseY']
        print('DMR minus model ground at the four corners:',e.round(3))
        assert np.median(abs(e-bias))<.13
    dx,dz=(p[3]-p[2])/np.linalg.norm(p[3]-p[2])
    s,d=((xy-p[2])@np.array([[dx,dz],[dz,-dx]])).T
    for u,v,length,slope in [(s,d,11.316,0),(d,s,7.739,-1.40/7.739)]:
        m=(abs(v)<.35)&(y>0)
        t=np.arange(.20,length-.10,.40)
        top=[y[q].max() for a in t if (q:=m&(abs(u-a)<.20)).any()]
        assert len(t)==len(top)
        residual=abs(np.array(top)-(7.40+slope*t))
        print('eave samples',len(t),'fitted slope',round(float(np.polyfit(t,top,1)[0]),3),
              'median absolute error',round(float(np.median(residual)),3))
        assert np.median(residual)<.17
    # Separate raised pitch. Do not extrapolate it to the full length.
    visible=(s>1.4)&(s<3.36)&(d>3.1)&(d<4.4)&(y>7.5)
    err=abs(y[visible]-(8.48+.57*(d[visible]-4.27)))
    print('raised pitch returns',len(err),'median residual',round(float(np.median(err)),3))
    assert len(err)>45 and np.median(err)<.13
    pair=counts(b,[5.83,8.48])
    print('1811 (returns, high cells) original/updated:',pair)
    assert pair[0][1]>=5 and pair[1][1]==0


def west(model):
    # Compare three independent grade bands with three roof surfaces over
    # the same plan. Each strip is estimated separately. No return is
    # removed from the audit. Missing pass IDs preclude re-registering
    # individual surfaces in the combined SRF1 cloud.
    from scipy.optimize import least_squares
    cloud=np.vstack(list(returns((-1549,398,-1472,476))))
    y=cloud[:,1]
    results=[]
    for i in range(1913,1933):
        p=np.asarray(model[i]['p'])
        length=np.linalg.norm(p[2]-p[1])
        a,c=(p[2]-p[1])/length
        u,d=((cloud[:,[0,2]]-p[1])@np.array([[a,c],[c,-a]])).T
        keep=(u>.10)&(u<length-.10)
        ramp=keep&(d<-.95)&(d>-3.2)
        roof=keep&(d>.75)&(d<3.1)
        # Disjoint intervals between the modal grade and eave bands.
        levels=[]
        for bottom,top,lo,hi in [(-2.6,-1.85,.65,1.36),(-1.85,-.90,1.36,2.25),(-.90,.1,2.25,3.4)]:
            driveway=y[ramp&(y>bottom)&(y<top)]
            residual=y-.33*d
            band=roof&(residual>lo)&(residual<hi)
            assert len(driveway)>10 and band.sum()>25,i
            grade=np.median(driveway)
            slope,h=least_squares(lambda p:y[band]-d[band]*p[0]-p[1],
                                  [.33,(hi+lo)/2],loss='cauchy',f_scale=.1).x
            levels.append([grade,h,slope,h-grade])
        results.append(levels)
    q=np.array(results)
    print('west 1913-1932 medians by band: driveway, eave, pitch, eave above driveway')
    print(np.median(q,axis=0).round(3))
    for j in [1,2]:
        delta=q[:,j,:]-q[:,0,:]
        print('band',j,'median road and eave shifts',np.median(delta[:,:2],axis=0).round(3),
              'p90 difference',round(float(np.percentile(abs(delta[:,3]),90)),3))
    assert np.min(np.median(q[:,:,2],axis=0))>.25
    assert np.ptp(np.median(q[:,:,3],axis=0))<.18
    assert np.median(q[:,2,0]-q[:,0,0])>1.5
    assert np.median(q[:,2,1]-q[:,0,1])>1.5


if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--dmr',type=Path)
    opt=args.parse_args()
    models={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    audit={b['id']:b for b in read(DATA/'rs-city-audit.json')['buildings']}
    smala(models,audit,opt.dmr)
    west(models)

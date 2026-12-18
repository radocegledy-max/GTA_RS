"""Reproduce the local correction for garages 947–1023, or test with --check.

The render and return audit use one 31.5 m DEM. This correction affects
only its private copy. Inputs are the registered SRF1 tiles and footprints.
"""
import argparse
import json

import numpy as np
import shapely as sh

from audit_returns import DATA, ROOT, Dem, read
from bodona import returns

TARGET = ROOT / 'src/data/garage-grade.json'


def fit():
    models = read(DATA / 'rs-buildings-3d.json')
    plans = [sh.Polygon(b['p']) for b in models if 947 <= b['i'] <= 1023]
    assert len(plans) == 77
    court = sh.union_all(plans)
    x,y,z = np.vstack(list(returns(court.buffer(10).bounds))).T
    # Across and along the two driveways, relative to the centre of 963.
    dx,dz = x+1485.95,z-409.85
    u,v = .74651327*dx-.66537052*dz,.66537052*dx+.74651327*dz
    lanes = (((u>4.1)&(u<9.0))|((u>23.1)&(u<27.8)))&(v>-16)&(v<48)
    m = lanes&(y>-5)&(y<3)
    x,y,z = x[m],y[m],z[m]
    _,idx,n = np.unique(np.floor(np.c_[x,z]/2),axis=0,return_inverse=True,return_counts=True)
    order = np.lexsort((y,idx.ravel()))
    def pick(q):
        return order[np.cumsum(n)-n+(q*n).astype(int)]
    keep = pick(.40)[(n>=8)&(y[pick(.55)]-y[pick(.15)]<.245)]
    x,y,z = x[keep],y[keep],z[keep]
    # The bilinear basis leaves unsupported nodes unchanged. A robust fit
    # limits the influence of returns from vehicles and raised thresholds.
    nodes = [(i,j) for j in range(76,79) for i in range(16,20)]
    u,v = x/31.5+64,z/31.5+64
    A = np.stack([np.maximum(0,1-abs(u-i))*np.maximum(0,1-abs(v-j)) for i,j in nodes],axis=1)
    A[:,(A>.10).sum(axis=0)<6] = 0
    source = read(DATA/'rimavska-sobota-dem.json')
    dem = Dem(dict(source,center_m=None))
    before = y-dem.height(x,z)-.14
    weights = np.ones(len(x))
    for _ in range(6):
        delta = np.linalg.solve(A.T@(weights[:,None]*A)+np.eye(A.shape[1])*.35,A.T@(weights*before))
        weights = np.minimum(1,.15/(.001+abs(before-A@delta)))
    delta = delta.round(2)
    after = before-A@delta
    print(len(y),'road cells, absolute residual (median, p95):',
          np.percentile(abs(before),[50,95]),'to',np.percentile(abs(after),[50,95]))
    assert len(y)>110 and np.median(abs(after))<.09 and np.percentile(abs(after),95)<.22
    return dict(col=16,row=76,delta=delta.reshape(3,4).tolist())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    patch = fit()
    data = read(TARGET)
    if parser.parse_args().check:
        assert patch==data['court']
    else:
        data['court']=patch
        TARGET.write_text(json.dumps(data,indent=2)+'\n')

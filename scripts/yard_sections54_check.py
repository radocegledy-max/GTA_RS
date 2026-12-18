"""Reproduce the observed parts of the three ancillary roof sections.

Run from repository root with python3 -B scripts/yard_sections54_check.py.
The LiDAR is already merged. A low and a high band can corroborate pitch
but do not identify their originating vehicles or timestamps. Back pitches
behind vegetation and the transition between bands remain estimates.
"""
from pathlib import Path
import sys
import numpy as np
sys.path.insert(0,str(Path.cwd()/'scripts'))
from audit_returns import read, DATA
from bodona import returns

# Registered local frame: origin, unit axis, provisional visible bands.
# Bounds in local u/v metres; seeds are y = du*u + dv*v + y0.
PROFILES={
  5706:([203.452,127.678],(.47362827,-.88072485),[
      ((-4.03,-.92,-3.9,3.9),(.46,-.064,3.865))]),
  5713:([-691.346,-626.775],(.65432017,-.75621764),[
      ((-8.,2.,-3.,1.),(-.018,-.187,5.16)),
      ((3.5,7.9,-2.8,1.5),(-.077,-.174,4.23))]),
  5835:([157.496,532.824],(.89075853,.45447690),[
      ((-2.95,4.,-4.31,-1.45),(0,.78,7.76))])
}


def fit(X,Y,seed,selected):
    coeff=np.asarray(seed)
    for _ in range(5):
        hit=selected&(np.abs(Y-X@coeff)<.18)
        if hit.sum()<40 or np.linalg.matrix_rank(X[hit])<3:
            raise ValueError('Insufficient roof support')
        coeff=np.linalg.lstsq(X[hit],Y[hit],rcond=None)[0]
    return coeff


def main():
    audit={b['id']:b for b in read(DATA/'rs-city-audit.json')['buildings']}
    for i,([x,z],(a,c),bands) in PROFILES.items():
        cloud=np.vstack(list(returns((x-13,z-13,x+13,z+13))))
        cloud=cloud[(abs(cloud[:,0]-x)<13)&(abs(cloud[:,2]-z)<13)]
        u,v=((cloud[:,[0,2]]-[x,z])@np.array([[a,c],[c,-a]])).T
        y=cloud[:,1]-audit[i]['baseY']
        for (u0,u1,v0,v1),seed in bands:
            valid=(u>u0)&(u<u1)&(v>v0)&(v<v1)
            X=np.column_stack((u[valid],v[valid],np.ones(valid.sum())))
            Y=y[valid]
            even=np.floor(X[:,:2]*2).sum(axis=1)%2==0
            coeff=fit(X,Y,seed,np.ones_like(even))
            first=fit(X,Y,seed,even)
            second=fit(X,Y,seed,~even)
            test=np.abs(np.where(even,Y-X@second,Y-X@first))
            agreement=np.percentile(abs(X@(first-second)),95)
            observed=abs(Y-X@coeff)<.18
            error=np.percentile(test[observed],90)
            print(i,coeff.round(4),'support',observed.sum(),'of',len(Y),
                  'p90 on candidate plane',round(error,3),'split p95',round(agreement,3))
            if agreement>.12 or error>.18:raise ValueError(f'Check roof section {i}')


if __name__=='__main__':main()

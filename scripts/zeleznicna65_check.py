"""Verify the Železničná pair without changing the city review.

Run python3 -B scripts/zeleznicna65_check.py from the repository root.
The street survey sees two consecutive party walls west of their BU
joints. Match the openings to those joints. Do not shift parcels, model
origins, or the effective citywide scan registration.
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
sys.path.insert(0,str(Path.cwd()/'scripts'))
from bodona import returns


def cloud(r):
    x,z,dx,dz=r['x'],r['z'],r['dx'],r['dz']
    X,Y,Z=np.vstack(list(returns((x-5,z-20,x+20,z+5)))).T
    return (X-x)*dx+(Z-z)*dz,(Z-z)*dx-(X-x)*dz,Y-r['base']


def check(r):
    u,v,y=cloud(r)
    old=r['id']==4936
    edges=[r['L']] if old else [0,r['L']]
    for edge in edges:
        sel=(v<-.65)&(v>-10.4)&(abs(u-edge+1.4)<.60)&(y>10.9)
        shift=np.median(u[sel]-edge)
        print(r['id'],'joint',round(edge,2),sel.sum(),'median shift',round(shift,3))
        assert sel.sum()>640 and -1.56<shift<-1.13
    # Compare independent recessed returns to the centre of each
    # rendered ground or upper opening. Retain the gate in this check.
    hits=0
    for l,right,b,t in r['cuts']:
        if t<1.3:continue
        middle=(l+right)/2-1.40
        sel=(abs(u-middle)<(right-l)/2+.13)&(v<.04)&(v>-.70)&(y>b+.15)&(y<t-.15)
        assert sel.sum()>14 and abs(np.median(u[sel])-middle)<.32,(r['id'],l,right,sel.sum())
        hits+=sel.sum()
    print(r['id'],'recessed opening returns',hits)
    if not old:return
    # Compare every point in a fixed front strip with the emitted roof
    # triangles, excluding the shifted neighbour at the right joint.
    sel=(u>0)&(u<12.5)&(v<.04)&(v>-3.60)&(y>6.25)&(y<10.5)
    pts=np.column_stack([u[sel],v[sel],np.ones(sel.sum())])
    predicted=np.full(len(pts),np.nan)
    for t in np.array(r['roof']):
        a=np.column_stack([t[:,0],t[:,2],np.ones(3)])
        w=pts@np.linalg.inv(a)
        inside=w.min(axis=1)>-1e-6
        predicted[inside]=w[inside]@t[:,1]
    measured=np.isfinite(predicted)
    err=abs(predicted[measured]-y[sel][measured])
    print('Front slope',len(err),'median/p90',np.quantile(err,[.5,.9]).round(3))
    assert len(err)>1930 and np.median(err)<.11 and np.quantile(err,.90)<.22


if __name__=='__main__':
    out=subprocess.check_output(['node','scripts/zeleznicna65_test.mjs','--report'],text=True)
    for row in json.loads(out.splitlines()[-1]):
        check(row)

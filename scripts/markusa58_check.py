"""Reproduce the surveyed roof profiles at A. Markuša 20, 22 and 5255.

Run python3 -B scripts/markusa58_check.py. This only reads registered tiles.
No high returns are removed, even on narrow wires and mast arrays.
"""
from pathlib import Path
import sys
import numpy as np
sys.path.insert(0,str(Path.cwd()/'scripts'))
from audit_returns import read, DATA
from bodona import returns
from west_sections55_check import counts


def measure(models,audit):
    cloud=np.vstack(list(returns((-276,-1003,-235,-975))))
    for i,edge,peak,prior in [(5094,0,8.80,8.80),(5300,2,10.58,9.10),(5299,1,7.53,7.35)]:
        row=audit[i]
        p=np.asarray(models[i]['p'])
        length=np.linalg.norm(p[edge+1]-p[edge])
        a,c=(p[edge+1]-p[edge])/length
        s,n=((cloud[:,[0,2]]-p[edge])@np.array([[a,-c],[c,a]])).T
        y=cloud[:,1]-row['baseY']
        pair=counts(row,[prior,peak])
        print(i,'(returns, high cells) original/updated:',pair)
        if i==5299:
            side=(abs(n)<.44)&(y<7.9)&(y>4.)
            strips=np.array([(u,y[m].max()) for u in np.arange(0,length,.28)
                             if (m:=side&(abs(s-u)<.14)).any()])
            u,levels=strips.T
            fit=5.13+2.40*np.minimum(u/(length*.48),(length-u)/(length*.52))
            err=abs(levels-fit)
            print('west gable',len(u),'strips, median residual',round(float(np.median(err)),3),
                  'within .23 m',int((err<=.23).sum()))
            assert len(u)>27 and np.median(err)<.15 and np.max(levels)>7.44
            continue
        u,d,h=(4.19,-3.39,14.74)if i==5094 else(1.94,-2.72,19.17)
        mast=(abs(s-u)<.45)&(abs(n-d)<.45)&(y>9.15)
        print('mast',int(mast.sum()),'returns, top',round(float(y[mast].max()),2))
        assert mast.sum()>80 and abs(y[mast].max()-h)<.02
        if i==5300:
            chimney=(s>-.6)&(s<.10)&(abs(n+6.50)<.41)&(y>9.2)
            print('flue at shared wall',int(chimney.sum()),'returns, top',round(float(y[chimney].max()),2))
            assert chimney.sum()>=12 and abs(y[chimney].max()-peak)<.21

        centre=9.39 if i==5300 else 8.71
        strip=(abs(s-centre)<.45)&(abs(n)<3)
        jamb=np.median(n[strip&(y>2.45)&(y<3.35)])
        entry=np.median(n[strip&(y>.25)&(y<1.92)])
        print('entry setback from lintel',round(float(jamb-entry),2))
        assert abs(jamb-entry-(1.47 if i==5300 else 1.50))<.08


if __name__=='__main__':
    models={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    audit={b['id']:b for b in read(DATA/'rs-city-audit.json')['buildings']}
    measure(models,audit)

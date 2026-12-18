"""Reproduce the two-storey roof sections and top features on A. Markuša.

Run python3 -B scripts/markusa_roofs58_check.py. The marks in the facade
atlas fix the front edge and opening layout. Full-height sections use
registered SRF1. All heights are relative to the original game base.
"""
from pathlib import Path
import numpy as np
import sys
sys.path.insert(0,str(Path.cwd()/'scripts'))
from audit_returns import read, DATA
from bodona import returns
from west_sections55_check import counts


def check():
    models={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    audit={b['id']:b for b in read(DATA/'rs-city-audit.json')['buildings']}
    atlas=read(DATA/'rs-scan-facades.json')['facades']
    specs=[
        (5107,2,7.04,7.45,9.69,[(2.15,-8.56,9.69),(5.85,-3.56,9.53),(5.80,-6.98,9.37)]),
        (5112,0,6.16,7.29,9.05,[(2.26,-2.08,8.09),(7.61,-2.34,9.05)]),
        (5116,0,6.16,7.14,8.42,[(2.34,-1.92,8.10),(8.06,-2.36,8.42)])]
    for i,edge,old,h,top,stacks in specs:
        b=audit[i]
        p=np.asarray(models[i]['p'])
        x,z=b['x'],b['z']
        assert f'{i}_{edge}' in atlas
        cloud=np.vstack(list(returns((x-18,z-18,x+18,z+18))))
        length=np.linalg.norm(p[edge+1]-p[edge])
        a,c=(p[edge+1]-p[edge])/length
        s,n=((cloud[:,[0,2]]-p[edge])@np.array([[a,-c],[c,a]])).T
        y=cloud[:,1]-b['baseY']
        pair=counts(b,[old,top])
        print(i,'(returns, high cells) original/updated:',pair)
        def band(u,v,d0,d1,expected):
            wall=(n>d0)&(n<d1)&(y>0)
            caps=[y[m].max() for t in np.arange(u,v,.42) if (m:=wall&(abs(s-t)<.21)).any()]
            err=np.abs(np.array(caps)-expected)
            print('profiles',len(caps),'median',round(float(np.median(caps)),2),
                  'within .2 m',int((err<=.20).sum()),'expected',expected)
            assert len(caps)>=6 and np.median(err)<.20
        band(.5,8.2,-1,.65,h)
        if i==5112:
            band(10.3,13.1,-.60,.65,7.29)
        if i==5116:
            # Exclude an overhead cable which crosses the setback.
            band(9.8,13.2,-2.72,-1.54,5.02)
        for u,v,peak in stacks:
            hit=(abs(s-u)<.51)&(abs(n-v)<.51)&(y>h+.28)
            print('stack',u,v,int(hit.sum()),'returns, top',round(float(y[hit].max()),2))
            assert hit.sum()>=4 and abs(y[hit].max()-peak)<.26
        assert pair[0][1]>=5 and pair[1][1]<5


if __name__=='__main__':
    check()

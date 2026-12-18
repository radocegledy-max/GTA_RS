"""Reproject pass54.zip onto the exterior display windows of the corner.

Run python3 -B scripts/hatvaniho73_check.py PATH_TO_PARTS
No photographs or private interior measurements are exported.
"""
from io import BytesIO
from pathlib import Path
import sys
import zipfile
import numpy as np
import part_datum as pd
import scan_datum as sd


def check(path):
    bias=sd.read(sd.DATA/'rs-wall-alignment.json')['registration']['bias']
    blocks=[]
    a,c=np.cos(.619),np.sin(.619)
    with zipfile.ZipFile(path/'pass54.zip') as archive:
        for i in [-6,-5]:
            payload=archive.read(f't_{i}_-2.npz')
            x,y,z,_,_=pd.voxels(payload,i,-2,bias)
            x+=404.6
            z+=106.7
            # This side has its own local pavement profile. It does not
            # provide any pass-wide correction for the municipal model.
            u=x*a-z*c-.07
            v=x*c+z*a
            h=y+1.035+1.23
            k=(u>1.55)&(u<11.5)&(v>-.35)&(v<.85)&(h>.3)&(h<5)
            with np.load(BytesIO(payload),allow_pickle=False) as data:
                rgb=np.column_stack([data[key][k]/data['cnt'][k] for key in ('sr','sg','sb')])
            blocks.append(np.c_[u[k],v[k],h[k],rgb])
    x,v,h,r,g,b=np.vstack(blocks).T
    pink=(r>1.65*g)&(b>1.4*g)&(r>70)
    sign=pink&(h>3.74)&(h<4.59)
    assert sign.sum()>500 and np.ptp(x[sign])>9
    for u,width in [(4.12,1.65),(7.01,1.96),(9.79,1.96)]:
        near=(abs(x-u)<width*.47)
        base=near&(h>.64)&(h<.97)
        display=near&(h>1.24)&(h<2.82)
        band=near&pink&(h>2.65)&(h<3.36)
        drop=np.median(v[base])-np.median(v[display])
        assert base.sum()>35 and display.sum()>65 and .20<drop<.4
        assert band.sum()>25 and np.ptp(x[band])>width-.55
        assert abs(np.median(h[band])-2.994)<.16
        print(dict(axis=u,points=int(display.sum()+base.sum()),recess=round(float(drop),3),
                   band=int(band.sum())))
    print('Sign',int(sign.sum()),'points')


if __name__=='__main__':
    check(Path(sys.argv[1]))

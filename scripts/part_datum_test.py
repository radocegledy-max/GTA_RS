"""Run from GTA_RS root via python3 -B scripts/part_datum_test.py."""
from io import BytesIO
from pathlib import Path
import tempfile
import zipfile

import numpy as np
import shapely as sh
from part_datum import voxels, stream, accumulate, diagnose_run
from build_scan_surfels import pack_voxel_key


def test_voxels():
    i=np.array([0,5,21]); j=np.array([450,461,480]); k=np.array([2,10,26])
    key=pack_voxel_key(i,j,k)
    def packed(keys):
        data=BytesIO()
        np.savez(data,vk=keys,cnt=np.array([5,1,6],'<u4'),
                 sr=np.array([450,71,520],'<u8'),sg=np.array([492,71,491],'<u8'),
                 sb=np.array([410,71,499],'<u8'))
        return data.getvalue()
    x,y,z,green,count=voxels(packed(key),-20,1,[-.428,-.236])
    assert count==12 and green.tolist()==[True,False,False]
    np.testing.assert_allclose(x,(i+.5)*.22-1600+.428)
    np.testing.assert_allclose(y,(j+.5)*.22-100)
    np.testing.assert_allclose(z,(k+.5)*.22+80+.236)
    for malformed in (key[::-1],key*0,key | np.uint64(1<<63)):
        try:voxels(packed(malformed),-20,1,[0,0])
        except ValueError:pass
        else:raise AssertionError('Expected invalid keys')
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/'checkpoint.zip'
        with zipfile.ZipFile(path,'w') as archive:
            archive.writestr('w_17_1.npz',b'no voxel observations')
            archive.writestr('t_-20_1.npz',packed(key))
        assert len(list(stream(path,[0,0])))==1
    plans=[sh.box(-1600,79,-1598,83),sh.box(-1570,119,-1566,129)]
    stats={}
    accumulate(x,y,z,green,plans,sh.STRtree(plans),stats)
    assert stats=={0:dict(near=3,inside=2,edge=2)},stats


def test_controls():
    x,z=np.mgrid[-200:200:1.25,-200:200:5.]
    p=x.ravel();q=z.ravel()
    ground=.001*p
    a=np.column_stack((p,q,ground+1.34,ground,ground,np.full(len(p),12),np.ones(len(p))))
    side=a.copy()
    side[:,1]+=2.5
    side[:,6]=3.
    a=np.vstack([a,side])
    s=diagnose_run(a)
    assert s['assessment']=='near_constant_bias' and s['medianBias']==1.34
    assert s['flatHoldoutP90']==0 and s['planeHoldoutP90']==0
    assert diagnose_run(a[:8])['assessment']=='sparse'
    assert diagnose_run(a[a[:,1]<-190])['assessment']=='narrow'
    a[:,2]+=.0048*a[:,0]-.0051*a[:,1]
    a[::401,2]+=1.4
    s=diagnose_run(a)
    assert s['assessment']=='varying_bias' and s['flatHoldoutP90']>.8,s
    assert s['planeHoldoutP90']<.01 and s['sidePlaneP90']<.01
    assert abs(s['eastMPer100m']-.48)<.01 and abs(s['southMPer100m']+.51)<.01
    b=a.copy()
    b[:,2]+=2.
    s=diagnose_run(np.vstack([a,b]))
    assert s['assessment']=='sparse' and s['layeredCells']==len(a)
    a[a[:,6]>1.9,2]+=2.
    assert diagnose_run(a)['assessment']=='unresolved'


if __name__=='__main__':
    test_voxels()
    test_controls()
    print('Passed voxel coordinates, invalid keys, footprint support, control splits, tilt and layer vetoes.')

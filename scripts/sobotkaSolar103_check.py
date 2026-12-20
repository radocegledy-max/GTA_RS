"""Reproject the emitted cells into GKÚ/NLC Ortofoto_hres/MapServer/export JPGs.

Pass the directory of ortho-X-Z-size.jpg exports on the local game grid.
Each tie is (column, row, BU vertex index). tile gives X, Z and pixel side,
12 px/m. EPSG:3857 bbox is the enclosing square of the projected local tile,
as for scripts/roofs_ortho.py. No aerial images are redistributed.
"""
import json
from pathlib import Path
import subprocess
import sys

script=Path(__file__).with_name('sobotkaSolar103_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
if len(sys.argv)<2:
    print('Local (x,z) and pixel side for each required tile:')
    for t in sorted({tuple(m['site']['tile']) for m in models}):
        print(*t)
    sys.exit('Pass the directory of local GKÚ/NLC exports.')
from PIL import Image
import numpy as np
from shapely.geometry import Polygon

for m in models:
    source=m['site']
    x,z,l=source['tile']
    p=np.asarray(m['p'])
    roof=Polygon(p)
    raw=np.array(Image.open(Path(sys.argv[1])/f'ortho-{x}-{z}-{l}.jpg'))
    assert raw.shape==(l,l,3)
    tie=np.asarray(source['ties'])
    u=tie[:,:2]
    w=p[tie[:,2]]
    # Invert the roof ties in the mesh, independent of the traced rectangles.
    mat=12*np.eye(2) if len(tie)==1 else np.linalg.solve(w[1:]-w[0],u[1:]-u[0])
    def sample(A,B,C):
        f=np.linspace(.18,.82,8)
        return np.median(raw[tuple(np.rint(A+B*f[:,None,None]+C*f[:,None]).astype(int)[:,:,::-1].transpose(2,0,1))],axis=(0,1))
    cells=[]
    contrasts=[]
    margins=[]
    for face in m['faces']:
        poly=Polygon(face)
        margins.append(poly.distance(roof.boundary))
        assert roof.contains(poly) and poly.distance(roof.boundary)>.2
        assert all(poly.intersection(q).area<1e-8 for q in cells)
        cells.append(poly)
        a,b,c,d=(np.asarray(face)-w[0])@mat+u[0]
        du,dv=b-a,d-a
        color=sample(a,du,dv)
        # Compare with adjacent light/silver edges, or both dark edges of
        # the narrow white strips. The number of electrical units is unknown.
        profiles=[]
        for q,r in [(du,dv),(dv,du)]:
            v=q/np.linalg.norm(q)
            for x1 in [a-2*v,a+q]:
                profiles.append(sample(x1,2*v,r))
        sign=1 if source.get('kind')=='light' else -1
        contrasts.append(max(sign*np.mean(color-k) for k in profiles))
    print(m['id'],len(cells),'rectangles, min clearance',round(min(margins),3),
          'm, luminance delta (min, median)',np.round([min(contrasts),np.median(contrasts)],1))
    assert min(contrasts)>8 and np.median(contrasts)>45

"""Reproject the rendered eaves on C 313/4 and the surviving SRF1 roof patch.

Optionally pass the 432x432 GKÚ/NLC HRES tile covering (-1110,373) to
(-1074,409) in local coordinates. No source imagery goes in the app.
"""
from pathlib import Path
import json
import subprocess
import sys

from house_evidence72 import DATA, np, read, roof_height, sh, sources

model = json.loads(subprocess.check_output(
    ['node', 'scripts/roof4509_test.mjs', '--report']))
tris = np.asarray(model['roof'])
polys = [sh.Polygon(t[:, [0,2]]) for t in tris]
wall = sh.Polygon(model['p'])
sheet = sh.union_all(polys)
assert sheet.is_valid and sheet.geom_type == "Polygon" and not sheet.interiors
assert sum(p.area for p in polys) - sheet.area < .0001
assert sheet.contains(wall.buffer(.09))
assert abs(sheet.area - 31822/144) < .001
rows = read(DATA/'rs-city-audit.json')['buildings']
row = next(r for r in rows if r['id']==1109)
assert sh.Polygon(row['p']).equals(wall)
for b in rows:
    if b['id'] != 1109 and abs(b['x']-row['x']) < 100 and abs(b['z']-row['z']) < 100:
        assert not sheet.intersects(sh.Polygon(b['p'], b.get('ho'))), b['id']
q, = sources([row])
q = q[sh.contains_xy(wall,q[:,0],q[:,2])]
assert len(q)==51
predicted = roof_height(q, tris)
error = np.abs(q[:,1]-predicted)
previous = np.abs(q[:,1]-(model['base']+2.98))
print('Ground, roof area',wall.area,sheet.area)
print('51 samples, median before/after, within 30 cm, >80 cm',
      np.median(previous),np.median(error),sum(error < .30),sum(error > .80))
assert np.isfinite(error).all() and np.median(error)<.22 and sum(error<.30)>=35
assert np.median(previous)>2 and sum(error>.80)>=4
# A local supporting patch is insufficient to validate the complete roof.
assert sh.MultiPoint(q[:,[0,2]]).convex_hull.area<.04*sheet.area
if len(sys.argv)>1:
    import cv2
    im = cv2.imread(str(Path(sys.argv[1])),cv2.IMREAD_GRAYSCALE)
    assert im.shape == (432,432)
    lines = cv2.createLineSegmentDetector(1).detect(im)[0].reshape(-1,4)
    d = lines[:,2:]-lines[:,:2]
    selected = np.linalg.norm(d,axis=1)>18
    lines = lines[selected]
    edges = [sh.LineString([l[:2],l[2:]]) for l in lines]
    for a,b in [((158,98),(321,277)),((53,194),(158,98)),((140,325),(257,330)),
                ((258,277),(321,277)),((199,277),(226,248)),((111,258),(145,227))]:
        test = sh.LineString([a,b])
        gap = min(max(test.distance(sh.Point(p)) for p in edge.coords) for edge in edges)
        print(a,b,'best HRES segment max gap px',round(gap,2))
        assert gap < 4

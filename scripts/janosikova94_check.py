"""Check the five rendered steel panels against six atlas patches and SRF1."""
import json
from pathlib import Path
import subprocess
from PIL import Image
from house_evidence72 import np, sources, read, DATA

ROOT = Path(__file__).resolve().parents[1]
report = subprocess.check_output(['node', 'scripts/janosikova94_test.mjs'],
                                 text=True, cwd=ROOT)
gates = json.loads(report.splitlines()[-1])['gates']
chain = [(2208, 0), (2215, 1), (2210, 2), (2205, 2), (2213, 2), (2211, 2)]
plans = {b['i']: b for b in read(DATA/'rs-buildings-3d.json')}
p = np.array([plans[i]['p'][j] for i,j in chain]+[plans[2211]['p'][3]])
dx,dz = (p[-1]-p[0])/np.linalg.norm(p[-1]-p[0])
along = np.array([dx,dz])
cuts=(p-p[0])@along
# Compute the registered cloud only once to avoid double-counting shared points.
pts = sources([{'p': [*p, *[plans[i]['p'][(j+2)%4] for i,j in reversed(chain)]]}])[0]
u,v = ((pts[:,[0,2]]-p[0])@np.array([[dx,-dz],[dz,dx]])).T
h = pts[:,1]+3.50-u*.017  # grade between the two surveyed thresholds
atlas = read(DATA/'rs-scan-facades.json')
atlas_img = Image.open(ROOT/'public/textures/scan-atlases'/atlas['atlases'][27])
W,H = atlas_img.size
traces = []
for k,(i,j) in enumerate(chain):
    key = f'{i}_{j}'
    page,l,s,r,t = atlas['facades'][key]
    assert page == 27
    frame = np.array(atlas_img.crop((round(W*l),round(H*(1-t)),round(W*r),round(H*(1-s)))))
    # Sample the bottom panels, clear of the pavement and the transoms.
    sample = np.median(frame[37:49],axis=0)
    x = cuts[k]+(np.arange(len(sample))+.5)/len(sample)*(cuts[k+1]-cuts[k])
    traces.append(np.c_[x,sample])
a = np.vstack(traces)
for g in gates:
    l,r = g['l'],g['r']
    keep=(abs(v)<.15)&(u>l)&(u<r)&(h>.25)&(h<1.08)
    rgb=np.median(pts[keep,3:],0)
    photo=a[(a[:,0]>l+.14)&(a[:,0]<r-.14),1:]
    print(round(l,2),round(r,2),keep.sum(),'SRF1',rgb,'atlas',np.median(photo,0))
    assert keep.sum()>=10 and np.max(abs(rgb-g['rgb']))<5
    assert np.max(abs(np.median(photo,0)-g['rgb']))<19
    assert abs(np.median(v[keep]))<.06

"""Two orthographic height projections of the actual SRF1 returns and game
roofs. Only for flagged buildings. No point classification, datum changes
or automatic clearance of findings. Run after city_audit.py.
"""
from pathlib import Path
import json
import base64
import subprocess
import numpy as np
from audit_returns import DATA, ROOT, audit, read

WIDTH, HEIGHT = 192, 104
OUT = DATA/'rs-street-profiles.json'


def envelope(triangles, axis, low, high, base):
    # At each column take the highest surface of the model along the
    # whole line of sight. A linear triangle reaches its peak at an edge.
    coords = triangles[:,:,[0,2]] @ axis
    x = (coords-low)*(WIDTH/(high-low))
    y = triangles[:,:,1]-base
    # Survey bases can sit above a cleared pad. Keep actual signed heights
    # separate from columns where the projected model has no surface.
    top = np.full(WIDTH, -np.inf)
    for k in range(3):
        a,b = x[:,k],x[:,k-1]
        l,r = np.minimum(a,b),np.maximum(a,b)
        left = np.clip(np.ceil(l-.5),0,WIDTH).astype(int)
        right = np.clip(np.floor(r-.5)+1,0,WIDTH).astype(int)
        count = np.maximum(0,right-left)
        count[r-l<1e-8] = 0
        # Work in blocks: a long civic wing can contain 60k triangles.
        for start in range(0,len(count),4096):
            n = count[start:start+4096]
            i = np.repeat(np.arange(start,start+len(n)),n)
            col = np.arange(len(i))+left[i]-np.repeat(np.cumsum(n)-n,n)
            t = (col+.5-a[i])/(b[i]-a[i])
            np.maximum.at(top,col,y[i,k]+(y[i,k-1]-y[i,k])*t)
    return top


def projection(plan, samples, triangles, axis, b):
    low,high = np.min(plan@axis),np.max(plan@axis)
    roof = envelope(triangles,axis,low,high,b['baseY'])
    limit = b.get('structureTop',b['top'])+5
    scale = max(limit,roof.max(),b['referenceTop'] or 0)+.25
    present = np.isfinite(roof)
    bottom = min(-.5,samples[:,1].min()-.05,roof[present].min()-.05)
    def row(y):
        return np.clip(((y-bottom)*HEIGHT/(scale-bottom)).astype(int),0,HEIGHT-1)
    column = np.clip(((samples[:,[0,2]]@axis-low)*WIDTH/(high-low)).astype(int),0,WIDTH-1)
    pixel = np.zeros((HEIGHT,WIDTH),dtype=np.uint8)
    pixel[row(samples[:,1]),column] = 1
    mask = np.packbits(pixel,bitorder='little')
    bins = np.zeros(WIDTH, dtype=np.uint8)
    bins[present] = row(roof[present])+1
    assert np.any(bins) and np.any(mask), b['id']
    return [round(high-low,2),round(bottom,3),round(scale,3),
            base64.b64encode(bins.tobytes()+mask.tobytes()).decode()]


def main():
    rows = [r for r in read(DATA/'rs-city-audit.json')['buildings']
            if r['status']=='review' and r['count'] and r['top'] is not None]
    points = [[] for _ in rows]
    def collect(j,x,y,z):
        points[j].append(np.column_stack((x,y-rows[j]['baseY'],z)))
    evidence = audit(rows,collect)
    result = {}
    for start in range(0,len(rows),32):
        group = rows[start:start+32]
        raw = subprocess.check_output(['node','scripts/airborne_mesh.mjs'],cwd=ROOT,
            input=json.dumps([dict(id=r['id'],baseY=r['baseY'],minimumHeight=min(0,r['top']-.50)) for r in group]).encode())
        mesh = np.frombuffer(raw,'<f8').reshape(-1,10)
        for j,b in enumerate(group,start):
            key = str(b['id'])
            assert evidence[key]==dict(count=b['count'],highCells=b['highCells']), key
            plan = np.asarray(b['p'])
            edges = np.roll(plan,-1,axis=0)-plan
            axis = edges[np.argmax(np.linalg.norm(edges,axis=1))]
            axis /= np.linalg.norm(axis)
            pts = np.concatenate(points[j])
            tri = mesh[mesh[:,0]==b['id'],1:].reshape(-1,3,3)
            assert len(pts)==b['count'] and len(tri), key
            result[key] = [b['count'],b['top'],b['highCells'],
                *[projection(plan,pts,tri,d,b) for d in (axis,np.array([-axis[1],axis[0]]))]]
        print('Profiles',len(result),'/',len(rows),flush=True)
    OUT.write_text(json.dumps(result,separators=(',',':'))+'\n')


if __name__=='__main__':
    main()

"""Estimate eaves above game street level, never treat a scanned ridge as a wall.

python3 -B scripts/eave_survey.py [--write] [--inspect 2972 3644]
Requires NumPy. Uses the user's SRF1 tiles, manually reviewed photo exclusions
and the project's one-to-one measured ZBGIS peak links. Source for peaks:
Geodetický a kartografický ústav Bratislava, ZBGIS Buildings, CC BY 4.0.
https://data.gov.sk/set/data/gmd/4d6b8451-7fb1-4783-98d7-da2eecf97244
Estimates are for rendering. Peak-derived eaves assume the game's roof shape.
"""
from collections import defaultdict, Counter
import argparse
import gzip
import json
import math
from pathlib import Path
import struct
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'public/data'
TILES = ROOT / 'public/scan-tiles'
OUT = ROOT / 'src/data/eave-survey.json'


def samples_by_wall(rows):
    # Map facade segments into all intersecting tiles. Work on one tile at
    # a time and retain only narrow cross sections, including the overhang.
    grid = defaultdict(list)
    for b in rows:
        pts = b['p']
        for k, ((x,z),(a,c)) in enumerate(zip(pts,pts[1:]+pts[:1])):
            length = math.hypot(a-x,c-z)
            if b['f'][k]&1 or length<3.6:
                continue
            l,r = min(x,a)-1.9,max(x,a)+1.9
            lo,hi = min(z,c)-1.9,max(z,c)+1.9
            for i in range(math.floor(l/80),math.floor(r/80)+1):
                for j in range(math.floor(lo/80),math.floor(hi/80)+1):
                    grid[i,j].append((b['i'],k,x,z,(a-x)/length,(c-z)/length,
                                      length,l,r,lo,hi,b['yg']+.14))
    index = json.loads((TILES/'index.json').read_text())
    scanned = 0
    data = defaultdict(list)
    for tile in index['tiles']:
        buf = gzip.decompress((TILES/tile['file']).read_bytes())
        magic,n,*box = struct.unpack_from('<4sI7f',buf)
        assert magic == b'SRF1' and n == tile['n']
        scanned += n
        nearby = grid[tile['gx'],tile['gz']]
        if not nearby:
            continue
        deltas = np.frombuffer(buf,'<u2',3*n,36).reshape(3,n)
        x,y,z = [lo+np.cumsum(d,dtype=np.uint16).astype('f')*(span/65535)
                 for d,lo,span in zip(deltas,box[:3],box[3:6])]
        order = np.argsort(x)
        x,y,z = x[order],y[order],z[order]
        for bid,k,x0,z0,tx,tz,length,l,r,lo,hi,base in nearby:
            a,c = np.searchsorted(x,[l,r])
            use = (z[a:c]>lo)&(z[a:c]<hi)
            if not use.any():
                continue
            dx,dz = x[a:c][use]-x0,z[a:c][use]-z0
            u,d = dx*tx+dz*tz,dz*tx-dx*tz
            h = y[a:c][use]-base
            keep = (u>.25)&(u<length-.25)&(abs(d)<1.9)&(h>.3)&(h<55)
            if keep.any():
                data[bid,k].append(np.array([u[keep],d[keep],h[keep]]))
    assert scanned==index['totalSurfels']
    print('SRF1',len(index['tiles']),'tiles',scanned,'returns',len(data),'sections',flush=True)
    return data


def profile(arrays, length):
    """Trace the vertical wall only while its depth remains coherent."""
    if sum(a.shape[1] for a in arrays)<115:
        return
    u,d,h = np.hstack(arrays)
    # Estimate the wall offset below roof level. Two iterations of a clipped
    # affine fit remove small orientation errors between OSM and the scan.
    low = (h>.65)&(h<4.2)&(abs(d)<1.35)
    if low.sum()<65:
        return
    bins = np.linspace(-1.35,1.35,55)
    hist = np.histogram(d[low],bins)[0]
    offset = bins[np.argmax(np.convolve(hist,np.ones(6),'valid'))]+.15
    residual = d-offset
    for limit in (.32,.21):
        subset = low&(abs(residual)<limit)
        if subset.sum()<60:
            return
        xx = u[subset]
        dd = d[subset]
        du = xx-xx.mean()
        slope = (du@dd)/max(float(du@du),.001)
        if abs(slope)>.19:
            return
        residual = d-(dd.mean()+slope*(u-xx.mean()))
    # Build a depth profile across each 22 cm height band. Count independent
    # horizontal cells, so an isolated post cannot dominate an entire edge.
    cols = max(4,math.ceil(length/.85))
    step = .22
    levels = int(np.ceil(h.max()/step))+7
    col = np.clip((u*cols/length).astype(int),0,cols-1)
    layer = (h/step).astype(int)
    cell = layer*cols+col
    def support(mask):
        return np.bincount(cell[mask],minlength=levels*cols).reshape(levels,cols)>0
    wall = support(abs(residual)<.21)
    out = support((residual>=.21)&(residual<1.0))
    inner = support((residual<=-.21)&(residual>-1.1))
    # Smooth over one neighbouring height band for sparse outer tiles.
    broad = wall | np.roll(wall,1,axis=0)
    reliable = broad[4:13].sum(0)>=4
    if reliable.sum()<max(4,cols*.43):
        return
    strength = broad[:,reliable].mean(1)
    soffit = out[:,reliable].mean(1)
    roof = inner[:,reliable].mean(1)
    normal = np.median(strength[5:12])
    if normal<.60:
        return
    # An eave is a boundary. Require broad vertical support immediately
    # below it, followed by loss of the plane or a strong soffit and the
    # start of an inward roof slope. Ignore chimneys and foliage above.
    best = None
    for t in range(11,levels-5):
        if strength[t]<.48*normal or strength[t-4:t+1].mean()<.63*normal:
            continue
        if (strength[4:t+1]>.40*normal).mean()<.77:
            continue
        upper = strength[t+2:t+6].mean()
        ledge = soffit[t-1:t+2].max()
        retreat = roof[t+1:t+5].max()
        if upper>.36*normal and not (ledge>.68 and retreat>.48 and upper<.65*normal):
            continue
        if strength[t+3:].max()>.74 and upper>.12:
            continue
        score = strength[t-3:t+1].mean()-upper+.45*ledge+.15*retreat
        if best is None or score>best[0]:
            best=(score,t,ledge,retreat)
    if best is None:
        return
    score,t,ledge,retreat=best
    # A pitch may cross the wall plane twice. Work backwards to the first
    # depth jump at the projecting soffit; the second crossing is roof.
    if ledge>=.7 and retreat>=.5:
        for j in range(max(11,t-6),t):
            if (soffit[j:j+2].mean()>=.70 and soffit[j-3:j].mean()<.35
                    and strength[j-4:j].mean()>.75*normal
                    and roof[j+1:t+5].max()>=.55):
                t=j
                break
    # Use the narrow band around the last supported wall row. Reject a
    # retreating roof by requiring the point to stay on the original plane.
    limit=(t+.25)*step
    keep = reliable[col] & (abs(residual)<.21) & (h>limit-.64) & (h<limit+.20)
    if keep.sum()<12:
        return
    tops=np.zeros(cols)
    np.maximum.at(tops,col[keep],h[keep])
    heights=tops[tops>0]
    if len(heights)<max(4,cols*.40):
        return
    result = float(np.median(heights))
    aligned = int(np.count_nonzero(abs(heights-result)<.30))
    if aligned<max(4,.4*cols,.72*len(heights)):
        return
    return result,aligned,aligned/cols,float(score),float(ledge),float(retreat)


def rise(b):
    # Exact same model ridge as buildings3d.js.
    rf=b['rf']
    if rf['m']=='mansard' and rf.get('k'):
        return min(2.4,max(1.05,(rf.get('d') or 1.2)*1.18))
    if rf['m']=='hip':
        pts=rf.get('e') or b['p']
        a,c=max(zip(pts,pts[1:]+pts[:1]),key=lambda pair:math.dist(*pair))
        length=math.dist(a,c)
        dx,dz=(c[0]-a[0])/length,(c[1]-a[1])/length
        def span(u,v):
            values=[x*u+z*v for x,z in pts]
            return max(values)-min(values)
        return min(3.2,max(1.45,min(span(dx,dz),span(-dz,dx))*.24))
    return .42


def estimate(b,rows,bu,debug):
    pitched=b['rf']['m'] in ('hip','mansard')
    drop=rise(b)
    peak=None
    if bu and bu['iou']>=.75 and 0<=b['yg']-b['y0']<=1.6:
        peak=bu['h']-max(0,b['yg']-b['y0'])-drop
    readings=[]
    for k,p in enumerate(b['p']):
        parts=rows.get((b['i'],k))
        if not parts:
            continue
        m=profile(parts,math.dist(p,b['p'][(k+1)%len(b['p'])]))
        if m:
            readings.append(m)
    if debug:
        print(b['i'],'existing',b['h'],'rise',round(drop,2),'peak-derived',peak,
              'wall profiles',[[round(x,2) for x in m] for m in readings])
    if readings:
        strongest=max(readings,key=lambda m:m[1]*m[2]*m[3])
        agree=[m for m in readings if abs(m[0]-strongest[0])<=.6]
        dispute=[m for m in readings if abs(m[0]-strongest[0])>1.0 and m[1]>=.7*strongest[1]]
        h=float(np.median([m[0] for m in agree]))
        _,n,frac,score,ledge,retreat=strongest
        good = len(agree)>=2 or (n>=7 and frac>=.65 and score>.85 and (ledge>.45 or retreat>.55))
        if peak is not None and abs(h-peak)<.85 and n>=6:
            good=True
        if dispute or (peak is not None and abs(h-peak)>1.35):
            good=False
        # Commercial parapets and historic cornices may trace a low shop
        # awning instead of the true roof, so require close agreement.
        if b['c']!='house' and (not .84*b['h']<=h<=1.17*b['h'] or (peak is None and len(agree)<2)):
            good=False
        if b['h']>=10 and h<b['h']*.84:
            good=False
        if good and max(2.5,b['h']*.38)<=h<=min(52,b['h']*1.65):
            return {'h':round(h,2),'source':'wall'}
    # Fall back to the official peak less the *modelled* rise on pitched
    # residential buildings only. Never force a one-storey height on towers.
    if peak is not None and b['c']=='house' and pitched and bu['use'] in ('individualResidence','residential'):
        if max(2.65,b['h']*.38)<=peak<=min(15,b['h']*1.6) and (b['h']<10 or peak>=b['h']*.84):
            return {'h':round(peak,2),'source':'peak'}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--inspect',nargs='*',type=int,default=[2972,3644])
    parser.add_argument('--write',action='store_true')
    args=parser.parse_args()
    buildings=json.loads((DATA/'rs-buildings-3d.json').read_text())
    bu=json.loads((DATA/'rs-bu.json').read_text())
    photo=json.loads((ROOT/'src/data/rs-photo-eaves.json').read_text())
    rows=[b for b in buildings if b['c'] not in ('garage','canopy') and
          b['i']!=2795 and not b.get('zbgis') and str(b['i']) not in photo]
    samples=samples_by_wall(rows)
    out={}
    stats=Counter()
    for b in rows:
        i=b['i']
        result=estimate(b,samples,bu.get(str(i)),i in args.inspect)
        if result:
            out[i]=result
            stats[b['c'],result['source']]+=1
        if i in args.inspect:
            print('adopt',result)
    print(stats)
    if args.write:
        OUT.write_text(json.dumps(out,separators=(',',':'),sort_keys=True,allow_nan=False)+'\n')


if __name__=='__main__':
    main()

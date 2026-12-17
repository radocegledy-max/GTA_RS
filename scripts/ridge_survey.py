"""Estimate absolute ridge height above yStreet for well-supported pitched houses.

python3 -B scripts/ridge_survey.py [--write]
Run after wall alignment and eave calibration. Uses registered local SRF1
points only for ridge estimates. ZBGIS peak links are outlier checks, not
replacement geometry. Geodetický a kartografický ústav Bratislava, ZBGIS
INSPIRE Buildings, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
"""
from collections import defaultdict, Counter
from pathlib import Path
import argparse
import gzip
import json
import struct
import numpy as np
from shapely import contains_xy, STRtree
from shapely.geometry import Polygon, box
import cv2 as cv

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT/'public/data'
TILES = ROOT/'public/scan-tiles'
SOURCE = ROOT/'src/data'
cv.setNumThreads(1)


def collect(models):
    polygons=[Polygon(b['p'],b.get('ho',[])).buffer(0) for b in models]
    tree=STRtree(polygons)
    bias=json.loads((DATA/'rs-wall-alignment.json').read_text())['registration']['bias']
    hits=defaultdict(list)
    index=json.loads((TILES/'index.json').read_text())
    for tile in index['tiles']:
        cx,cz=tile['cx']-bias[0],tile['cz']-bias[1]
        ids=tree.query(box(cx-40.01,cz-40.01,cx+40.01,cz+40.01))
        if not len(ids):
            continue
        buf=gzip.decompress((TILES/tile['file']).read_bytes())
        magic,n,*bounds=struct.unpack_from('<4sI7f',buf)
        assert magic==b'SRF1' and n==tile['n']
        deltas=np.frombuffer(buf,'<u2',3*n,36).reshape(3,n)
        x,y,z=[lo+np.cumsum(delta,dtype=np.uint16).astype('f')*(span/65535)
               for delta,lo,span in zip(deltas,bounds[:3],bounds[3:6])]
        # The registered frame subtracts the signed SRF1 residual.
        x-=bias[0]
        z-=bias[1]
        r,g,b=np.frombuffer(buf,'u1',3*n,36+6*n).reshape(3,n)
        foliage=(g>1.08*r)&(g>1.10*b)
        order=np.argsort(x)
        x,y,z,foliage=x[order],y[order],z[order],foliage[order]
        for j in ids:
            row=models[j]
            xmin,zmin,xmax,zmax=polygons[j].bounds
            start,end=np.searchsorted(x,[xmin,xmax])
            ix=np.flatnonzero((z[start:end]>zmin)&(z[start:end]<zmax))+start
            ix=ix[contains_xy(polygons[j],x[ix],z[ix])]
            if len(ix):
                hits[row['i']].append(np.array([x[ix],z[ix],y[ix]-row['yg']-.14,foliage[ix]]))
    return polygons,hits


def ridge(poly, samples, eave, peak):
    if not samples or poly.area<25:
        return None
    x,z,h,green=np.hstack(samples)
    upper=h>eave+.4
    if upper.sum()<100 or green[upper].mean()>.3:
        return None
    # Retain only the upper surface of the main structure. Use one vote
    # per 60 cm cell, regardless of how often the scanner passed a wall.
    keep=upper&(h<eave+6.6)&(green==0)
    if keep.sum()<100:
        return None
    side=.60
    ix,iz=np.floor(np.array([x[keep],z[keep]])/side).astype(int)
    ix-=ix.min()
    iz-=iz.min()
    stride=ix.max()+1
    cells=iz*stride+ix
    values=h[keep]
    order=np.lexsort((values,cells))
    ids,starts,counts=np.unique(cells[order],return_index=True,return_counts=True)
    mask=counts>=3
    if mask.sum()*side**2<max(15,.27*poly.area):
        return None
    heights=np.zeros((iz.max()+1,stride),'f')
    heights.flat[ids[mask]]=values[order[(starts+((counts-1)*.8).round().astype(int))[mask]]]
    # Fit local sloping planes in 1.8 metre patches. This removes isolated
    # chimneys, aerials and vertical clumps, as well as near-horizontal fills.
    windows=np.lib.stride_tricks.sliding_window_view(np.pad(heights,1),(3,3))
    rows,cols=np.nonzero((heights>0)&((windows>0).sum(axis=(2,3))>=7))
    if len(rows)<24:
        return None
    h9=windows[rows,cols].reshape(-1,9)
    design=np.array([[x*side,z*side,1.] for z in (-1,0,1) for x in (-1,0,1)])
    weights=(h9>0).astype(float)
    normal=design.T@(weights[:,:,None]*design)
    fit=np.linalg.solve(normal,(h9@design)[:,:,None])[:,:,0]
    residual=np.sqrt((((fit@design.T-h9)**2)*weights).sum(1)/weights.sum(1))
    grade=np.linalg.norm(fit[:,:2],axis=1)
    good=(residual<.19)&(grade>.2)&(grade<1.38)
    if good.sum()<max(16,.15*poly.area/side**2):
        return None
    # Require two supported slopes with opposing aspects. A tall surface
    # visible from only one side is insufficient to identify its crest.
    gradients=fit[good,:2]/grade[good,None]
    angles=np.linspace(0,np.pi,13)[:-1]
    projection=gradients@np.array([np.sin(angles),np.cos(angles)])
    pair=np.minimum((projection>.74).sum(0),(projection<-.74).sum(0))
    if pair.max()<max(5,.12*len(gradients)):
        return None
    surface=np.zeros_like(heights)
    surface[rows[good],cols[good]]=heights[rows[good],cols[good]]
    # The ridge itself may be creased. Accept its cells only when joined
    # to the sloping roof and within the local pitch's vertical range.
    near=cv.dilate(surface,np.ones((3,3),np.uint8))
    supported=(heights>0)&(near>0)&(heights<=near+.48)
    if supported.sum()*side**2<.24*poly.area:
        return None
    high=np.quantile(heights[supported],.90)
    crest=supported&(heights>high-.42)&(heights<high+.52)
    n,labels,stats,_=cv.connectedComponentsWithStats(crest.astype('u1'),8)
    if n<2:
        return None
    group=1+int(np.argmax(stats[1:,4]))
    if stats[group,4]<max(6,.045*poly.area/side**2) or max(stats[group,2:4])<4:
        return None
    h=float(np.quantile(heights[labels==group],.70))
    if not 1.05<=h-eave<=5.4 or (peak is not None and abs(h-peak)>2.25):
        return None
    return round(h,2)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write',action='store_true')
    args=parser.parse_args()
    models=[b for b in json.loads((DATA/'rs-buildings-3d.json').read_text())
            if b['c']=='house' and b['rf']['m'] in ('hip','mansard')]
    bu=json.loads((DATA/'rs-bu.json').read_text())
    eaves=json.loads((SOURCE/'eave-survey.json').read_text())
    photos=json.loads((SOURCE/'rs-photo-eaves.json').read_text())
    fallback=json.loads((DATA/'rs-height-estimates.json').read_text())
    polygons,hits=collect(models)
    result={}
    stats=Counter()
    for b,poly in zip(models,polygons):
        i=b['i']
        key=str(i)
        eave=photos.get(key,eaves.get(key,fallback.get(key,b))['h'])
        measurement=bu.get(key,{})
        peak=measurement['h']-max(0,b['yg']-b['y0']) if measurement.get('iou',0)>=.75 else None
        h=ridge(poly,hits.get(i),eave,peak)
        if h is not None:
            result[i]=h
            stats[b['rf']['m'],'survey_eave' if key in eaves or key in photos else 'other_eave']+=1
    print(len(result),stats,'2972:',result.get(2972))
    if args.write:
        (SOURCE/'ridge-survey.json').write_text(json.dumps(result,separators=(',',':'),sort_keys=True)+'\n')


if __name__=='__main__':
    main()

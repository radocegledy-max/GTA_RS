"""Estimate crowns, not trunk surveys, from the GKÚ ortho and registered SRF1.

python3 scripts/roofs_ortho.py ../scratch
python3 scripts/survey_trees.py ../scratch/rs-zbgis.png
Orthophoto credits: GKÚ Bratislava, NLC. Only the derived sites are distributed.
"""
import argparse
import gzip
import json
import re
from pathlib import Path

import cv2 as cv
import numpy as np
import shapely as sh
from audit_returns import DATA, ROOT, HEADER, TILES, Dem, read

cv.setNumThreads(1)
SIZE=4032
HALF=SIZE//2
OUT=ROOT/'src/data/rs-city-trees.json'


# Povstania, NW side of pedestrian way 328. Nine separately visible
# crowns in the 2024 GKÚ/NLC orthophoto. The SW four have corresponding
# airborne tops at about 4.3–4.6 m above the DEM. The rest are scaled
# from their visible crown widths. Positions are moved by 0.2–1.8 m from
# crown centres to keep the 5.4 m central strip and approach usable.
# The opening between trees 3 and 4 is visible in both surveys.
POVSTANIA=[
    [-236.6,-80.3,4.5],[-226.7,-88.6,4.4],[-216.4,-96.7,4.1],
    [-197.1,-112.3,4.1],[-188.4,-119.9,3.8],[-179.3,-127.8,4.6],
    [-169.2,-136.9,4.1],[-160.5,-144.6,4.2],[-151.3,-152.7,4.0],
]


def with_povstania(crowns):
    # These small trees fall below the automatic 5.2 m threshold.
    # Preserve the order of the other instances and exclude duplicates.
    return [c for c in crowns if all((c[0]-x)**2+(c[1]-z)**2>=6.6**2
                                    for x,z,_ in POVSTANIA)]+POVSTANIA


def canopy_scan():
    """Summarise occupied one-metre cells. Allow for cross-tile returns."""
    bias=read(DATA/'rs-wall-alignment.json')['registration']['bias']
    dem=Dem(read(DATA/'rimavska-sobota-dem.json'))
    top=np.zeros((SIZE,SIZE),np.uint8)
    hits=np.zeros_like(top,dtype=np.uint16)
    green=np.zeros_like(hits)
    for tile in read(TILES/'index.json')['tiles']:
        buf=gzip.decompress((TILES/tile['file']).read_bytes())
        magic,n,x0,y0,z0,sx,sy,sz,_=HEADER.unpack_from(buf)
        assert magic==b'SRF1' and n==tile['n']
        delta=np.frombuffer(buf,'<u2',3*n,36).reshape(3,n)
        x,y,z=[lo+np.cumsum(d,dtype=np.uint16)*(span/65535.)
               for d,lo,span in zip(delta,(x0-bias[0],y0,z0-bias[1]),(sx,sy,sz))]
        h=y-dem.height(x,z)
        keep=(np.abs(x)<HALF)&(np.abs(z)<HALF)&(h>3.7)&(h<26)
        rz=np.floor(z[keep]).astype('i')+HALF
        rx=np.floor(x[keep]).astype('i')+HALF
        r,g,b=np.frombuffer(buf,'u1',3*n,36+6*n).reshape(3,n)[:,keep]
        np.maximum.at(top,(rz,rx),np.rint(h[keep]*8).astype('B'))
        np.add.at(hits,(rz,rx),1)
        np.add.at(green,(rz,rx),(g>1.055*r)&(g>1.09*b))
    return top,hits,green


def crown_candidates(reference,scan):
    """Look for textured dark foliage and adjacent canopy shadows."""
    image=cv.imread(str(reference))
    if image is None or image.shape[:2]!=(8192,8192):
        raise ValueError('Expected the projected mosaic produced by roofs_ortho.py')
    small=cv.resize(image,(SIZE,SIZE),interpolation=cv.INTER_AREA)
    del image
    b,g,r=cv.split(small.astype('int16'))
    # Aerial summer colours differ from the street survey. The dark shadow
    # and rough, uneven crown separate trees from lawns and sports fields.
    veg=(g>r+2)&(g>b+1)&(g>=36)&(g<=145)
    shadow=(b<88)&(g<62)&(r<60)
    grey=cv.cvtColor(small,cv.COLOR_BGR2GRAY).astype('f')
    def avg(a,n=5):
        return cv.blur(np.asarray(a,'f'),(n,n))
    texture=np.sqrt(np.maximum(0,avg(grey**2)-avg(grey)**2))
    foliage=avg(veg)
    dark=avg(shadow,9)
    top,hits,green=scan
    # Count distinct occupied cells rather than raw returns. Each metre
    # contributes at most once regardless of scanner proximity.
    elevated=avg(hits>=2)
    green_cells=avg(green>0)
    supported=(elevated>.155)&(foliage>.23)
    aerial=(foliage>.39)&(dark>.105)&(texture>11)
    score=(foliage*.94+np.minimum(texture/28,1)*.35+np.minimum(dark*3,1)*.46+
           np.minimum(elevated*2,1)*.42+np.minimum(green_cells*5,1)*.30)
    score=cv.GaussianBlur(score,(5,5),.95)
    mask=(supported|aerial)&(foliage>.26)&(texture>6)&(avg(grey)<125)
    score[~mask]=0
    peak=(score==cv.dilate(score,np.ones((7,7),np.uint8)))&mask
    # Green cells may include low shrubs. Use the local 80th percentile
    # of the highest observed returns after masking the surrounding road.
    z,x=np.where(peak)
    print('Local crown candidates',len(x),'with high returns',int(supported[z,x].sum()))
    heights=np.lib.stride_tricks.sliding_window_view(np.pad(top,2),(5,5))[z,x].reshape(-1,25)
    k=(np.count_nonzero(heights,axis=1)*.2).astype(int).clip(1,24)
    h=np.sort(heights,axis=1)[np.arange(len(x)),-k-1]/8
    # Heights without sufficient laser support are estimated from crown
    # diameter. The uppermost tilted leaf card extends above nominal h.
    diameter=np.sqrt(avg(veg,9)[z,x]*81)*1.12
    h=np.where(supported[z,x],h*.88,diameter*1.22)
    return np.column_stack((x-HALF+.5,z-HALF+.5,h.clip(5.2,14.4),
                            score[z,x],supported[z,x],green_cells[z,x]))


def sightlines():
    text=(ROOT/'src/engine/cityViews.js').read_text().split('const hours=')[0]
    views=re.findall(r'\[(\-?[\d.]+),\s*\-?[\d.]+,\s*(\-?[\d.]+)\],\s*\[(\-?[\d.]+),\s*\-?[\d.]+,\s*(\-?[\d.]+)\]',text)
    if len(views)<30:
        raise ValueError('Check the city tour camera format')
    return [sh.LineString(np.asarray(v,'f').reshape(2,2)) for v in views]


def nearest(geoms,pts):
    tree=sh.STRtree(geoms)
    return sh.distance(pts,tree.geometries[tree.nearest(pts)])


def surroundings(candidates):
    """Cull transport corridors, water, gameplay views and courtyard walls."""
    osm=read(DATA/'rimavska-sobota-osm.json')
    west=read(ROOT/'src/data/sobotka-roads.json')
    for edit in west['adjustments']:
        osm['roads'][edit['id']]['p']=edit['p']
    widths=dict(trunk=10.2,primary=9.2,secondary=8,tertiary=7.2,residential=6,
                unclassified=5.2,service=4.2,pedestrian=5.4)
    asphalt=[]
    for r in osm['roads']+west['roads']:
        line=sh.LineString(r['p'])
        w=r.get('width',widths.get(r['t'],4.6))
        asphalt.append(line.buffer(w/2))
    other=[sh.LineString(r['p']).buffer(3.2) for r in osm['railways']]
    other.extend(sh.LineString(r['p']).buffer(2.35) for r in osm['cycleways'])
    other.extend(sh.Polygon(r['p']).buffer(2.2) for r in osm['waterAreas'])
    for r in osm['waterways']+west['waterways']:
        other.append(sh.LineString(r['p']).buffer(r.get('w',10)/2+2.5))
    buildings=read(DATA/'rs-city-audit.json')['buildings']
    walls=[sh.Polygon(r['p'],r.get('ho'))for r in buildings]
    walls.extend(sh.Polygon(r['p']) for r in osm['buildings'])
    x,z,h,quality,supported,green=candidates.T
    pts=sh.points(x,z)
    road=nearest(asphalt,pts)
    wall=nearest(walls,pts)
    park=nearest([sh.Polygon(r['p'])for r in osm['parks']],pts)
    view=nearest(sightlines(),pts)
    clear=(np.abs(x)<1958)&(np.abs(z)<1958)&(road>2.42)&(nearest(other,pts)>.01)
    clear&=(road<45)|(park<3)|(wall<27)
    # The upper bound of a tilted leaf card's horizontal extent is .705 h.
    # Leave additional space for projecting balconies and the façades in
    # the tour, including the entrance to the amphitheatre.
    fitted=np.minimum(h,(wall-1.55)/.705)
    clear&=(fitted>=5.2)&(fitted>=h*.64)&(view>fitted*.705+4)
    # Hand-placed plazas, spruces, landmark forecourts and the stage.
    for u,v,radius in [(-325,-80,98),(-1509,-313,76),(-95,433,26),(-416,-123,22),
                       (870,932,34),(812,680,26),(-444,-96.5,8),(-456,-86.5,8),
                       (-474,-72,9),(-492,-58,9)]:
        clear&=np.hypot(x-u,z-v)>radius
    # Prefer the visible urban frontage, while retaining individual peaks
    # on the banks, in parks and in courtyards.
    score=quality+.50*(road<12)+.19*(road<24)+.17*(park<3)+.12*(wall<40)
    return np.column_stack((x,z,fitted,score,supported,road,green))[clear]


def choose(candidates,limit=2670):
    """Keep distinct local crowns using a small spatial hash."""
    placed={}
    output=[]
    for row in candidates[np.argsort(-candidates[:,3],kind='stable')]:
        x,z,h=row[:3]
        a,b=int(x//12),int(z//12)
        if any((x-u)**2+(z-v)**2<max(6.6,.41*(h+w))**2
               for i in range(a-1,a+2) for j in range(b-1,b+2)
               for u,v,w in placed.get((i,j),[])):
            continue
        placed.setdefault((a,b),[]).append((x,z,h))
        output.append(row)
    # Reserve some of the budget for sparse outlying roads. Local rank
    # stops dense stands near the centre from using every instance.
    sites=np.asarray(output)
    x,z,h,q,s,r,green=sites.T
    priority=q+.62*((x<300)&(z>-340)&(z<490))+.14*(r<13)
    zone=np.floor(x/215)*100+np.floor(z/215)
    rank=np.zeros(len(zone))
    for cell in np.unique(zone):
        idx=np.where(zone==cell)[0]
        order=np.argsort(-priority[idx],kind='stable')
        rank[idx[order]]=np.arange(len(idx))
    score=priority-.018*rank+.61*(rank<3)
    return sites[np.argsort(-score,kind='stable')[:limit]]


def save(sites):
    print(f'{len(sites)} derived crowns, {int(sites[:,4].sum())} with high SRF1 returns, '
          f'{(sites[:,5]<12).sum()} within 12 m of a road, '
          f'{(sites[:,0]<-1600).sum()} west of x = -1600')
    crowns=with_povstania(sites[:,:3].round(1).tolist())
    print(f'{len(crowns)} total including Povstania')
    OUT.write_text(json.dumps(crowns,separators=(',',':'))+'\n')


if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('ortho',type=Path)
    reference=args.parse_args().ortho
    save(choose(surroundings(crown_candidates(reference,canopy_scan()))))

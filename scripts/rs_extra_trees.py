"""Find omitted crowns, especially rows alongside streets in Rimavská Sobota.

    python3 -B scripts/roofs_ortho.py /tmp/refs
    python3 -B scripts/rs_extra_trees.py /tmp/refs/rs-zbgis.png --cache /tmp/refs --check

Orthophoto: GKÚ Bratislava, NLC. Vegetation classification: DMP 1.0,
ÚGKK SR (GKÚ Bratislava), CC BY 4.0. Western and southern imagery:
Esri, Vantor, Earthstar Geographics and the GIS User Community. Road and
building exclusions: OSM contributors and ZBGIS. Only derived positions
and estimated heights are published. Requires Pillow, OpenCV, pyproj, NumPy,
SciPy, Shapely 2 and Node. Use --write to regenerate the extra sites.
"""
import argparse
import concurrent.futures as cf
import hashlib
import io
import json
import math
from pathlib import Path
import re
import subprocess
import time
import urllib.request

import cv2 as cv
import numpy as np
from PIL import Image
from pyproj import Transformer
from scipy.spatial import cKDTree
import shapely as sh

from survey_trees import ROOT, DATA, TILES, canopy_scan, read, sightlines
from sobotka_trees import verified_cover

SRC = ROOT/'src/data'
TARGET = SRC/'rs-extra-trees.json'
LIMIT = 1100


def high_vegetation(cache,extent):
    x,z,w,h=extent
    srv='https://zbgis.skgeodesy.sk/zbgis/rest/services/LLS_DMP1_cache/MapServer/export'
    name=cache/f'dmp_{x}_{z}_{w}_{h}.jpg'
    project=Transformer.from_crs(4326,3857,always_xy=True).transform
    def en(x,z):
        return project(20.0222+x/(111320*math.cos(math.radians(48.3827))),48.3827-z/111320)
    left,top=en(x,z);right,bottom=en(x+w,z+h)
    bbox=','.join(f'{v:.4f}' for v in (left,bottom,right,top))
    url=(srv+'?f=image&bbox='+bbox+'&bboxSR=3857&imageSR=3857'
         +f'&size={w},{h}&format=jpg&transparent=false&layers=show:1')
    if not name.exists():
        for i in range(3):
            try:
                raw=urllib.request.urlopen(url,timeout=150).read()
                with Image.open(io.BytesIO(raw)) as im:
                    if im.size!=(w,h):raise ValueError(f'Unexpected DMP extent: {url}')
                    im.load()
                name.write_bytes(raw)
                break
            except (OSError,ValueError):
                if i==2:raise
                time.sleep(2**i)
    with Image.open(name) as im:
        rgb=np.asarray(im.convert('RGB')).astype('int16')
    r,g,b=rgb.transpose(2,0,1)
    # ArcGIS centres a square-pixel extent in Web Mercator.
    scale=max((right-left)/w,(top-bottom)/h)
    east=en(x+np.arange(w)+.5,np.full(w,z))[0]
    north=en(np.full(h,x),z+np.arange(h)+.5)[1]
    i=np.clip(np.floor((east-(left+right)*.5)/scale+w*.5).astype('i'),0,w-1)
    j=np.clip(np.floor(((top+bottom)*.5-north)/scale+h*.5).astype('i'),0,h-1)
    return ((g-r>16)&(g-b>22))[np.ix_(j,i)]


def evidence(path,cache):
    # The 1 m source masks are reprojected to the same pixel centres as RGB.
    boxes=[(x,z,2016,2016) for z in (-2016,0) for x in (-2016,0)]
    boxes.extend((x,2016,1764,189) for x in (-3276,-1512,252))
    with cf.ThreadPoolExecutor(4) as pool:
        maps=list(pool.map(lambda box: high_vegetation(cache,box),boxes))
    rgb=cv.imread(str(path))
    if rgb is None or rgb.shape[:2]!=(8192,8192):
        raise ValueError('Expected the orthophoto mosaic from roofs_ortho.py')
    key=hashlib.sha256()
    for f in [TILES/'index.json', DATA/'rs-wall-alignment.json',DATA/'rimavska-sobota-dem.json',
              SRC/'garage-grade.json',SRC/'sobotka-dem.json',SRC/'south-dem.json']:
        key.update(f.read_bytes())
    summary=cache/f'srf-{key.hexdigest()[:16]}.npz'
    if not summary.exists():
        top,hits,green=canopy_scan()
        np.savez(summary,top=top,hits=hits,green=green)
    with np.load(summary) as scan:
        yield -2016,-2016,rgb,np.block([maps[:2],maps[2:4]]),scan
    west=verified_cover(cache/'west')
    yield -3276,-2016,cv.imread(str(ROOT/'public/textures/RS_Sobotka_Ortho.jpg')),west,None
    south=np.hstack(maps[4:])
    yield -3276,2016,cv.imread(str(ROOT/'public/textures/RS_South_Ortho.jpg')),south,None


def peaks(x0,z0,image,cover,scan):
    """Require a textured leafy patch and independent support from DMP or SRF1."""
    b,g,r=cv.resize(image,cover.shape[::-1],interpolation=cv.INTER_AREA).astype('f').transpose(2,0,1)
    def avg(v):
        return cv.GaussianBlur(np.asarray(v,'f'),(9,9),1.6)
    foliage=(g>r+4)&(g>b+4)&(g>27)&(g<134)
    density=avg(foliage)
    dmp=avg(cover)
    texture=np.maximum(0,avg(g*g)-avg(g)**2)
    foliage_score=density*np.sqrt(texture/(texture+140))
    elevated=np.zeros_like(cover)
    if scan is not None:
        elevated=(avg(scan['green']>0)>.19)&(avg(scan['hits']>1)>.25)
    verified=cover&(dmp>.48)
    confidence=foliage_score*np.maximum(dmp**.5,.9*elevated)
    mask=foliage&(verified|elevated)&(confidence>.30)
    confidence[~mask]=0
    j,i=np.nonzero(mask&(confidence==cv.dilate(confidence,np.ones((7,7),np.uint8))))
    # Use the measured height where several cells have elevated foliage.
    # Otherwise estimate a crown diameter in metres from the local patch.
    height=np.sqrt(cv.blur(density,(9,9))[j,i])*11.5
    support=elevated[j,i]
    if support.any():
        top=scan['top']*(scan['green']>0)
        nearby=np.lib.stride_tricks.sliding_window_view(np.pad(top,2),(5,5))
        tops=nearby[j[support],i[support]].reshape(-1,25)
        k=np.maximum(1,(np.count_nonzero(tops,axis=1)*.2).astype(int))
        height[support]=np.sort(tops,axis=1)[np.arange(len(tops)),-k]/8
    return np.c_[x0+i+.5,z0+j+.5,height.clip(4.5,14),confidence[j,i],support,verified[j,i]]


def streets():
    # Match the game's revised axes and variable road widths.
    code="""
import fs from 'node:fs';
import {applyRoadFits,streetProfile} from './src/engine/roadFits.js';
const osm=JSON.parse(fs.readFileSync('public/data/rimavska-sobota-osm.json'));
const west=JSON.parse(fs.readFileSync('src/data/sobotka-roads.json'));
for(const {id,p} of west.adjustments)osm.roads[id].p=p;
osm.roads.push(...west.roads);
applyRoadFits(osm);
console.log(JSON.stringify(osm.roads.map(r=>({...r,width:streetProfile(r)[1]}))));
"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=ROOT))


def pavement():
    lots=(ROOT/'src/engine/city.js').read_text().split('const lots = [')[1].split('];')[0]
    for v in re.findall(r"\[([\d.,\s-]+),\s*'(?:sidewalk|parkingLot)'",lots):
        x,z,w,h,angle=map(float,v.split(','))
        c,s=math.cos(angle),math.sin(angle)
        yield sh.Polygon([(x+a*w*c+b*h*s,z-a*w*s+b*h*c)
                          for a,b in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]])


def context(xz):
    pts=sh.points(xz)
    osm=read(DATA/'rimavska-sobota-osm.json')
    west=read(SRC/'sobotka-roads.json')
    roads=streets()
    lines=[sh.LineString(r['p']) for r in roads]
    surface=[line.buffer(r['width']/2) for line,r in zip(lines,roads)]
    for r in roads:
        if r.get('apron'):
            surface.append(sh.Polygon(r['apron']))
        if r.get('turningArea'):
            ring=r['p']
            surface.append(sh.Polygon(ring[ring.index(ring[-1]):]))
    houses=[sh.Polygon(b['p'],b.get('ho')) for b in read(DATA/'rs-city-audit.json')['buildings']]
    houses.extend(sh.Polygon(b['p']) for b in osm['buildings'])
    water=[sh.LineString(r['p']).buffer(8 if r['t']=='river' else 1.7)
           for r in osm['waterways']+west['waterways']]
    water.extend(sh.Polygon(b['p']) for b in osm['waterAreas'])
    avoid=list(pavement())+[sh.LineString(r['p']).buffer(2.2) for r in osm['railways']]
    avoid.extend(sh.LineString(r['p']).buffer(1.4) for r in osm['cycleways'])
    avoid.extend(sh.LineString(r['p']).buffer(r['width']/2) for r in west['walks'])
    for x,z,d in [(-325,-80,98),(-1509,-313,76),(-95,433,26),(-416,-123,22),
                  (870,932,34),(812,680,26),(-444,-96.5,8),(-456,-86.5,8),
                  (-474,-72,9),(-492,-58,9)]:
        avoid.append(sh.Point(x,z).buffer(d))
    parks=[sh.Polygon(p['p']) for p in osm['parks']]
    # Cap nearest-neighbour searches to the distances that influence selection.
    def within(geoms,radius):
        tree=sh.STRtree(geoms)
        nearest,d=tree.query_nearest(pts,max_distance=radius,return_distance=True,all_matches=False)
        out=np.full(len(pts),np.inf)
        out[nearest[0]]=d
        return out
    return lines,[within(g,d) for g,d in [(surface,55),(houses,31),(water,19),(avoid,3),
                                           (parks,4),(sightlines(),16)]]


def rows(xz,lines,existing):
    """Find crowns with a neighbour in each direction parallel to the street."""
    pts=sh.points(xz)
    tree=sh.STRtree(lines)
    foot=sh.get_point(sh.shortest_line(pts,tree.geometries[tree.nearest(pts)]),1)
    delta=xz-sh.get_coordinates(foot)
    normal=delta/np.maximum(np.linalg.norm(delta,axis=1)[:,None],.01)
    neighbours=cKDTree(np.vstack([xz,existing[:,:2]]))
    d,idx=neighbours.query(xz,k=min(neighbours.n,25))
    offsets=neighbours.data[idx]-xz[:,None,:]
    close=(d>=6.5)&(d<24)&(np.abs((offsets*normal[:,None,:]).sum(axis=2))<2.2)
    side=normal[:,0,None]*offsets[:,:,1]-normal[:,1,None]*offsets[:,:,0]
    return np.any(close&(side>0),axis=1)&np.any(close&(side<0),axis=1)


def select(candidate):
    existing=np.array(read(SRC/'rs-city-trees.json')+read(SRC/'sobotka-trees.json'))
    x,z,h,q,scan,dmp=candidate.T
    xz=candidate[:,:2]
    lines,(road,wall,bank,avoid,park,view)=context(xz)
    fitted=np.minimum(h,(wall-1.6)/.705).round(1)
    valid=(x>=-3180)&(x<=1920)&(z>=-1920)&(z<=2109)&(road>3.1)&(bank>2.2)&(avoid>2.2)
    valid&=(fitted>=4.5)&(fitted>=h*.64)&(view>.705*fitted+4)
    valid&=(road<55)|(wall<30)|(park<3)|(bank<18)
    placed=cKDTree(existing[:,:2])
    d,idx=placed.query(xz,k=8)
    valid&=(d>=np.maximum(6.6,.41*(fitted[:,None]+existing[idx,2]))).all(axis=1)
    line=np.zeros(len(x),bool)
    line[valid]=rows(xz[valid],lines,existing)
    line&=road<17
    score=q+.92*line+.68*(road<12)+.19*(road<21)+.22*scan+.28*(park<3)+.2*(bank<13)
    # Balance districts, then keep room between adjacent crowns.
    ranked=[]
    counts={}
    for i in np.argsort(-score,kind='stable'):
        if not valid[i]:
            continue
        key=x[i]//140,z[i]//140
        count=counts.get(key,0)
        counts[key]=count+1
        ranked.append((score[i]-.056*count+.48*(count<3),i))
    selected=[]
    for _,i in sorted(ranked,reverse=True):
        if selected and np.any(np.linalg.norm(xz[selected]-xz[i],axis=1)<
                               np.maximum(6.6,.41*(fitted[i]+fitted[selected]))):
            continue
        selected.append(i)
        if len(selected)==LIMIT:
            break
    if not selected:
        raise ValueError('No unoccupied canopy centres')
    aligned=rows(xz[selected],lines,existing)&(road[selected]<17)
    print(len(selected),'trees;',aligned.sum(),'between street trees;',int(scan[selected].sum()),'SRF;',
          int(dmp[selected].sum()),'DMP;',sum(road[selected]<17),'near roads')
    print('Min offsets (road/wall/bank/other/camera), m:',
          np.round([a[selected].min() for a in (road,wall,bank,avoid,view)],2))
    return sorted(np.c_[xz[selected],fitted[selected]].tolist())


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('ortho',type=Path)
    parser.add_argument('--cache',type=Path,required=True,help='Private directory for DMP and SRF summaries')
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--write',action='store_true')
    mode.add_argument('--check',action='store_true')
    args=parser.parse_args()
    args.cache.mkdir(exist_ok=True,parents=True)
    sites=select(np.vstack([peaks(*a) for a in evidence(args.ortho,args.cache)]))
    if args.check and sites!=read(TARGET):
        raise ValueError('Regenerated tree positions differ')
    if args.write:
        TARGET.write_text(json.dumps(sites,separators=(',',':'))+'\n')

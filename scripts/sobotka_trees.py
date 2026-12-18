#!/usr/bin/env python3
"""Infer likely canopy centres on the western map strip, in game metres.

Run python3 scripts/sobotka_trees.py after compiling roads and buildings.
Requires Node, Pillow, NumPy, SciPy and Shapely 2 (GEOS 3.10+).
Imagery: Esri, Vantor,
Earthstar Geographics and the GIS User Community. Street and footprint
exclusions use the game's OSM and INSPIRE layers. High-vegetation
classification from DMP 1.0, ÚGKK SR (GKÚ Bratislava), CC BY 4.0
https://creativecommons.org/licenses/by/4.0/. Only derived sites are saved.
A canopy cluster may represent several trees. Trunks and heights are estimates.
"""
import argparse
import io
import json
import math
import subprocess
import tempfile
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter, map_coordinates
import shapely as sh

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'src/data'
WEST, EAST, NORTH, SOUTH = -3276, -2016, -2016, 2016
LIMIT = 400


def verified_cover(cache):
    """Use green areas in the fused DMP map. Hillshade is not an elevation."""
    root = 'https://zbgis.skgeodesy.sk/zbgis/rest/services/LLS_DMP1_cache/MapServer/export'
    width, height = EAST-WEST, (SOUTH-NORTH)//4
    origin = json.loads((ROOT / 'public/data/rimavska-sobota-osm.json').read_bytes())['origin']

    def mercator(x, z):
        lat0 = math.radians(origin['lat'])
        lon = origin['lon'] + x/(111320*math.cos(lat0))
        lat = math.radians(origin['lat'] - z/111320)
        return 6378137*math.radians(lon), 6378137*math.asinh(math.tan(lat))

    # The export keeps square pixels in Web Mercator. Sample 1 m centres
    # after compensating for the small change in scale across each strip.
    images = []
    cache.mkdir(parents=True, exist_ok=True)
    for i in range(4):
        north = NORTH + i*height
        x0, y0 = mercator(WEST, north+height)
        x1, y1 = mercator(EAST, north)
        bbox = ','.join(f'{v:.4f}' for v in (x0, y0, x1, y1))
        url = (root+'?f=image&bbox='+bbox+'&bboxSR=3857&imageSR=3857'
               +f'&size={width},{height}&format=jpg&transparent=false&layers=show:1')
        path = cache/f'mask{i}.jpg'
        if path.exists():
            raw = path.read_bytes()
        else:
            with urllib.request.urlopen(url, timeout=90) as response:
                raw = response.read()
        with Image.open(io.BytesIO(raw)) as im:
            if im.size != (width, height):
                raise ValueError(f'Unexpected DMP extent from {url}')
            r, g, b = np.moveaxis(np.asarray(im.convert('RGB'), dtype=np.int16), 2, 0)
        if not path.exists():
            path.write_bytes(raw)
        vegetation = (g-r > 16) & (g-b > 22)
        scale = max((x1-x0)/width, (y1-y0)/height)
        east = np.linspace(x0, x1, 2*width+1)[1::2]
        up = np.array([mercator(WEST, north+j+.5)[1] for j in range(height)])
        u = (east-(x0+x1)/2)/scale + width/2 - .5
        v = ((y0+y1)/2-up)/scale + height/2 - .5
        images.append(map_coordinates(vegetation, np.meshgrid(v,u,indexing='ij'), order=0, mode='nearest'))
    return np.vstack(images)


def canopy():
    with Image.open(ROOT / 'public/textures/RS_Sobotka_Ortho.jpg') as image:
        rgb = np.asarray(image.convert('RGB'))
    height, width = rgb.shape[:2]
    dx, dz = (EAST-WEST) / width, (SOUTH-NORTH) / height
    red, green, blue = np.moveaxis(rgb.astype('f'), -1, 0)
    # Reject neutral shadows and yellow grass. Require foliage across a
    # neighbourhood to suppress tiny coloured objects and crop rows.
    mask = ((green > red+9) & (green > blue+16) & (green > 34) & (green < 124))
    density = gaussian_filter(mask.astype('f'), (1.45/dz, 1.45/dx))
    # Sunlit and shaded leaves give a rougher crown than uniform pasture.
    sigma = (2/dz, 2/dx)
    variance = gaussian_filter(green**2, sigma) - gaussian_filter(green, sigma)**2
    strength = density * np.clip(variance / 225, 0, 1)
    peaks = (strength == maximum_filter(strength, size=(11, 11))) & (strength > .46) & mask
    v, u = np.nonzero(peaks)
    positions = np.c_[WEST+(u+.5)*dx, NORTH+(v+.5)*dz].round(1)
    return positions, strength[v, u].round(4), density


def estimated_heights(xz, density, setbacks):
    # Trace eight rays in metres from each peak to its crown boundary.
    # Limit the radius in continuous woodland where crowns merge.
    rows, cols = density.shape
    angle = np.arange(8)[:, None] * np.pi/4
    radii = np.arange(0, 5.5, .5)
    x, z = xz.T[:, :, None, None]
    u = (x + np.cos(angle)*radii - WEST) * cols/(EAST-WEST) - .5
    v = (z + np.sin(angle)*radii - NORTH) * rows/(SOUTH-NORTH) - .5
    cover = map_coordinates(density, (v, u), order=1)
    boundary = np.maximum(.40, cover[:, :, :1] * .65)
    runs = np.logical_and.accumulate(cover >= boundary, axis=-1)
    widths = np.mean(runs[:, :, 1:].sum(axis=-1), axis=-1)  # 2 × radius at 0.5 m steps
    # Rendering heuristic only: broadleaf crown diameter ~80% of height.
    # Leave space for the crown between the tree and nearby walls.
    return np.clip(widths / .8, 4.8, np.minimum(12.5, (setbacks-.65)/.705)).round(1)


def clearance(points, shapes):
    if not shapes:
        return np.full(len(points), np.inf)
    tree = sh.STRtree(shapes)
    return sh.distance(points, tree.geometries[tree.nearest(points)])


def fitted_roads():
    # Use the same adjusted centre lines and paved widths as the vehicle simulation.
    script = """
import fs from 'node:fs';
import {applyRoadFits,streetProfile} from './src/engine/roadFits.js';
const osm=JSON.parse(fs.readFileSync('public/data/rimavska-sobota-osm.json'));
const west=JSON.parse(fs.readFileSync('src/data/sobotka-roads.json'));
for(const {id,p} of west.adjustments)osm.roads[id].p=p;
osm.roads.push(...west.roads);
applyRoadFits(osm);
console.log(JSON.stringify(osm.roads.filter(r=>r.p.some(q=>q[0]<-1960))
    .map(r=>({...r,width:streetProfile(r)[1]}))));
"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=ROOT))


def select(xz, strength, density, cover):
    # Both the contemporary ortho and the 2019–2020 airborne classification
    # must support this crown. Reject isolated JPEG edge pixels.
    x, z = xz.T
    i, j = (z-NORTH).astype(int), (x-WEST).astype(int)
    support = gaussian_filter(cover.astype('f'), 1.7)[i,j]
    confirmed = cover[i,j] & (support >= .52)
    print(f'{confirmed.sum()} of {len(xz)} candidate peaks overlap a high-vegetation patch')
    xz, strength = xz[confirmed], strength[confirmed]

    base = json.loads((ROOT / 'public/data/rimavska-sobota-osm.json').read_bytes())
    west = json.loads((DATA / 'sobotka-roads.json').read_bytes())
    buildings = base['buildings'] + json.loads((DATA / 'sobotka.json').read_bytes())
    buildings.append(json.loads((DATA / 'bodona.json').read_bytes()))
    pts = sh.points(xz)
    houses = clearance(pts, [sh.Polygon(b['p']) for b in buildings if len(b['p']) >= 3])
    roads = fitted_roads()
    walks = clearance(pts, [sh.LineString(w['p']).buffer(w['width']/2) for w in west['walks']])
    swept = [sh.LineString(r['p']).buffer(r['width']/2) for r in roads]
    for road in roads:
        if road.get('apron'):
            swept.append(sh.Polygon(road['apron']))
        if road.get('turningArea'):
            ring = road['p']
            swept.append(sh.Polygon(ring[ring.index(ring[-1]):]))
    lane = clearance(pts, swept)
    major = {'primary', 'secondary', 'trunk', 'tertiary'}
    wide = clearance(pts, [sh.LineString(r['p']) for r in roads if r['t'] in major])
    local = clearance(pts, [sh.LineString(r['p']) for r in roads if r['t'] not in major])
    water = base['waterways'] + west['waterways']
    blocking = ([sh.LineString(r['p']) for r in water + base['railways'] + base['cycleways']]
                + [sh.Polygon(w['p']) for w in base['waterAreas']]
                + [sh.Point(p) for p in base['trees'] + west['trees']])
    x, z = xz.T
    blocked, _ = sh.STRtree(blocking).query(pts, predicate='dwithin', distance=6)
    valid = ((x >= WEST+6) & (x <= EAST-6) & (np.abs(z) <= 1914)
             & (houses >= 4.2) & (wide >= 9) & (local >= 6.5)
             & (walks >= 2.2) & (lane >= 3.25))
    valid[blocked] = False
    # Spend more instances near houses and streets. Use diminishing scores
    # within each 70 m cell so the largest forest cannot exhaust the budget.
    near = np.minimum(houses, np.minimum(wide, local))
    scores = strength * (1 + .65 * np.exp(-near / 36) + 1.4 * np.exp(-houses / 24))
    groups = {}
    ranked = []
    for i in np.argsort(-scores, kind='stable'):
        if not valid[i]:
            continue
        key = (x[i] // 70, z[i] // 70)
        n = groups.get(key, 0)
        groups[key] = n+1
        ranked.append((scores[i] / (1 + .26*n), i))
    selected = []
    for _, i in sorted(ranked, reverse=True):
        if all((x[i]-x[j])**2 + (z[i]-z[j])**2 >= 36 for j in selected):
            selected.append(i)
            if len(selected) == LIMIT:
                break
    if not selected:
        raise ValueError('No canopy detected, check the western imagery and map extent')
    print(f'{len(selected)} trees, {sum(near[selected] < 40)} within 40 m of streets or buildings')
    h = estimated_heights(xz[selected], density, houses[selected])
    print(f'Minimum setbacks: road {lane[selected].min():.2f} m, walk {walks[selected].min():.2f} m, '
          f'wall {houses[selected].min():.2f} m')
    assert all(cover[int(z-NORTH),int(x-WEST)] for x,z in xz[selected])
    assert np.all(houses[selected] > .705*h+.55)
    return sorted(np.c_[xz[selected], h].tolist())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, help='Private working folder for the four DMP reference images')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as work:
        positions = select(*canopy(), verified_cover(args.cache or Path(work)))
    (DATA / 'sobotka-trees.json').write_text(json.dumps(positions, separators=(',', ':')) + '\n')

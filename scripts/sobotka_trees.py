#!/usr/bin/env python3
"""Infer likely canopy centres on the western map strip, in game metres.

Run python3 scripts/sobotka_trees.py after compiling roads and buildings.
Requires Pillow, NumPy, SciPy and Shapely 2 (GEOS 3.10+). Source imagery: Esri, Vantor,
Earthstar Geographics and the GIS User Community. Street and footprint
exclusions use the game's OSM and INSPIRE layers. A canopy cluster can
represent several trees. The output is a render sample, not a trunk survey.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter, map_coordinates
import shapely as sh

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'src/data'
WEST, EAST, NORTH, SOUTH = -3276, -2016, -2016, 2016
LIMIT = 400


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
    return np.clip(widths / .8, 4.8, np.minimum(12.5, 2*setbacks)).round(1)


def clearance(points, shapes):
    if not shapes:
        return np.full(len(points), np.inf)
    tree = sh.STRtree(shapes)
    return sh.distance(points, tree.geometries[tree.nearest(points)])


def select(xz, strength, density):
    base = json.loads((ROOT / 'public/data/rimavska-sobota-osm.json').read_bytes())
    west = json.loads((DATA / 'sobotka-roads.json').read_bytes())
    buildings = base['buildings'] + json.loads((DATA / 'sobotka.json').read_bytes())
    buildings.append(json.loads((DATA / 'bodona.json').read_bytes()))
    pts = sh.points(xz)
    houses = clearance(pts, [sh.Polygon(b['p']) for b in buildings if len(b['p']) >= 3])
    roads = base['roads'] + west['roads']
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
             & (houses >= 4) & (wide >= 9) & (local >= 6.5))
    valid[blocked] = False
    # Spend more instances near houses and streets. Use diminishing scores
    # within each 70 m cell so the largest forest cannot exhaust the budget.
    near = np.minimum(houses, np.minimum(wide, local))
    scores = strength * (1 + .65 * np.exp(-near / 36))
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
    return sorted(np.c_[xz[selected], h].tolist())


if __name__ == '__main__':
    positions = select(*canopy())
    (DATA / 'sobotka-trees.json').write_text(json.dumps(positions, separators=(',', ':')) + '\n')

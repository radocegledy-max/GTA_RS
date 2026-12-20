"""Recheck the garage-yard crowns using source tiles, DEM and current obstacles."""
import numpy as np
import shapely as sh
from house_evidence72 import ROOT, DATA, Dem, read, sources


def check():
    plants = read(ROOT / 'src/data/garage-trees112.json')
    models = read(DATA / 'rs-city-audit.json')['buildings']
    walls = sh.STRtree([sh.Polygon(r['p'], r.get('ho')) for r in models])
    roads = sh.STRtree([sh.LineString(r['p']) for r in read(DATA / 'rs-city-map.json')['roads']
                        if len(r['p']) > 1])
    dem = Dem(read(DATA / 'rimavska-sobota-dem.json'))
    rows = [{'p': [[u-1, v-1], [u-1, v+1], [u+1, v+1], [u+1, v-1]]}
            for _, u, v, _, _ in plants]
    counts = []
    for (i, u, v, top, radius), cloud in zip(plants, sources(rows), strict=True):
        p = sh.Point(u, v)
        assert p.distance(walls.geometries[walls.nearest(p)]) > .85, i
        assert p.distance(roads.geometries[roads.nearest(p)]) > 5.5, i
        x, y, z = cloud[:, :3].T
        height = y - dem.height(x, z)
        distance = np.hypot(x-u, z-v)
        low = height[(distance < .40) & (height > .45) & (height < 3.45)]
        bands = len(np.unique(np.floor(low * 4)))
        high = height[(distance < radius) & (height > 4.5)]
        observed = np.percentile(high, 99.5)
        print(i, 'trunk', len(low), 'strata', bands, 'canopy', len(high), 'P99.5', round(observed, 3))
        assert len(low) >= 25 and bands >= 11, i
        assert len(high) >= 3500 and abs(observed-top) < .02, i
        counts.append(len(high))
    assert len(counts) == 8


if __name__ == '__main__':
    check()

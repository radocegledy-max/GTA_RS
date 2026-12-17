"""Associate ZBGIS heights with existing OSM footprints. Requires Shapely 2 and GDAL.

Source: Geodetický a kartografický ústav Bratislava, ZBGIS INSPIRE Buildings, CC BY 4.0
https://creativecommons.org/licenses/by/4.0/
https://data.gov.sk/set/data/gmd/4d6b8451-7fb1-4783-98d7-da2eecf97244
https://opendata.skgeodesy.sk/static/INSPIRE/Buildings/inspire_bu_gpkg.zip

Usage after extracting INSPIRE_BU.gpkg:
python scripts/zbgis_heights.py INSPIRE_BU.gpkg --save-clip bu.geojson
python scripts/zbgis_heights.py bu.geojson

Heights are measured to the top of construction from the lowest ground point,
not eave heights. Only accept matches with intersection over union >= 0.65.
This script does not change model geometry, OSM identifiers or survey files.
"""
import argparse
import json
import math
from pathlib import Path
import subprocess
import tempfile

from shapely import Polygon, STRtree, transform
from shapely.geometry import shape

DATA = Path(__file__).resolve().parents[1] / 'public' / 'data'
BBOX = ['19.9938', '48.3636', '20.0506', '48.4018']
FIELDS = ('localId,versionId,heightAboveGround,heightAboveGround_uom,status,currentUse,'
          'heightReference,lowReference,horizontalGeometryReference,verticalGeometryEstimatedAccuracy')


def clip(src, dst):
    subprocess.run(['ogr2ogr', '-f', 'GeoJSON', '-spat', *BBOX, '-spat_srs', 'EPSG:4258',
                    '-t_srs', 'EPSG:4258', '-select', FIELDS, '-lco', 'COORDINATE_PRECISION=8',
                    str(dst), str(src), 'Building'], check=True)


def code(value):
    return (value or '').rstrip('/').rsplit('/', 1)[-1]


def associate(osm, features):
    origin = osm['origin']
    lon, lat = origin['lon'], origin['lat']

    def local(points):
        # Same ETRS89 lon/lat to local X,Z approximation as src/main.js.
        return (points - [lon, lat]) * [111320 * math.cos(math.radians(lat)), -111320]

    polygons, metadata = [], []
    for feat in features:
        p = feat['properties']
        h = p.get('heightAboveGround')
        if not h or h <= 0 or p['heightAboveGround_uom'] != 'm':
            continue
        if (code(p['status']) != 'measured' or code(p['heightReference']) != 'topOfConstruction'
                or code(p['lowReference']) != 'lowestgroundPoint'):
            continue
        geom = transform(shape(feat['geometry']), local)
        if geom.area <= 0 or not geom.is_valid:
            continue
        polygons.append(geom)
        metadata.append(dict(h=h, use=code(p['currentUse']), ref=p['localId']))
    index = STRtree(polygons)
    candidates = []
    for i, b in enumerate(osm['buildings']):
        if len(b['p']) < 3:
            continue
        fp = Polygon(b['p'], b.get('ho', []))
        if not fp.is_valid or fp.is_empty:
            continue
        for j in index.query(fp, predicate='intersects'):
            other = polygons[j]
            shared = fp.intersection(other).area
            iou = shared / (fp.area + other.area - shared)
            if iou >= .65:
                candidates.append((iou, i, j))
    used = set()
    result = {}
    for iou, i, j in sorted(candidates, reverse=True):
        ref = metadata[j]['ref']
        if i not in result and ref not in used:
            result[i] = dict(metadata[j], iou=round(float(iou), 4))
            used.add(ref)
    return dict(sorted(result.items()))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--save-clip', type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        path = args.source
        if path.suffix.lower() == '.gpkg':
            path = args.save_clip or Path(tmp) / 'bu.geojson'
            clip(args.source, path)
        features = json.loads(path.read_bytes())['features']
        osm = json.loads((DATA / 'rimavska-sobota-osm.json').read_bytes())
        result = associate(osm, features)
        if not result:
            raise ValueError('No matching buildings in source')
        (DATA / 'rs-bu.json').write_text(json.dumps(result, separators=(',', ':')) + '\n')
        print(f'{len(result)} accepted matches for {len(osm["buildings"])} city footprints')


if __name__ == '__main__':
    main()

"""Export INSPIRE building footprints and point features for Rimavská Sobota.

Usage: python scripts/zbgis_buildings.py INSPIRE_BU.gpkg [--boundary p3.json]
Requires ogr2ogr (GDAL) and Shapely 2. Source archive:
https://opendata.skgeodesy.sk/static/INSPIRE/Buildings/inspire_bu_gpkg.zip

Use point-on-surface membership, then clip selected boundary buildings to the
municipality. Attributes describe whole source features, including clipped ones.
"""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile
from urllib.request import urlopen

from shapely import prepare
from shapely.geometry import shape, mapping

BOUNDARY = ('https://zbgis.skgeodesy.sk/zbgis/rest/services/Uzemnospravne_clenenie/'
            'MapServer/3/query?f=geojson&outSR=4326&outFields=*&geometry=20.020805%2C48.378899'
            '&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects')
OUTPUT = Path(__file__).resolve().parents[1] / 'public' / 'data' / 'rs-stavby.geojson'


def get_features(gpkg, boundary):
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / 'region.geojson'
        subprocess.run(['ogr2ogr', '-f', 'GeoJSON', '-spat', *map(str, boundary.bounds),
                        '-spat_srs', 'EPSG:4258', '-t_srs', 'EPSG:4258',
                        '-lco', 'COORDINATE_PRECISION=10', str(path), str(gpkg),
                        'Building'], check=True)
        return json.loads(path.read_bytes())['features']


def build(gpkg, boundary_json):
    features = boundary_json['features']
    municipality, = [f for f in features if f['properties']['IDN4'] == 514462]
    boundary = shape(municipality['geometry'])
    if not boundary.is_valid or boundary.is_empty:
        raise ValueError('Invalid municipal boundary')
    prepare(boundary)
    out, clipped, seen = [], [], set()
    for feature in get_features(gpkg, boundary):
        geom = shape(feature['geometry'])
        if geom.is_empty or not geom.is_valid:
            raise ValueError('Empty or invalid source geometry')
        if not boundary.covers(geom.representative_point()):
            continue
        key = feature['properties']['localId']
        if not key or key in seen:
            raise ValueError('Missing or repeated localId')
        seen.add(key)
        if not boundary.covers(geom):
            # A sub-millimetre inward offset avoids roundoff beyond the border.
            geom = geom.intersection(boundary.buffer(-1e-10))
            if geom.is_empty or not geom.is_valid or not boundary.covers(geom):
                raise ValueError(f'Failed to clip {key}')
            feature['geometry'] = mapping(geom)
            clipped.append(key)
        out.append(feature)
    if not out:
        raise ValueError('No buildings within boundary')
    return {
        'type': 'FeatureCollection',
        'name': 'Rimavská Sobota · stavby ZBGIS',
        'source': 'Geodetický a kartografický ústav Bratislava, ZBGIS, INSPIRE Buildings',
        'license': 'https://creativecommons.org/licenses/by/4.0/',
        'metadata': 'https://data.gov.sk/set/data/gmd/4d6b8451-7fb1-4783-98d7-da2eecf97244',
        'municipality': 514462,
        'boundary': BOUNDARY,
        'description': 'Výber podľa vnútorného bodu stavby. Obrysy presahujúce hranicu obce sú orezané.',
        'clippedLocalIds': clipped,
        'features': out,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('gpkg', type=Path)
    parser.add_argument('--boundary', type=Path)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    args = parser.parse_args()
    region = json.loads(args.boundary.read_bytes() if args.boundary else urlopen(BOUNDARY, timeout=60).read())
    doc = build(args.gpkg, region)
    args.output.write_text(json.dumps(doc, separators=(',', ':'), ensure_ascii=False) + '\n')
    print(len(doc['features']), 'buildings,', len(doc['clippedLocalIds']), 'clipped')


if __name__ == '__main__':
    main()

"""Fetch the 1 m DMR 5.0 bare-earth coverage for Sobôtka and convert to Bpv.

Usage: python3 scripts/sobotka_ground.py path/to/output_directory
Dependencies: numpy, scipy, pyproj, Pillow. Requires internet for uncached tiles.
ÚGKK SR (GKÚ Bratislava), CC BY 4.0, LLS locality 29 Rimavská Sobota.
Data: https://www.gku.sk/geoportal/inspire/ukladacie-sluzby/
"""
import argparse
import concurrent.futures
import hashlib
import io
import json
from pathlib import Path
import math
import time
import urllib.request

import numpy as np
from PIL import Image
from pyproj import Transformer
from scipy.ndimage import map_coordinates

WCS='https://inspirews.skgeodesy.sk/geoserver/el/ows'
GEOID='https://cdn.proj.org/sk_gku_Slovakia_ETRS89h_to_Baltic1957.tif'
COVERAGE='el__EL.GridCoverage'
ORIGIN=(424780,5360580)  # E, N of NW pixel corner in ETRS89-TM34
COLS=4
ROWS=4
WIDTH=265
HEIGHT=305
BOUNDS=(-2800,-1220,-1800,-60)

def source(i,j):
    w,n=ORIGIN[0]+i*WIDTH,ORIGIN[1]-j*HEIGHT
    return (WCS+'?service=WCS&version=2.0.1&request=GetCoverage&coverageId='+COVERAGE
            +f'&format=image/tiff&subset=E({w},{w+WIDTH})&subset=N({n-HEIGHT},{n})')

def fetch(url,output):
    if output.exists():
        return output.read_bytes()
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url,timeout=90) as r:
                body=r.read(2*1024*1024)
            with Image.open(io.BytesIO(body)) as image:
                if url!=GEOID:
                    if image.size!=(WIDTH,HEIGHT) or image.mode!='F':
                        raise ValueError(f'Unexpected WCS format or tile size at {url}')
                    image.load()
            output.write_bytes(body)
            return body
        except Exception:
            if attempt==2:
                raise
            time.sleep(2**(attempt+1))

def convert(out):
    out.mkdir(exist_ok=True,parents=True)
    fetch(GEOID,out/'geoid.tif')
    geoid=Transformer.from_pipeline('+proj=vgridshift +grids='+str((out/'geoid.tif').resolve()))
    to_etrs=Transformer.from_crs(4326,3046,always_xy=True).transform
    def tile(ij):
        i,j=ij
        raw=fetch(source(i,j),out/f'tile{i}_{j}.tif')
        with Image.open(io.BytesIO(raw)) as im:
            return np.array(im)
    keys=[(i,j)for j in range(ROWS)for i in range(COLS)]
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        tiles=dict(zip(keys,pool.map(tile,keys)))
    native=np.block([[tiles[i,j] for i in range(COLS)] for j in range(ROWS)])
    if native.shape!=(HEIGHT*ROWS,WIDTH*COLS) or native.dtype!=np.float32 or not (native.min()>100 and native.max()<600):
        raise ValueError('Missing or invalid native elevation samples')

    # WCS returns the original EPSG:3046 samples in increasing E, decreasing N.
    # Convert game metres to WGS84 exactly as in the orthophoto importer.
    x0,z0,x1,z1=BOUNDS
    z,x=np.mgrid[z0:z1+1,x0:x1+1]
    lon=20.0222+x/(111320*math.cos(math.radians(48.3827)))
    lat=48.3827-z/111320
    east,north=to_etrs(lon,lat)
    pixels=np.stack((ORIGIN[1]-north-.5,east-ORIGIN[0]-.5))
    h=map_coordinates(native,pixels,order=1,mode='constant',cval=np.nan)
    ground=geoid.transform(lon,lat,h,errcheck=True)[2].astype('<f4')
    if not np.isfinite(ground).all():
        raise ValueError('Output bounds exceed the elevation coverage')
    np.savez_compressed(out/'sobotka.npz',ground=ground,native=native)
    meta={
        'credit':'ÚGKK SR (GKÚ Bratislava), CC BY 4.0, DMR 5.0, locality 29 Rimavská Sobota',
        'period':'2019-11-17 through 2020-05-20',
        'licence':'https://creativecommons.org/licenses/by/4.0/',
        'source':'https://www.gku.sk/geoportal/inspire/ukladacie-sluzby/',
        'service':WCS+'?service=WCS&acceptversions=2.0.1&request=GetCapabilities',
        'coverage':COVERAGE,'geoid':GEOID,
        'native':dict(crs='EPSG:3046 ETRS89-TM34',shape=native.shape,vertical='ETRS89 ellipsoid, m',
                      origin_center=[ORIGIN[0]+.5,ORIGIN[1]-.5],step_EN=[1,-1],
                      sha256=hashlib.sha256(native.tobytes()).hexdigest()),
        'ground':dict(shape=ground.shape,origin_game_XZ=[x0,z0],step_XZ=[1,1],
                      vertical='Bpv Baltic 1957, m EPSG:8357',
                      registration='Game XZ to lon,lat at 20.0222,48.3827 with 111320m per degree as in app. '
                                   'pyproj 4326 to 3046 always_xy. Bilinear sampling at cell centres. '
                                   'Vertical correction via GKÚ official grid.',
                      sha256=hashlib.sha256(ground.tobytes()).hexdigest()),
        'tiles':[source(i,j) for i,j in keys]}
    (out/'metadata.json').write_text(json.dumps(meta,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    print(ground.shape,ground.min(),ground.max(),meta['ground']['sha256'])

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out',type=Path)
    convert(parser.parse_args().out)

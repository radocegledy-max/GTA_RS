"""Optional independent terrain control. GKÚ DMR 5.0 locality 29 Rimavská Sobota.
EPSG:3046 via WCS at 4 m spacing. Convert ellipsoidal heights to Bpv with
the official Slovak geoid grid. CC BY 4.0, ÚGKK SR / GKÚ Bratislava.
https://www.gku.sk/geoportal/inspire/ukladacie-sluzby/
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse, io, time, urllib.request
import numpy as np
from PIL import Image
from pyproj import Transformer
from scipy.ndimage import map_coordinates

WCS='https://inspirews.skgeodesy.sk/geoserver/el/ows'
GEOID='https://cdn.proj.org/sk_gku_Slovakia_ETRS89h_to_Baltic1957.tif'
X0,N0=424000,5361600
COLS,ROWS,W,STEP=5,4,1200,4

def tile(cache,w,n,fetch):
    f=cache/f'dmr_{w}_{n}_{W}_{STEP}.tif'
    if not f.exists() and not fetch:
        raise FileNotFoundError(f)
    url=(WCS+'?service=WCS&version=2.0.1&request=GetCoverage&coverageId=el__EL.GridCoverage'
            +f'&format=image/tiff&subset=E({w},{w+W})&subset=N({n-W},{n})&scaleFactor={1/STEP}')
    for attempt in range(3):
        try:
            if f.exists():raw=f.read_bytes()
            else:
                with urllib.request.urlopen(url,timeout=60) as response:raw=response.read(5<<20)
            with Image.open(io.BytesIO(raw)) as im:
                a=im.tag_v2[34264]
                if (im.mode!='F' or max(abs(t-W//STEP) for t in im.size)>2 or im.tag_v2[34735][-1]!=3046
                    or abs(a[3]-w)>STEP or abs(a[7]-n)>STEP or abs(a[0]-STEP)+abs(a[5]+STEP)>.036):
                    raise ValueError(f'Bad WCS transform: {im.mode} {im.size} {im.tag_v2[34735]} {a}')
                h=np.asarray(im)
                if h.min()<100 or h.max()>600:raise ValueError('No DMR data')
            if not f.exists():f.write_bytes(raw)
            return h,a
        except (OSError,KeyError):
            if attempt==2 or f.exists():raise
            time.sleep(2**(attempt+1))

def control(cache,fetch=False):
    geoidfile=cache/'geoid.tif'
    if not geoidfile.exists() and fetch:
        with urllib.request.urlopen(GEOID,timeout=60) as res:geoidfile.write_bytes(res.read(4<<20))
    geoid=Transformer.from_pipeline('+proj=vgridshift +grids='+str(geoidfile.resolve()))
    project=Transformer.from_crs(4326,3046,always_xy=True).transform
    keys=[(i,j)for j in range(ROWS)for i in range(COLS)]
    with ThreadPoolExecutor(2) as pool:
        parts=dict(zip(keys,pool.map(lambda ij:tile(cache,X0+ij[0]*W,N0-ij[1]*W,fetch),keys)))
    def ground(x,z):
        lon=20.0222+x/(111320*np.cos(np.deg2rad(48.3827)))
        lat=48.3827-z/111320
        e,n=project(lon,lat)
        # WCS rounds subset limits independently, so each output grid
        # can have a slightly different spacing. Sample in its own affine
        # transform; leave uncovered edge cells as missing controls.
        h=np.full(len(e),np.nan)
        for grid,a in parts.values():
            i=(n-a[7])/a[5]-.5
            j=(e-a[3])/a[0]-.5
            inside=(i>=0)&(i<=grid.shape[0]-1)&(j>=0)&(j<=grid.shape[1]-1)
            if inside.any():
                h[inside]=map_coordinates(grid,[i[inside],j[inside]],order=1)
        ok=np.isfinite(h)
        h[ok]=geoid.transform(lon[ok],lat[ok],h[ok],errcheck=True)[2]
        return h
    return ground

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache',type=Path)
    args=parser.parse_args()
    args.cache.mkdir(exist_ok=True,parents=True)
    test=control(args.cache,True)
    print(test(np.array([-62.45,-112.47,-102.23]),np.array([445.,436.27,422.05])))

"""Ortofotomozaika SR © GKÚ Bratislava, NLC. Project into the local metric grid.

Use a private working folder. Do not distribute the reference imagery.
https://www.gku.sk/geoportal/zbgis/ortofotomozaika/"""
import math,sys,urllib.request as http
from pathlib import Path
import numpy as np
from pyproj import Transformer
import cv2 as cv
import json

root=Path(__file__).resolve().parents[1]
folder=Path(sys.argv[1])
folder.mkdir(exist_ok=True,parents=True)
cv.setNumThreads(1)
src='https://zbgis.skgeodesy.sk/zbgis/rest/services/Ortofoto_hres/MapServer/export'
origin=json.loads((root/'public/data/rimavska-sobota-osm.json').read_text())['origin']
span=json.loads((root/'public/data/rimavska-sobota-dem.json').read_text())['span']
lat,lon=origin['lat'],origin['lon']
to_web=Transformer.from_crs(4326,3857,always_xy=True).transform
def project(x,z):
    return to_web(lon+x/(111320*math.cos(math.radians(lat))),lat-z/111320)

def fetch(x0,z0,x1,z1,size):
    left,top=project(x0,z0)
    right,bottom=project(x1,z1)
    # ArcGIS fits the requested extent to the output aspect ratio.
    res=max(right-left,top-bottom)/size
    cx,cy=.5*(left+right),.5*(top+bottom)
    pad=res*size*.5
    bbox=','.join(f'{v:.6f}' for v in (cx-pad,cy-pad,cx+pad,cy+pad))
    url=f'{src}?bbox={bbox}&bboxSR=3857&imageSR=3857&format=jpg&size={size},{size}&f=image'
    dest=folder/f'ortho-{x0}-{z0}-{size}.jpg'
    if not dest.exists():
        print('Export',url)
        content=http.urlopen(url,timeout=80).read()
        if not content.startswith(b'\xff\xd8'):raise ValueError(content[:400])
        dest.write_bytes(content)
    img=cv.imread(str(dest))
    assert img.shape==(size,size,3)
    t=(np.arange(size)+.5)/size
    x,y=project(x0+t*(x1-x0),z0+t*(z1-z0))
    u=(x-(cx-pad))/res-.5
    v=((cy+pad)-y)/res-.5
    # OpenCV separates remap coordinates. Each output row has constant northing.
    return cv.remap(img,*np.meshgrid(u.astype('f'),v.astype('f')),cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)

extent=8192
n=int(sys.argv[2]) if len(sys.argv)>2 else 2
sz=extent//n
result=np.empty((extent,extent,3),np.uint8)
for i in range(n):
    for j in range(n):
        tile=fetch(span*(j/n-.5),span*(i/n-.5),span*((j+1)/n-.5),span*((i+1)/n-.5),sz)
        result[i*sz:(i+1)*sz,j*sz:(j+1)*sz]=tile
assert cv.imwrite(str(folder/'rs-zbgis.png'),result,[cv.IMWRITE_PNG_COMPRESSION,1])
print('Stored 8192²')

"""Generate Sobôtka house roof plans in game metres.

Use Python 3, py_straight_skeleton 0.1.0, Shapely 2, NumPy and Pillow.
Run python scripts/sobotka_homes.py after sobotka_buildings.py.
Source imagery: Esri, Vantor, Earthstar Geographics and the GIS User
Community. Reviewed roof breaks and samples: Ortofotomozaika SR,
GKÚ Bratislava and NLC (ZBGIS/Ortofoto_hres).
Geometry uses the local OSM and INSPIRE footprints. A pitched
roof skeleton is a reconstruction from the footprint. Its planes are not
a survey of the actual roof heights.
"""
import json
from pathlib import Path
from collections import Counter

import numpy as np
from PIL import Image
from py_straight_skeleton import compute_skeleton
import shapely as sh
from shapely.ops import nearest_points

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'src/data'
TEX = ROOT / 'public/textures'
# Reviewed stepped pairs of opposing edges, one pair per OSM dwelling.
# The Sobôtka rows have 6, 8, 9 and 5 sections respectively. Repeated
# low-contrast roofs have their own distinct membrane colours.
ROWS = {6185:(13,11,6), 6278:(0,30,8), 6442:(18,16,9), 6452:(9,7,5)}
# Four matching residential blocks at Sobôtka 92–99 have pale or grey
# slab roofs with rooftop fittings visible from overhead.
SLABS = {6059,6232,6244,6312}
# Sobôtka 57–64: the same nearly square 9–11 m plan on eight consecutive
# lots. The continuous membranes lack a visible diagonal hip or a ridge.
# The same low-relief profile occurs on the 7 m high houses 42,44,46,50,52.
# This is a visual classification, not a measured pitch.
LOW_ROOFS = {6122,6291,6370,6429,6468,6384,6251,6403,
             6417,6418,6170,6079,6373}
# OSM way 62071369 has roof:shape=gabled and one attic level.
GABLE = 6385

# Individual checks against the high-resolution orthophoto. A strong split
# in the middle alone is ambiguous: on 6112 and 6126, for instance, the
# diagonal hips are visible at both ends. The older 62 cm image lost them.
# A value of 0 puts the gable on edges 0 and 2, 1 on edges 1 and 3. Use
# the actual ridge direction even on short-axis ridges (6164, 6287, 6344).
ORTHO_GABLES = {
    6074:1, 6089:0, 6164:1, 6184:1, 6216:0, 6224:1, 6287:1,
    6344:0, 6363:0, 6380:0, 6381:0, 6396:0, 6415:1, 6493:0,
}
ORTHO_HIPS = {6107,6112,6126,6136,6263,6400,6485}
# Membranes, terraces and low shed attachments. These include the wings
# around the existing flat slabs. Modelling low slopes as flat retains
# their outline and the registered top where available.
ORTHO_LOW = {
    6078,6117,6125,6131,6152,6173,6182,6194,6253,6267,6275,6277,6279,
    6295,6313,6317,6320,6338,6372,6377,6409,6424,6430,6431,6451,6476,
}
# Robust sRGB samples from visually checked roofs, recorded separately so
# regeneration needs no network and the image need not be redistributed.
# GKÚ/NLC, game grid x=[-2760,-1860], z=[-1250,-50], 1440 px per 300 m.
# Inset the footprint 1.6 m (0.65 m on the narrow surround 6152). Use
# the median after rejecting vegetation, deep shadow and outliers.
ORTHO_RGB = {
    6059:'c3d5d8', 6070:'706d74', 6073:'777f85', 6074:'ba9785', 6078:'878e91',
    6087:'c16969', 6088:'d79c77', 6089:'c87d6a', 6091:'97b6ca', 6102:'696e75',
    6107:'aa6660', 6112:'a2605f', 6113:'e7ad87', 6114:'2e2f41', 6116:'3e4253',
    6117:'c2c6c0', 6125:'909696', 6126:'d29378', 6133:'6b7076', 6141:'636972',
    6143:'333448', 6151:'d7a084', 6152:'aeb7ba', 6173:'b6c5ca', 6174:'727a7f', 6175:'444759',
    6182:'838d8c', 6184:'ea6f62', 6193:'3d3e51', 6194:'e2f3fa', 6197:'584d55',
    6202:'dba17b', 6213:'cd8f6e', 6216:'95b1c3', 6224:'d38562', 6227:'7d93a4',
    6237:'708199', 6241:'5b5f67', 6245:'53545f', 6251:'d4eef9', 6253:'cadfe9',
    6263:'e0a882', 6265:'606670', 6267:'c0c5bc', 6271:'c88d6f', 6275:'7d828b',
    6277:'6f7984', 6279:'d7ddd9', 6281:'6e737a', 6287:'f29475', 6295:'b2d0e3',
    6296:'a4c0ce', 6301:'787983', 6306:'c48768', 6313:'676b6f', 6317:'5d6b78',
    6320:'989e9f', 6322:'8598ab', 6329:'30344c', 6337:'404454', 6344:'595258',
    6349:'9fb6bf', 6356:'5a6875', 6363:'5f4544', 6372:'cbdadb', 6377:'8e9a9f',
    6380:'484b55', 6381:'8a5251', 6396:'91605c', 6400:'3e455a', 6409:'6d5c65',
    6411:'68686f', 6415:'b6d6e3', 6423:'313349', 6424:'bac3c8', 6427:'2c3048',
    6430:'c5cecd', 6431:'8997a3', 6450:'667585', 6451:'737c85', 6462:'abc5d1',
    6465:'282a3e', 6471:'d39a7c', 6485:'cc947a', 6491:'617b91', 6493:'e39d81',
}


def read(path):
    return json.loads(path.read_bytes())


def linear(rgb):
    x = rgb / 255.
    return np.where(x < .04045, x/12.92, ((x+.055)/1.055)**2.4)


def materials():
    result = {}
    for key, name, tint in [('roofTerra','Roof_Terracotta','f4ece6'),
                            ('roofSlate','Roof_Slate','d6dce4'),
                            ('roofFlatWhite','Plaster_Stucco','dcdedf')]:
        with Image.open(TEX / ('T_HF_'+name+'.jpg')) as im:
            rgb = np.asarray(im.convert('RGB')).mean((0,1))
        result[key] = linear(rgb) * linear(np.array(list(bytes.fromhex(tint))))
    return result


def sample(image, shape):
    # The peak of paired edge contrasts on detached roofs was one metre
    # north of the footprint. Shift the sample only. Leave walls in place.
    interior = shape.buffer(-1.25)
    if interior.is_empty:
        return
    h,w = image.shape[:2]
    dx,dz = 1260/w,4032/h
    x0,z0,x1,z1 = interior.bounds
    u = np.arange(max(0,int((x0+3276)/dx)),min(w,int((x1+3276)/dx)+1))
    v = np.arange(max(0,int((z0+2015)/dz)),min(h,int((z1+2015)/dz)+1))
    i,j = np.meshgrid(u,v)
    keep = sh.contains_xy(interior,(i+.5)*dx-3276,(j+.5)*dz-2015)
    pixels = image[j[keep],i[keep]].astype(float)
    r,g,b = pixels.T
    valid = (g>35) & (g<254) & (g<(r+b)/2+11) & (g<np.maximum(r,b)+5)
    if valid.sum()<max(12,.63*len(pixels),.5*interior.area/dx/dz):
        return
    mid = np.median(pixels[valid],axis=0)
    error = np.abs(pixels[valid]-mid).mean(axis=1)
    if np.median(error)>34:
        return
    return np.median(pixels[valid][error<=48],axis=0)


def tint(rgb, base):
    # Use the same linear-RGB, per-thousand convention as roofs_survey.py.
    x = 255*(1.055*base**(1/2.4)-.055)
    target = np.clip(rgb+(rgb-rgb.mean())*.12, 41, 222)
    return np.rint(1000*np.clip(linear(.24*x+.76*target)/base,.22,10)).astype(int).tolist()


def sections(p, i):
    first,back,n = ROWS[i]
    assert len(p)==n*4
    indices = []
    # Choose the inside corners of each step. A line between those
    # corners partitions the joined footprint without covering any yard.
    for j in range(n-1):
        a,b = first+2*j+1, (back-2*j-1)%len(p)
        cut = []
        for k in (a,b):
            v = p[(k+1)%len(p)]-p[k]
            d = p[k]-p[k-1]
            cut.append(k if d[0]*v[1]-d[1]*v[0]>0 else (k+1)%len(p))
        indices.append(cut)
    starts = [(first,(back+1)%len(p))] + indices
    ends = indices + [((first+2*n-1)%len(p),(back-2*n+2)%len(p))]
    def run(a,b):
        return [(a+j)%len(p) for j in range((b-a)%len(p)+1)]
    parts = [run(a,c)+run(d,b) for (a,b),(c,d) in zip(starts,ends)]
    shapes = [sh.Polygon(p[part]) for part in parts]
    assert all(g.is_valid for g in shapes)
    assert sh.union_all(shapes).symmetric_difference(sh.Polygon(p)).area < .001
    return parts


def skeleton(eaves):
    # Positive X, positive Z in Shapely; reverse the game's clockwise ring.
    sk = compute_skeleton(eaves[::-1].tolist(),[])
    nodes = np.array([[v.position.x,v.position.y,v.time] for v in sk.nodes])
    nodes[:,2] /= nodes[:,2].max()
    nodes = nodes.round(5)
    faces = [f[:-1] for f in sk.get_faces()]
    polys = [sh.Polygon(nodes[f,:2]) for f in faces]
    total = sum(g.area for g in polys)
    if not all(g.is_valid and g.area>.00001 for g in polys):
        return
    if abs(total-sh.Polygon(eaves).area)>.002 or sh.union_all(polys).area<total-.002:
        return
    # Eave vertices already live on the plan. Store internal nodes only.
    return dict(ridges=nodes[len(eaves):].tolist(),faces=faces)


def overhang(shape, p, nearby):
    # Preserve vertex correspondence for the soffit. Avoid touching
    # neighbouring eaves, especially along a garage or a party wall.
    if any(shape.distance(g)<1 for g in nearby):
        return p
    outer = shape.buffer(.32,join_style=2)
    if not outer.is_valid or outer.geom_type!='Polygon':
        return p
    ring = np.array(outer.exterior.coords[:-1]).round(3)
    if len(ring)!=len(p):
        return p
    ring = np.roll(ring,-np.argmin(np.linalg.norm(ring-p[0],axis=1)),axis=0)
    if np.linalg.norm(ring-p,axis=1).max()>.58:
        return p
    return ring


def entry(plan, p, roads, nearby):
    # Prefer the nearest exposed segment visible from an actual street
    # instead of the longest wall, which often runs back into the yard.
    options = []
    for j,(a,b) in enumerate(zip(p,np.roll(p,-1,axis=0))):
        length = np.linalg.norm(b-a)
        if length<3.6 or plan['f'][j]&1:
            continue
        mid = sh.Point((a+b)*.5)
        road = roads.geometries[roads.nearest(mid)]
        pt = nearest_points(mid,road)[1]
        dist = mid.distance(pt)
        if not 1<dist<36:
            continue
        direction = (np.array(pt.coords[0])-(a+b)*.5)/dist
        dx,dz = (b-a)/length
        alignment = direction @ [-dz,dx]
        if alignment<.75:
            continue
        path = sh.LineString([mid,pt])
        if any(path.intersects(other) for other in nearby):
            continue
        options.append((dist/alignment - min(8,length)*.25,j))
    if options:
        return min(options)[1]


def visible_gable(p, raster, shape):
    """Approximate roof type only where a clear central split runs end to end.

    Both end thirds and the middle third must have a consistent brightness
    change across the ridge. A single bright patch can be a skylight.
    """
    if len(p)!=4:
        return
    e=np.roll(p,-1,axis=0)-p
    lengths=np.linalg.norm(e,axis=1)
    j=int(np.argmax(lengths))
    u=e[j]/lengths[j]
    if abs(u@e[j-1])/lengths[j-1]>.075:
        return
    basis=np.array([u,[-u[1],u[0]]])
    center=p.mean(0)
    q=(p-center)@basis.T
    x,z=np.meshgrid(*(np.arange(l+.6,r-.6,.65) for l,r in zip(q.min(0),q.max(0))))
    rows,cols=x.shape
    if rows<8 or cols<11:
        return
    X,Z=basis.T@np.vstack([x.ravel(),z.ravel()])+center[:,None]
    if not sh.contains_xy(shape,X,Z).all():
        return
    h,w=raster.shape[:2]
    # Same registration as sample(); bilinear interpolation at 65 cm.
    col,row=(X+3276)*w/1260-.5,(Z+2015)*h/4032-.5
    if col.min()<0 or col.max()>=w-1 or row.min()<0 or row.max()>=h-1:
        return
    i,k=col.astype(int),row.astype(int)
    a,b=col-i,row-k
    brightness=sum(raster[k+y,i+x].mean(1)*f for x,y,f in
                   [(0,0,(1-a)*(1-b)),(1,0,a*(1-b)),(0,1,(1-a)*b),(1,1,a*b)]).reshape(rows,cols)
    scores=[]
    for band in np.array_split(brightness[:,1:-1],3,axis=1):
        profile=np.median(band,axis=1)
        delta=np.median(profile[int(.58*rows):int(.89*rows)])-np.median(profile[int(.1*rows):int(.42*rows)])
        gradient=np.diff(profile)*np.sign(delta)
        central=gradient[int(.29*rows):int(.70*rows)]
        if abs(delta)<22 or central.max()<.24*abs(delta):
            return
        scores.append(delta)
    if np.std(scores)<.47*abs(np.mean(scores)):
        return {'gable':True,'gableEdge':(j+1)%2,'contrast':np.rint(scores).astype(int).tolist()}


def generate():
    plans = read(DATA/'sobotka.json')
    city = read(ROOT/'public/data/rimavska-sobota-osm.json')
    streets = city['roads'] + read(DATA/'sobotka-roads.json')['roads']
    roads = sh.STRtree([sh.LineString(s['p']) for s in streets if len(s['p'])>1])
    footprints = [sh.Polygon(r['p']) for r in plans+city['buildings'] if len(r['p'])>=3]
    index = sh.STRtree(footprints)
    with Image.open(TEX/'RS_Sobotka_Ortho.jpg') as image:
        raster = np.asarray(image.convert('RGB'))
    bases = materials()
    result = {}
    for j,b in enumerate(plans):
        i = b['i']
        if b['c']!='house' and i not in ROWS:
            continue
        p = np.array(b['p'])
        shape = footprints[j]
        nearby = [footprints[k] for k in index.query(shape.buffer(36)) if k!=j]
        info = {}
        flat = i in SLABS or i in LOW_ROOFS or i in ROWS or i in ORTHO_LOW
        rgb = (np.array(list(bytes.fromhex(ORTHO_RGB[i])), dtype=float)
               if i in ORTHO_RGB else sample(raster,shape))
        if flat:
            info['flat'] = True
        if rgb is not None:
            r,g,blue = rgb
            key = 'roofFlatWhite' if flat else 'roofTerra' if r>g*1.17 and r>blue*1.16 else 'roofSlate'
            info.update(material=key, rgb=tint(rgb,bases[key]))
            if i in ORTHO_RGB:
                info["colourSource"] = "zbgis-west"
        if i in ROWS:
            front,_,count = ROWS[i]
            info['entry'] = [front+2*k for k in range(count)]
            info['sections'] = []
            for part in sections(p,i):
                tone = sample(raster,sh.Polygon(p[part]))
                if tone is None:
                    raise ValueError(f'Check individual section {i}, {part}')
                info['sections'].append([part,tint(tone,bases['roofFlatWhite'])])
        else:
            edge = entry(b,p,roads,nearby)
            if edge is not None:
                info['entry'] = [edge]
        gable = None
        if i in ORTHO_GABLES:
            assert len(p) == 4 and not flat, i
            gable = {'gable':True, 'gableEdge':ORTHO_GABLES[i]}
        elif not flat and rgb is not None and i!=GABLE and i not in ORTHO_HIPS:
            gable = visible_gable(p,raster,shape)
        if i==GABLE:
            info['gable'] = True
        elif gable:
            info.update(gable)
        elif not flat:
            eaves = overhang(shape,p,nearby)
            try:
                mesh = skeleton(eaves)
            except (RuntimeError, ValueError, ArithmeticError) as err:
                print(i,'skipping unstable skeleton',type(err).__name__)
                mesh = None
            if mesh:
                if not np.array_equal(eaves,p):
                    info['eaves'] = eaves.tolist()
                info.update(mesh)
        if info:
            result[i] = info
    return result


if __name__=='__main__':
    houses = generate()
    print(len(houses),Counter(k for row in houses.values() for k in row))
    (DATA/'sobotka-homes.json').write_text(json.dumps(houses,separators=(',',':'),allow_nan=False)+'\n')

"""Review and orthorectify additional XGRIDS views against SRF1 wall planes.

    python scripts/select_drive_views.py INPUT OUTPUT selection-drive.json

INPUT holds original JPGs and cams*.csv (or panoramicPoses.csv). The reviewed
record stores the frame name, fractions along the wall, projected top and
bottom in metres, the slope and offset of a local LiDAR plane, and a scalar
exposure correction. Preserve the crop plan with its matching SRF1 tiles.
"""
import json
import sys
from pathlib import Path
from collections import defaultdict

import cv2
import numpy as np
from project_facades import load_walls, camera, surface
from bake_lidar_facades import scanner_in_foreground, EXCLUDED_PANORAMAS


def read_poses(source):
    poses={}
    for csv in list(source.rglob('panoramicPoses.csv')) + list(source.rglob('cams*.csv')):
        for raw in csv.read_text(encoding='utf-8-sig').splitlines():
            if raw.startswith('#') or not raw.strip():
                continue
            row = raw.replace(',', ' ').split()
            if len(row)<9 or not row[2].startswith('-3'):
                continue
            name = Path(row[1]).name
            if name not in EXCLUDED_PANORAMAS:
                poses[name] = camera(row)
    return poses


def blocked(img):
    if scanner_in_foreground(img[:,:,::-1]):
        return True
    b,g,r=cv2.split(img.astype('f'))
    hi=np.uint8((g>143)&(g-r>16)&(g>b*1.65)&(r>b*1.19))
    n,_,stats,_=cv2.connectedComponentsWithStats(hi)
    return n>1 and stats[1:,4].max()>=max(hi.size*.0015,16)


def project(w, spec, panorama, pose, ppm):
    c,R = pose
    plane=spec['slope'],spec['offset']
    scale=min(ppm,2024/max(w['seg'],w['h']))
    width=round(w["seg"]*scale*spec.get("span",1))
    height=round(w['h']*scale)
    along=np.linspace(w['seg']*spec.get('left',0), w['seg']*spec.get('right',1), width, dtype=np.float32)
    normal=plane[0]*along+plane[1]
    x=w['x0']+along*w['tx']+normal*w['nx']-np.float32(c[0])
    z=w['z0']+along*w['tz']+normal*w['nz']-np.float32(c[2])
    y=np.linspace(spec['top'],spec['base'],height,dtype=np.float32)[:,None]-spec.get("cameraHeight",1.9)
    # The 3D basis includes the rotation between the survey and local grid.
    a,b,d=[q[0]*x + q[1]*y + q[2]*z for q in np.linalg.inv(R).astype(np.float32)]
    az=(.5+np.arctan2(a,d)/(2*np.pi))*panorama.shape[1]
    el=(.5+np.arctan2(b,np.hypot(a,d))/np.pi)*panorama.shape[0]
    photo=cv2.remap(panorama,az,el,cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
    gain=spec.get('gain',1.)
    return np.clip(photo.astype('f')*gain,0,255).astype('uint8') if gain!=1. else photo


def produce(source, dest, specs):
    dest.mkdir(exist_ok=True,parents=True)
    views=read_poses(source)
    model={w['key']:w for w in load_walls() if w['key'] in specs}
    by_image=defaultdict(list)
    for key,spec in specs.items():
        if not (0 <= spec.get('left',0) < spec.get('right',1) <= 1 and spec['top']>spec['base']):
            raise ValueError(f'Invalid crop for {key}')
        slope,offset,_,n=surface(model[key])
        if abs(slope)>.16 or n<50 or abs(slope-spec['slope'])>.015 or abs(offset-spec['offset'])>.07:
            raise ValueError(f'Review the laser plane for {key} before reprojecting')
        by_image[spec['image']].append(key)
    files={p.name:p for p in source.rglob('*.jpg') if p.name in by_image}
    approved={}
    for name,keys in by_image.items():
        if name not in views:
            raise ValueError(f'No eligible pose for {name}')
        panorama=cv2.imread(str(files[name]))
        if panorama is None or abs(panorama.shape[1]/panorama.shape[0]-2)>.05:
            raise ValueError(f'Unusable panoramic camera image {name}')
        for key in keys:
            spec=specs[key]
            p=project(model[key],spec,panorama,views[name],45)
            if blocked(p):
                print('Flagged',key,name,flush=True)
                continue
            if not cv2.imwrite(str(dest/(key+'.png')),p):
                raise OSError(key)
            approved[key]=[name]
    (dest/'selection.json').write_text(json.dumps(approved,indent=2))
    print('Selected',len(approved),'views from',len(by_image),'panoramas')


if __name__=='__main__':
    source,dest,plan=map(Path,sys.argv[1:])
    produce(source,dest,json.loads(plan.read_text()))

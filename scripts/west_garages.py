"""Add the Západ 4 garage wall survey from the scan-only Colab checkpoint.

Run with the zip from parts/ and --apply. All west-facing models keep their
identifiers. The reference atlas is for inspection only. Estimate door
colours using only measured cells from the inner half of each gate.
"""
import argparse
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import numpy as np
import bake_lidar_facades as walls
from merge_west_facades import ROOT, INDEX, IMAGES, extract, pack, publish, require, unique

def collect(archive,work):
    plans={b['i']:b for b in json.loads((ROOT/'src/data/sobotka.json').read_bytes())}
    colours={}
    acc=work/'acc'
    acc.mkdir()
    with ZipFile(archive) as z:
        for name in sorted(z.namelist()):
            if not re.fullmatch(r'w_\d+_\d+\.npz',name):continue
            k=name[2:-4]
            i,edge=map(int,k.split('_'))
            b=plans.get(i)
            if not b or b['c']!='garage' or not b.get('roofY'):continue
            require(z.getinfo(name).file_size<8_000_000,'Wall too large')
            path=acc/name
            path.write_bytes(z.read(name))
            with np.load(path,allow_pickle=False) as data:
                h,w=int(data['ph']),int(data['pw'])
                counts=data['cnt'].reshape(h,w)
                if edge!=b.get('garageEntry'):continue
                # Retain the game's existing opening count. Column zero
                # follows the first vertex of the corresponding wall.
                n=max(1,round(w/20/3.45))
                samples=[]
                for j in range(n):
                    crop=np.s_[h//4:3*h//4,int(w*(j+.25)/n):int(w*(j+.75)/n)]
                    nz=counts[crop]>0
                    if nz.mean()<.65:
                        samples.append(None)
                        continue
                    rgb=[int(round(np.median(data['s'+c].reshape(h,w)[crop][nz]/counts[crop][nz]))) for c in 'rgb']
                    require(min(rgb)>=0 and max(rgb)<=255,'Invalid RGB')
                    samples.append(rgb)
                if any(samples):colours[k]=samples
    walls.WALL_CACHE=str(acc)
    walls.ATLAS_DIR=str(work/'public'/IMAGES)
    walls.OUT_JSON=str(work/'public'/INDEX)
    (work/'public'/INDEX.parent).mkdir(parents=True)
    walls.pack_atlases()
    source=json.loads(Path(walls.OUT_JSON).read_bytes(),object_pairs_hook=unique)
    require(source['facades'] and len(source['atlases'])==1,'Expected Západ 4 garage subset')
    images=extract(work,source,source['facades'])
    return images,{k:v for k,v in colours.items() if k in images}

def run(archive,apply=False):
    with TemporaryDirectory() as tmp:
        images,colours=collect(archive,Path(tmp))
    target=ROOT/'public'
    before=(target/INDEX).read_bytes()
    city=json.loads(before,object_pairs_hook=unique)
    dest=ROOT/'src/data/west-gates.json'
    page=len(city['atlases'])
    new={k:v for k,v in images.items() if k not in city['facades']}
    require(not set(new).intersection(city['extensions']['replaced']),'Existing extension')
    encoded=json.dumps(colours,sort_keys=True,separators=(',',':'))+'\n'
    if dest.exists():require(dest.read_text()==encoded,'Door samples changed')
    print(len(images),'valid walls,',len(new),'new,',len(colours),'door samples')
    if apply and new:
        refs,data=pack(new,page)
        name=f'survey_{page:02d}_gates.png'
        require(name not in city['atlases'],'Unexpected existing atlas')
        city['facades'].update(refs)
        city['extensions']['replaced'].update(dict.fromkeys(refs))
        city['atlases'].append(name)
        publish(target,before,city,name,data)
    if apply:dest.write_text(encoded)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive',type=Path)
    parser.add_argument('--apply',action='store_true')
    a=parser.parse_args()
    run(a.archive,a.apply)

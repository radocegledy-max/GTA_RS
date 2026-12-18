"""Generate upper roof outlines for reviewed commercial and historic plans.

Run at the repository root with python3 -B scripts/commercial_roofs.py.
The measurements below are estimates from two orthogonal plotted SRF1
sections per footprint, with Y relative to yg+0.14. For a pitched roof
the entries are (wall eave, crest, inset in metres, optional material).
The horizontal extent of an unobserved slope is estimated by insetting
the footprint. Keep ridges separate on multi-wing buildings. A separate
flat list records observed parapet heights, before subtracting 42 cm.
"""
import argparse
import subprocess
import json
import numpy as np
from house_roof_review import PROJECT, candidates, extract, roof_samples
from pathlib import Path

from shapely.geometry import Polygon

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/data/commercial-roofs.json'

# Leave the registered wall at 2527 exactly as fitted, and model the broad
# sloping bands on both wings. Ignore narrow spires at 2408, 1664, 2405,
# 2910 and 4801 when selecting the common roof of the larger complex.
PITCHED = {
    5552: (3.96, 6.1, 3.8, 'roofTerra'),
    2527: (15.12, 20.82, 6.9, 'roofSlate'),
    2408: (15.32, 21.17, 4.82),
    1664: (10.61, 16.35, 6.13),
    2910: (12.01, 16.29, 4.51),
    4801: (17.07, 21.13, 5.26),
    2405: (15.93, 17.14, 2.73),
    5069: (11.41, 17.09, 6.23, 'roofSlate'),
    3848: (8.64, 13.41, 15.6, 'roofSlate'),
    4615: (4.38, 10.63, 6.24, 'roofSlate'),
    2561: (10.26, 15.31, 5.83, 'roofSlate'),
    4491: (6.28, 7.7, 8.29),
    4731: (9.74, 14.19, 6.62, 'roofTerra'),
    # Preserve the individual storefront survey on Cukrovarská.
    4165: (4.1, 7.3, 5.72),
    1610: (4.18, 8.46, 5.36),
    5546: (4.09, 7.81, 5.28, 'roofTerra'),
    2566: (12.45, 15.63, 5.12, 'roofSlate'),
    4181: (4.42, 9.17, 5.88, 'roofTerra'),
    2529: (12.03, 16.37, 5.27),
    4224: (9.08, 13.51, 5.09, 'roofSlate'),
    1360: (4.9, 7.68, 6.34, 'roofSlate'),
    2569: (8.57, 11.84, 5.13, 'roofSlate'),
    4710: (11.52, 14.86, 6.11),
    2457: (5.66, 10.41, 6.04, 'roofTerra'),
    2385: (7.43, 10.28, 6.13, 'roofSlate'),
    4901: (6.98, 10.36, 7.11, 'roofTerra'),
    5071: (7.89, 11.84, 4.72, 'roofSlate'),
    2576: (11.36, 16.07, 4.51, 'roofTerra'),
    2390: (4.64, 8.65, 5.65, 'roofSlate'),
    5313: (7.9, 11.14, 5.61, 'roofSlate'),
    2435: (5.54, 10.68, 5.47, 'roofTerra'),
    2526: (7.05, 10.42, 7.56, 'roofTerra'),
    2572: (9.03, 12.35, 5.17, 'roofTerra'),
    5296: (4.13, 8.46, 5.83, 'roofTerra'),
    2362: (7.08, 9.74, 5.27, 'roofSlate'),
    2388: (9.46, 15.36, 4.91, 'roofTerra'),
    2389: (9.31, 14.78, 4.94, 'roofTerra'),
    2807: (6.46, 9.88, 5.51, 'roofTerra'),
    6: (8.96, 11.37, 4.26, 'roofTerra'),
    2010: (8.31, 11.43, 5.81, 'roofTerra'),
    4372: (4.89, 9.06, 3.84, 'roofSlate'),
    2525: (5.83, 9.04, 5.74, 'roofSlate'),
    1772: (5.29, 7.73, 3.92, 'roofSlate'),
    2811: (10.58, 12.64, 5.4, 'roofTerra'),
    19: (7.03, 9.61, 6.27, 'roofSlate'),
    4733: (10.53, 14.49, 5.64),
    4844: (8.89, 12.33, 5.62, 'roofTerra'),
    2146: (7.44, 10.69, 5.89, 'roofTerra'),
    1794: (5.1, 7.12, 4.14, 'roofSlate'),
    4657: (15.57, 19.06, 7.35),
    1336: (7.93, 11.41, 5.55, 'roofTerra'),
    2395: (7.8, 12.96, 5.57),
    4664: (6.51, 10.76, 5.13, 'roofTerra'),
    2156: (3.99, 7.38, 2.91),
    2909: (7.08, 11.1, 4.24),
    5374: (4.6, 7.12, 6.35, 'roofSlate'),
    3020: (7.12, 10.49, 5.82),
}

# Main parapet only. Exclude aerials, adjacent tall wings and trees.
PARAPET = {
    923:7.52, 2352:9.38, 1797:12.4, 1617:7.13, 4088:11.46,
    20:10.49, 1279:7.45, 2075:8.61, 3108:8.52, 3118:9.33,
    4089:8.71, 4092:8.73, 4120:11.2, 4352:19.31, 5361:12.58,
}


def rings(b, distance):
    poly = Polygon(b['p'])
    assert poly.is_valid and not b.get('ho')
    # Avoid a pinched or collapsed ridge on a tapered wing. All coordinates
    # are rounded before the containment and separation tests.
    for _ in range(20):
        inner = poly.buffer(-distance,join_style='mitre')
        result = []
        for wing in getattr(inner, 'geoms', [inner]):
            if wing.area < .24 or wing.interiors:
                continue
            ring = [[round(x,3),round(z,3)] for x,z in list(wing.exterior.coords)[:-1]]
            shape = Polygon(ring)
            if (shape.is_valid and poly.contains(shape) and shape.minimum_clearance>.015
                    and all(not shape.intersects(Polygon(q)) for q in result)):
                result.append(ring)
        if result:
            return result
        distance *= .96
    raise ValueError(f"No valid upper outline for {b['i']}")


def build():
    models = {b['i']:b for b in json.loads((ROOT/'public/data/rs-buildings-3d.json').read_text())}
    result = {}
    for i, (h,crest,distance,*material) in PITCHED.items():
        result[i] = dict(h=h,crest=crest,rings=rings(models[i],distance))
        if material:
            result[i]['material']=material[0]
    for i,top in PARAPET.items():
        result[i] = dict(h=round(top-.42,2))
    return result


def refine(result,cache):
    # Hold the reviewed heights fixed and test alternative ridge orientations
    # only when a continuous upper surface was sampled. Fit one checkerboard
    # of 2 m squares, and retain a change only if the other agrees. A sparse
    # view of a gable or a wall cannot reliably constrain a second direction.
    rows={r['id']:r for r in json.loads((ROOT/'public/data/rs-city-audit.json').read_text())['buildings']}
    plans=[rows[i] for i in PITCHED]
    points=extract(plans) if not cache else {}
    for row in plans:
        i=row['id']
        spec=result[i]
        # Never change a group of distinct ridges into a single deck.
        if len(spec['rings'])>1 or i in (2408,4801,2910):
            continue
        data=np.load(cache/f'{i}.npz')['data'] if cache else points[i]
        h=spec['h']
        xyz=roof_samples(dict(row,h=h),data)
        if xyz is None:
            continue
        x,z,y=xyz.T
        train=(np.floor(x/2)+np.floor(z/2))%2==0
        test=~train
        if min(train.sum(),test.sum())<32:
            continue
        options=[spec['rings']]+[[q] for q in candidates(row['p'])]
        task=dict(id=i,outer=row['p'],points=xyz[:,:2].tolist(),options=options)
        values=json.loads(subprocess.check_output(
            ['node','--input-type=module','-e',PROJECT],cwd=ROOT,
            input=json.dumps([task]).encode()))[str(i)]
        fits=[]
        for k,r in enumerate(values):
            if not r:
                continue
            fraction=np.array(r)*.00001
            error=abs(y-h-fraction*(spec['crest']-h))
            if k and (fraction[train].std()<.15 or
                      ((fraction>.7)&(error<.65)&train).sum()<7):
                continue
            fits.append((np.minimum(2,error[train]).mean(),k,error[test].mean()))
        if not fits or fits[0][1]!=0:
            raise ValueError(f'Check triangulation {i}')
        _,best,mae=min(fits)
        previous=fits[0][2]
        print(i, 'tested', int(test.sum()), 'error', round(previous,2),round(mae,2),flush=True)
        if mae<.95 and mae<previous*.87:
            spec['rings']=options[best]


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--cache',type=Path,help='Optional registered per-footprint SRF1 cache as for house_roof_review.py')
    data=build()
    refine(data,parser.parse_args().cache)
    OUT.write_text(json.dumps(data,sort_keys=True,separators=(',',':'))+'\n')
    print(len(data),'plans,',sum(len(r.get('rings',[])) for r in data.values()),'upper rings')

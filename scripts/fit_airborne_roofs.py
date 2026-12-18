"""Fit simple roof sections to the registered Rimavská Sobota aerial survey.

Usage: python3 scripts/fit_airborne_roofs.py [--check]
Inputs are the derived packed cloud and surveyed plans, not the old roof heights.
A spatial holdout (one fifth of metre cells) checks the heights on unseen cells.
"""
from pathlib import Path
import argparse
import gzip
import json
import numpy as np
from scipy.optimize import least_squares
import shapely as sh

ROOT = Path(__file__).resolve().parents[1]
SURVEY = ROOT / 'public/airborne'
OUT = ROOT / 'src/data/airborne-roofs.json'
# Plan review. Do not fit one continuous ridge across towers, U-shaped
# courtyard buildings, complex roofs or partly surveyed blocks.
REVIEWED = (2028, 2220, 2228, 2384, 2400, 3112, 3215, 4398, 4498, 4499,
            4513, 4514, 4515, 4517, 4520, 4554, 4555, 4556, 4557, 4559, 4560,
            4561, 5308, 5397)


def load_points():
    meta = json.loads((SURVEY / 'index.json').read_text())
    assert meta['format'] == '<HHHB'
    data = np.frombuffer(gzip.decompress((SURVEY / meta['file']).read_bytes()),
                         dtype=[('xyz', '<u2', 3), ('kind', 'u1')])
    assert len(data) == meta['count']
    return data['xyz'][data['kind'] == 1] * meta['step'] + meta['origin'], sh.Polygon(meta['region'])


def fit(b, cloud, region):
    plan = sh.Polygon(b['p'], b['ho'])
    assert not plan.interiors and plan.intersection(region).area / plan.area > .86
    inner = plan.buffer(-.61)
    x0,z0,x1,z1 = inner.bounds
    x,_,z = cloud.T
    sub = cloud[(x >= x0) & (x <= x1) & (z >= z0) & (z <= z1)]
    x,y,z = sub[sh.contains_xy(inner,sub[:,0],sub[:,2])].T
    h = y - b['baseY']
    # Select a holdout before fitting. Inset the plan to limit returns from
    # vertical walls, and cap the number of training points to bound solver cost.
    hold = ((np.floor(x) + 2*np.floor(z)) % 5 == 0)
    assert hold.sum() >= 10 and (~hold).sum() >= 45
    origin = np.array(plan.centroid.coords[0]).round(4)
    boundary = np.array(plan.exterior.coords)[:-1] - origin
    pts = np.c_[x,z] - origin
    train = np.flatnonzero(~hold)
    if len(train) > 1800:
        train = np.random.default_rng(b['id']).choice(train,1800,replace=False)
    obs = h[train]
    rect = np.array(plan.minimum_rotated_rectangle.exterior.coords)
    angle = np.arctan2(*(rect[1]-rect[0])[::-1])
    best = None
    # Slopes may have the same sign (asymmetric gable) or the
    # opposite sign (a lean-to extending over the whole plan).
    def predict(params, points):
        theta,d,r,a,c = params
        u = points @ [np.cos(theta),np.sin(theta)] - d
        return r + np.where(u < 0, u*a, -u*c)

    for theta in (angle, angle+np.pi/2):
        extent = boundary @ [np.cos(theta),np.sin(theta)]
        w = np.ptp(extent)
        m = (min(extent)+max(extent))/2
        lo, hi = np.percentile(obs,[10,93])
        pitch = np.clip((hi-lo)/(.4*w),.05,1)
        result = least_squares(lambda v: predict(v,pts[train])-obs,
                               [theta,m,hi,pitch,pitch],loss='cauchy',f_scale=.26,
                               bounds=([theta-.25,m-.45*w,1.3,-1.2,-1.2],
                                       [theta+.25,m+.45*w,26,1.4,1.4]),max_nfev=80)
        score = np.minimum(abs(result.fun),1.5).mean()
        if best is None or score < best[0]:
            best = score,result.x
    # A single shallow plane has no supported ridge. Avoid extrapolating
    # a steep second face across eaves on tiny structures with sparse edges.
    theta,d,crest,a,c = best[1]
    if a*c < 0:
        design = np.c_[pts[train],np.ones(len(train))]
        u,v,w = least_squares(lambda p: design @ p-obs,[0,0,np.median(obs)],
                              loss='cauchy',f_scale=.18).x
        single = np.array([np.arctan2(v,u),0,w,np.hypot(u,v),-np.hypot(u,v)])
        if np.minimum(abs(predict(single,pts[train])-obs),1.5).mean() < best[0]+.035:
            best = None,single
    theta,d,crest,a,c = params = best[1].round(6)
    upper = np.percentile(obs,99.7)+.34
    roof = predict(params,pts)
    edge = predict(params,boundary)
    # Some wings have a step or a notch at the eave. Limit extrapolation
    # past the last supported slope and close the gables separately.
    eave = round(max(2.12,min(edge)-.04,np.percentile(roof[train],3)-max(abs(a),abs(c))*.95-.08),2)
    top = round(min(upper,max(crest,max(edge))),2)
    residual = np.abs(np.clip(roof[hold], eave+.035, top)-h[hold])
    err = np.median(residual)
    fraction = np.mean(residual < .5)
    print(b['id'],len(obs),hold.sum(),eave,top,round(err,3),round(fraction,3))
    assert top > eave+.05 and err < .23 and fraction >= .70, b['id']
    return dict(origin=origin.tolist(),section=params.tolist(),eave=eave,top=top,
                tested=int(hold.sum()),medianCm=round(100*err),within50=int((residual < .5).sum()))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    plans = json.loads((ROOT / 'public/data/rs-city-audit.json').read_text())['buildings']
    points, region = load_points()
    values = {b['id']:fit(b,points,region) for b in plans if b['id'] in REVIEWED}
    assert sorted(values)==list(REVIEWED)
    text = json.dumps(values,indent=2,ensure_ascii=False)+'\n'
    if args.check:
        assert OUT.read_text()==text, 'Rebuild airborne-roofs.json'
    else:
        OUT.write_text(text)

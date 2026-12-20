"""Reproduce the local terrain at the Košická cesta filling station.

python3 -B scripts/kosicka_pump_ground.py CACHE [--fetch] [--write]
Uses GKÚ DMR 5.0 locality 29 at 1 m spacing and the official Bpv geoid.
SRF1 registration and Košická cesta retain the original elevation grid.
"""
import argparse
import json
import numpy as np
from pathlib import Path
from scipy.ndimage import gaussian_filter
import dmr52
from audit_returns import DATA, ROOT, read, Dem

TARGET = ROOT / 'src/data/kosicka-pump-ground.json'
IDS = [5151,5152,5359,5433,5755]


def ramp(t):
    x = np.clip(t,0,1)
    return x*x*(3-2*x)


def make(cache, fetch):
    dmr52.W, dmr52.STEP, dmr52.COLS, dmr52.ROWS = 300, 1, 1, 1
    dmr52.X0, dmr52.N0 = 427500, 5360350
    dmr = dmr52.control(cache, fetch)
    raw = read(DATA/'rimavska-sobota-dem.json')
    dem = Dem(raw)
    sub = 8
    x0,z0,step = -4*15.75,-63*15.75,15.75/sub
    x,z = np.meshgrid(x0+step*np.arange(105),z0+step*np.arange(97))
    h = dem.height(x,z)
    a = np.deg2rad(-67.56155)
    dx,dz = np.cos(a),np.sin(a)
    cx,cz = 34.13534687,-904.7542277
    u,v = (x-cx)*dx+(z-cz)*dz,(x-cx)*dz-(z-cz)*dx
    # The road along the pumps is perched at the top of a steep bank.
    # Hold the last metre at the plateau elevation before interpolating
    # down to the original ground on the field side of the site.
    r,s = np.clip(u,.15,39),np.clip(v,-57,41)
    xx,zz = cx+dx*r+dz*s,cz+dz*r-dx*s
    measured = dmr(xx.ravel(),zz.ravel()).reshape(x.shape)-raw['center_m']
    assert np.isfinite(measured).all()
    # Protect the primary route (U near 47) including both pavements.
    # Blend back near the ends of the two service spurs. The central
    # fuel and parking lanes are sampled on the same grid as the cars.
    w = ramp((37-u)/15)*ramp((u+33)/31)*ramp((v+84)/26)*ramp((73-v)/31)
    smooth = gaussian_filter(measured,1.15)
    target = h+w*(smooth-h)
    # Smooth the approach to the unchanged public road. Reinsert up to
    # 33 cm of measured residual around the canopy and the shop, fading
    # back to the smoothed transition by the two service road entrances.
    for _ in range(10):
        free = np.clip((u-20)/4,0,1)*((u<37)&(w>0))
        target += free*(gaussian_filter(target,.8)-target)
    target += np.clip(measured-target,0,.33)*ramp((u-16)/7)*ramp((36-u)/8)*ramp((31-v)/12)*ramp((v+36)/17)
    delta = np.rint(1000*(target-h)).astype(int)
    assert np.all(delta[(w==0)]==0)
    assert not (delta[[0,-1],:].any() or delta[:,[0,-1]].any())
    core = (w==1)&(u>0)&(v>-57)&(v<41)
    print(f'{core.sum()} smoothed controls, {np.count_nonzero(delta)} affected nodes, '
          f'{delta.min()/1000:.3f} to {delta.max()/1000:+.3f} m.')
    return dict(source='ÚGKK SR / GKÚ Bratislava, DMR 5.0, lokalita 29 Rimavská Sobota, CC BY 4.0',
                wcs=dmr52.WCS, geoid=dmr52.GEOID, x0=x0,z0=z0,step=step,sub=sub,ids=IDS,
                res=raw['res'],span=raw['span'],center_m=raw['center_m'],deltaMm=delta.tolist())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache',type=Path)
    parser.add_argument('--fetch',action='store_true')
    parser.add_argument('--write',action='store_true')
    args = parser.parse_args()
    args.cache.mkdir(exist_ok=True,parents=True)
    data = make(args.cache,args.fetch)
    if args.write:
        TARGET.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    else:
        assert data==read(TARGET)

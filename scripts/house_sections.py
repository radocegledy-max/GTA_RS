"""Reconstruct local roof planes from registered SRF1 returns.

Run after city_audit.py and audit_returns.py with NumPy, SciPy, Shapely 2.2:
  python3 -B scripts/house_sections.py [--cache DIR] [--write]
The optional cache contains per-footprint data from house_roof_review.extract.
The five hand-reviewed profiles use all available sections. Their residuals
are descriptive, separate from the automated fit's withheld-cell metrics.
No existing survey or source height is rewritten.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy.spatial import cKDTree
import shapely as sh
from shapely.ops import split
from house_roof_review import DATA, ROOT, extract, hip, PROJECT, read

TARGET = ROOT/'src/data/house-sections.json'
# U is along the longest measured edge; V is perpendicular. The initial
# eaves and breaklines are measured in metres above the audit base datum.
# The contrasting elevations in these buildings need distinct wings or
# stepped slopes. The generic ridge fit does not resolve them.
SECTIONS = {
    # Six separate dormers on the long red wall of Cintorínska 715/2A.
    5473: (5.24, [], [.10]),
    # Povstania 608/15. Returns at 10.6–11.3 m in the interior leave this
    # profile less certain. The outer strips, ridge and side gable support
    # the taller envelope, without extending it to the narrow 19 m spike.
    4747: (11.8, [], [-8,-6.6,-.84,4.5,5.6,6.56]),
    # Železničná 685/21: intersecting wings with a step at the main ridge.
    4905: (5.1, [-5.7,-4,-2.5,-1.5], [-3.45,-1.6,.1,1.9,2.2]),
    # Bottova 816/2: hip with a short, off-centre ridge.
    2141: (5.35, [-4.3,4.7], [.64]),
    # Trhové námestie 788/4: taller return, lower street roof and rear wing.
    2825: (5.9, [-6,-2,0,.7,1.6,2.8,4.45,6.2],
           [-6,-3,-1.5,0,.22,1.7,3.1,4.4]),
}


def reviewed(i,u,v):
    if i==5473:
        return 8.44-.51*abs(v-.1)
    if i==4747:
        return np.interp(v,SECTIONS[i][2],[12.25,14.31,16.79,14.6,14.6,11.8])
    if i==4905:
        return np.maximum(np.interp(v,[-3.45,1.9,2.2,6.4],[5.1,8.9,10.84,7.8]),
                          np.interp(u,[-8.4,-5.7,-1.5],[7.0,8.2,5.1]))
    if i==2825:
        main=8.91-.48*abs(v-.22)
        front=11.03-.55*np.maximum(abs(u-4.45),abs(v-3.1)*1.12)
        rear=10.42-.62*abs(u-1.6)
        return np.maximum(main,np.maximum(np.minimum(front,6.4+3.1*u),np.minimum(rear,8.8-v)))
    if i==2141:
        return 10.63-.69*np.maximum(abs(v-.64),abs(u-.2)-4.5)
    raise ValueError(i)


def samples(row, array):
    x,y,z,r,g,b = array
    y = y-row['baseY']
    upper = y>max(2,row['h']-.5)
    green = (g>1.08*r)&(g>1.10*b)
    if upper.sum()<100 or green[upper].mean()>.28:
        return
    keep = upper & ~green & sh.contains_xy(sh.Polygon(row['p']).buffer(-.1),x,z)
    x,y,z = x[keep],y[keep],z[keep]
    keys = np.floor(x/.5).astype('int64')*65536 + np.floor(z/.5).astype('int64')
    order = np.argsort(-y,kind='stable')
    _,first = np.unique(keys[order],return_index=True)
    j = order[first]
    xyz = np.column_stack((x[j],z[j],y[j])).astype(float)
    # A local sheet needs at least four more cells within 1.1 m in 3D.
    n = cKDTree(xyz).query_ball_point(xyz,1.10,return_length=True)
    points = xyz[n>=5]
    if len(points)>=85 and len(points)*.25>=.32*row['area']:
        return points


def axes(row):
    coord=np.array(row['p'])
    a=np.roll(coord,-1,axis=0)-coord
    t=a[np.linalg.norm(a,axis=1).argmax()]
    t=t/np.linalg.norm(t)
    return np.array([row['x'],row['z']]),np.column_stack([t,[-t[1],t[0]]])


def shapes(p,x,z):
    # L-infinity distance from a ridge segment describes planar hips,
    # including a gable when the segment reaches both ends.
    for axis in (0,1):
        u,v=(x,z) if not axis else (z,x)
        a,b=p[:,axis].min(),p[:,axis].max()
        l,r=p[:,1-axis].min(),p[:,1-axis].max()
        if b-a<.48*(r-l):
            continue
        for f in (.35,.425,.50,.575,.65,.725):
            y=l+f*(r-l)
            for t in (0,.16,.29,.4,.5):
                tail,head=a+t*(b-a),b-t*(b-a)
                yield (axis,y,tail,head), np.maximum(abs(v-y),np.maximum(tail-u,u-head))


def solve(p,uv,y):
    # Fit only the training half of the 2 m checkerboard. Iterative
    # reweighting limits the influence of chimneys and separate outbuildings.
    opt,dist=zip(*shapes(p,*uv.T))
    D=np.array(dist)
    weights=np.ones_like(D)
    for _ in range(5):
        md=(weights*D).sum(1)/weights.sum(1)
        my=(weights*y).sum(1)/weights.sum(1)
        slope=(weights*(D-md[:,None])*(y-my[:,None])).sum(1)/np.maximum(.001,(weights*(D-md[:,None])**2).sum(1))
        slope=np.clip(slope,-1.05,-.18)
        peak=my-slope*md
        error=(peak[:,None]+slope[:,None]*D)-y
        weights=1/(1+(error/.55)**2)
    j=np.argmin(np.mean(np.minimum(abs(error),2),axis=1))
    return opt[j],peak[j],-slope[j]


def planes(row,p,uv,y):
    i=row['id']
    cuts=[]
    if i in SECTIONS:
        h,us,vs=SECTIONS[i]
        evaluate=lambda u,v: reviewed(i,u,v)
        if i==2141:
            for a in us:
                cuts.extend([(1,1,a+.64),(1,-1,a-.64)])
    else:
        (axis,mid,lo,hi),crest,pitch=solve(p,uv,y)
        if axis:
            p=p[:,::-1]
        def height(u,v):
            return crest-pitch*np.maximum(abs(v-mid),np.maximum(lo-u,u-hi))
        eave=np.quantile(height(*p.T),.16)
        # Preserve calibrated street elevations. A measured wall stays at
        # its existing sill and cornice heights when only its ridge changes.
        fixed=row['heightSource'] in ('wall','photo')
        h=row['h'] if fixed else round(float(max(row['h']-.3,eave)),2)
        if not (1.7<=h<=row['h']+4.5 and .95<=crest-h<=7.1 and crest>row['top']+.65):
            return
        us,vs=[lo,hi],[mid]
        run=(crest-h)/pitch
        for a in (lo,hi):
            cuts.extend([(1,1,a+mid),(1,-1,a-mid)])
        us.extend([lo-run,hi+run])
        vs.extend([mid-run,mid+run])
        if axis:
            us,vs=vs,us
            cuts=[(b,a,c) for a,b,c in cuts]
        evaluate=(lambda u,v:height(v,u)) if axis else height
    cuts.extend((1,0,a) for a in us)
    cuts.extend((0,1,a) for a in vs)
    return h,cuts,evaluate


def mesh(p,origin,Q,h,cuts,evaluate):
    # Partition at every breakline. Both sides of a joint reuse the same
    # vertices, including the vertical closing faces along the footprint.
    shell=sh.Polygon(p)
    cells=[shell]
    for a,b,c in cuts:
        start=np.array([a,b])*c/(a*a+b*b)
        d=np.array([-b,a])*200
        line=sh.LineString([start-d,start+d])
        cells=[piece for cell in cells for piece in split(cell,line).geoms if piece.area>1e-8]
    lookup={}
    tris=[]
    def index(uv):
        world=origin+uv@Q.T
        pt=(*world.round(5),round(float(max(h,evaluate(*uv))),4))
        return lookup.setdefault(pt,len(lookup))
    for cell in cells:
        for tri in sh.get_parts(sh.constrained_delaunay_triangles(cell)):
            if tri.area<1e-8:
                continue
            ids=[index(np.array(v)) for v in tri.exterior.coords[:3]]
            if len(set(ids))==3:
                tris.append(ids)
    vertices=np.array(list(lookup))
    return vertices,tris


def compare(xyz,vertices,triangles):
    # Test the actual piecewise-linear mesh, not the analytic target.
    estimate=np.full(len(xyz),np.nan)
    total=0.
    for a,b,c in vertices[triangles]:
        mat=np.array([b[:2]-a[:2],c[:2]-a[:2]])
        det=abs(np.linalg.det(mat))
        if det<1e-8:
            continue
        total+=.5*det
        u,v=((xyz[:,:2]-a[:2])@np.linalg.inv(mat)).T
        keep=(u>=-1e-7)&(v>=-1e-7)&(u+v<=1.0000001)
        estimate[keep]=a[2]+(b[2]-a[2])*u[keep]+(c[2]-a[2])*v[keep]
    return estimate,total


def reconstruct(row,xyz,old):
    i=row['id']
    origin,Q=axes(row)
    p=(np.array(row['p'])-origin)@Q
    local=(xyz[:,:2]-origin)@Q
    y=xyz[:,2]
    validation=np.floor(xyz[:,:2]/2).astype(int).sum(1)%2==1
    train=~validation
    if min(train.sum(),validation.sum())<32:
        return
    fit=planes(row,p,local[train],y[train])
    if not fit:
        return
    h,cuts,evaluate=fit
    vertices,tris=mesh(p,origin,Q,h,cuts,evaluate)
    pred,area=compare(xyz,vertices,tris)
    if abs(area-sh.Polygon(p).area)>.002 or not np.isfinite(pred).all():
        return
    crest=float(vertices[:,2].max())
    err=abs(y-pred)
    baseline=abs(y-old)
    if i in SECTIONS:
        # Manual sections use all cells for a descriptive check. Do not mix
        # them into the blind score of the automatically selected models.
        validation=np.ones(len(y),bool)
        if not (np.median(err)<.5 and (err<.65).mean()>.55 and err.mean()<baseline.mean()*.56):
            raise ValueError((i, np.median(err), (err<.65).mean(), err.mean()))
    else:
        if crest<=row['top']+.62 or np.sum(abs(y-crest)<.45)<max(5,len(y)*.03):
            return
        if row.get('referenceTop') and abs(crest-row['referenceTop'])>2.35:
            # Crossing a previous reference requires extensive, coherent
            # roof returns spanning both its lower and upper parts.
            if len(y)*.25<row['area']*.5 or (err<.6).mean()<.73:
                return
        for m in (train,validation):
            inliers=m & (err<.6)
            if (inliers.sum()<.6*m.sum() or np.ptp(pred[inliers])<1.0 or
                np.median(err[m])>.46 or err[m].mean()>.95 or
                err[m].mean()>baseline[m].mean()*.75 or err[m].mean()>baseline[m].mean()-.30):
                return
    return dict(h=h,crest=crest,v=vertices.tolist(),t=tris,manual=i in SECTIONS,
                previous=[row['h'],row['top'],row['heightSource']],
                cells=int(validation.sum()),before=round(float(baseline[validation].mean()),3),
                after=round(float(err[validation].mean()),3))


def run(args):
    old=read(TARGET) if TARGET.exists() else {}
    excluded=set().union(*(read(TARGET.with_name(file+'.json')) for file in
                            ('house-roof-review','ridge-survey','roof-sections')))
    models={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    rows={}
    for row in read(DATA/'rs-city-audit.json')['buildings']:
        i=row['id']
        key=str(i)
        if row['category']!='house' or i>=6058 or key in excluded or row.get('ho') or i==2972:
            continue
        if key in old:
            row['h'],row['top'],row['heightSource']=old[key]['previous']
        elif row['highCells']<5:
            continue
        if row['heightSource'] in ('wall','photo','model','bu','peak','bu_group'):
            rows[i]=row
    points=extract(list(rows.values())) if not args.cache else {}
    jobs=[]
    for i,row in rows.items():
        if args.cache:
            f=args.cache/f'{i}.npz'
            if not f.exists():
                continue
            with np.load(f) as raw:
                points[i]=raw['data']
        if i not in points:
            continue
        xyz=samples(row,points[i])
        if xyz is None:
            continue
        points[i]=xyz
        roof=models[i]['rf']
        jobs.append(dict(id=i,outer=roof.get('e') or row['p'],points=xyz[:,:2].tolist(),
                         options=[[(r[0]) for r in roof.get('k',[])]]))
    profiles=json.loads(subprocess.check_output(
        ['node','--input-type=module','-e',PROJECT],cwd=ROOT,input=json.dumps(jobs).encode()))
    records={}
    for job in jobs:
        i=job['id']
        row=rows[i]
        xyz=points[i]
        if row['top']-row['h']<.62:
            prior=np.full(len(xyz),row['top'])
        else:
            if models[i]['rf']['m']=='hip':
                basis=hip(job['outer'],xyz)
            else:
                basis=np.asarray(profiles[str(i)][0])*.00001
            prior=row['h']+basis*(row['top']-row['h'])
        record=reconstruct(row,xyz,prior)
        if record:
            records[str(i)]=record
            if args.verbose:
                print(i,row['heightSource'],row['highCells'],record['h'],record['crest'],
                      record['before'],record['after'])
    assert all(str(i) in records for i in SECTIONS)
    print(len(records),'accepted',Counter(r['previous'][2] for r in records.values()))
    if args.write:
        TARGET.write_text(json.dumps(records,separators=(',',':'),sort_keys=True,allow_nan=False)+'\n')
    elif args.check and old!=records:
        raise ValueError('Roof section regeneration differs from local data')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path)
    parser.add_argument('--verbose',action='store_true')
    action=parser.add_mutually_exclusive_group()
    action.add_argument('--write',action='store_true')
    action.add_argument('--check',action='store_true')
    run(parser.parse_args())

"""Reproduce the observed garage sections without modifying survey data.

Run python3 -B scripts/garage_banks56_check.py [path/to/west11.zip].
The optional isolated checkpoint avoids measuring the second, higher
pass in the merged tiles. Heights below are in the game's vertical datum.
"""
from pathlib import Path
import sys
import zipfile
import numpy as np
sys.path.insert(0,str(Path.cwd()/'scripts'))
from audit_returns import read, DATA
from bodona import returns


def cloud(x,z,radius):
    g=np.vstack(list(returns((x-radius,z-radius,x+radius,z+radius))))
    return g[(abs(g[:,0]-x)<radius)&(abs(g[:,2]-z)<radius)]


def lots():
    # The laser reached the floor in all three plots, in contrast to
    # the garage beside them. Only the two opposing ends have obstacles.
    rows=read(DATA/'rs-city-audit.json')['buildings']
    parcels=read(DATA/'rs-parcels.json')
    g=cloud(-674,427,37)
    for i in [1306,1315,1327,1311]:
        b=next(q for q in rows if q['id']==i)
        p=next(q for q in parcels if i in q.get('buildings',[]))
        d=g[:,[0,2]]-[b['x'],b['z']]
        u,v=(d@np.array([[.95621898,-.29265213],[.29265213,.95621898]])).T
        y=g[:,1]-b['baseY']
        center=(abs(u+.4)<.73)&(abs(v)<1.9)
        floor=int((center&(y<.45)).sum())
        roof=int((center&(y>2.3)&(y<3.6)).sum())
        print(i,p['id'],'floor',floor,'roof band',roof,'BU',len(p['stavby']))
        if i==1311:
            assert floor==0 and roof>6 and p['stavby']
        else:
            assert floor>=20 and roof==0 and not p['stavby']


def front(ids,frame):
    x,z,dx,dz=frame
    g=cloud(x,z,76)
    axis=np.array([[dx,-dz],[dz,dx]])
    u,v=((g[:,[0,2]]-[x,z])@axis).T
    y=g[:,1]
    measured=[]
    for b in read(DATA/'rs-buildings-3d.json'):
        if b['i'] not in ids:continue
        pos=(np.array(b['p'])-[x,z])@axis
        lo,hi=pos[:,0].min(),pos[:,0].max()
        h=pos[:,1].max()
        mask=(u>lo+.1)&(u<hi-.1)&(abs(v-h)<1.55)&(y>b['yg']+1.55)&(y<b['yg']+3.75)
        ticks=np.arange(lo+.2,hi-.1,.28)
        cap=[y[q].max() for t in ticks if (q:=mask&(abs(u-t)<.14)).any()]
        assert len(cap)>=7,b['i']
        measured.append(((lo+hi)/2,np.median(cap)))
    assert len(measured)==len(ids)
    centers,levels=np.array(measured).T
    slope,offset=np.polyfit(centers,levels,1)
    print('fronts',len(centers),'measured span',round(np.ptp(centers),2),
          'slope',round(slope,4),'median residual',round(np.median(abs(centers*slope+offset-levels)),3))
    assert slope>.004 and np.median(abs(centers*slope+offset-levels))<.13


def roof(path):
    from part_datum import voxels,TILE
    from scipy.optimize import least_squares
    bias=read(DATA/'rs-wall-alignment.json')['registration']['bias']
    blocks=[]
    with zipfile.ZipFile(path) as archive:
        for name in archive.namelist():
            match=TILE.fullmatch(name)
            if not match:continue
            gx,gz=map(int,match.groups())
            if gx not in (-20,-19) or gz not in (4,5):continue
            x,y,z,*_=voxels(archive.read(name),gx,gz,bias)
            blocks.append(np.column_stack([x,y,z]))
    g=np.vstack(blocks)
    slopes=[];eaves=[];ground=[];points=0
    for b in read(DATA/'rs-buildings-3d.json'):
        if not 1913<=b['i']<=1932:continue
        p=np.array(b['p'])
        length=np.linalg.norm(p[2]-p[1])
        a,c=(p[2]-p[1])/length
        u,d=((g[:,[0,2]]-p[1])@np.array([[a,c],[c,-a]])).T
        y=g[:,1]
        span=(u>.1)&(u<length-.1)
        m=span&(d>.75)&(d<3.2)&(y>1.)&(y<2.8)
        driveway=span&(d>-2.25)&(d<-.5)&(y>-2.8)&(y<-1.2)
        assert m.sum()>175 and driveway.sum()>35
        slope,h=least_squares(lambda p:y[m]-d[m]*p[0]-p[1],[.32,1.15],loss='cauchy',f_scale=.1).x
        slopes.append(slope);eaves.append(h)
        ground.append(np.median(y[driveway]))
        points+=int(m.sum())
    print('roof returns',points,'median pitch/eave/driveway',
          np.median(slopes),np.median(eaves),np.median(ground))
    assert len(slopes)==20 and min(slopes)>.29 and max(slopes)<.37
    assert abs(np.median(eaves)-1.10)<.06 and abs(np.median(ground)+2.)<.08


if __name__=='__main__':
    lots()
    front({4309,4488,4277,4453,4484,4387,4350,4341,4357,4459,4464,4285,
           4379,4439,4471,4311,4367,4463,4338,4315,4365,4404,4419,4446,
           4292,4331,4395,4430,4289,4384,4469},(-158.054,-522.567,.59973635,-.80019767))
    front({4724,4720,4727,4722,4714,4716,4729,4712,4723,4725,4717,4718,
           4713,4715,4726},(102.593,-340.77166667,-.69824288,-.71586094))
    if len(sys.argv)>1:roof(sys.argv[1])

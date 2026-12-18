"""Measure registered roof sections from the source tiles (no cache).
Use --units /path/to/units to repeat the terrain comparison on run 18 alone.
"""
import argparse
from house_evidence72 import np, read, DATA, sources

def check_plant(q):
    x,y,z=q[:,:3].T
    ground=(x>614)&(x<621)&(z<-916.55)&(z>-919)&(abs(y)<.65)
    assert ground.sum()>=30 and np.ptp(x[ground])>6.4
    median=float(np.median(y[ground]))
    assert abs(median-.07)<.025
    ends=[
        (x>614)&(x<621)&(abs(z+916.2)<.36),
        (x>614)&(x<621)&(abs(z+899.1)<.45),
        (abs(x-620.8)<.4)&(z>-915)&(z<-900)]
    counts=[]
    for i,edge in enumerate(ends):
        upper=edge&(y>4.)
        assert upper.sum()>=29 and np.ptp((x if i!=2 else z)[upper])>6.
        assert abs(np.percentile(y[upper],95)-4.25)<.08
        counts.append(int(upper.sum()))
    shell=(x>616.4)&(x<618.6)&(z<-903)&(z>-904.6)&(y>4.33)
    assert shell.sum()>=160 and len(np.unique(y[shell].round(2)))>=9
    assert abs(np.ptp(x[shell])-1.76)<.05 and abs(np.ptp(z[shell])-1.32)<.05
    assert abs(y[shell].max()-6.23)<.025
    # Ground coordinates of the probable north opening and its immediate
    # surroundings. No other doorway is established on this building.
    face=abs(z+916.2)<.36
    bay=(x>=614.88)&(x<616.04)&face
    opening=(y>1.96)&(y<3.55)
    assert (bay&opening).sum()<=4
    assert (bay&(y>.7)&(y<1.96)).sum()>=17
    assert (bay&(y>=3.55)&(y<4.4)).sum()>=10
    assert (face&(x>=616.04)&(x<617.2)&opening).sum()>=19
    print('5589 terrain n=%d median=%+.2f parapets=%s shell n=%d heights above terrain %.2f/%.2f'%
          (ground.sum(),median,counts,shell.sum(),4.25-median,y[shell].max()-median))

def verify():
    parser=argparse.ArgumentParser(description=__doc__)
    from pathlib import Path
    parser.add_argument('--units',type=Path)
    units=parser.parse_args().units
    rows=[r for r in read(DATA/'rs-city-audit.json')['buildings'] if r['id'] in {2912,3922,5098,5589}]
    assert len(rows)==4
    for r,q in zip(rows,sources(rows)):
        i=r['id']
        q[:,1]-=r['baseY']
        x,y,z=q[:,:3].T
        if i==5589:
            check_plant(q)
            if units:
                run=units/'18'
                assert (run/'done').exists()
                with np.load(run/'t_7_-12.npz') as data:
                    raw=data['p'].astype(float)
                raw[:,1]-=r['baseY']
                check_plant(raw)
        if i in (2912,5098):
            u,v,tip,lower=(201.21,103.72,12.20,9.95) if i==2912 else (-325.17,-969.25,10.96,9.33)
            radius=np.hypot(x-u,z-v)
            shaft=(radius<.275)&(y>lower)&(y<tip+.035)
            levels=np.unique(y[shaft])
            assert len(levels)>=10 and np.max(np.diff(levels))<.35
            assert np.ptp(levels)>1.5 and abs(levels.max()-tip)<.03
            print(i,'shaft',shaft.sum(),'levels',len(levels))
            for h,a,offset,span in ([(10.04,90,.61,1.92),(10.04,90,-.51,.68),
                    (11.44,90,-.025,1.13),(11.44,0,0,1.26)]
                    if i==2912 else [(10.64,25,0,1.98)]):
                angle=np.radians(a)
                across=-(x-u)*np.sin(angle)+(z-v)*np.cos(angle)
                along=(x-u)*np.cos(angle)+(z-v)*np.sin(angle)
                arm=(abs(y-h)<.21)&(abs(across-offset)<.18)&(radius>.28)&(radius<1.3)
                assert arm.sum()>=5 and np.ptp(along[arm])>.65*span,(i,h,a,arm.sum(),np.ptp(along[arm]))
        if i==3922:
            for u,v,top,w,d,n in [(-742.2,-521.46,11.84,.66,.53,90),(-739.16,-522.1,11.68,.38,.38,12)]:
                a=np.radians(46)
                across=-(x-u)*np.sin(a)+(z-v)*np.cos(a)
                along=(x-u)*np.cos(a)+(z-v)*np.sin(a)
                stack=(abs(across)<d)&(abs(along)<w)&(y>top-1.6)&(y<top+.09)
                assert stack.sum()>=n and abs(y[stack].max()-top)<.03
                assert len(np.unique(y[stack]))>=5
                print(i,'stack',stack.sum(),'tip',top)

if __name__=='__main__':verify()

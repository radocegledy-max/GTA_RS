"""Reproduce the observed spans of the two Okružná sections.

Run python3 -B scripts/west_sections55_check.py. This reads registered
SRF1 tiles, without modifying either the audit or the building plans.
The garage parapet at #1156 and the hidden rear slope at #1756 are
interpolations. The numeric checks apply only where a face is visible.
"""
from pathlib import Path
from collections import defaultdict
import sys
import numpy as np
import shapely as sh
sys.path.insert(0,str(Path.cwd()/'scripts'))
from audit_returns import read, DATA, TILES, Dem, sample_tile
from bodona import returns


def counts(b, levels):
    """Use exactly the audit filter over all tiles touching this footprint."""
    dem=Dem(read(DATA/'rimavska-sobota-dem.json'))
    bias=read(DATA/'rs-wall-alignment.json')['registration']['bias']
    poly=sh.Polygon(b['p'])
    plans=[poly,poly]
    tree=sh.STRtree(plans)
    counts=np.zeros(2,dtype=np.int64)
    cells=defaultdict(list)
    for t in read(TILES/'index.json')['tiles']:
        if abs(t['cx']-b['x'])<60 and abs(t['cz']-b['z'])<60:
            sample_tile(t,bias,plans,tree,np.asarray(levels)+b['baseY'],dem,counts,cells)
    return [(int(n),int((np.unique(np.concatenate(cells[j]),return_counts=True)[1]>=2).sum())
             if cells[j] else 0) for j,n in enumerate(counts)]


def main():
    audit={b['id']:b for b in read(DATA/'rs-city-audit.json')['buildings']}
    models={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    for i,levels in [(1156,(6.16,8.37)),(1756,(5.94,9.60))]:
        b=audit[i]
        p=np.array(models[i]['p'])
        x,z=b['x'],b['z']
        cloud=np.vstack(list(returns((x-13,z-13,x+13,z+13))))
        cloud=cloud[(abs(cloud[:,0]-x)<13)&(abs(cloud[:,2]-z)<13)]
        xy=cloud[:,[0,2]]
        y=cloud[:,1]-b['baseY']
        pair=counts(b,levels)
        print(i,'(returns, high cells) before/after:',pair)
        assert pair[0][1]>=5 and pair[1][1]<pair[0][1]
        if i==1156:
            # Three wall edges in the game model, not the rotated audit ring.
            # Median of the tallest return in each 0.42 m strip. Exclude
            # wire-height profiles on both sides and partial corner strips.
            for j,limit,observed in [(8,8.7,8.37),(1,8.7,7.71),(4,5.0,3.97)]:
                d=p[(j+1)%len(p)]-p[j]
                length=np.linalg.norm(d)
                tx,tz=d/length
                s,n=((xy-p[j])@np.array([[tx,-tz],[tz,tx]])).T
                m=(abs(n)<.45)&(y>0)&(y<limit)&(s>0)&(s<length)
                bins=np.arange(.2,length-.15,.42)
                heights=[y[q].max() for t in bins if (q:=m&(abs(s-t)<.21)).any()]
                residual=abs(np.array(heights)-observed)
                print('edge',j,'median top',round(float(np.median(heights)),3),
                      'strips within .25m',int((residual<.25).sum()),'of',len(heights))
                assert len(heights)>14 and np.median(residual)<.11
        else:
            d=p[3]-p[2]
            tx,tz=d/np.linalg.norm(d)
            u,v=((xy-[x,z])@np.array([[tx,tz],[tz,-tx]])).T
            # All high returns within this visible pitch, without clipping
            # by distance to a fitted plane. Alternate spatial bins train
            # and check each other. 0.22 m is the local voxel spacing.
            m=(u>-5.9)&(u<5.5)&(v>-2.05)&(v<0)&(y>7.7)
            X=np.column_stack([u[m],v[m],np.ones(m.sum())])
            Y=y[m]
            even=np.floor(X[:,0]).astype(int)%2==0
            fits=[np.linalg.lstsq(X[idx],Y[idx],rcond=None)[0] for idx in [even,~even]]
            prediction=np.where(even,X@fits[1],X@fits[0])
            errors=abs(Y-prediction)
            model=9.60+.90*(X[:,1]+.23+.05*X[:,0])
            print('visible pitch slopes',[round(float(c[1]),3) for c in fits],
                  'split p90',round(float(np.percentile(errors,90)),3),
                  'median absolute error old / new',
                  round(float(np.median(abs(Y-levels[0]))),3),round(float(np.median(abs(Y-model))),3),
                  'within .25 m',int((abs(Y-model)<.25).sum()),'of',len(Y))
            assert len(Y)>200 and np.median(abs(Y-model))<.15 and np.median(errors)<.22
            # Independently adjacent end wall, outer envelope on both sides
            # of the crest. Stop before the neighbouring garage.
            end=(u>5.33)&(u<6.9)&(y>3)
            strips=[]
            for t in np.arange(-4.4,2.1,.22):
                q=end&(v>=t)&(v<t+.22)
                if q.any() and y[q].max()<10:
                    k=np.argmax(y[q])
                    strips.append([v[q][k],y[q][k]])
            cross,height=np.array(strips).T
            fitted=9.6+np.where(cross<-.53,.90,-1.26)*(cross+.53)
            residual=abs(height-fitted)
            print('end gable',len(height),'strips, median residual',round(float(np.median(residual)),3))
            assert len(height)>22 and np.median(residual)<.25


if __name__=='__main__':
    main()

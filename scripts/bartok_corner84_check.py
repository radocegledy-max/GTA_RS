"""Measure the 1/5/3 opening groups of 3102. Pass the SRF1 units directory."""
import json
from pathlib import Path
import sys
import numpy as np

def measure(folder):
    data=Path(__file__).resolve().parents[1]/'public/data'
    b=next(q for q in json.loads((data/'rs-buildings-3d.json').read_text()) if q['i']==3102)
    p=np.asarray(b['p'])
    for run in (25,43):
        rows=[]
        for f in (folder/str(run)).glob('t_*.npz'):
            with np.load(f,allow_pickle=False) as t:
                x,y,z=t['p'].T.astype(float)
                k=(x>-253)&(x<-223)&(z>130)&(z<153)
                if k.any():
                    rows.append(np.c_[x[k],z[k],y[k]-b['yg']-.14,t['rgb'][k]])
        samples=np.vstack(rows)
        for edge,xs,width,recess in [(1,[2.69,7.43,12.16],2.58,.246),
                                      (2,[2.64],2.18,.16),
                                      (3,[2.79,6.45,10.17,13.85,17.57],1.91,.255)]:
            if edge==1 and run==25:
                continue  # sparse returns, no reliable window bounds
            d=p[edge+1]-p[edge]
            length=np.linalg.norm(d)
            axis=d/length
            u,v=((samples[:,:2]-p[edge])@np.c_[axis,[-axis[1],axis[0]]]).T
            h,r,g,blue=samples[:,2:].T
            # Estimate wall tilt from the unbroken panel over the transom.
            k=(h>5.46)&(h<5.77)&(v>-.7)&(v<.35)&(u>.91)&(u<length-.74)
            depth=np.polyval(np.polyfit(u[k],v[k],1),u)-v
            for x in xs:
                k=(h>2.95)&(h<4.8)&(depth>.095)&(depth<.57)&(abs(u-x)<width/2+.24)
                assert k.sum()>270
                l,rgt=np.percentile(u[k],[3,97])
                assert abs((l+rgt)/2-x)<.12 and abs(rgt-l-width)<.22
                assert abs(np.median(depth[k])-recess)<.04
                hi=(u>l+.15)&(u<rgt-.15)&(depth>.12)&(depth<.57)&(h<5.55)
                assert abs(np.percentile(h[hi],99)-(5.29 if run==43 else 4.86))<.13
                print(run,edge,round(l,2),round(rgt,2),round(float(np.median(depth[k])),3))
            if edge==1:
                red=(v>.3)&(v<1.1)&(u>9)&(u<13.9)&(h>.2)&(r>1.55*g)&(r>1.55*blue)&(r>75)
                assert red.sum()>580 and abs(np.median(v[red])-.741)<.065
                assert np.ptp(u[red])>4 and np.ptp(h[red])>1.4
                print('red cabinet',red.sum(),np.round(np.percentile(v[red],[5,50,95]),2))
if __name__=='__main__':
    measure(Path(sys.argv[1]))

"""Cross-check the loading door independently against registered RGB returns."""
import numpy as np
from house_evidence72 import DATA, read, sources


def check():
    b = next(q for q in read(DATA/'rs-buildings-3d.json') if q['i']==4104)
    a,c = np.array(b['p'][4:6])
    dx,dz = (c-a)/np.linalg.norm(c-a)
    q, = sources([b])
    x,y,z = q[:,:3].T
    u,v = np.array([[dx,dz],[-dz,dx]]) @ np.array([x-a[0],z-a[1]])
    h = y-b['yg']-.14
    bright = q[:,3:].mean(axis=1)
    wall = (v>.1)&(v<1.12)
    total = 0
    for row in range(6):
        for col in range(5):
            spot = wall & (abs(u-(32.205+col*.61))<.22) & (abs(h-(.255+row*.51))<.19)
            assert spot.sum()>=3
            total += int(spot.sum())
            level = np.median(bright[spot])
            assert level < 135 if (col+row)%2 else level > 150, (col,row,level)
    print(total,'coloured returns in 30 squares on 4104_4')


if __name__ == '__main__':
    check()

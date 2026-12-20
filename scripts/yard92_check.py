"""Reproduce the two roof checks directly from the registered colour tiles."""
import gzip
import numpy as np
from audit_returns import DATA,TILES,ROOT,HEADER,registration_offsets,read

def cloud(ring,base):
    registration = read(ROOT/'src/data/scan-registration.json')['tiles']
    bias = read(DATA/'rs-wall-alignment.json')['registration']['bias']
    parts = []
    for tile in read(TILES/'index.json')['tiles']:
        if np.max(np.abs(ring.mean(0)-[tile['cx'],tile['cz']]))>60:
            continue
        with gzip.open(TILES/tile['file'],'rb') as f:
            head = f.read(HEADER.size)
            magic,n,x,y,z,sx,sy,sz,_ = HEADER.unpack(head)
            raw = f.read()
        ijk = np.cumsum(np.frombuffer(raw,'<u2',3*n).reshape(3,n),axis=1,dtype='uint16').T
        X,Y,Z = (ijk*(np.array([sx,sy,sz])/65535.)+[x-bias[0],y-base,z-bias[1]]).T
        if tile['file'] in registration:
            Y -= registration_offsets(registration[tile['file']],head+raw)/100
        R,G,B = np.frombuffer(raw,'u1',3*n,6*n).reshape(3,n)
        parts.append(np.c_[X,Z,Y,R,G,B])
    return np.vstack(parts)

def main():
    models = {b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    for i in [3173,5340]:
        b = models[i]
        p = np.array(b['p'])
        points = cloud(p,b['yg']+.14)
        h,r,g,blue = points[:,2:].T
        for edge in ([0,1,3] if i==3173 else [2]):
            axis = p[(edge+1)%4]-p[edge]
            length = np.linalg.norm(axis)
            axis /= length
            u,v = ((points[:,:2]-p[edge]) @ np.c_[axis, [-axis[1],axis[0]]]).T
            if i==3173:
                wall = (u>.1)&(u<length-.1)&(abs(v)<.26)&(h>2.)
                print(i,edge,'wall returns',wall.sum(),'highest (m)',round(max(h[wall]),3))
                assert wall.sum()>125 and 3.04<max(h[wall])<3.28
                continue
            actual = np.minimum(2.993-.389*v,4.508+.364*v)-.008*u
            for near,far in [(-1.91,.73),(-4.99,-2.16)]:
                # The central band excludes the bushes at both ends and the
                # lower secondary returns on the two outer slopes.
                roof = (v>near)&(v<far)&(h>2.65)&(h<4.2)&(r>1.05*g)&(u>-1.30)&(u<11.1)
                core = roof&(u>1.3)&(u<6.6)
                design = np.c_[u,v,np.ones(len(h))]
                coeff = np.linalg.lstsq(design[core],h[core],rcond=None)[0]
                delta = abs(h-actual)
                print(i,near,'samples',roof.sum(),'p90 (m)',round(np.quantile(delta[roof],.90),3),
                      'central',core.sum(),'p90 (m)',round(np.quantile(delta[core],.90),3),'fit',coeff.round(3))
                assert abs(coeff[1]-(-.389 if near>-2 else .364))<.035
                assert core.sum()>320 and np.quantile(delta[core],.90)<.12
                assert roof.sum()>990 and np.quantile(delta[roof],.9)<.24
            for u0 in [-.90,3.12,10.14]:
                pole = (abs(u-u0)<.18)&(abs(v-.25)<.19)&(h>.4)&(h<2.4)
                print('upright',u0,'returns',pole.sum(),'vertical span',round(np.ptp(h[pole]),3))
                assert pole.sum()>=24 and np.ptp(h[pole])>1.25

if __name__ == '__main__':
    main()

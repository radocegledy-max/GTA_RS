"""Interior vs perimeter checks for the seven additional open ground cases.

Run with python3 -B scripts/extra_sites102_check.py. Inputs are unchanged
registered SRF1 tiles. Use relative elevations against local ground, not
the roof predicted from a registry entry. Never infer ownership or legal
status from these observations. 2828 and 2829 are seen together through
the gap in 1776945838.086187 and 1776945843.982514. HRES shows the old
roof there. At 3042 the current survey also supersedes an older roof.
"""
from house_evidence72 import np, sh, sources, Dem, DATA, read


def check():
    dem = Dem(read(DATA/'rimavska-sobota-dem.json'))
    rows = {r['id']:r for r in read(DATA/'rs-city-audit.json')['buildings']}
    sizes = {54:235,525:240,585:218,2828:8679,2829:1509,3042:27878,5703:235}
    selected = [rows[k] for k in sizes]
    for b,q in zip(selected,sources(selected)):
        i = b['id']
        assert b['category']=='openSite' and 'open_ground' in b['flags']
        p = sh.Polygon(b['p'])
        inside = p.buffer(-1.25,join_style='mitre')
        x,y,z,r,g,blue = q.T
        h = y-dem.height(x,z)
        m = sh.contains_xy(inside,x,z)
        assert m.sum()==sizes[i] and max(h[m])<.84, i
        print(i, int(m.sum()), 'inner returns, highest above DEM (m)', round(max(h[m]),2))
        if i in (525,5703,3042):
            expected = {525:(2,35),5703:(30,86),3042:(18,36)}
            assert (np.median((g-r)[m]),np.median((g-blue)[m])) == expected[i]
        if i in (54,525,2828,2829,5703):
            edge = sh.contains_xy(p.buffer(.6),x,z) & ~sh.contains_xy(p.buffer(-.6),x,z)
            assert edge.sum()>=400 and max(h[edge])<1.11, i
        if i==3042:
            tx,tz = np.array([83.2,20.5])/np.hypot(83.2,20.5)
            u = tx*(x+626.6)+tz*(z-636.1)
            v = -tz*(x+626.6)+tx*(z-636.1)
            # Continuous upright L, nowhere near the 6 m registry height.
            m = (u>0)&(u<85.45)&(h>1.3)&(abs(v+.27+.18*u/85.44)<.19)
            for k in range(0,81,8):
                slice_ = m&(u>k)&(u<k+8)
                assert slice_.sum()>=160
                assert 2.2 < np.quantile(h[slice_],.95) < 2.72
            cross = (abs(u-.1)<.17)&(v<-1)&(v>-10.5)&(h>1.3)
            assert cross.sum()>360
            print('Long and short boundary samples',m.sum(),cross.sum())
        if i==2829:
            tx,tz = np.array([12.8,-23])/np.hypot(12.8,23)
            u = tx*(x-7.9)+tz*(z-606.2)
            v = -tz*(x-7.9)+tx*(z-606.2)
            near = (abs(v-2.73)<.23)&(h>1.12)&(h<1.78)
            assert np.count_nonzero(near&(u>4)&(u<26.2))>230
            assert np.count_nonzero(near&(u>2)&(u<4))<5
        if i==585:
            u = (5.1*(x+1399.5)-3.5*(z-321.5))/np.hypot(5.1,3.5)
            v = (3.5*(x+1399.5)+5.1*(z-321.5))/np.hypot(5.1,3.5)
            for k in range(0,6,2):
                m = (u>k)&(u<k+2)&(abs(v+.12+.43*u/6.19)<.5)&(h>1.17)
                assert m.sum()>=35 and np.percentile(h[m],95)>1.95


if __name__=='__main__':
    check()

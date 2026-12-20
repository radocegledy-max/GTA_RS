"""Recompute the signed glazing recesses and colour breaks from SRF1.

Use adjacent plaster to remove local scan-to-ring offsets. The two
basement windows at no. 5 have too few returns for a depth measurement.
"""
from pathlib import Path
import subprocess,json

from house_evidence72 import np,sources

rows=json.loads(subprocess.check_output(
    ['node',str(Path(__file__).with_name('fucikova108_test.mjs')),'--report'],text=True))
clouds=dict(zip([2946,2920],sources([rows[0],rows[-1]])))
total=0
for row in rows:
    id_,i=row['id'],row['i']
    q=clouds[id_]
    p=np.asarray(row['p'])
    d=p[i+1]-p[i]
    dx,dz=d/np.linalg.norm(d)
    u,v=((q[:,[0,2]]-p[i])@np.array([[dx,-dz],[dz,dx]])).T
    h=q[:,1]-row['base']
    for (l,b,r,t),depth in zip(row['cells'],row['depths']):
        if b<1:continue
        axis=(u>l+.08)&(u<r-.08)&(v>-1.2)&(v<1.6)
        pane=axis&(h>b+.09)&(h<t-.09)
        wall=axis&(h>b-.68)&(h<b-.13)
        measured=np.median(v[wall])-np.median(v[pane])
        print(id_,i,round(b,2),pane.sum(),'returns, recess',round(measured,3),'mesh',round(depth,3))
        assert pane.sum()>30 and wall.sum()>10
        assert abs(measured-depth)<.035
        total+=int(pane.sum())
    if id_==2920 and i==0:
        for l,r,b,t,rgb in [(4,8,.6,1.30,[227,111,101]),(4.1,5.4,2.7,4.0,[249,185,186]),
                            (5.75,8.,1.62,2.26,[237,233,232])]:
            mask=(u>l)&(u<r)&(h>b)&(h<t)&(v>-1.2)&(v<.02)
            measured=np.median(q[mask,3:6],axis=0)
            print('paint',mask.sum(),measured.round(1))
            assert mask.sum()>15 and max(abs(measured-rgb))<12
    if id_==2946 and i==8:
        strip=(u>5.34)&(u<5.70)&(v>-.44)&(v<.43)&(h>.57)&(h<3.51)&(q[:,3:6].mean(axis=1)<124)
        assert strip.sum()>25 and np.ptp(h[strip])>2.42
        assert abs(np.median(u[strip])-5.52)<.06
        angle=np.deg2rad(37)
        x,z=((q[:,[0,2]]-[159.7,125.30833])@np.array(
            [[np.cos(angle),-np.sin(angle)],[np.sin(angle),np.cos(angle)]])).T
        rim=(x>5.24)&(x<5.9)&(h>8.22)&(h<8.76)&(z>-10.23)&(z<5.51)
        print('fascia',rim.sum(),np.percentile(x[rim],[10,50,90]).round(2))
        assert rim.sum()>150 and abs(np.median(x[rim])-5.49)<.10
        assert np.ptp(z[rim])>14.1
print(total,'window returns')

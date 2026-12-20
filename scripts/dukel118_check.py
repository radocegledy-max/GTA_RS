"""Dukel. hrdinov 969/24. Compare the rendered hips and jambs to SRF1."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height
script=Path(__file__).with_name('dukel118_test.mjs')
r=json.loads(subprocess.check_output(['node',str(script),'--report']))
p=np.asarray(r['p'])
q=sources([r])[0]
a=np.deg2rad(-40)
c,d=np.cos(a),np.sin(a)
x,z=((q[:,[0,2]]-[189.4,735.7])@np.array([[c,-d],[d,c]])).T
y=q[:,1]-r['base']
inner=sh.contains_xy(sh.Polygon(p).buffer(-.18),q[:,0],q[:,2])
old,new=[roof_height(q,np.asarray(r[k]))-r['base']for k in ('legacy','roof')]
assert np.all(np.isfinite(new[inner]))
for name,area in [('street',x>1),('wing',x<=1),('all',inner)]:
    mask=inner&area&(y>4.)
    assert np.isfinite(old[mask]).all()
    med=[np.median(abs(y[mask]-h[mask]))for h in (old,new)]
    print(name,mask.sum(),np.round(med,3))
    assert med[1]<.14 and med[1]<med[0]/2
stack=(abs(x-5.2)<.39)&(abs(z+.37)<.46)&(y>8.59)
assert stack.sum()>=45 and abs(y[stack].max()-9.36)<.1
print('stack',stack.sum())
for edge,row in enumerate(r['windows'],8):
    vec=p[edge+1]-p[edge]
    dx,dz=vec/np.linalg.norm(vec)
    u,v=((q[:,[0,2]]-p[edge])@np.array([[dx,-dz],[dz,dx]])).T
    # Plaster below the sill on the same axis. Compare metric recesses
    # without using the two camera crops to fit a reference wall plane.
    for j,(l,b,a,t,*_)in enumerate(row):
        band=(u>l+.07)&(u<a-.07)&(abs(v)<.8)
        wall=band&(y>b-.67)&(y<b-.12)
        opening=band&(y>b+.07)&(y<t-.07)
        depth=np.median(v[wall])-np.median(v[opening])
        print(edge,j,wall.sum(),opening.sum(),round(depth,3))
        assert wall.sum()>6 and opening.sum()>=16
        assert abs(depth-[[.26,.36],[.31,.52]][edge-8][j])<.13
    if edge==9:
        # Use the median depth per 16 cm SRF1 cell. Count only observed
        # cells and include solid plaster on each side of both reveals.
        support=(u>1.)&(u<9.5)&(abs(v)<.8)&(y>1.8)&(y<3.65)
        grid={}
        for d,h,z0 in zip(u[support],y[support],v[support]):
            grid.setdefault((int(d/.16),int(h/.16)),[]).append(z0)
        U,H=(np.asarray(list(grid))+.5).T*.16
        Z=np.asarray([np.median(points) for points in grid.values()])
        recessed=Z < np.median(Z)-.13
        def iou(windows):
            holes=np.zeros(len(U),bool)
            for l,b,a,t,*_ in windows:
                holes|=(U>=l)&(U<a)&(H>=b)&(H<t)
            return (holes&recessed).sum()/(holes|recessed).sum()
        previous=iou([[2.45,1.97,4.3,3.29],[7.26,1.97,9.11,3.29]])
        current=iou(row)
        print('observed cells',len(grid),'opening overlap',round(previous,3),round(current,3))
        assert len(grid)>450 and current>previous+.12

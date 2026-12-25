import numpy as np, sys
W='/tmp/claude-0/s/895844480482/scratchpad/work/'
dtm=np.load(W+'dtm.npy',mmap_mode='r')
st=2.5;X0,Z0=-1900,-1700;nx,nz=1441,1281
m=np.fromfile(sys.argv[1] if len(sys.argv)>1 else 'model25.f32',dtype=np.float32).reshape(nz,nx)
xs=X0+np.arange(nx)*st; zs=Z0+np.arange(nz)*st
ci=((xs+3300)/0.5).round().astype(int); ri=((zs+2060)/0.5).round().astype(int)
d=np.array(dtm[np.ix_(ri,ci)])-252.217
e=m-d
np.save('err25.npy',e)
v=np.isfinite(e)
print('valid',v.mean(),'nan',(~v).sum())
a=np.abs(e[v])
print('mean',e[v].mean(),'med',np.median(e[v]),'rms',np.sqrt((e[v]**2).mean()))
for t in (0.25,0.5,1,2,3,5): print('>',t,(a>t).mean()*100,'%',(a>t).sum())
# inner city region
sel=(xs>=-1700)&(xs<=1500); selz=(zs>=-1500)&(zs<=1300)
ee=e[np.ix_(selz,sel)];vv=np.isfinite(ee);aa=np.abs(ee[vv])
print('core: rms',np.sqrt((ee[vv]**2).mean()),[ (t,round((aa>t).mean()*100,2)) for t in (0.25,0.5,1,2)])

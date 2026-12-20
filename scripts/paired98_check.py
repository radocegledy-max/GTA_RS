"""Check the four front sections and registered Colab projections (optional directory).

u = x0 + (col+.5)/kx, h = h0 + (75.5-row)/ky. Fit parameters minimise
truncated RGB distance to the registered cloud, including both jambs and
the base course. They apply only to these 76 pixel high projections. The
lintels are measured in SRF1. Rear openings are not evaluated.
"""
from pathlib import Path
import sys, subprocess, hashlib, json
from house_evidence72 import np, sources, read, DATA

render=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('paired98_test.mjs')),'--report'],text=True).splitlines()[-1])
models={b['i']:b for b in read(DATA/'rs-buildings-3d.json') if b['i'] in (4652,4655)}
clouds=dict(zip(models,sources(list(models.values()))))
params={
'4652_2':(.4563,.1223,19.4513,20.4111,'85e32ddc80e7f0caff1bb5127b4f9c106029dc1db68469366fe7f314ed2d7dc3'),
'4652_4':(.4282,.1193,19.8089,20.2952,'582bb3dc182e5da309f8053590825ff69e32de1c59c1e5fd40c28b4e2f12c2fd'),
'4655_0':(.5077,.0340,20.0461,20.3421,'24598df3b12d59ca0e6e13d6da72bea8e68796854f44691c6aef7ddf31349437'),
'4655_2':(.4453,-.0172,19.8422,19.4100,'f2665875585f4044f8d5aa57b4dfb3d2b8d560f8fb95797d1f60233f33d60d67')}
for key,entry in render['reports'].items():
    i,j=map(int,key.split('_'))
    q=clouds[i]
    x,y,z=q[:,:3].T
    (x1,z1),(x2,z2)=models[i]['p'][j:j+2]
    dx,dz=x2-x1,z2-z1
    L=np.hypot(dx,dz)
    u=((x-x1)*dx+(z-z1)*dz)/L
    v=((z-z1)*dx-(x-x1)*dz)/L
    h=y-entry['base']
    light=q[:,3:].mean(1)
    wall=(u>=0)&(u<=L)&(v>-.7)&(v<.35)
    for cut in entry['cuts']:
        l,s,_=np.min(cut,axis=0)
        r,t,_=np.max(cut,axis=0)
        m=wall&(u>=l)&(u<r)&(h>=s-.04)&(h<t+.04)
        if t<1:
            dark=m&(light<52)
            print(key,'basement',round(l,2),dark.sum(),'dark returns')
            assert dark.sum()>=2
        else:
            d=np.mean(np.array(entry['glass'])[:,2])
            recess=m&(light<97)
            print(key,'pane',len(h[recess]),'depth',round(np.median(v[recess]),3),'model',round(d,3))
            assert recess.sum()>=60 and abs(np.median(v[recess])-d)<.02
            assert np.percentile(h[recess],98)>4.
    if len(sys.argv)>1:
        from scipy.ndimage import gaussian_filter,map_coordinates
        with np.load(Path(sys.argv[1])/'353119c37a54e135ec642437.npz',allow_pickle=False) as t:
            image=t[key]
        x0,h0,kx,ky,digest=params[key]
        assert hashlib.sha256(image.tobytes()).hexdigest()==digest
        if key=='4655_2':
            expected=np.median(image[1:13,57:75].reshape(4,3,6,3,3),axis=(0,2)).round()
            assert np.array_equal(expected,np.array(render['pixels']).reshape(3,3,4)[:,:,:3])
        data=gaussian_filter(image.astype(float),(1,1,0))
        m=wall&(h>.3)&(h<3.8)&(light>10)
        def residual(a,b,c,d):
            points=[75.5-(h[m]-b)*d,(u[m]-a)*c-.5]
            col=np.array([map_coordinates(ch,points,order=1,mode='nearest') for ch in data.transpose(2,0,1)]).T
            return np.minimum(50,np.linalg.norm(q[m,3:]-col,axis=1)/np.sqrt(3)).mean()
        old=residual(0,0,image.shape[1]/L,20)
        new=residual(x0,h0,kx,ky)
        print(key,'registered RGB residual',round(old,2),'to',round(new,2),'over',m.sum(),'returns')
        assert new<18 and new<.7*old

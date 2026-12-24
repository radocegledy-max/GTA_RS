import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import sys;sys.argv=['x']
exec(open(AERIAL+'/pv.py').read().split("m=(h>.9)")[0])
from shapely.geometry import MultiPoint
out=[]
for th in(.9,1.4,1.9):
    m=(h>th)&(h<3.6);L,n=nd.label(m)
    for k,sl in enumerate(nd.find_objects(L),1):
        q=L[sl]==k
        if q.shape[1]*P<9 or q.shape[0]*P>22:continue
        jj,ii=np.nonzero(q);x=-2250+(sl[1].start+ii+.5)*P;z=700+(sl[0].start+jj+.5)*P
        if not(-2050<x.mean()<-1690 and 780<z.mean()<1150):continue
        # robust axis
        xy=np.c_[x,z];c=xy.mean(0);t=np.linalg.svd(xy-c,full_matrices=False)[2][0];t=t*np.sign(t[0]);nn=np.array([-t[1],t[0]]);u=(xy-c)@t;v=(xy-c)@nn
        v0,v1=np.percentile(v,[1.5,98.5]);u0,u1=u.min()-.25,u.max()+.25;v0-=.25;v1+=.25
        hh=h[sl][q];co=np.linalg.lstsq(np.c_[v,np.ones(len(v))],hh,rcond=None)[0]
        fill=q.sum()*P*P/((u1-u0)*(v1-v0))
        if fill<.8 or co[0]>-.15 or v1-v0>6.5:
            continue
        if any(np.hypot(*(np.array(o['c'])-c))<4 or any(abs((c-np.array(o['c']))@np.array([-o['t'][1],o['t'][0]]))<2.5 and abs((c-np.array(o['c']))@np.array(o['t']))<o['L']/2+2 for _ in[0]) for o in out):continue
        # scanned panel plane, extended to ground clearance measured at the low edge (~0.9 m)
        s=co[0];v0=(3.0-co[1])/s if th>.9 else v0;v1=(.9-co[1])/s if th>.9 else v1
        q4=[c+t*a+nn*b for a,b in((u0,v0),(u1,v0),(u1,v1),(u0,v1))]
        yy=[float(dtm[int((w[1]-Z0)/P),int((w[0]-X0)/P)])-OFF for w in q4]
        out.append(dict(c=c.tolist(),t=t.tolist(),L=u1-u0,p=[[round(float(w[0]),2),round(float(w[1]),2),round(y+float(co[1]+s*b),2)] for w,y,b in zip(q4,yy,(v0,v0,v1,v1))],d=v1-v0,s=s,th=th))
print(len(out),[(round(o['c'][0]),round(o['c'][1]),round(o['L']),round(o['d'],1),round(o['s'],2),o['th']) for o in sorted(out,key=lambda o:o['c'][1])])
json.dump([o['p'] for o in out],open(W+'/pvq.json','w'))
im=Image.fromarray((np.clip(h,0,4)/4*255).astype('uint8')).convert('RGB');D=ImageDraw.Draw(im)
for o in out:D.polygon([((a[0]+2250)/P,(a[1]-700)/P) for a in o['p']],outline=(255,60,60))
im.crop((400,150,1120,900)).save(W+'/pvh.png')

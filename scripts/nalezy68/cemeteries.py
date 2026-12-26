#!/usr/bin/env python3
"""Graves and enclosures of the four cemeteries, read from the 2024 aerial photo and the lidar.

  python3 scripts/nalezy68/cemeteries.py PLANS.json WORKDIR [--debug DIR]

WORKDIR holds the survey material that is not in the repository: ot/ (aerial tiles, about
0.15 m a pixel), ndsm.npy (lidar height above ground, 0.5 m grid) and oimg.py.
PLANS.json is the list of drawn building plans (scripts/nalezy68/plans.mjs).

What is measured and what is not:
  * kind 0, a grave seen in the photo: a colourless patch paler than the ground around it, 0.5 to 40 m2 (larger pale areas are paving), inside the
    cemetery, off the roads and buildings and not under a tree crown. Its place, direction, length,
    width and colour are those of the patch. A patch wider than one grave (stones that touch) is
    cut into equal graves of the usual width of that field, so the count in such a patch is an
    estimate.
  * kind 1, a grave under a part of the photo this project has no sharp tile for: the lidar shows
    low stonework there (0.2 to 2.5 m above ground). Graves stand on the grid of the nearest
    photographed field (its direction, its spacing) wherever the lidar has stone under the grave.
    The field and its direction are real; the single graves are not.
  * the headstone is as tall as the highest lidar return on the grave (0.4 to 1.8 m), none when
    the lidar shows less than 0.35 m. It stands at the end where the lidar is higher.
  * a wall runs where the lidar has a narrow ridge 0.7 to 3 m high within 4 m of the plot
    boundary for at least 12 m and the photo shows it pale and colourless. Green ridges are
    listed as 'hedge' but not drawn: the lidar cannot tell a hedge from a fence overgrown with
    shrubs. Gates are not modelled: a gap is left where the ridge stops.
Nothing is placed under tree crowns: neither the photo nor the lidar sees the ground there.
"""
import json,math,os,sys
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage

REPO=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PX=.125                                   # working pixel, m

def poly_mask(pts,x0,z0,w,h,px):
    im=Image.new('L',(w,h),0);ImageDraw.Draw(im).polygon([((x-x0)/px,(z-z0)/px) for x,z in pts],fill=1)
    return np.asarray(im).astype(bool)

def main():
    plans=json.load(open(sys.argv[1]));W=sys.argv[2]
    dbg=sys.argv[sys.argv.index('--debug')+1] if '--debug' in sys.argv else None
    sys.path.insert(0,W)
    from oimg import ortho
    nd=np.load(W+'/ndsm.npy',mmap_mode='r')
    osm=json.load(open(REPO+'/public/data/rimavska-sobota-osm.json'))
    cems=[p['p'] for p in osm['parks'] if p.get('t')=='cemetery']
    coarse=np.asarray(Image.open(REPO+'/public/textures/rs-ortho2024.webp').convert('RGB'));ck=coarse.shape[1]/4032
    coarse_w=np.asarray(Image.open(REPO+'/public/textures/rs-ortho2024-west.webp').convert('RGB'))
    def coarse_at(x,z):
        if x>=-2016:return coarse[min(4095,int((z+2016)*ck)),min(4095,int((x+2016)*ck))]
        return coarse_w[min(4095,int((z+2016)*ck)),max(0,int((x+3276)*ck))]
    out=[]
    for ci,poly in enumerate(cems):
        xs=[p[0] for p in poly];zs=[p[1] for p in poly]
        x0=math.floor(min(xs))-6;z0=math.floor(min(zs))-6;sx=math.ceil(max(xs))+6-x0;sz=math.ceil(max(zs))+6-z0
        s=max(sx,sz);N=int(s/PX)
        I=np.asarray(ortho(x0,z0,s,N)).astype(np.int16)
        r0=int((z0+2060)/.5);c0=int((x0+3300)/.5);n=int(s/.5)
        h=np.array(nd[r0:r0+n,c0:c0+n],np.float32);H=np.kron(h,np.ones((4,4),np.float32))[:N,:N]
        inside=poly_mask(poly,x0,z0,N,N,PX)
        notile=(I[...,0]==60)&(I[...,1]==0)&(I[...,2]==60);notile=ndimage.binary_dilation(notile,iterations=2)
        tree=ndimage.binary_dilation(H>3.0,iterations=int(1.0/PX))
        block=np.zeros((N,N),bool)
        im=Image.new('L',(N,N),0);d=ImageDraw.Draw(im)
        for b in plans:
            if any(x0-5<x<x0+s+5 and z0-5<z<z0+s+5 for x,z in b['p']):d.polygon([((x-x0)/PX,(z-z0)/PX) for x,z in b['p']],fill=1)
        block|=ndimage.binary_dilation(np.asarray(im)>0,iterations=int(1.5/PX))
        im=Image.new('L',(N,N),0);d=ImageDraw.Draw(im)
        for r in osm['roads']:
            if any(x0-5<x<x0+s+5 and z0-5<z<z0+s+5 for x,z in r['p']):
                d.line([((x-x0)/PX,(z-z0)/PX) for x,z in r['p']],fill=1,width=int((5.0 if r['t']=='service' else 8.0)/PX))
        road=np.asarray(im)>0
        free=inside&~tree&~block&~road
        lum=(I@np.array([299,587,114]))//1000;sat=I.max(2)-I.min(2)
        # ---- kind 0: pale stone in the photo
        lf=lum.astype(np.float32);around=ndimage.uniform_filter(lf,int(5/PX))
        stone=(lum>122)&(lf>around+6)&(sat<32)&free&~notile&(H<2.6)       # paler than the 5 m around it, and colourless
        stone=ndimage.binary_opening(stone,iterations=2)
        lab,cnt=ndimage.label(stone);graves=[]
        objs=ndimage.find_objects(lab)
        raw=[]
        for k,sl in enumerate(objs,1):
            m=lab[sl]==k;a=m.sum()*PX*PX
            if a<.5 or a>40:continue
            yy,xx=np.nonzero(m);cx=xx.mean();cy=yy.mean()
            c=np.cov(np.stack([xx-cx,yy-cy]));ev,evec=np.linalg.eigh(c);v=evec[:,1]
            ang=math.degrees(math.atan2(v[1],v[0]))%180
            raw.append((k,sl,m,a,ang,(sl[1].start+cx)*PX+x0,(sl[0].start+cy)*PX+z0,ev[1]/max(ev[0],1e-6)))
        if raw:
            P=np.array([[r[5],r[6]] for r in raw]);A4=np.array([r[4]*4 for r in raw]);el=np.array([r[7] for r in raw]);ar=np.array([r[3] for r in raw])
            good=(el>1.8)&(ar>1.0)&(ar<6)
        for k,sl,m,a,ang,gx,gz,e in raw:
            # direction of the field: the long axes of the clear single stones within 18 m, on a 90 degree period
            d2=(P[:,0]-gx)**2+(P[:,1]-gz)**2;nb=good&(d2<18*18)
            if nb.sum()<4:nb=good&(d2<45*45)
            if nb.sum()>=4:
                th=math.degrees(math.atan2(np.sin(np.radians(A4[nb])).sum(),np.cos(np.radians(A4[nb])).sum()))/4%90
            else:th=ang%90
            yy,xx=np.nonzero(m);X=(sl[1].start+xx)*PX+x0-gx;Z=(sl[0].start+yy)*PX+z0-gz
            ct,st=math.cos(math.radians(th)),math.sin(math.radians(th))
            u=X*ct+Z*st;v=-X*st+Z*ct
            u0,u1,v0,v1=u.min(),u.max()+PX,v.min(),v.max()+PX;lu,lv=u1-u0,v1-v0
            if m.sum()*PX*PX<.45*lu*lv and a>8:continue                  # a ragged patch, not stonework
            # the usual grave of this field
            gw=1.25;gl=2.3                                              # a common single grave here, measured on the clear ones
            along_u=lu>=lv;L,S_=(lu,lv) if along_u else (lv,lu)
            if L<=3.3 and S_<=2.0:cells=[(u0+lu/2,v0+lv/2,lu,lv)]
            else:
                # stones that touch: side by side along one axis, head to foot along the other
                if lv<=3.3 and lu>lv:nu,nv,long_u=max(1,round(lu/gw)),1,False       # a row along u, graves lie along v
                elif lu<=3.3:nu,nv,long_u=1,max(1,round(lv/gw)),True
                else:
                    # a block: take the split that keeps graves nearest to 1.25 x 2.3
                    nu,nv,long_u=max(1,round(lu/gl)),max(1,round(lv/gw)),True
                cells=[(u0+(i+.5)*lu/nu,v0+(j+.5)*lv/nv,lu/nu,lv/nv) for i in range(nu) for j in range(nv)]
            for cu,cv,du,dv in cells:
                du,dv=min(du,2.6)-.08,min(dv,2.6)-.08
                if min(du,dv)<.45:continue
                wx=gx+cu*ct-cv*st;wz=gz+cu*st+cv*ct
                a_=th if du>=dv else th+90;Lg,Wg=max(du,dv),min(du,dv)
                graves.append([wx,wz,a_%180,Lg,Wg,0])
        # ---- kind 1: where the sharp photo is missing, the lidar's low stonework on the neighbours' grid
        low=(H>.2)&(H<2.5)&free&notile&inside
        low=ndimage.binary_opening(low,iterations=2)
        gen=[]
        if low.sum()*PX*PX>40 and len(graves)>=30:
            G=np.array(graves);ys,xs_=np.nonzero(ndimage.binary_dilation(low,iterations=4))
            # blocks of 12 m, each with the direction of the nearest photographed graves
            bx=((xs_*PX)//12).astype(int);by=((ys*PX)//12).astype(int)
            for (ix,iy) in sorted(set(zip(bx.tolist(),by.tolist()))):
                cxw=x0+ix*12+6;czw=z0+iy*12+6
                d2=(G[:,0]-cxw)**2+(G[:,1]-czw)**2;near=np.argsort(d2)[:40]
                if d2[near[0]]>70*70:continue
                a4=np.radians(G[near,2]*2)
                th=math.degrees(math.atan2(np.sin(a4).sum(),np.cos(a4).sum()))/2%180    # long axis of the graves
                ct,st=math.cos(math.radians(th)),math.sin(math.radians(th))
                gl_,gw_=float(np.median(G[near,3])),float(np.median(G[near,4]))
                pu,pv=gl_+1.0,gw_+.35                                                   # head-to-foot and side-by-side spacing
                for i in range(-8,9):
                    for j in range(-12,13):
                        u=i*pu;v=j*pv;wx=cxw+u*ct-v*st;wz=czw+u*st+v*ct
                        # one lattice for the whole cemetery so that blocks join: snap to the global grid in this direction
                        gu=round((wx*ct+wz*st)/pu)*pu;gv=round((-wx*st+wz*ct)/pv)*pv
                        wx=gu*ct-gv*st;wz=gu*st+gv*ct
                        if not(x0+ix*12<=wx<x0+ix*12+12 and z0+iy*12<=wz<z0+iy*12+12):continue
                        px_=int((wx-x0)/PX);pz_=int((wz-z0)/PX);r=int(.6/PX)
                        if px_-r<0 or pz_-r<0 or px_+r>=N or pz_+r>=N:continue
                        if low[pz_-r:pz_+r,px_-r:px_+r].mean()<.6:continue
                        c=coarse_at(wx,wz).astype(int)
                        if c[1]-(.55*c[0]+.45*c[2])>.05*(c.sum()/3+8) and c.sum()/3<120:continue   # the 1 m photo shows plain green
                        gen.append([wx,wz,th,gl_,gw_,1])
            seen=set();g2=[]
            for g in gen:
                k=(round(g[0]*4),round(g[1]*4))
                if k not in seen:seen.add(k);g2.append(g)
            gen=g2
        # ---- height of the headstone, its end, and the colour
        res=[]
        for wx,wz,a_,Lg,Wg,kind in graves+gen:
            ct,st=math.cos(math.radians(a_)),math.sin(math.radians(a_))
            ends=[]
            for sgn in (-1,1):
                ex=wx+sgn*ct*Lg*.3;ez=wz+sgn*st*Lg*.3
                rr=int((ez-z0)/.5);cc=int((ex-x0)/.5)
                ends.append(float(h[max(0,rr-1):rr+2,max(0,cc-1):cc+2].max()) if 0<=rr<n and 0<=cc<n else 0)
            top=max(ends)
            hs=0 if top<.35 or top>3 else min(1.8,max(.4,top))
            head=0 if ends[0]>=ends[1] else 1
            px_=int((wx-x0)/PX);pz_=int((wz-z0)/PX)
            sl_=(slice(max(0,pz_-3),pz_+4),slice(max(0,px_-3),px_+4))
            if kind==0 and not notile[sl_].any():
                p=I[sl_].reshape(-1,3);c=np.median(p,0)
            else:
                c=coarse_at(wx,wz).astype(float);m_=c.mean();c=np.clip(m_+(c-m_)*.3+25,90,215)    # stone, in the tone of the 1 m photo
            res.append([round(wx,1),round(wz,1),int(round(a_))%180,round(Lg,1),round(Wg,1),round(hs,1),head,
                        '%02x%02x%02x'%tuple(int(v) for v in c),kind])
        # ---- enclosure: a narrow lidar ridge along the boundary
        walls=[]
        for i in range(len(poly)):
            (ax,az),(bx_,bz_)=poly[i],poly[(i+1)%len(poly)];L=math.hypot(bx_-ax,bz_-az)
            if L<4:continue
            tx,tz=(bx_-ax)/L,(bz_-az)/L;nx,nz=-tz,tx;hits=[]
            for t in np.arange(.5,L,1.0):
                best=None
                for o in np.arange(-4,4.01,.5):
                    x=ax+tx*t+nx*o;z=az+tz*t+nz*o;rr=int((z-z0)/.5);cc=int((x-x0)/.5)
                    if not(2<=rr<n-2 and 2<=cc<n-2):continue
                    v=h[rr,cc]
                    if not .7<=v<=3.0:continue
                    side=[]
                    for o2 in (o-2,o+2):
                        x2=ax+tx*t+nx*o2;z2=az+tz*t+nz*o2;r2=int((z2-z0)/.5);c2=int((x2-x0)/.5)
                        side.append(h[r2,c2] if 0<=r2<n and 0<=c2<n else 9)
                    if max(side)<.45*v and (best is None or v>best[1]):best=(o,float(v))
                hits.append((t,best))
            # runs of at least 12 m with at most 2 m of gaps inside
            run=[];gap=0
            def flush():
                if run and run[-1][0]-run[0][0]>=12:
                    o=float(np.median([b[0] for _,b in run]));hh=float(np.median([b[1] for _,b in run]))
                    keep=[(t,b) for t,b in run if abs(b[0]-o)<=1.0]
                    if len(keep)>=.6*len(run):
                        t0,t1=keep[0][0]-.5,keep[-1][0]+.5
                        mx=ax+tx*(t0+t1)/2+nx*o;mz=az+tz*(t0+t1)/2+nz*o
                        cols=[]
                        for t,b in keep:
                            x=ax+tx*t+nx*b[0];z=az+tz*t+nz*b[0];px_=int((x-x0)/PX);pz_=int((z-z0)/PX)
                            if 0<=px_<N and 0<=pz_<N and not notile[pz_,px_]:cols.append(I[pz_,px_])
                        c=np.median(cols,0) if cols else coarse_at(mx,mz).astype(float)
                        green=not(c.max()-c.min()<25 and c.mean()>110)      # only pale, colourless ridges count as a wall
                        walls.append([round(ax+tx*t0+nx*o,1),round(az+tz*t0+nz*o,1),round(ax+tx*t1+nx*o,1),round(az+tz*t1+nz*o,1),
                                      round(hh,1),'hedge' if green else 'wall','%02x%02x%02x'%tuple(int(v) for v in c)])
            for t,b in hits:
                if b is None:
                    gap+=1
                    if gap>2:flush();run=[]
                else:gap=0;run.append((t,b))
            flush()
        # share of the plot under tree crowns / without a sharp photo
        area=inside.sum()*PX*PX
        out.append({'i':ci,'bbox':[round(min(xs)),round(min(zs)),round(max(xs)),round(max(zs))],'area':round(area),
                    'underTrees':round(float((inside&tree).sum())*PX*PX),'noSharpPhoto':round(float((inside&notile).sum())*PX*PX),
                    'graves':res,'walls':walls})
        print(ci,'area',round(area),'photo graves',len(graves),'lidar-grid graves',len(gen),'walls',len(walls),
              'under trees %d%%'%(100*(inside&tree).sum()/inside.sum()),'no sharp photo %d%%'%(100*(inside&notile).sum()/inside.sum()))
        if dbg:
            D=np.clip(I,0,255).astype(np.uint8).copy();im=Image.fromarray(D);d=ImageDraw.Draw(im)
            for wx,wz,a_,Lg,Wg,hs,head,col,kind in res:
                ct,st=math.cos(math.radians(a_)),math.sin(math.radians(a_))
                pts=[(wx+sx_*ct*Lg/2-sz_*st*Wg/2,wz+sx_*st*Lg/2+sz_*ct*Wg/2) for sx_,sz_ in ((-1,-1),(1,-1),(1,1),(-1,1))]
                d.polygon([((x-x0)/PX,(z-z0)/PX) for x,z in pts],outline=(255,0,0) if kind==0 else (255,255,0))
            for w in walls:d.line([((w[0]-x0)/PX,(w[1]-z0)/PX),((w[2]-x0)/PX,(w[3]-z0)/PX)],fill=(0,255,255) if w[5]=='wall' else (0,255,0),width=4)
            d.polygon([((x-x0)/PX,(z-z0)/PX) for x,z in poly],outline=(255,0,255))
            im.save(f'{dbg}/cemdbg_{ci}.jpg',quality=85)
    json.dump({'src':'graves: GKU/NLC orthophoto 2024 (kind 0) and UGKK lidar DMR/DMP 5.0 (kind 1, headstone heights, walls); '
               'see scripts/nalezy68/cemeteries.py for what is measured and what is generalised',
               'fields':['x','z','direction of the long axis, degrees from +x towards +z','length','width','headstone height (0 none)','headstone end (0 = -axis, 1 = +axis)','colour','kind'],
               'cemeteries':out},open(REPO+'/src/data/cemeteries68.json','w'),separators=(',',':'))

if __name__=='__main__':main()

# python3 gplan.py ID [pad] -> ev/gp_ID.jpg : ortho | terrestrial scan points in plan coloured by height above yg (blue 0 .. red top) | scan rgb
import sys,json,numpy as np,os
import gs
from PIL import Image,ImageDraw
W='/tmp/claude-0/s/895844480482/scratchpad/work';sys.path.insert(0,W)
def run(i,pad=6,top=None):
    b=gs.B[i];P=np.array(b['p']);x0,z0=P.min(0)-pad;size=max(np.ptp(P[:,0]),np.ptp(P[:,1]))+2*pad;px=800
    cwd=os.getcwd();os.chdir(W)
    from oimg import ortho
    im=ortho(float(x0),float(z0),float(size),px).convert('RGB');os.chdir(cwd)
    C=gs.cloud(x0,x0+size,z0,z0+size);y=C[:,1]-b['yg'];top=top or max(4,float(np.percentile(y,99.8)) if len(y) else 4)
    o=np.argsort(y);C=C[o];y=y[o]
    c=((C[:,0]-x0)/size*px).astype(int).clip(0,px-1);r=((C[:,2]-z0)/size*px).astype(int).clip(0,px-1)
    t=np.clip(y/top,0,1);H=np.zeros((px,px,3),np.uint8);H[r,c]=np.stack([t*255,255*(1-abs(t-.5)*2),(1-t)*255],-1)
    G=np.zeros((px,px,3),np.uint8);G[r,c]=C[:,3:6]
    ims=[im,Image.fromarray(H),Image.fromarray(G)]
    for k in ims:
        d=ImageDraw.Draw(k);d.polygon([((x-x0)/size*px,(z-z0)/size*px) for x,z in P],outline=(255,255,0))
        for e,(x,z) in enumerate(P):d.text(((x-x0)/size*px+2,(z-z0)/size*px+2),str(e),fill=(255,0,255))
    S=Image.new('RGB',(px*3,px+14))
    for k,m in enumerate(ims):S.paste(m,(k*px,0))
    ImageDraw.Draw(S).text((3,px+1),f'{i} scan points {len(C)} colour scale 0..{top:.1f} m above street; inside plan (>1.2 m from edge): see stdout',fill=(255,255,255))
    S.save(f'{gs.O}/ev/gp_{i}.jpg',quality=86)
    from shapely.geometry import Polygon;import shapely
    inn=Polygon(P).buffer(-1.25);m=shapely.contains_xy(inn,C[:,0],C[:,2])
    print(i,'pts',len(C),'inside',int(m.sum()),'inside height pct 50/90/99/max',np.round(np.percentile(y[m],[50,90,99,100]),2) if m.sum() else None)
if __name__=='__main__':run(int(sys.argv[1]),float(sys.argv[2]) if len(sys.argv)>2 else 6)

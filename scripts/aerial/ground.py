import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
from load import *
from scipy.ndimage import gaussian_filter,percentile_filter,distance_transform_edt
from PIL import Image,ImageDraw
D=json.load(open(W+'/dem.json'));H=np.array(D['ins']).reshape(269,337);H0=np.array(D['base']).reshape(269,337);ins=abs(H-H0)>.004
dtm=np.asarray(np.load(W+'/dtm.npy',mmap_mode='r'))[::2,::2].astype(np.float32) # 1 m
dtm=np.where(np.isnan(dtm),np.nanmedian(dtm),dtm)
osm=json.load(open(REPO+'/public/data/rimavska-sobota-osm.json'))
I=Image.new('L',(dtm.shape[1],dtm.shape[0]));d=ImageDraw.Draw(I)
for w in osm['waterways']:
    if w['t']=='river' and w['n']=='Rimava':d.line([(x-X0,z-Z0) for x,z in w['p']],fill=1,width=34)
riv=np.array(I)>0
from scipy.ndimage import zoom
# bank level inside the river corridor, because the game carves the bed itself
q=percentile_filter(dtm[::4,::4],85,size=11);q=np.repeat(np.repeat(q,4,0),4,1)[:dtm.shape[0],:dtm.shape[1]]
s=np.where(riv,q,dtm);s=gaussian_filter(s,3.0)
xs=(-3276+np.arange(337)*15.75-X0);zs=(-2016+np.arange(269)*15.75-Z0)
from scipy.ndimage import map_coordinates
Zg,Xg=np.meshgrid(zs,xs,indexing='ij');T=map_coordinates(s,[Zg-.5,Xg-.5],order=1,mode='nearest')
raw=T-H
# datum from drivable streets in the RTK surveyed core
P=[]
for r in osm['roads']:
    if r['t'] in('residential','primary','secondary','tertiary'):
        P+= [p for p in r['p'] if -1000<p[0]<900 and -900<p[1]<900]
P=np.array(P);jj=(P[:,1]+2016)/15.75;ii=(P[:,0]+3276)/15.75
v=map_coordinates(raw,[jj,ii],order=1);off=float(np.median(v));print('datum',off,'street mad',np.median(abs(v-off)),'p90',np.percentile(abs(v-off),90))
dl=raw-off;w=np.clip((abs(dl)-.25)/.45,0,1);w=w*w*(3-2*w);out=dl*w;out[ins]=0
print('nodes changed',(abs(out)>.01).mean(),'max',abs(out).max())
json.dump({'source':'ÚGKK SR, DMR 5.0 (letecké laserové skenovanie), CC BY 4.0','x0':-3276,'z0':-2016,'step':15.75,'cols':337,'rows':269,'datum':round(off,3),'deltaCm':np.rint(out*100).astype(int).ravel().tolist()},open(REPO+'/src/data/aerial-ground.json','w'),separators=(',',':'),ensure_ascii=False)

# Extends src/data/aerial-ground.json from the airborne DTM: 5 x 5 samples for every 15.75 m cell where the model
# terrain (dem.heightAt after all patches) misses the scan by more than 0.5 m. Unlike scripts/aerial/fine.py this also
# covers cells with buildings and the blending margins of the three local insets. Run: node nodes.mjs && python3 gen53.py
import json,numpy as np,sys
from scipy.ndimage import gaussian_filter,map_coordinates,binary_dilation
from PIL import Image,ImageDraw
W='/tmp/claude-0/s/895844480482/scratchpad/work/';R='/tmp/claude-0/s/895844480482/scratchpad/ag/teren/'
SRC=sys.argv[1] if len(sys.argv)>1 else R+'src/data/aerial-ground.json'
g=json.load(open(SRC));S4=15.75/4;nx,nz=336*4+1,268*4+1;THR=.5
M=np.fromfile('nodes.f32',np.float32).reshape(nz,nx).astype(np.float64);A=np.fromfile('nodes.f32.aer',np.float32).reshape(nz,nx).astype(np.float64)
xs=-3276+np.arange(nx)*S4;zs=-2016+np.arange(nz)*S4
dt=np.asarray(np.load(W+'dtm.npy',mmap_mode='r')[::2,::2],dtype=np.float32);nan=np.isnan(dt)
dt=gaussian_filter(np.where(nan,np.nanmedian(dt),dt),1.0)
Zg,Xg=np.meshgrid(zs,xs,indexing='ij');co=[Zg+2060-.25,Xg+3300-.25]
F=map_coordinates(dt,co,order=1,mode='nearest')-252.217
bad=map_coordinates(binary_dilation(nan,iterations=4).astype(np.float32),co,order=1,mode='nearest')>0
del dt
E0=F-M
# keep: outside the central DEM tile, missing scan, the Rimava corridor (the game carves that channel itself)
osm=json.load(open(R+'public/data/rimavska-sobota-osm.json'))
# Inside the carved channel of the Rimava (node chan.mjs) the model keeps a level between the banks, which the scan
# cannot give. The correction of both banks is carried across it, so that no step is left at the edge of the channel.
chan=binary_dilation(np.fromfile('chan.f32',np.float32).reshape(nz,nx)<-.02,iterations=1)
keep=bad|(np.abs(Xg)>2000)|(np.abs(Zg)>2000)
# hand-surveyed insets: their platforms sit up to 0.5 m off the airborne datum; only replace what is clearly wrong
ins=np.zeros((nz,nx),bool);rects=[]
for f in('narcisova-ground','west-works-ground','kosicka-pump-ground'):
    q=json.load(open(R+f'src/data/{f}.json'));h=q['deltaMm'];x1=q['x0']+(len(h[0])-1)*q['step'];z1=q['z0']+(len(h)-1)*q['step']
    ins|=(Xg>=q['x0'])&(Xg<=x1)&(Zg>=q['z0'])&(Zg<=z1)
w=np.clip((np.abs(E0)-.5)/.5,0,1);w=w*w*(3-2*w)
C=np.where(ins,E0*w,E0);C[keep]=0     # wanted change at each node
ok=(~chan&~keep).astype(float);num=gaussian_filter(np.where(chan,0,C)*ok,2.5);den=gaussian_filter(ok,2.5)
C=np.where(chan,np.where(den>.02,num/np.maximum(den,.02),0),C);C[keep]=0
old=np.zeros((268,336),bool);old.ravel()[g['fine']['cells']]=1
def cellmax(a):
    m=np.zeros((268,336))
    for i in range(5):
        for j in range(5):m=np.maximum(m,np.abs(a[i:i+268*4:4,j:j+336*4:4])[:268,:336])
    return m
kc=np.zeros((268,336),bool)
for i in range(5):
    for j in range(5):kc|=keep[i:i+268*4:4,j:j+336*4:4][:268,:336]
new=(cellmax(C)>THR)&~kc
# second pass: neighbours whose shared edge would otherwise stay linear over a remaining error
hot=old|new
D=A.copy()     # aerial delta at every fine node
node=np.zeros((269,337),bool)   # coarse nodes to move: corners of new cells
for r,c in zip(*np.nonzero(new)):node[r:r+2,c:c+2]=1
kn=keep[::4,::4]
Cn=C[::4,::4].copy();Cn[~node|kn]=0;Cn[np.abs(Cn)<.08]=0
D[::4,::4]+=Cn
W3=np.array([.25,.5,.75])
for r,c in zip(*np.nonzero(hot)):
    q=np.s_[r*4:r*4+5,c*4:c*4+5];a=D[q];want=A[q]+C[q]
    if new[r,c]:a[1:4,1:4]=want[1:4,1:4]
    for (rr,cc),sl,e0,e1 in(((r-1,c),np.s_[0,1:4],(0,0),(0,4)),((r+1,c),np.s_[4,1:4],(4,0),(4,4)),((r,c-1),np.s_[1:4,0],(0,0),(4,0)),((r,c+1),np.s_[1:4,4],(0,4),(4,4))):
        nb=0<=rr<268 and 0<=cc<336 and hot[rr,cc]
        if not nb:a[sl]=a[e0]+(a[e1]-a[e0])*W3
        elif new[r,c] or new[rr,cc]:a[sl]=want[sl]
cm=np.array(g['deltaCm']).reshape(269,337);ch=Cn!=0
cm[ch]=np.rint(D[::4,::4][ch]*100).astype(int)
cells=[];vals=[];oldv=dict(zip(g['fine']['cells'],range(len(g['fine']['cells']))));ov=g['fine']['cm']
for r,c in zip(*np.nonzero(hot)):
    k=int(r*336+c);v=np.rint(D[r*4:r*4+5,c*4:c*4+5]*100).astype(int)
    v[[0,0,4,4],[0,4,0,4]]=cm[[r,r,r+1,r+1],[c,c+1,c,c+1]]
    cells.append(k);vals+=v.ravel().tolist()
g['deltaCm']=cm.ravel().tolist();g['fine']=dict(cells=cells,cm=vals)
g['source53']='v53: bunky s chybou nad 0,5 m proti leteckému DTM vrátane zastavaných a okrajov troch vložiek (gen53.py)'
json.dump(g,open(R+'src/data/aerial-ground.json','w'),separators=(',',':'),ensure_ascii=False)
print('old fine',old.sum(),'new',new.sum(),'in insets',sum(ins[r*4+2,c*4+2] for r,c in zip(*np.nonzero(new))),'nodes moved',ch.sum(),'max node move',np.abs(Cn).max())
np.save('newD.npy',D-A)
np.save('new_cells.npy',new)

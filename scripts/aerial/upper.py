import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
from load import *
from PIL import Image,ImageDraw
from scipy.ndimage import label,binary_opening,binary_erosion,uniform_filter,find_objects
OFF=252.217;m=np.load(W+'/m1_8.npy');ds=np.asarray(np.load(W+'/dsm.npy',mmap_mode='r'))-OFF
print(np.nanmedian(m),np.nanmedian(ds))
ms=json.load(open(AERIAL+'/models.json'))
I=Image.new('I',(NC,NR));D=ImageDraw.Draw(I)
for b in ms:D.polygon([((x-X0)/P,(z-Z0)/P) for x,z in b['p']],fill=int(b['i'])+1)
own=np.array(I);d=ds-m;hot=(own>0)&(d>1.8);hot=binary_opening(hot,np.ones((5,5)))
low=binary_opening(binary_erosion(own>0,iterations=2)&(d<-1.8),np.ones((5,5)))
# smoothness: vegetation is rough at 1 m
z=np.nan_to_num(ds);gy,gx=np.gradient(uniform_filter(z,3));lap=abs(uniform_filter(z,3)-uniform_filter(z,7))
for nm,h in(('HIGH',hot),('LOW',low)):
    L,n=label(h);o=[]
    for k,s in enumerate(find_objects(L),1):
        q=L[s]==k;a=q.sum()*P*P
        if a<16:continue
        e=binary_erosion(q,iterations=2);e=e if e.sum()>8 else q
        o.append((int(np.bincount(own[s][q]).argmax())-1,round(float(a)),round(float(np.median(d[s][q])),1),round(float(np.median(lap[s][e])),2),round((s[1].start+s[1].stop)/2*P+X0),round((s[0].start+s[0].stop)/2*P+Z0)))
    o.sort(key=lambda r:-r[1]*abs(r[2]));print(nm,len(o),'smooth',sum(r[3]<.25 for r in o));print(o[:70]);json.dump(o,open(W+f'/upper_{nm}.json','w'))
np.save(W+'/own.npy',own.astype(np.int32))

import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
from load import *
from oimg import ortho
from PIL import Image,ImageDraw
from concurrent.futures import ProcessPoolExecutor as E
S=json.load(open(AERIAL+'/models.json'))
def f(b):
    p=np.array(b['p'],float);s=max(np.ptp(p[:,0]),np.ptp(p[:,1]))+2;x0,z0=p.min(0)+np.ptp(p,axis=0)/2-s/2;n=int(min(220,max(24,s*3)));im=ortho(x0,z0,s,n)
    M=Image.new('L',(n,n));ImageDraw.Draw(M).polygon([tuple((v-[x0,z0])/s*n) for v in p],fill=1);a=np.asarray(im).astype(float);k=np.array(M)>0
    if k.sum()<9:return b['i'],None
    q=a[k];v=q.mean(1);g=(2*q[:,1]-q[:,0]-q[:,2])/(q.sum(1)+1);return b['i'],dict(green=float((g>.055).mean()),dark=float((v<55).mean()),lum=float(v.mean()),sat=float((q.max(1)-q.min(1)).mean()),rgb=np.median(q,0).tolist())
if __name__=='__main__':
    with E(4) as ex:o=dict(ex.map(f,S,chunksize=60))
    json.dump(o,open(W+'/veg.json','w'));print(len(o))
    C={c['i']:c for c in json.load(open(W+'/cmp_2.json'))}
    k=sorted([(v['green'],i) for i,v in o.items() if v and i in C and C[i]['low']<=.7 and v['green']>.35],reverse=True);print(len(k),k[:10])
    from mini import mini
    ids=[i for _,i in k]
    mini(ids[:60],W+'/v0.jpg',cols=6,n=150);json.dump(ids,open(W+'/vegids.json','w'))

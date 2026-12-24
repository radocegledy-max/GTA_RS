import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import sys;sys.path.insert(0,'.')

exec(open('mkortho.py').read().split("for name,*r")[0])
im=np.asarray(balance(cut(-3300,-2060,2036,2292,7120,5803))).astype('f4')
from load import *
S=7120/5336.;import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
import json
H=np.load(W+'/dsm.npy').astype('f4')-np.load(W+'/dtm.npy').astype('f4')
c=np.load(W+'/treecand.npy');c=c[(c[:,2]>=3.5)&(c[:,2]<40)]
gr=(2*im[...,1]-im[...,0]-im[...,2])/(im.sum(2)+1);gm=nd.uniform_filter((gr>.045).astype('f4'),5)
J=((c[:,1]-Z0)/P).astype(int);I=((c[:,0]-X0)/P).astype(int);g=gm[np.clip(((c[:,1]+2060)*S).astype(int),0,5802),np.clip(((c[:,0]+3300)*S).astype(int),0,7119)]
# solid crown, not a wire or mast: mean height of the 2.5 m neighbourhood
mh=nd.uniform_filter(np.clip(np.nan_to_num(H),0,40),5)[J,I]
print('cand',len(c),'green',(g>.5).sum(),'solid',(mh>.45*c[:,2]).sum())
c=np.c_[c,g][(g>.5)&(mh>.45*c[:,2])]
# radius: ring mean below half height
yy,xx=np.mgrid[-14:15,-14:15];d=np.hypot(yy,xx)*P;R=np.full(len(c),6.5)
J=((c[:,1]-Z0)/P).astype(int);I=((c[:,0]-X0)/P).astype(int);ok=(J>15)&(J<H.shape[0]-15)&(I>15)&(I<H.shape[1]-15);c,J,I,R=c[ok],J[ok],I[ok],R[ok];done=np.zeros(len(c),bool)
for r in np.arange(1,6.6,.5):
    m=np.abs(d-r)<.3;q=np.mean([H[J+a,I+b]<.5*c[:,2] for a,b in zip(yy[m],xx[m])],0)>.5;n=q&~done;R[n]=r;done|=q
# greedy spacing
o=np.argsort(-c[:,2]);T=cKDTree(c[:,:2]);keep=np.ones(len(c),bool)
for i in o:
    if keep[i]:
        town=abs(c[i,0]+300)<1500 and abs(c[i,1])<1300
        for j in T.query_ball_point(c[i,:2],max(2.8,min(.3*c[i,2],.9*R[i]+.6)) if town else max(5,.38*c[i,2])):
            if j!=i and c[j,2]<=c[i,2]:keep[j]=False
c,R=c[keep],R[keep];print('spaced',len(c))
ex=[];
for q in json.load(open(W+'/trunks.json')):
    k=[.48,.44]['CityGreenery90' in q['par']];ex+=[(x,z,t/k) for x,z,y,t in q['t']]
ex=np.array(ex);E=cKDTree(ex[:,:2]);dd,ii=E.query(c[:,:2]);far=dd>np.maximum(2.5,np.minimum(.3*ex[ii,2],4.5));print('existing',len(ex),'new',far.sum());c,R=c[far],R[far]
from PIL import ImageDraw
B=Image.new('L',(H.shape[1]//2,H.shape[0]//2));D=ImageDraw.Draw(B);U=lambda p:[(x-X0,z-Z0) for x,z in p]
for b in json.load(open(W+'/mods.json')):D.polygon(U(b['p']),fill=1)
A=json.load(open(REPO+'/src/data/aerial-structures.json'))
for b in A['shells']:D.polygon(U(b['p']),fill=1)
for b in A['solar']:D.polygon(U([q[:2] for q in b]),fill=1)
o=json.load(open(REPO+'/public/data/rimavska-sobota-osm.json'));RW=dict(primary=9,secondary=8.4,tertiary=7.6,residential=6.6,unclassified=6,service=4.6,living_street=6,trunk=11)
rd=Image.new('L',B.size);D=ImageDraw.Draw(rd)
for r in o['roads']:D.line(U([p[:2] for p in r['p']]),fill=1,width=int(round(RW.get(r['t'],3)+1.6)))
for r in o['railways']:D.line(U([p[:2] for p in r['p']]),fill=1,width=5)
B=np.asarray(B)>0;rd=np.asarray(rd)>0;bad=B|rd;dist,(ny,nx)=nd.distance_transform_edt(bad,return_indices=True)
j=(c[:,1]-Z0).astype(int).clip(0,B.shape[0]-1);i=(c[:,0]-X0).astype(int).clip(0,B.shape[1]-1);inb=B[j,i];inr=rd[j,i]&~inb
free=nd.distance_transform_edt(bad,return_distances=True,return_indices=True)  # nearest free cell
fd,(fy,fx)=free
mv=inr&(fd[j,i]<=3.2)&(fd[j,i]<R*1.0+.5);c[mv,0]=fx[j[mv],i[mv]]+X0+.5;c[mv,1]=fy[j[mv],i[mv]]+Z0+.5
k=~inb&(~inr|mv);print('on building',inb.sum(),'on road',inr.sum(),'moved',mv.sum());c,R=c[k],R[k]
w=np.clip(R/1.15/(.38*c[:,2]),.35,1.6)
inC=(np.abs(c[:,0]+300)<1500)&(np.abs(c[:,1])<1300);print('final',len(c),'centre',inC.sum(),np.percentile(c[:,2],[5,50,95]),np.percentile(w,[5,50,95]))
np.save(W+'/newtrees.npy',np.c_[c[:,:3],w])

def idx(a):return ((a[:,1]-Z0)/P).astype(int),((a[:,0]-X0)/P).astype(int)
j,i=idx(ex);q=(j>8)&(i>8)&(j<H.shape[0]-8)&(i<H.shape[1]-8);M=nd.maximum_filter(np.nan_to_num(np.where(np.kron(B,np.ones((2,2),bool)),0,H)),9)
fix=[]
for n in np.nonzero(q)[0]:
    m=float(M[j[n],i[n]]);e=ex[n,2]-m
    if 3<m<38 and (e<-3 or e>4):fix+=[int(round(ex[n,0]*10)),int(round(ex[n,1]*10)),int(round(m*10))]
print('heights fixed',len(fix)//3)
o=np.lexsort((c[:,0]//200,c[:,1]//200));flat=[]
for n in o:flat+=[int(round(c[n,0]*10)),int(round(c[n,1]*10)),int(round(c[n,2]*10)),int(round(w[n]*20))]
json.dump(dict(source='ÚGKK SR, DMP 1.0 a DMR 5.0, CC BY 4.0; Ortofotomozaika SR 2024 © GKÚ, NLC. trees: x dm, z dm, height dm, crown width/20; heights: x dm, z dm, height dm',heights=fix,trees=flat),open(REPO+'/src/data/aerial-trees.json','w'),separators=(',',':'),ensure_ascii=False)

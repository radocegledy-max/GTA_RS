from load import *
from scipy.optimize import minimize
dsm=np.load(W+'/dsm.npy',mmap_mode='r');dtm=np.load(W+'/dtm.npy',mmap_mode='r');OFF=252.217
def loc(cx,cz,r,hmin):
    best=None
    for dx in np.arange(-2.5,2.6,.25):
        for dz in np.arange(-2.5,2.6,.25):
            x,z=cx+dx,cz+dz;j=int((z-Z0)/P);i=int((x-X0)/P);k=int(r/P)+3;s=np.s_[j-k:j+k+1,i-k:i+k+1];jj,ii=np.mgrid[s];X=X0+(ii+.5)*P;Z=Z0+(jj+.5)*P;d=np.hypot(X-x,Z-z);h=np.asarray(dsm[s])-np.asarray(dtm[s])
            t=(h[d<r]>hmin).mean()-(h[(d>r)&(d<r+1)]>hmin).mean()
            if best is None or t>best[0]:best=(t,x,z,h[d<r],d[d<r],float(np.asarray(dtm[s]).mean())-OFF)
    return best
o=[]
a=lambda px,py:(-1245+px*.1867,-1716.1+py*.1867)
for q in[(108,108),(63,148),(145,146),(101,188),(178,186),(138,228),(216,230),(174,273)]:
    b=max((loc(*a(*q),r,7) +(r,) for r in(3.6,4.0,4.3,4.6)),key=lambda t:t[0]);h,d=b[3],b[4];o.append((round(b[1],2),round(b[2],2),b[6],round(float(np.median(h[d>b[6]*.7])),2),round(float(np.median(h[d<b[6]*.3])),2),round(b[5],2),round(b[0],2)))
b=loc(*a(68,73),2.4,3);h,d=b[3],b[4];o.append((round(b[1],2),round(b[2],2),2.4,round(float(np.median(h[d>1.5])),2),round(float(np.median(h[d<1])),2),round(b[5],2),round(b[0],2)))
for q in o:print(q)
M={m['i']:m for m in json.load(open(W+'/mods.json'))};c=np.mean(M[4146]['p'],0);k=84/450
print('4146',M[4146]['p'])
o2=[]
for px in(1580,1621):
    for py in(177,215,252):
        b=max((loc(c[0]-42+(px-1358)*k,c[1]-42+(py-12)*k,r,16)+(r,) for r in(3.2,3.5,3.8)),key=lambda t:t[0]);h,d=b[3],b[4];o2.append((round(b[1],2),round(b[2],2),b[6],round(float(np.median(h[d>b[6]*.7])),2),round(float(np.median(h[d<b[6]*.3])),2),round(b[5],2),round(b[0],2)))
for q in o2:print(q)
json.dump([o,o2],open(W+'/silos.json','w'))
for i in(4081,4084):
    b=M[i];p=np.array(b['p']);c=p.mean(0);r=np.hypot(*(p-c).T).mean();j=int((c[1]-Z0)/P);i_=int((c[0]-X0)/P);K=int(r/P)+4;s=np.s_[j-K:j+K+1,i_-K:i_+K+1];jj,ii=np.mgrid[s];d=np.hypot(X0+(ii+.5)*P-c[0],Z0+(jj+.5)*P-c[1]);h=np.asarray(dsm[s])-OFF-b['yg']-.14
    print(i,c,r,[(round(q,1),round(float(np.nanmedian(h[(d>q)&(d<q+.5)])),1),round(float(np.nanpercentile(h[(d>q)&(d<q+.5)],90)),1)) for q in np.arange(r-3,r+1.5,.5)],b['h'],b['c'],b['x'])

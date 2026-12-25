# model raster vs lidar per body: mean abs error of the drawn roof, of the fitted roof
import sys,json,numpy as np
sys.path.insert(0,'/tmp/claude-0/s/895844480482/scratchpad/ag/strechy.out')
import rf3 as rf2
W='/tmp/claude-0/s/895844480482/scratchpad/work';OFF=252.217
mr,models,out=sys.argv[1:4]
M=np.load(mr,mmap_mode='r');D=np.load(W+'/dsm.npy',mmap_mode='r')
L=json.load(open('L3.json'));B=json.load(open(models));R={}
def bodies(b):
    if b.get('wings'):
        for w in b['wings']:yield w['i'],w['p']
    else:yield b['i'],b['p']
for b in B:
  for i,p in bodies(b):
    f=L.get(str(i))
    if not f:continue
    a0,a1,Mk,E=rf2.cells(p,2)
    if E.sum()<20:a0,a1,Mk,E=rf2.cells(p,1)
    kx,kz=[int(round(t*2)) for t in f.get('shift',[0,0])]
    s=np.s_[a0[1]:a1[1],a0[0]:a1[0]];d=np.asarray(D[a0[1]+kz:a1[1]+kz,a0[0]+kx:a1[0]+kx],float)[E]-OFF;m=np.asarray(M[s],float)[E]
    rr,cc=np.nonzero(E);x=rf2.X0+(a0[0]+cc+.5)*.5;z=rf2.Z0+(a0[1]+rr+.5)*.5
    ok=np.isfinite(d)&np.isfinite(m)
    if ok.sum()<20:R[i]=dict(n=int(ok.sum()));continue
    e=m[ok]-d[ok];fz=rf2.height(f['parts'],x[ok],z[ok]);r=fz-d[ok]
    q=dict(n=int(ok.sum()),was=float(np.mean(np.abs(e))),bias=float(np.median(e)),wasU=float(np.mean(np.abs(e-np.median(e)))),fit=float(np.mean(np.abs(r))),
           mEave=float(np.percentile(m[ok],5)),mTop=float(np.percentile(m[ok],99)),dEave=float(np.percentile(d[ok],5)),dTop=float(np.percentile(d[ok],99)),mRng=float(np.percentile(m[ok],97)-np.percentile(m[ok],5)))
    R[i]=q
json.dump(R,open(out,'w'));print(len(R))

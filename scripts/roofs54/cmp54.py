# python3 cmp54.py M.npy models.json out.json — model raster vs lidar per body
import sys,json,numpy as np
import rf3 as rf2
W='/tmp/claude-0/s/895844480482/scratchpad/work';OFF=252.217
R1='/tmp/claude-0/s/895844480482/scratchpad/r1/strechy.out'
def run(mr,models,out):
    M=np.load(mr,mmap_mode='r');D=np.load(W+'/dsm.npy',mmap_mode='r')
    SH=json.load(open(R1+'/shift.json'));B=json.load(open(models));R={}
    for b in B:
        i=b['i'];p=b['p']
        if not p or len(p)<3:continue
        a0,a1,Mk,E=rf2.cells(p,2)
        if E.sum()<20:a0,a1,Mk,E=rf2.cells(p,1)
        if E.sum()<8:continue
        sh=SH.get(str(i),{});kx,kz=int(round(sh.get('dx',0)*2)),int(round(sh.get('dz',0)*2))
        s=np.s_[a0[1]:a1[1],a0[0]:a1[0]];d=np.asarray(D[a0[1]+kz:a1[1]+kz,a0[0]+kx:a1[0]+kx],float)[E]-OFF;m=np.asarray(M[s],float)[E]
        ok=np.isfinite(d)&np.isfinite(m)
        if ok.sum()<8:R[i]=dict(n=int(ok.sum()));continue
        e=m[ok]-d[ok]
        R[i]=dict(n=int(ok.sum()),was=float(np.mean(np.abs(e))),bias=float(np.median(e)),p80=float(np.percentile(np.abs(e),80)),
           mEave=float(np.percentile(m[ok],5)),mTop=float(np.percentile(m[ok],99)),dEave=float(np.percentile(d[ok],5)),dTop=float(np.percentile(d[ok],99)))
    json.dump(R,open(out,'w'));return R
if __name__=='__main__':print(len(run(*sys.argv[1:4])))

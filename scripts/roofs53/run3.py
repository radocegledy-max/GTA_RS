import sys,json,numpy as np
sys.path.insert(0,'/tmp/claude-0/s/895844480482/scratchpad/ag/strechy.out')
import rf3 as rf2
W='/tmp/claude-0/s/895844480482/scratchpad/work';OFF=252.217
src,out,models=sys.argv[1:4];off=float(sys.argv[4]) if len(sys.argv)>4 else 0
H=np.load(src,mmap_mode='r');dtm=np.load(W+'/dtm.npy',mmap_mode='r')
B=json.load(open(models));R={}
SH=json.load(open('shift.json'))
def bodies(b):
    if b.get('wings'):
        for w in b['wings']:yield w['i'],w['p']
    else:yield b['i'],b['p']
for b in B:
  for i,p in bodies(b):
    if not p or len(p)<3:continue
    sh=SH.get(str(i),{});dx,dz=sh.get('dx',0),sh.get('dz',0);p0=p;p=[[a+dx,c+dz] for a,c in p]
    try:r=rf2.fit(p,H)
    except Exception as e:print('ERR',i,repr(e));continue
    if not r:continue
    f=r[0]
    for k in('eave','eaveHi','ridge'):f[k]-=off
    f['shift']=[dx,dz];f['inside']=sh.get('inside')
    for q in f['parts']:
        q['o']=[q['o'][0]-dx,q['o'][1]-dz]
        q['y']-=off
        if 'top' in q:q['top']-=off
    a0,a1,M,E=rf2.cells(p,0);g=np.asarray(dtm[a0[1]:a1[1],a0[0]:a1[0]],float)[M];g=g[np.isfinite(g)]
    f['g']=float(np.median(g))-OFF if len(g) else None
    R[i]=f
json.dump(R,open(out,'w'));print(len(R))

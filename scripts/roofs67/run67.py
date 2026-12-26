# python3 run67.py MODELS.json OUT.pkl [ids...] – fits every footprint of the listed categories
import sys,json,pickle,time,numpy as np
sys.path.insert(0,__file__.rsplit('/',1)[0])
import fit67
W='/tmp/claude-0/s/895844480482/scratchpad/work'
dsm=np.load(W+'/dsm.npy',mmap_mode='r');dtm=np.load(W+'/dtm.npy',mmap_mode='r')
green=np.load('/tmp/claude-0/s/895844480482/scratchpad/ag/strechy7.out/green.npy',mmap_mode='r')
import signal,os
class Slow(Exception):pass
def alarm(*a):raise Slow()
signal.signal(signal.SIGALRM,alarm)
M=json.load(open(sys.argv[1]));ids=set(map(int,sys.argv[3:]));R={};t0=time.time()
MOD=os.environ.get('MOD');n=0
import os
CATS=tuple(os.environ.get('CATS','house').split(','))
for b in M:
    if b.get('partOf') is not None or b.get('wings') or (ids and b['i'] not in ids) or (not ids and b['c'] not in CATS):continue
    if len(b['p'])<3:continue
    if MOD and b['i']%int(MOD[2])!=int(MOD[0]):continue
    n+=1;t1=time.time();signal.alarm(40)
    try:f,r=fit67.fit(b['p'],dsm,dtm,green)
    except Slow:print('SLOW',b['i'],flush=True);continue
    except Exception as e:print('ERR',b['i'],repr(e),flush=True);continue
    finally:signal.alarm(0)
    if time.time()-t1>8:print('long',b['i'],round(time.time()-t1,1),flush=True)
    if n%100==0:print(n,round(time.time()-t0),flush=True)
    if f is None:continue
    base=b['yg']+.14
    f['q']=[fit67.export(r,q,base) for q in f['parts']];f['kinds']=[fit67.kind(r,q) for q in f['parts']]
    f['own']=[int(q.get('own',0)) for q in f['parts']]
    f['parts']=[dict(t=q['t'],ax=q['ax'],P=[float(x) for x in q['P']],cut=q.get('cut',[])) for q in f['parts']]
    f['base']=base;R[b['i']]=f
    if ids:print(b['i'],json.dumps({k:(round(v,3) if isinstance(v,float) else v) for k,v in f.items() if k!='parts'}))
pickle.dump(R,open(sys.argv[2],'wb'));print(len(R),'fits',round(time.time()-t0),'s')

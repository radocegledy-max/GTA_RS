import sys,json,numpy as np,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/..')
import rf54
W='/tmp/claude-0/s/895844480482/scratchpad/work';OFF=252.217;R1='/tmp/claude-0/s/895844480482/scratchpad/r1/strechy.out'
models,ids,out=sys.argv[1:4]
H=np.load(W+'/dsm.npy',mmap_mode='r');dtm=np.load(W+'/dtm.npy',mmap_mode='r');G=np.load(R1+'/green.npy',mmap_mode='r')
class Hoff:
    def __getitem__(self,s):return np.asarray(H[s],float)-OFF
B={str(b['i']):b for b in json.load(open(models))};SH=json.load(open(R1+'/shift.json'));R={}
for i in json.load(open(ids)):
    b=B[str(i)]
    if b.get('wings') or not b.get('p') or b.get('yg') is None:continue
    sh=SH.get(str(i),{});s=(sh.get('dx',0),sh.get('dz',0))
    try:r=rf54.fit(b['p'],Hoff(),G,shift=s)
    except Exception as e:print('ERR',i,repr(e));continue
    if not r:continue
    base=b['yg']+.14
    for q in r['bodies']:
        q['e']=rf54.edges(q['p'],b['p'])
    r['shift']=list(s);r['base']=base
    R[i]=r
json.dump(R,open(out,'w'));print(len(R))

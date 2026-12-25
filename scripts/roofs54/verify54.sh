# rasterise the current worktree, compare with the scan; usage: verify54.sh TAG
S=/tmp/claude-0/s/895844480482/scratchpad; O=$S/ag/strechy2.out; A=$S/ag/strechy2; T=${1:-1}
cd $A && node scripts/roofs54/rast.mjs $A $O/M$T.f32 $O/m$T.json | tail -3 && cd $O && python3 -c "
import numpy as np;np.save('M$T.npy',np.fromfile('M$T.f32',np.float32).reshape(9216,11264))" && rm M$T.f32 && python3 cmp54.py M$T.npy m0.json C$T.json && python3 - <<Q
import json,numpy as np
C0=json.load(open('C0.json'));C1=json.load(open('C$T.json'));F=json.load(open('$A/src/data/roof-fixes54.json'))['roofs']
ch=[(i,round(C0[i]['was'],2),round(C1[i]['was'],2)) for i in C0 if 'was' in C0[i] and 'was' in C1.get(i,{}) and abs(C0[i]['was']-C1[i]['was'])>.03]
fx=[i for i in F if i in C1 and 'was' in C1[i]]
a=np.array([C0[i]['was'] for i in fx]);b=np.array([C1[i]['was'] for i in fx]);f=np.array([F[i]['lidar']['fit']/100 for i in fx])
print('entries',len(F),'changed',len(ch),'before',np.round(np.percentile(a,[25,50,75,95]),2),'after',np.round(np.percentile(b,[25,50,75,95]),2))
bad=[(i,round(C0[i]['was'],2),round(C1[i]['was'],2),F[i]['lidar']['fit']) for i in fx if C1[i]['was']>F[i]['lidar']['fit']/100+.2]
print('not effective',len(bad),bad[:60]);json.dump([q[0] for q in bad],open('bad$T.json','w'))
oth=[q for q in ch if q[0] not in F];print('changed without entry',len(oth),oth[:30])
allb=[C0[i]['was'] for i in C0 if 'was' in C0[i] and 'was' in C1.get(i,{})];alla=[C1[i]['was'] for i in C0 if 'was' in C0[i] and 'was' in C1.get(i,{})]
print('city mean abs error before',round(float(np.mean(allb)),3),'after',round(float(np.mean(alla)),3),'>2.5 m:',sum(v>2.5 for v in allb),'->',sum(v>2.5 for v in alla))
Q

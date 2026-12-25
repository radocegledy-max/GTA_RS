# rasterise the model with the current fixes, compare with lidar, list fixes that did not take effect
S=/tmp/claude-0/s/895844480482/scratchpad; O=$S/ag/strechy.out; A=$S/ag/strechy
cd $A && node $O/rast.mjs $A $O/M1.f32 $O/m1.json | tail -2 && cd $O && python3 -c "
import numpy as np;np.save('M1.npy',np.fromfile('M1.f32',np.float32).reshape(9216,11264))" && rm M1.f32 && python3 cmp3.py M1.npy m0.json C1.json && python3 - <<'P'
import json,numpy as np
C0=json.load(open('C0.json'));C1=json.load(open('C1.json'));R=json.load(open('rep.json'))
fx=[i for i in R if R[i].get('fix')]
a=np.array([C0[i]['was'] for i in fx]);b=np.array([C1[i]['was'] for i in fx]);f=np.array([R[i]['fitAll'] for i in fx])
print(len(fx),'before',np.round(np.percentile(a,[25,50,75,95]),2),'after',np.round(np.percentile(b,[25,50,75,95,99]),2),'fit',np.round(np.percentile(f,[25,50,75,95]),2))
bad=[(i,round(C0[i]['was'],2),round(C1[i]['was'],2),round(R[i]['fitAll'],2),R[i]['t']) for i in fx if C1[i]['was']>R[i]['fitAll']+.15]
print('not effective',len(bad),bad[:40]);json.dump([q[0] for q in bad],open('bad.json','w'))
oth=[(i,round(C0[i]['was'],2),round(C1[i]['was'],2)) for i in C0 if i not in fx and 'was' in C0[i] and abs(C0[i]['was']-C1[i]['was'])>.03];print('unfixed but changed',len(oth),oth[:20])
allb=[C0[i]['was'] for i in C0 if 'was' in C0[i]];alla=[C1[i]['was'] for i in C1 if 'was' in C1[i]]
print('city mean abs error before',round(float(np.mean(allb)),3),'after',round(float(np.mean(alla)),3),'median',round(float(np.median(allb)),3),round(float(np.median(alla)),3))
P

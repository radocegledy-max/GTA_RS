# python3 mkviews.py prefix dir id[:az[:dist]] ... -> views json on stdout ; two oblique views per building unless az given
import sys,json,numpy as np
O='/tmp/claude-0/s/895844480482/scratchpad/ag/strechy2.out'
B={b['i']:b for b in json.load(open(O+'/m0.json'))}
pre=sys.argv[1];V=[]
for a in sys.argv[2:]:
    t=a.split(':');i=int(t[0]);P=np.array(B[i]['p']);c=(P.min(0)+P.max(0))/2;r=max(np.ptp(P[:,0]),np.ptp(P[:,1]))
    azs=[float(t[1])] if len(t)>1 and t[1] else [215,35]
    d=float(t[2]) if len(t)>2 else max(22,r*1.25)
    for k,az in enumerate(azs):
        q=np.radians(az);V.append([round(c[0]+np.sin(q)*d,1),round(d*.75,1),round(c[1]-np.cos(q)*d,1),round(c[0],1),4,round(c[1],1),f'{pre}{i}_{int(az)}.png'])
print(json.dumps(V))

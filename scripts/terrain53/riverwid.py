# Bank slope width of every 12.5 m section and side from the airborne scan.
# python3 riverwid.py riverwid.json dtm.npy out.json
import json,sys,numpy as np
from scipy.signal import medfilt
S=json.load(open(sys.argv[1]));dtm=np.load(sys.argv[2],mmap_mode='r')
Ws=np.arange(3,9.01,.25);out=[[],[]];e9=[];eb=[]
for sec in S:
    bed=-(sec['wd']+.4)
    for k,row in enumerate(sec['side']):
        r=np.array(row);m=np.arange(len(r))*.5
        ci=np.clip((r[:,0]+3300)*2-.5,0,dtm.shape[1]-1).astype(int);ri=np.clip((r[:,1]+2060)*2-.5,0,dtm.shape[0]-1).astype(int)
        z=dtm[ri,ci]-252.217;ok=(z>sec['water']+.15)&np.isfinite(z)
        if ok.sum()<8:out[k].append(9.);continue
        best=None
        for W in Ws:
            f=np.clip(m/W,0,1);mod=r[:,2]+bed*(1-f*f*(3-2*f));err=((mod-z)[ok]**2).mean()
            if W==9:e9.append(err)
            if best is None or err<best[0]-1e-9:best=(err,W)
        out[k].append(float(best[1]));eb.append(best[0])
sm=[medfilt(np.array(o),5) for o in out]
print('sections',len(S),'rms at 9 m',np.sqrt(np.mean(e9)).round(3),'rms fitted',np.sqrt(np.mean(eb)).round(3))
for k,n in enumerate(('left','right')):print(n,'median',np.median(sm[k]),'share <9:',(sm[k]<9).mean().round(2),'hist',np.histogram(sm[k],[3,4,5,6,7,8,9,9.1])[0])
json.dump({"source":"Width of the bank slope from the water edge to the crest, per 12.5 m section and side: least-squares fit of the channel profile to the state airborne scan DMR 5.0 (ÚGKK SR, CC BY 4.0) on 27 points per side, median of 5 sections, 3 to 9 m. scripts/terrain53/riverwid.mjs, riverwid.py","s0":2200,"step":12.5,"leftDm":[int(round(v*10)) for v in sm[0]],"rightDm":[int(round(v*10)) for v in sm[1]]},open(sys.argv[3],'w'),separators=(',',':'))

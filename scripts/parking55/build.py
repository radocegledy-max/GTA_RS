# v55. Whole parking lots from the 2024 orthophoto -> src/data/parking-lots55.json.
# Every lot in lots.py was digitised by hand on a rotated crop of the native
# 0.2 m photo (frame: centre c, angle ang; u along the frame, v across, metres):
# outline of the paved surface, rows of stalls (rectangles: aisle edge to back),
# planted islands, other paved patches. This script turns the frames into world
# coordinates and measures, for every row, the pitch of the stalls on the photo:
# the luminance profile along the row (mean across the stall depth), its
# autocorrelation between 2.2 and 3.3 m. rhythm >= 0.25 on a row of 15 m or more -> pitch_measured, and
# the stall count is length / pitch. Below that the lines are not visible
# (empty block paving) and the pitch is the 2.5 m of STN 73 6056, flagged
# pitch_measured=false. Rows with painted lines visible on the photo (lines=True
# in lots.py) are fitted with a comb instead (see comb). Lines are drawn only on
# rows whose pitch was measured; an unmeasured row is drawn as its paving only.
# Run with the orthophoto helper on the path:  python3 build.py /path/to/work
import json,math,sys,os,numpy as np
W=sys.argv[1] if len(sys.argv)>1 else '.'
sys.path.insert(0,W);sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from oimg import ortho
from lots import LOTS,NOT_FIXED
from shapely.geometry import Polygon
def frame(c,ang):
    a=math.radians(ang);ca,sa=math.cos(a),math.sin(a)
    return lambda u,v:(round(c[0]+u*ca-v*sa,2),round(c[1]+u*sa+v*ca,2))
def sample(c,ang,u0,u1,v0,v1,sc=10):
    # luminance of the rectangle in the frame, [v,u], sc px per metre
    a=math.radians(ang);ca,sa=math.cos(a),math.sin(a)
    cu,cv=(u0+u1)/2,(v0+v1)/2;x=c[0]+cu*ca-cv*sa;z=c[1]+cu*sa+cv*ca
    r=math.hypot(u1-u0,v1-v0)/2+2;N=int(2*r*10)
    big=np.asarray(ortho(x-r,z-r,2*r,N).convert('L'),float)
    u=(np.arange(int((u1-u0)*sc))+.5)/sc-(u1-u0)/2;v=(np.arange(int((v1-v0)*sc))+.5)/sc-(v1-v0)/2
    U,V=np.meshgrid(u,v);X=x+U*ca-V*sa;Z=z+U*sa+V*ca
    ci=np.clip(((X-(x-r))/(2*r)*N).astype(int),0,N-1);ri=np.clip(((Z-(z-r))/(2*r)*N).astype(int),0,N-1)
    return big[ri,ci]
def rhythm(p,sc=10):
    # p: profile along the row. returns (pitch m, strength, phase m of bright lines)
    n=len(p)
    if n<150:return None,0,0
    k=np.ones(41)/41;q=p-np.convolve(np.pad(p,20,mode='edge'),k,mode='valid');q-=q.mean()
    s=q.std()
    if s<1e-6:return None,0,0
    best=(None,0)
    for lag in range(int(2.2*sc),int(3.3*sc)+1):
        if lag>=n-20:break
        r=float((q[:-lag]*q[lag:]).mean()/(s*s))
        r2=float((q[:-2*lag]*q[2*lag:]).mean()/(s*s)) if 2*lag<n-20 else r
        sc_=(r+r2)/2
        if sc_>best[1]:best=(lag/sc,sc_)
    if best[0] is None or best[0]<=2.25 or best[0]>=3.25:return None,0,0
    lag=int(round(best[0]*sc));ph=max(range(lag),key=lambda o:q[o::lag].mean())
    return best[0],round(best[1],2),ph/sc
def comb(img,sc=10,only=None):
    # painted lines: bright through the whole stall depth and narrow. img [depth,length].
    # 25th percentile across the depth (a car covers a line only in part, a white car is
    # wide), white top-hat 0.9 m, then the pitch/phase whose comb collects most of it.
    from scipy import ndimage as ni
    col=np.percentile(img,25,axis=0);th=col-ni.grey_opening(col,size=9);n=len(th)
    if n<100 or th.mean()<=0:return None,0,0
    best=(0,None,0)
    for p in ([only] if only else np.arange(2.3,3.205,.01)):
        for ph in np.arange(0,p,.1):
            ix=(np.arange(ph,n/sc-.05,p)*sc).astype(int);ix=ix[ix<n]
            if len(ix)<4:continue
            v=np.maximum.reduce([th[np.clip(ix+d,0,n-1)] for d in (-1,0,1)]).mean()
            if v>best[0]:best=(v,p,ph)
    if best[1] is None:return None,0,0
    return round(float(best[1]),2),round(float(best[0]/(th.mean()+1e-6)),1),round(float(best[2]),2),round(float(best[0]),1)
out=[];tot=0;skipped=[]
for L in LOTS:
    F=frame(L['c'],L['ang']);poly=[F(u,v) for u,v in L['outline']]
    if L.get('skip'):
        skipped.append(dict(id=L['id'],name=L['name'],c=L['c'],area=round(Polygon(poly).area),outline=poly,reason=L['skip']));continue
    lot=dict(id=L['id'],name=L['name'],c=L['c'],ang=L['ang'],surface=L['surface'],area=round(Polygon(poly).area),outline=poly,evidence=L['evidence'],rows=[],islands=[],patches=[])
    if L.get('tint'):lot['tint']=L['tint']
    # painted lines: one pitch per lot. Rows where the comb is clear
    # vote (>= 3.5 x the row mean, at least two rows and half of them within 0.05 m of the median,
    # or a single row >= 4.8 x); every lined row of the lot then takes that pitch or its own if it agrees.
    strong=[]
    for R in L.get('rows',[]):
        if not R.get('lines') or 'pitch' in R:continue
        u0,u1,v0,v1=R['r']
        raw=sample(L['c'],L['ang'],u0+.6,u1-.6,v0,v1).T if R['axis']=='v' else sample(L['c'],L['ang'],u0,u1,v0+.6,v1-.6)
        R['_raw']=raw;R['_cb']=comb(raw)
        if R['_cb'][0] and R['_cb'][1]>=3.5 and raw.shape[1]>=150:strong.append((R['_cb'][0],R['_cb'][1]))
    lotp=None
    if strong:
        m=float(np.median([q[0] for q in strong]));agree=[q for q in strong if abs(q[0]-m)<=.05]
        if (len(agree)>=2 and len(agree)*2>=len(strong)) or (len(strong)==1 and strong[0][1]>=4.8):lotp=round(float(np.median([q[0] for q in agree])),2)
    lot['line_pitch']=lotp
    for R in L.get('rows',[]):
        u0,u1,v0,v1=R['r'];ax=R['axis']          # axis: the direction the row runs along
        front=R['front']                          # 'lo' or 'hi': which side of the depth the aisle is on
        if ax=='v':
            d=u1-u0;uf=u0 if front=='lo' else u1;a,b=F(uf,v0),F(uf,v1);n=F(1,0) if front=='lo' else F(-1,0)
            raw=sample(L['c'],L['ang'],u0+.6,u1-.6,v0,v1).T;img=raw.mean(0);ln=v1-v0
        else:
            d=v1-v0;vf=v0 if front=='lo' else v1;a,b=F(u0,vf),F(u1,vf);n=F(0,1) if front=='lo' else F(0,-1)
            raw=sample(L['c'],L['ang'],u0,u1,v0+.6,v1-.6);img=raw.mean(0);ln=u1-u0
        o=F(0,0);n=[round(n[0]-o[0],4),round(n[1]-o[1],4)]
        pitch,st,ph=rhythm(img)
        meas=bool(pitch and st>=.25);cb=None
        if R.get('lines') and 'pitch' not in R:
            cb=R['_cb'];meas=False
            if lotp:
                if not(cb[0] and cb[1]>=3.5 and abs(cb[0]-lotp)<=.05):
                    cb=comb(R['_raw'],only=lotp);R['_lot']=True
                    if not cb[0]:cb=(lotp,0,None,0)
                pitch,st,ph,meas=cb[0],cb[1],cb[2],True
                if R.get('_lot') and cb[1]<2.5:ph=None      # phase not readable either: centre the row
        if 'pitch' in R:pitch,meas,how=R['pitch'],True,R.get('how','counted on the photo')
        elif meas and cb and R.get('_lot'):how=f'painted lines: pitch {lotp} m from the clear rows of this lot, phase '+('fitted on this row' if ph is not None else 'not readable, row centred')
        elif meas and cb:how=f'painted lines on the photo: comb fit, {cb[3]} grey levels above the surface, {st} x the row mean'
        elif meas:how=f'rhythm of parked cars: autocorrelation of the photo along the row, strength {st}'
        else:pitch,how=2.5,'no measurable rhythm on the photo; STN 73 6056 width'
        cnt=R.get('stalls') or max(1,int((ln+.3)//pitch))
        start=R.get('start')
        if start is None and R.get('phase') and meas and 'pitch' not in R and ph is not None:
            # painted lines are visible: the first line sits where the bright comb peaks
            start=ph;cnt=R.get('stalls') or max(1,int((ln-start+.3)//pitch))
        start=(ln-cnt*pitch)/2 if start is None else start
        row=dict(a=list(a),b=list(b),n=n,depth=round(d,2),len=round(ln,1),pitch=round(pitch,2),pitch_measured=meas,rhythm=st,how=how,stalls=cnt,start=round(start,2),
                 surface=R.get('surf'),lines=bool(meas),back=bool(R.get('back')))
        if R.get('skew'):row['skew']=R['skew']
        if R.get('tint'):row['tint']=R['tint']
        if R.get('note'):row['note']=R['note']
        lot['rows'].append(row)
    for I in L.get('islands',[]):
        P=Polygon(I['p']) if 'p' in I else Polygon([(I['r'][0],I['r'][2]),(I['r'][1],I['r'][2]),(I['r'][1],I['r'][3]),(I['r'][0],I['r'][3])])
        rad=I.get('round',0)
        if rad:P=P.buffer(-rad).buffer(rad,quad_segs=3)
        P=P.simplify(.05);C=list(P.exterior.coords)[:-1]
        if not P.exterior.is_ccw:C=C[::-1]
        # kerb 0.15 m: every vertex moved inwards along its bisector (islands are convex)
        inn=[]
        for i in range(len(C)):
            a_,b_,c_=C[i-1],C[i],C[(i+1)%len(C)]
            e1=(b_[0]-a_[0],b_[1]-a_[1]);e2=(c_[0]-b_[0],c_[1]-b_[1]);l1=math.hypot(*e1);l2=math.hypot(*e2)
            n1=(-e1[1]/l1,e1[0]/l1);n2=(-e2[1]/l2,e2[0]/l2);bx,by=n1[0]+n2[0],n1[1]+n2[1];bl=math.hypot(bx,by) or 1
            k=.15/max(.5,(bx*n1[0]+by*n1[1])/bl);inn.append((b_[0]+bx/bl*k,b_[1]+by/bl*k))
        e=dict(poly=[F(u,v) for u,v in C],inner=[F(u,v) for u,v in inn],top='pavers' if I.get('paved') else 'lawn')
        if I.get('note'):e['note']=I['note']
        lot['islands'].append(e)
    for Pp in L.get('patches',[]):
        u0,u1,v0,v1=Pp['r'];e=dict(surface=Pp['surf'],poly=[F(u0,v0),F(u1,v0),F(u1,v1),F(u0,v1)],note=Pp.get('note',''))
        if Pp.get('tint'):e['tint']=Pp['tint']
        lot['patches'].append(e)
    lot['stalls']=sum(r['stalls'] for r in lot['rows']);lot['stalls_measured']=sum(r['stalls'] for r in lot['rows'] if r['pitch_measured'])
    tot+=lot['stalls'];out.append(lot)
    print(L['id'],L['name'],'area',lot['area'],'rows',len(lot['rows']),'stalls',lot['stalls'],'measured',lot['stalls_measured'],[ (r['pitch'],r['rhythm']) for r in lot['rows']])
D=dict(source='Ortofotomozaika SR 2024 (GKÚ Bratislava, NLC), CC BY 4.0',
 note='v55: celé parkoviská zmerané na ortofote 2024. outline = obrys spevnenej plochy [x,z]; rows: a-b = hrana radu pri uličke, n = smer k zadnej hrane, depth = hĺbka státia, pitch = rozstup (pitch_measured=false: čiary na fotke nevidno, 2,5 m je norma, nie meranie), stalls = počet státí, start = poloha prvej čiary od a. islands = ostrovčeky s obrubníkom, patches = iné spevnené pásy.',
 lots=out,not_drawn=skipped+NOT_FIXED)
json.dump(D,open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/data/parking-lots55.json'),'w'),ensure_ascii=False,separators=(',',':'))
print('lots',len(out),'stalls',tot)

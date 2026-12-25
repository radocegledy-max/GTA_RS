# python3 select54.py fit.json [more fits...] — choose the fitted roofs that are safe to apply and write roof-fixes54.json
import sys,json,collections,numpy as np,os
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE);sys.path.insert(0,HERE+'/..')
O=os.environ.get('RS_OUT','/tmp/claude-0/s/895844480482/scratchpad/ag/strechy2.out');A=os.environ.get('RS_REPO','/tmp/claude-0/s/895844480482/scratchpad/ag/strechy2')
W='/tmp/claude-0/s/895844480482/scratchpad/work';sys.path.insert(0,W)
from shapely.geometry import Polygon
from PIL import Image,ImageDraw
cwd=os.getcwd();os.chdir(W)
from oimg import ortho
os.chdir(cwd)
ALB=json.load(open(A+'/src/data/roof-albedo.json'))
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def cls(c,pitched):
    r,g,b=c;lum=(r+g+b)/3
    if r>1.22*b and r>1.06*g and r>85:return 'roofTerra' if lum>=92 else 'roofBrownTile'
    if lum>=150:return 'roofFlatWhite'
    return 'roofSlate' if pitched else 'roofBitumen'
def tint(m,rgb):
    l=lin(np.array(rgb,float)/255)*.62
    return [int(round(min(20000,t/a*1000))) for t,a in zip(l,ALB[m])]
def photo(p,pitched):
    g=Polygon(p).buffer(0).buffer(-.8)
    if g.is_empty or g.geom_type!='Polygon' or g.area<4:return None
    q=np.array(p);s=max(np.ptp(q[:,0]),np.ptp(q[:,1]))+2;m=(q.min(0)+q.max(0))/2-s/2;n=int(min(500,max(24,s*5)))
    os.chdir(W);a=np.asarray(ortho(float(m[0]),float(m[1]),float(s),n)).astype(float);os.chdir(cwd)
    I=Image.new('L',(n,n));ImageDraw.Draw(I).polygon([tuple((np.array(c)-m)/s*n) for c in g.exterior.coords],fill=1);v=a[np.array(I)>0]
    if len(v)<12:return None
    r,gg,bb=v.T;green=(gg>r*1.04)&(gg>bb*1.10);lum=v.mean(1);dark=(lum<62)&~green;miss=(r==60)&(gg==0)&(bb==60);ok=~green&~dark&~miss
    if green.mean()>.1 or dark.mean()>.5 or miss.any() or ok.sum()<8:return None
    c=np.median(v[ok],0)
    if np.abs(v[ok]-c).mean()>35:return None
    k=cls(c,pitched);return dict(m=k,c=tint(k,c),rgb=[int(t) for t in c])
WL=set('originalRoof referenceHeight use groundShift l r w rf estimate calibrated rise surveyRidge aerialShift ho west zbgis orthoRoofRgb houseEntry garageEntry sobotkaAccess photoGates photoGateSpans gateCounts surveyGates homeDoors sectionWindows sectionPaint buFootprint outbuilding laterFix52 roofFinish44 westGates photoRoof'.split())
SITES=set(json.load(open(HERE+'/sites.json')))
# hand fronts (historicFronts, fieldFixes90, houseFronts57) and traced solar panels (sobotkaSolar103)
KEYED={'2194','2197','4508','5011','2837','6313','6377'}
def r3(v,n=3):return [round(float(x),n) for x in v]
def part(f,base):
    d=dict(t=f['t'],o=r3(f['o'],2),y=round(f['y']-base,2))
    if 'a' in f:d['a']=r3(f['a'],4)
    if 's' in f:d['s']=r3(f['s'],3)
    if 'hip' in f:d['hip']=r3(f['hip'],2)
    if 'w' in f:d['w']=round(f['w'],2)
    return d
def judge(i,b,r,c,manual):
    """reason not to apply, or None"""
    g=r['base']
    if b.get('wings') or b.get('partOf') is not None:return 'already divided'
    if not set(b['k'].split(','))<=WL:return 'hand model'
    if i in SITES:return 'hand model (open site)'
    if i in KEYED and len(r.get('bodies',[]))>1:return 'front or roof detail keyed to the building id; bodies would lose it'
    if b.get('ho'):return 'plan with a court'
    if c.get('dTop',99)-g<1.6:return 'no building in the scan'
    if r['green']>.25:return 'tree over roof'
    if r['mae']>.30:return 'fit worse than 0.30 m'
    if c.get('was',0)-r['mae']<.25:return 'no gain'
    if np.hypot(*r['shift'])>3:return 'plan does not match the scan'
    if len(r['bodies'])>4:return 'too many parts'
    for q in r['bodies']:
        if q['holes']:return 'plan with a court'
        if Polygon(q['p']).area<6:return 'small part'
        if q['eave']-g<1.9:return 'low'
        if q['top']-q['eave']>8 or q['top']-g>40:return 'rise'
        if len(q['parts'])>3:return 'too many parts'
    return None
def entry(i,b,r,c):
    base=r['base'];P=np.array(b['p'])
    lid=dict(n=r['n'],fit=int(round(r['mae']*100)),was=int(round(c['was']*100)),eave=round(min(q['eave'] for q in r['bodies'])-base+.14,2),ridge=round(max(q['top'] for q in r['bodies'])-base+.14,2))
    if len(r['bodies'])==1 and len(r['bodies'][0]['p'])==len(P):
        return dict(q=[part(f,base) for f in r['bodies'][0]['parts']],lidar=lid)
    bs=[]
    for q in r['bodies']:
        ring=[]
        for a in q['p']:
            d=np.hypot(*(P-a).T);j=int(d.argmin());ring.append([float(P[j][0]),float(P[j][1])] if d[j]<.03 else r3(a,3))
        e=dict(p=ring,e=q['e'],q=[part(f,base) for f in q['parts']])
        k=photo(ring,not(len(q['parts'])==1 and q['parts'][0]['t']=='f'))
        if k:e.update(k)
        bs.append(e)
    return dict(b=bs,lidar=lid)
if __name__=='__main__':
    B={str(b['i']):b for b in json.load(open(O+'/m0.json'))};C=json.load(open(O+'/C0.json'))
    R={}
    for f in sys.argv[1:]:R.update(json.load(open(f)))
    MAN=json.load(open(HERE+'/manual54.json')) if os.path.exists(HERE+'/manual54.json') else {}
    drop=MAN.get('drop',{});roofs={};why=collections.Counter();rep={}
    for i,r in R.items():
        b=B[i];c=C.get(i,{})
        force=MAN.get('force',{}).get(i)
        if force:
            # hand section proved wrong by the scan: one body only, the old section is dropped
            if r['mae']>.30 or len(r['bodies'])>3:rep[i]=dict(was=c.get('was'),fit=r['mae'],t=r['t'],skip='forced, but no fit within 0.30 m');why['forced: no fit']+=1;continue
            e=entry(i,b,r,c)
            e['hand']=force['key'];e['lidar']['note']=force['why'];roofs[i]=e;rep[i]=dict(was=c.get('was'),fit=r['mae'],t=r['t'],skip=None);why['fix hand section']+=1;continue
        bad=drop.get(i) or judge(i,b,r,c,MAN)
        rep[i]=dict(was=c.get('was'),fit=r['mae'],t=r['t'],skip=bad)
        if bad:why[bad]+=1;continue
        roofs[i]=entry(i,b,r,c);why['fix '+('one body' if 'q' in roofs[i] else 'bodies')]+=1
    for i,e in MAN.get('roofs',{}).items():roofs[i]=e;why['measured by hand']+=1
    print(why);print(len(roofs))
    src="ÚGKK SR, DMP 1.0 a DMR 5.0 (letecké laserové skenovanie 2019–2020), CC BY 4.0; Ortofotomozaika SR 2024, GKÚ Bratislava a NLC. Heights in metres above the street datum of each building."
    json.dump(dict(source=src,levels=MAN.get('levels',{}),heights=MAN.get('heights',{}),roofs=roofs),open(A+'/src/data/roof-fixes54.json','w'),ensure_ascii=False,separators=(',',':'))
    json.dump(rep,open(O+'/rep54.json','w'))

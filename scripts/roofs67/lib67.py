# Shared by select67.py and check67.py: the roof of roof-fixes53/67.json in Python, errors against the scan, colours.
import numpy as np, json, os, sys
sys.path.insert(0,__file__.rsplit('/',1)[0])
import fit67
W='/tmp/claude-0/s/895844480482/scratchpad/work'
STEEP=200.;NC,NR=11264,9216
def load():
    return (np.load(W+'/dsm.npy',mmap_mode='r'),np.load(W+'/dtm.npy',mmap_mode='r'),
            np.load('/tmp/claude-0/s/895844480482/scratchpad/ag/strechy7.out/green.npy',mmap_mode='r'))
def top(f):return np.memmap(f,dtype=np.float32,mode='r',shape=(NR,NC))
def planes(f):
    if f['t']=='p':out=[list(a) for a in f['pl']]
    elif f['t']=='f':out=[[f['y'],0,0]]
    else:
        ux,uz=f['a'];vx,vz=-uz,ux
        if f['t']=='s':out=[[f['y'],-f['s'][0]*vx,-f['s'][0]*vz]]
        else:
            out=[[f['y'],-f['s'][0]*vx,-f['s'][0]*vz],[f['y'],f['s'][1]*vx,f['s'][1]*vz]]
            if f['t']=='h':
                c,half=f['hip'];out+=[[f['y']+c*half,-c*ux,-c*uz],[f['y']+c*half,c*ux,c*uz]]
    for nx,nz,d in f.get('cut',[]):out.append([f.get('top',f['y'])+.02+STEEP*d,-STEEP*nx,-STEEP*nz])
    return out
def part_height(f,x,z):
    o=f['o'];x=np.asarray(x,float)-o[0];z=np.asarray(z,float)-o[1]
    return np.min([p[0]+p[1]*x+p[2]*z for p in planes(f)],0)
def height(parts,x,z):
    return np.max([part_height(f,x,z) for f in parts],0)
def tops(parts,p):
    """highest point of each cut part: the vertical faces start there (roofFixes53.js)"""
    pp=np.asarray(p,float)
    for f in parts:
        if f.get('cut'):
            g={k:v for k,v in f.items() if k!='cut'};f['top']=round(float(max(part_height(g,pp[:,0],pp[:,1]).max(),f['y'])),2)
    return parts
def model_cells(T,r):
    """model top surface on the cells of r (r may be registered with a shift)"""
    return np.asarray(T[r.a0[1]+r.rr-int(round(r.shift[1]*2)),r.a0[0]+r.cc-int(round(r.shift[0]*2))],float)
def errs(d):
    a=np.abs(d);return float(a.mean()),float(np.percentile(a,90)),float(np.sqrt((d*d).mean()))
ALB=json.load(open(__file__.rsplit('/',3)[0]+'/src/data/roof-albedo.json'))
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
enc=lambda l:np.where(l<.0031308,12.92*l,1.055*np.clip(l,0,None)**(1/2.4)-.055)
def cls(c,pitched):
    """roofing by colour: the photo (20 cm) does not show tiles, only the tone"""
    r,g,b=c;lum=(r+g+b)/3
    if r>1.22*b and r>1.06*g and r>85:return 'roofTerra' if lum>=92 else 'roofBrownTile'
    if lum>=150:return 'roofFlatWhite' if not pitched else 'roofSlate'
    return 'roofSlate' if pitched else 'roofBitumen'
def name(c,m):
    r,g,b=c;lum=(r+g+b)/3
    if m=='roofTerra':return 'škridla červená/oranžová'
    if m=='roofBrownTile':return 'škridla hnedá'
    if m=='roofFlatWhite':return 'svetlá plochá'
    if m=='roofBitumen':return 'tmavá plochá (asfaltový pás)'
    return 'antracit' if lum<75 else 'sivá (eternit/plech/betónová škridla)' if lum<140 else 'svetlosivá (plech/eternit)'
def model_rgb(b):
    if b.get('r') not in ALB:return None
    t=np.array(b['tint']) if b.get('tint') else np.ones(3)
    return enc(np.clip(np.array(ALB[b['r']])*t/.62,0,1))*255
CAL=json.load(open(__file__.rsplit('/',1)[0]+'/colour67b.json')) if os.path.exists(__file__.rsplit('/',1)[0]+'/colour67b.json') else {}
def tint(m,rgb):
    """vertex tint (thousandths) that renders the roof in the colour it has on the orthophoto. v67b: for tiles and
    slate the plain conversion (linear colour x 0.62 / albedo of the texture) is corrected by what 20 roofs rendered
    from above showed against the orthophoto (colour67b.json: per channel log render = a + b log colour, log lit
    orthophoto = g + d log colour; slate has one gain per channel)."""
    l=lin(np.array(rgb,float)/255)
    if m in CAL:
        # outside the range of the measured roofs the gain of the nearest measured one holds
        k=[];
        for x,(a,b,g,d,lo,hi) in zip(l,CAL[m]):
            t=min(hi,max(lo,np.log(max(x,1e-4))));k.append(np.exp((g+d*t-a)/b-t))
        l=l*np.array(k)
    return [int(round(min(20000,t/a*1000))) for t,a in zip(l*.62,ALB[m])]
_o=None
def photo(p,shift=(0,0)):
    """median colour of the sunlit, tree-free part of the roof on the 2024 orthophoto"""
    global _o
    if _o is None:
        cwd=os.getcwd();os.chdir(W);sys.path.insert(0,W)
        from oimg import ortho as _o
        os.chdir(cwd)
    from PIL import Image,ImageDraw
    from shapely.geometry import Polygon
    try:
        P0=Polygon(p).buffer(0);g=P0.buffer(-.8)
        if g.is_empty or g.geom_type!='Polygon' or g.area<6:g=P0.buffer(-.4)
        if g.is_empty or g.geom_type!='Polygon':return None
    except Exception:return None
    q=np.array(p)+np.array(shift);s=max(np.ptp(q[:,0]),np.ptp(q[:,1]))+2;m=(q.min(0)+q.max(0))/2-s/2;n=int(min(500,max(24,s*5)))
    cwd=os.getcwd();os.chdir(W);a=np.asarray(_o(float(m[0]),float(m[1]),float(s),n)).astype(float);os.chdir(cwd)
    I=Image.new('L',(n,n));ImageDraw.Draw(I).polygon([tuple((np.array(c)+np.array(shift)-m)/s*n) for c in g.exterior.coords],fill=1);v=a[np.array(I)>0]
    if len(v)<12:return None
    r,gg,bb=v.T;green=(gg>r*1.04)&(gg>bb*1.10);lum=v.mean(1);miss=(r==60)&(gg==0)&(bb==60)
    ok=~green&~miss
    d=dict(n=int(len(v)),green=round(float(green.mean()),3),miss=round(float(miss.mean()),3))
    if ok.sum()>=12:
        # Cast shadow (darker than 62) is left out; both pitches count, as in roof-fixes53: the brighter pitch
        # alone gave roofs paler in the render than on the photo (the game lights the roof once more).
        L=lum[ok];lit=L>=62
        if lit.sum()<12:return d
        c=np.median(v[ok][lit],0);d['rgb']=[int(t) for t in c];d['sp']=round(float(np.abs(v[ok][lit]-c).mean()),1)
        d['shade']=round(float(1-lit.mean()),2)
    return d

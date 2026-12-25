import numpy as np,json,sys,os
from PIL import Image,ImageDraw
sys.path.insert(0,'/tmp/claude-0/s/895844480482/scratchpad/work')
from oimg import ortho
O=sys.argv[1];A=sys.argv[2]
X0,Z0,NC,NR,P=-3300,-2060,11264,9216,.5
U=lambda p:[((x-X0)/P,(z-Z0)/P) for x,z in p]
# ortho RGB
if not os.path.exists(O+'/rgb.npy'):
    rgb=np.zeros((NR,NC,3),np.uint8)
    for r in range(0,NR,512):
        for c in range(0,NC,512):
            rgb[r:r+512,c:c+512]=np.asarray(ortho(X0+c*P,Z0+r*P,256,512))
    np.save(O+'/rgb.npy',rgb)
# buildings
B=Image.new('L',(NC,NR));D=ImageDraw.Draw(B)
bs=json.load(open(A+'/public/data/rs-buildings-3d.json'));gone=set(json.load(open(A+'/src/data/aerial-buildings.json'))['gone'])
for b in bs:
    if b['i'] in gone:continue
    D.polygon(U(b['p']),fill=1)
S=json.load(open(A+'/src/data/aerial-structures.json'))
for b in S['shells']:D.polygon(U(b['p']),fill=1)
np.save(O+'/bld.npy',np.asarray(B)>0)
R=json.load(open(O+'/roads.json'))
rd=Image.new('L',(NC,NR));sw=Image.new('L',(NC,NR));D=ImageDraw.Draw(rd);D2=ImageDraw.Draw(sw)
def line(D,p,w,fill=1):
    q=U(p);wp=max(1,int(round(w/P)))
    D.line(q,fill=fill,width=wp)
    for x,z in q:D.ellipse((x-wp/2,z-wp/2,x+wp/2,z+wp/2),fill=fill)
for r in R['roads']:
    if r['tunnel']:continue
    for k in range(len(r['p'])-1):
        w=max(r['ws'][k],r['ws'][k+1]) if False else .5*(r['ws'][k]+r['ws'][k+1])
        line(D,r['p'][k:k+2],w,1 if r['car'] else 2)
        if r['sw']:line(D2,r['p'][k:k+2],w+2*(1.85 if r['w']>=7.2 else 1.45))
    if r.get('apron'):D.polygon(U(r['apron']),fill=1)
for r in R['cycle']:line(D,r['p'],2.8,3)
for r in R['walks'] or []:line(D,r['p'],r.get('width',1.5),4)
for r in R['rail']:line(D,r['p'],3,5)
wt=Image.new('L',(NC,NR));D3=ImageDraw.Draw(wt)
for r in R['water']:line(D3,r['p'],3.4)
for r in R['waterAreas']:D3.polygon(U(r['p']),fill=1)
np.save(O+'/road.npy',np.asarray(rd));np.save(O+'/sw.npy',np.asarray(sw)>0);np.save(O+'/water.npy',np.asarray(wt)>0)
F=Image.new('L',(NC,NR));D=ImageDraw.Draw(F)
for f in json.load(open(A+'/public/data/rs-fences90.json')):D.line(U([f[0:2],f[2:4]]),fill=1,width=1)
np.save(O+'/fence.npy',np.asarray(F)>0)
print('ok')

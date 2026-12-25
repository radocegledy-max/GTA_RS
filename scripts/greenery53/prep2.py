# extra rasters: river-aware water, building wall height, strict canopy
import numpy as np,json,sys
from PIL import Image,ImageDraw
O=sys.argv[1];A=sys.argv[2];W='/tmp/claude-0/s/895844480482/scratchpad/work'
X0,Z0,NC,NR,P=-3300,-2060,11264,9216,.5
U=lambda p:[((x-X0)/P,(z-Z0)/P) for x,z in p]
R=json.load(open(O+'/roads.json'))
wt=Image.new('L',(NC,NR));D=ImageDraw.Draw(wt)
for r in R['water']:
    w=16 if r.get('t')=='river' else 3.4;q=U(r['p']);D.line(q,fill=2 if w>4 else 1,width=int(w/P))
for r in R['water']:
    if r.get('t')=='river':D.line(U(r['p']),fill=3,width=int(8/P))
for r in R['waterAreas']:D.polygon(U(r['p']),fill=2)
np.save(O+'/water.npy',np.asarray(wt))
bh=Image.new('L',(NC,NR));D=ImageDraw.Draw(bh)
m={b['i']:b['h'] for b in json.load(open(W+'/mF.json'))}
gone=set(json.load(open(A+'/src/data/aerial-buildings.json'))['gone'])
for b in json.load(open(A+'/public/data/rs-buildings-3d.json')):
    if b['i'] in gone:continue
    D.polygon(U(b['p']),fill=int(min(255,max(1,round(m.get(b['i'],b.get('h',4))*4)))))
for b in json.load(open(A+'/src/data/aerial-structures.json'))['shells']:D.polygon(U(b['p']),fill=int(min(255,max(1,round(b['h']*4)))))
np.save(O+'/bh.npy',np.asarray(bh))
print({r.get('t') for r in R['water']})
